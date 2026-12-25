package hub

import (
	"context"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// releaseDates runs under the listing and rental locks, before commit.
// Only rejections caused by this particular booking qualify for a reminder.
func releaseDates(ctx context.Context, tx pgx.Tx, id string) ([]uuid.UUID, error) {
	_, err := tx.Exec(ctx, `with refunded as (
    update demo_payments set refunded_at=now() where rental_id=$1 and refunded_at is null
    returning rental_id,points
 ), ledger as (
    insert into club_entries(rental_id,user_id,kind,points)
    select f.rental_id,r.renter_id,'refunded',f.points from refunded f
    join rentals r on r.id=f.rental_id where f.points>0 returning user_id,points
 )
 update club_cards c set balance=c.balance+l.points from ledger l where c.user_id=l.user_id`, id)
	if err != nil {
		return nil, err
	}

	// Supersede stale alerts, including unread notices about the cancelled booking.
	_, err = tx.Exec(ctx, `update notifications set read_at=now() where read_at is null and
    ((rental_id=$1 and kind in ('confirmed','paid')) or
     (kind='rejected' and rental_id in (select declined_id from rental_conflicts where confirmed_id=$1)))`, id)
	if err != nil {
		return nil, err
	}

	rows, err := tx.Query(ctx, `with candidates as (
    select d.id,d.renter_id,
      greatest(d.starts_at,w.starts_at,$2::text::date::timestamp at time zone 'UTC') as first_day,
      least(d.ends_at,w.ends_at) as return_day
    from rental_conflicts c join rentals d on d.id=c.declined_id
    join rentals w on w.id=c.confirmed_id join listings l on l.id=w.listing_id
    where c.confirmed_id=$1 and d.renter_id<>w.renter_id and l.status='active'
 ), recipients as (
    select distinct on (renter_id,first_day,return_day) * from candidates
    where first_day<return_day order by renter_id,first_day,return_day,id
 )
 insert into notifications(recipient_id,rental_id,kind,payload)
 select renter_id,id,'dates_available',jsonb_build_object(
    'start',to_char(first_day at time zone 'UTC','YYYY-MM-DD'),
    'end',to_char(return_day at time zone 'UTC','YYYY-MM-DD'))
 from recipients returning recipient_id`, id, marketToday())
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[uuid.UUID])
}
