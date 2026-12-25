package hub

import (
	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/middleware"
	"ArendaHub/internal/rpc"
	"context"
	"encoding/json"
	"errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/minio/minio-go/v7"
	"github.com/redis/go-redis/v9"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"log/slog"
	"net/http"
	"strings"
	"time"
)

type Hub struct {
	rpc.UnimplementedRentalsServer
	db        *pgxpool.Pool
	cache     *redis.Client
	store     *minio.Client
	bucket    string
	verifier  middleware.TokenVerifier
	live      presence
	calendars presence
}
type input struct {
	ListingID string `json:"listing_id"`
	Start     string `json:"start_date"`
	End       string `json:"end_date"`
	Method    string `json:"method"`
	Points    int64  `json:"points"`
	Rating    int    `json:"rating"`
	Body      string `json:"body"`
	Recipient string `json:"recipient"`
}

var invalid = errors.New("invalid input")
var conflict = errors.New("conflict")

func fail(w http.ResponseWriter, e error) {
	code := 500
	var db *pgconn.PgError
	switch {
	case errors.Is(e, invalid):
		code = 400
	case errors.Is(e, pgx.ErrNoRows):
		code = 404
	case errors.Is(e, conflict):
		code = 409
	case errors.As(e, &db):
		switch db.Code {
		case "23505", "23P01", "23503":
			code = 409
		case "23514", "22P02", "22007", "22008":
			code = 400
		}
	}
	if code == 500 {
		slog.Error("market operation", "type", http.StatusText(code))
		if db != nil {
			slog.Error("database", "code", db.Code, "message", db.Message)
		}
	}
	httpx.WriteJSON(w, code, map[string]string{"error": http.StatusText(code)})
}
func (h *Hub) Register(m *http.ServeMux, auth func(http.Handler) http.Handler) {
	m.HandleFunc("GET /api/v1/catalog", h.catalog)
	m.Handle("GET /api/v1/admin/overview", auth(http.HandlerFunc(h.overview)))
	for _, path := range []string{"GET /rentals/me", "GET /rentals/{id}", "GET /favorites", "GET /notifications", "GET /club", "GET /messages", "GET /payments", "GET /reviews/{id}", "GET /listings/{id}/images"} {
		handler := http.Handler(http.HandlerFunc(h.read))
		if !strings.Contains(path, "reviews") && !strings.Contains(path, "images") {
			handler = auth(handler)
		}
		m.Handle("GET /api/v1"+strings.TrimPrefix(path, "GET "), handler)
	}
	for _, path := range []string{"POST /rentals", "PATCH /rentals/{id}/{action}", "POST /rentals/{id}/pay", "POST /rentals/{id}/reviews", "PUT /favorites/{id}", "DELETE /favorites/{id}", "PATCH /notifications/{id}/read", "POST /club", "POST /messages", "PATCH /messages/{id}/read"} {
		m.Handle(strings.Replace(path, " /", " /api/v1/", 1), auth(http.HandlerFunc(h.write)))
	}
	m.Handle("POST /api/v1/listings/{id}/images", auth(h.CatalogWrite(h.upload)))
	m.HandleFunc("GET /api/v1/images/{id}", h.image)
	m.Handle("PUT /api/v1/profile-images/{kind}", auth(http.HandlerFunc(h.profileImage)))
	m.HandleFunc("GET /api/v1/profile-images/{id}/{kind}", h.profileImage)
	m.HandleFunc("GET /api/v1/ws", h.socket)
	m.HandleFunc("GET /api/v1/listings/{id}/availability", h.calendar)
	m.HandleFunc("GET /api/v1/listings/{id}/availability/ws", h.calendarSocket)
	m.Handle("GET /api/v1/presence/{id}", auth(http.HandlerFunc(h.online)))
	m.HandleFunc("GET /api/v1/search", h.search)
}
func (h *Hub) read(w http.ResponseWriter, r *http.Request) {
	u, _ := middleware.UserID(r.Context())
	args := []any{u}
	var q string
	switch r.Pattern {
	case "GET /api/v1/rentals/me", "GET /api/v1/rentals/{id}":
		q = `select r.*,coalesce(receipt.title,l.title) title,coalesce(receipt.renter_name,tenant.full_name) as renter_name,
 coalesce(receipt.owner_name,host.full_name) as owner_name,receipt.confirmed_at,receipt.received_at,receipt.returned_at,p.method,p.amount,p.points,p.paid_at,p.refunded_at,
 exists(select from rental_conflicts c join rentals w on w.id=c.confirmed_id where c.declined_id=r.id and w.status='cancelled') as released
 from rentals r left join rental_receipts receipt on receipt.rental_id=r.id join users tenant on tenant.id=r.renter_id join users host on host.id=r.owner_id join listings l on l.id=r.listing_id left join demo_payments p on p.rental_id=r.id where (r.owner_id=$1 or r.renter_id=$1)`
		if id := r.PathValue("id"); id != "" {
			q += " and r.id=$2"
			args = append(args, id)
		}
		q += " order by r.created_at desc"
	case "GET /api/v1/favorites":
		q = "select l.id,l.title,l.price_per_day,(select id from listing_images where listing_id=l.id order by position limit 1) image from favorites f join listings l on f.listing_id=l.id where user_id=$1 and l.status='active' order by f.created_at desc"
	case "GET /api/v1/payments":
		q = "select p.* from demo_payments p join rentals r on p.rental_id=r.id where r.renter_id=$1 order by paid_at desc"
	case "GET /api/v1/notifications":
		q = `select n.*,r.status,r.starts_at,r.ends_at,r.agreed_total_kzt,r.listing_id,r.renter_id,
 l.title,tenant.full_name as renter_name,host.full_name as owner_name
 from notifications n left join rentals r on r.id=n.rental_id and n.recipient_id in(r.owner_id,r.renter_id)
 left join users tenant on tenant.id=r.renter_id left join users host on host.id=r.owner_id
 left join listings l on l.id=r.listing_id where n.recipient_id=$1 order by n.created_at desc,n.id desc`
	case "GET /api/v1/messages":
		q = "select m.*,l.title from messages m join listings l on l.id=m.listing_id where sender=$1 or recipient=$1 order by created_at desc"
	case "GET /api/v1/club":
		q = "select number,balance,(select json_agg(e order by created_at desc) from club_entries e where user_id=$1) history from club_cards where user_id=$1"
	case "GET /api/v1/reviews/{id}":
		args = []any{r.PathValue("id")}
		q = "select rating,body,created_at,author_id,avg(rating) over() average from reviews where recipient_id=$1 order by created_at desc"
	case "GET /api/v1/listings/{id}/images":
		args = []any{r.PathValue("id")}
		q = "select i.id from listing_images i join listings l on l.id=i.listing_id where listing_id=$1 and l.status='active' order by position"
	}
	var data json.RawMessage
	err := h.db.QueryRow(r.Context(), "select coalesce(json_agg(x),'[]') from ("+q+" limit 100) x", args...).Scan(&data)
	if err != nil {
		fail(w, err)
		return
	}
	httpx.WriteJSON(w, 200, data)
}
func period(start, end string) (time.Time, time.Time, error) {
	a, e := time.Parse("2006-01-02", start)
	b, f := time.Parse("2006-01-02", end)
	if e != nil || f != nil || !b.After(a) || b.Sub(a) > 365*24*time.Hour || start < marketToday() {
		return a, b, invalid
	}
	return a, b, nil
}

const quoteSQL = `select l.owner_id,l.price_per_day::bigint*$4::bigint, not exists(select 1 from rentals where listing_id=l.id and status in ('confirmed','completed') and starts_at<$3 and ends_at>$2) from listings l where l.id=$1 and status='active'`

func (h *Hub) Availability(ctx context.Context, p *rpc.Period) (*rpc.AvailabilityReply, error) {
	a, b, e := period(p.StartDate, p.EndDate)
	id, f := uuid.Parse(p.ListingId)
	if e != nil || f != nil {
		return nil, status.Error(codes.InvalidArgument, "invalid dates or listing")
	}
	v := new(rpc.AvailabilityReply)
	var owner uuid.UUID
	e = h.db.QueryRow(ctx, quoteSQL, id, a, b, int64(b.Sub(a).Hours()/24)).Scan(&owner, &v.TotalKzt, &v.Available)
	if errors.Is(e, pgx.ErrNoRows) {
		return nil, status.Error(codes.NotFound, "listing")
	}
	if e != nil {
		return nil, status.Error(codes.Unavailable, "database")
	}
	return v, nil
}
