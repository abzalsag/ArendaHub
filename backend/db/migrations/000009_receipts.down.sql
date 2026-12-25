BEGIN;
-- Refuse to discard a recorded refund on downgrade.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM demo_payments WHERE refunded_at IS NOT NULL) THEN
   RAISE EXCEPTION 'Cannot downgrade a database containing refunds';
 END IF;
END $$;
ALTER TABLE club_entries DROP CONSTRAINT club_entries_kind_check;
ALTER TABLE club_entries ADD CONSTRAINT club_entries_kind_check CHECK(kind IN ('earned','spent'));
ALTER TABLE demo_payments DROP COLUMN refunded_at;
DROP TABLE rental_conflicts;
DROP TABLE rental_receipts;
COMMIT;
