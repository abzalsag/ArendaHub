BEGIN;

DROP TABLE notifications;
DROP TABLE reviews;
DROP TABLE rentals;
DROP TABLE listing_images;

DROP FUNCTION enforce_completed_rental_review();
DROP FUNCTION enforce_rental_update();
DROP FUNCTION set_rental_updated_at();

ALTER TABLE listings DROP CONSTRAINT listings_id_owner_key;

-- btree_gist may also be used by other migrations or schemas.
COMMIT;