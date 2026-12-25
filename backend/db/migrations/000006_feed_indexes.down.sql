BEGIN;
SET LOCAL lock_timeout = '3s';
DROP INDEX search_queue_oldest, club_entries_recent, favorites_recent, listings_active_feed;
COMMIT;
