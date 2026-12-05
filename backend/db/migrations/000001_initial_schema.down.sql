BEGIN;

DROP TABLE notifications;
DROP TABLE reviews;
DROP TABLE rentals;
DROP TABLE listing_images;
DROP TABLE listings;
DROP TABLE categories;
DROP TABLE users;

DROP FUNCTION enforce_completed_rental_review();
DROP FUNCTION enforce_rental_update();
DROP FUNCTION set_updated_at();

-- btree_gist can be shared by other schemas and extensions.
COMMIT;
