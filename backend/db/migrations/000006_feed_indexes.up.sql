BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE INDEX listings_active_feed ON listings (created_at DESC, id) WHERE status='active';
CREATE INDEX favorites_recent ON favorites (user_id, created_at DESC, listing_id);
CREATE INDEX club_entries_recent ON club_entries (user_id, created_at DESC);
CREATE INDEX search_queue_oldest ON search_queue (changed, listing_id);
COMMIT;
