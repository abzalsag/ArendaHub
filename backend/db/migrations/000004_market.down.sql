DROP INDEX listings_fts;
DROP TRIGGER listing_changes ON listings;
DROP FUNCTION queue_listing();
DROP TABLE search_queue;
DROP TRIGGER rental_events ON rentals;
DROP TRIGGER message_events ON messages;
DROP TRIGGER review_events ON reviews;
DROP FUNCTION hub_record();
DROP TABLE hub_events,messages,club_entries,demo_payments,club_cards,favorites;
