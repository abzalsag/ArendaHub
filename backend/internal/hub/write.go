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
	var listing uuid.UUID
	action := r.PathValue("action")
	// Lock the listing before any rental rows. Concurrent confirmations
	// then see the first decision instead of locking each other's requests.
	if action == "confirm" || action == "cancel" {
		e = tx.QueryRow(ctx, `select l.id from listings l join rentals r on r.listing_id=l.id
			where r.id=$1 and $2 in (r.owner_id,r.renter_id) for update of l`, r.PathValue("id"), u).Scan(&listing)
		if e != nil {
			fail(w, e)
			return
		}
	}
	id, other, e := change(ctx, tx, r, u, v)
	var affected []uuid.UUID
	if e == nil && action == "confirm" {
		affected, e = rejectOverlaps(ctx, tx, id)
	}
	if e == nil && action == "cancel" {
		affected, e = releaseDates(ctx, tx, id)
	}
	if e == nil {
		e = tx.Commit(ctx)
	}
	if e != nil {
		fail(w, e)
		return
	}
	if listing != uuid.Nil {
		h.calendars.signal(listing)
	}
	h.live.signal(u, other)
	h.live.signal(affected...)
	httpx.WriteJSON(w, 200, map[string]any{"id": id})
}

// rejectOverlaps runs in the confirmation transaction. The return day is
// exclusive. Only the conflicting days of each request are disclosed.
func rejectOverlaps(ctx context.Context, tx pgx.Tx, winner string) ([]uuid.UUID, error) {
	rows, err := tx.Query(ctx, `with declined as (
    update rentals p set status='rejected', updated_at=now()
    from rentals w where w.id=$1 and w.status='confirmed'
      and p.listing_id=w.listing_id and p.status='pending'
      and p.starts_at<w.ends_at and p.ends_at>w.starts_at
    returning p.id,p.renter_id,
      greatest(p.starts_at,w.starts_at) at time zone 'UTC' as first_day,
      (least(p.ends_at,w.ends_at) at time zone 'UTC') - interval '1 day' as last_day
 ), linked as (
    insert into rental_conflicts(declined_id,confirmed_id) select id,$1 from declined
 ), cleared as (
    update notifications n set read_at=now() from declined d
    where n.rental_id=d.id and n.kind='pending' and n.read_at is null
 )
 insert into notifications(recipient_id,rental_id,kind,payload)
 select renter_id,id,'rejected',jsonb_build_object('reason','dates_busy',
   'first_day',to_char(first_day,'YYYY-MM-DD'),'last_day',to_char(last_day,'YYYY-MM-DD'))
 from declined returning recipient_id`, winner)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[uuid.UUID])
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
		// Use a new READ COMMITTED snapshot for the availability check
		// after waiting for a confirmation on this listing.
		if e = tx.QueryRow(ctx, "select id from listings where id=$1 and status='active' for share", v.ListingID).Scan(&other); e != nil {
			return id, other, e
		}
		e = tx.QueryRow(ctx, quoteSQL, v.ListingID, a, b, int64(b.Sub(a).Hours()/24)).Scan(&other, &total, &free)
		if e != nil {
			return id, other, e
		}
		if other == u {
			return id, other, invalid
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
	transition:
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
			kind = map[string]string{"receive": "received", "confirm": "confirmed", "reject": "rejected", "cancel": "cancelled", "complete": "completed"}[r.PathValue("action")]
			if kind == "" || (kind == "received" && u != renter) || (kind != "received" && kind != "cancelled" && u != owner) {
				return id, other, invalid
			}
			var paid, received bool
			if e = tx.QueryRow(ctx, "select exists(select 1 from demo_payments where rental_id=$1), exists(select 1 from rental_receipts where rental_id=$1 and received_at is not null)", id).Scan(&paid, &received); e != nil {
				return id, other, e
			}
			switch kind {
			case "confirmed", "rejected":
				if state != "pending" {
					return id, other, conflict
				}
			case "received":
				if !paid || received || state != "confirmed" {
					return id, other, conflict
				}
				e = exec("update rental_receipts set received_at=now() where rental_id=$1", id)
				if e == nil {
					e = exec("update rentals set updated_at=now() where id=$1", id)
				}
				break transition
			case "completed":
				if !received || !paid || state != "confirmed" {
					return id, other, conflict
				}
			case "cancelled":
				if received || (state != "pending" && state != "confirmed") {
					return id, other, conflict
				}
			}
			e = exec("update rentals set status=$2,updated_at=now() where id=$1", id, kind)
			if e == nil {
				_, e = tx.Exec(ctx, "update notifications set read_at=now() where rental_id=$1 and kind='pending' and read_at is null", id)
			}
			if e == nil && kind == "confirmed" {
				e = exec(`insert into rental_receipts(rental_id,title,owner_name,renter_name)
               select r.id,l.title,h.full_name,t.full_name from rentals r
               join listings l on l.id=r.listing_id join users h on h.id=r.owner_id
               join users t on t.id=r.renter_id where r.id=$1`, id)
			}
			if e == nil && kind == "completed" {
				e = exec("update rental_receipts set returned_at=now() where rental_id=$1", id)
				if e != nil {
					return id, other, e
				}
				_, e = tx.Exec(ctx, "update notifications set read_at=now() where rental_id=$1 and kind='received' and read_at is null", id)
				if e != nil {
					return id, other, e
				}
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
