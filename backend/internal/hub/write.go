package hub

import (
	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/middleware"
	"context"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"net/http"
	"strings"
)

func (h *Hub) write(w http.ResponseWriter, r *http.Request) {
	var v input
	if r.ContentLength != 0 && httpx.DecodeJSON(w, r, &v) != nil {
		fail(w, invalid)
		return
	}
	ctx := r.Context()
	u, _ := middleware.UserID(ctx)
	tx, e := h.db.Begin(ctx)
	if e != nil {
		fail(w, e)
		return
	}
	defer tx.Rollback(ctx)
	id, other, e := change(ctx, tx, r, u, v)
	if e == nil {
		e = tx.Commit(ctx)
	}
	if e != nil {
		fail(w, e)
		return
	}
	h.live.signal(u, other)
	httpx.WriteJSON(w, 200, map[string]any{"id": id})
}
func change(ctx context.Context, tx pgx.Tx, r *http.Request, u uuid.UUID, v input) (string, uuid.UUID, error) {
	id := r.PathValue("id")
	var other uuid.UUID
	exec := func(q string, a ...any) error {
		tag, e := tx.Exec(ctx, q, a...)
		if e == nil && tag.RowsAffected() == 0 {
			return pgx.ErrNoRows
		}
		return e
	}
	var e error
	kind := ""
	switch r.Pattern {
	case "PUT /api/v1/favorites/{id}":
		_, e = tx.Exec(ctx, "insert into favorites(user_id,listing_id) select $1,id from listings where id=$2 and status='active' on conflict do nothing", u, id)
	case "DELETE /api/v1/favorites/{id}":
		_, e = tx.Exec(ctx, "delete from favorites where user_id=$1 and listing_id=$2", u, id)
	case "PATCH /api/v1/notifications/{id}/read":
		e = exec("update notifications set read_at=coalesce(read_at,now()) where recipient_id=$1 and id=$2", u, id)
	case "POST /api/v1/club":
		_, e = tx.Exec(ctx, "insert into club_cards(user_id) values($1) on conflict do nothing", u)
	case "POST /api/v1/messages":
		other, e = uuid.Parse(v.Recipient)
		if e != nil {
			return id, other, invalid
		}
		e = tx.QueryRow(ctx, `insert into messages(listing_id,sender,recipient,body) select id,$1,$2,$3 from listings where id=$4 and status='active' and (owner_id=$2 or (owner_id=$1 and exists(select 1 from messages where listing_id=$4 and sender=$2 and recipient=$1))) returning id::text`, u, other, strings.TrimSpace(v.Body), v.ListingID).Scan(&id)
		if e == nil {
			e = exec("insert into notifications(recipient_id,kind,payload) values($1,'message',jsonb_build_object('id',$2::text))", other, id)
		}
	case "PATCH /api/v1/messages/{id}/read":
		e = tx.QueryRow(ctx, "update messages set read_at=coalesce(read_at,now()) where id=$1 and recipient=$2 returning sender", id, u).Scan(&other)
	case "POST /api/v1/rentals":
		a, b, err := period(v.Start, v.End)
		if err != nil {
			return id, other, err
		}
		var total int64
		var free bool
		e = tx.QueryRow(ctx, quoteSQL+" for share of l", v.ListingID, a, b, int64(b.Sub(a).Hours()/24)).Scan(&other, &total, &free)
		if e != nil {
			return id, other, e
		}
		if !free {
			return id, other, conflict
		}
		e = tx.QueryRow(ctx, "insert into rentals(listing_id,owner_id,renter_id,starts_at,ends_at,agreed_total_kzt) values($1,$2,$3,$4,$5,$6) returning id::text", v.ListingID, other, u, a, b, total).Scan(&id)
		kind = "pending"
	default:
		var owner, renter uuid.UUID
		var state string
		var total int64
		e = tx.QueryRow(ctx, "select owner_id,renter_id,status,agreed_total_kzt from rentals where id=$1 and $2 in(owner_id,renter_id) for update", id, u).Scan(&owner, &renter, &state, &total)
		if e != nil {
			return id, other, e
		}
		other = owner
		if u == owner {
			other = renter
		}
		switch r.Pattern {
		case "POST /api/v1/rentals/{id}/reviews":
			if state != "completed" {
				return id, other, conflict
			}
			e = exec("insert into reviews(rental_id,author_id,recipient_id,rating,body) values($1,$2,$3,$4,$5)", id, u, other, v.Rating, v.Body)
			kind = "review"
		case "POST /api/v1/rentals/{id}/pay":
			if u != renter || state != "confirmed" {
				return id, other, conflict
			}
			if v.Points < 0 || v.Points > total {
				return id, other, invalid
			}
			e = exec("insert into demo_payments(rental_id,method,amount,points) values($1,$2,$3,$4)", id, v.Method, total-v.Points, v.Points)
			if e == nil && v.Points > 0 {
				e = exec("update club_cards set balance=balance-$2 where user_id=$1 and balance>=$2", u, v.Points)
				if e == pgx.ErrNoRows {
					return id, other, conflict
				}
				if e == nil {
					e = exec("insert into club_entries(rental_id,user_id,kind,points) values($1,$2,'spent',-$3::bigint)", id, u, v.Points)
				}
			}
			kind = "paid"
		case "PATCH /api/v1/rentals/{id}/{action}":
			kind = map[string]string{"confirm": "confirmed", "reject": "rejected", "cancel": "cancelled", "complete": "completed"}[r.PathValue("action")]
			if kind == "" || u != owner && kind != "cancelled" {
				return id, other, invalid
			}
			var paid bool
			if e = tx.QueryRow(ctx, "select exists(select 1 from demo_payments where rental_id=$1)", id).Scan(&paid); e != nil {
				return id, other, e
			}
			if state == kind || paid != (kind == "completed") {
				return id, other, conflict
			}
			e = exec("update rentals set status=$2 where id=$1", id, kind)
			if e == nil && kind == "completed" {
				_, e = tx.Exec(ctx, `with reward as (insert into club_entries(rental_id,user_id,kind,points)
 select p.rental_id,c.user_id,'earned',p.amount/100 from demo_payments p join club_cards c on c.user_id=$2 where rental_id=$1 returning user_id,points)
 update club_cards c set balance=balance+r.points from reward r where c.user_id=r.user_id`, id, renter)
			}
		}
	}
	if e == nil && kind != "" {
		e = exec("insert into notifications(recipient_id,rental_id,kind) values($1,$2,$3)", other, id, kind)
	}
	return id, other, e
}
