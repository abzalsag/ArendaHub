BEGIN;

CREATE TABLE rental_receipts (
    rental_id uuid PRIMARY KEY REFERENCES rentals,
    confirmed_at timestamptz NOT NULL DEFAULT now(),
    title text NOT NULL,
    owner_name text NOT NULL,
    renter_name text NOT NULL
);

-- Older bookings have no name snapshot. Preserve the names available at upgrade.
INSERT INTO rental_receipts(rental_id,confirmed_at,title,owner_name,renter_name)
SELECT r.id,coalesce(c.ts,r.updated_at),l.title,h.full_name,t.full_name
FROM rentals r JOIN listings l ON l.id=r.listing_id
JOIN users h ON h.id=r.owner_id JOIN users t ON t.id=r.renter_id
LEFT JOIN (SELECT rental_id,min(created_at) ts FROM notifications WHERE kind='confirmed' GROUP BY rental_id) c ON c.rental_id=r.id
WHERE r.status IN ('confirmed','completed') OR (r.status='cancelled' AND c.ts IS NOT NULL);

CREATE TABLE rental_conflicts (
    declined_id uuid PRIMARY KEY REFERENCES rentals,
    confirmed_id uuid NOT NULL REFERENCES rental_receipts(rental_id),
    CHECK(declined_id <> confirmed_id)
);
CREATE INDEX rental_conflicts_booking ON rental_conflicts(confirmed_id);

-- Both notifications were written in the same transaction using now().
INSERT INTO rental_conflicts(declined_id,confirmed_id)
SELECT d.id,w.id FROM rentals d JOIN notifications n ON n.rental_id=d.id
JOIN rentals w ON w.listing_id=d.listing_id AND d.starts_at<w.ends_at AND d.ends_at>w.starts_at
JOIN notifications c ON c.rental_id=w.id AND c.kind='confirmed' AND c.created_at=n.created_at
WHERE d.status='rejected' AND n.kind='rejected' AND n.payload->>'reason'='dates_busy'
AND w.status='confirmed'
ON CONFLICT DO NOTHING;

ALTER TABLE demo_payments ADD COLUMN refunded_at timestamptz;
ALTER TABLE club_entries DROP CONSTRAINT club_entries_kind_check;
ALTER TABLE club_entries ADD CONSTRAINT club_entries_kind_check CHECK(kind IN ('earned','spent','refunded'));
COMMIT;
