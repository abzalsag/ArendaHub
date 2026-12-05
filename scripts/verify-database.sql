\set ON_ERROR_STOP on
BEGIN;

DO $$
DECLARE
    owner uuid;
    renter uuid;
    outsider uuid;
    category smallint;
    item uuid;
    first_booking uuid;
    next_booking uuid;
    constraint_name text;
BEGIN
    INSERT INTO users (email, password_hash, full_name, phone) VALUES ('owner-' || gen_random_uuid() || '@example.invalid', 'fixture', 'Owner', '') RETURNING id INTO owner;
    INSERT INTO users (email, password_hash, full_name, phone) VALUES ('renter-' || gen_random_uuid() || '@example.invalid', 'fixture', 'Renter', '') RETURNING id INTO renter;
    INSERT INTO users (email, password_hash, full_name, phone) VALUES ('other-' || gen_random_uuid() || '@example.invalid', 'fixture', 'Other', '') RETURNING id INTO outsider;
    INSERT INTO categories (slug, name) VALUES ('verify-' || gen_random_uuid(), 'Verification') RETURNING id INTO category;
    INSERT INTO listings (owner_id, category_id, title, description, price_per_day)
    VALUES (owner, category, 'Tripod', '', 1000) RETURNING id INTO item;

    INSERT INTO rentals (listing_id, owner_id, renter_id, starts_at, ends_at, agreed_total_kzt)
    VALUES (item, owner, renter, '2030-01-01 00:00Z', '2030-01-02 00:00Z', 1000)
    RETURNING id INTO first_booking;
    INSERT INTO rentals (listing_id, owner_id, renter_id, starts_at, ends_at, agreed_total_kzt)
    VALUES (item, owner, renter, '2030-01-01 12:00Z', '2030-01-02 12:00Z', 1000)
    RETURNING id INTO next_booking;
    UPDATE rentals SET status = 'confirmed' WHERE id = first_booking;
    BEGIN
        UPDATE rentals SET status = 'confirmed' WHERE id = next_booking;
        RAISE EXCEPTION 'Overlapping confirmation unexpectedly succeeded';
    EXCEPTION WHEN exclusion_violation THEN NULL;
    END;

    INSERT INTO rentals (listing_id, owner_id, renter_id, starts_at, ends_at, agreed_total_kzt, status)
    VALUES (item, owner, renter, '2030-01-02 00:00Z', '2030-01-03 00:00Z', 1000, 'confirmed');

    BEGIN
        INSERT INTO rentals (listing_id, owner_id, renter_id, starts_at, ends_at, agreed_total_kzt)
        VALUES (item, owner, owner, '2030-01-03 00:00Z', '2030-01-04 00:00Z', 1000);
        RAISE EXCEPTION 'Self-rental unexpectedly succeeded';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS constraint_name = CONSTRAINT_NAME;
        IF constraint_name <> 'rentals_distinct_participants' THEN RAISE; END IF;
    END;

    BEGIN
        INSERT INTO reviews (rental_id, author_id, recipient_id, rating)
        VALUES (first_booking, renter, owner, 5);
        RAISE EXCEPTION 'Review before completion unexpectedly succeeded';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    UPDATE rentals SET status = 'completed' WHERE id = first_booking;
    INSERT INTO reviews (rental_id, author_id, recipient_id, rating)
    VALUES (first_booking, renter, owner, 5), (first_booking, owner, renter, 4);
    BEGIN
        INSERT INTO reviews (rental_id, author_id, recipient_id, rating)
        VALUES (first_booking, outsider, owner, 5);
        RAISE EXCEPTION 'Outsider review unexpectedly succeeded';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO reviews (rental_id, author_id, recipient_id, rating)
        VALUES (first_booking, renter, owner, 5);
        RAISE EXCEPTION 'Duplicate review unexpectedly succeeded';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;

    UPDATE listings SET price_per_day = 2000, status = 'archived' WHERE id = item;
    IF (SELECT agreed_total_kzt FROM rentals WHERE id = first_booking) <> 1000 THEN
        RAISE EXCEPTION 'Changing a listing changed the rental price';
    END IF;
    BEGIN
        UPDATE rentals SET agreed_total_kzt = 2000 WHERE id = first_booking;
        RAISE EXCEPTION 'Direct update of historical price unexpectedly succeeded';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        DELETE FROM listings WHERE id = item;
        RAISE EXCEPTION 'Deleting a listing with rental history unexpectedly succeeded';
    EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN
        GET STACKED DIAGNOSTICS constraint_name = CONSTRAINT_NAME;
        IF constraint_name <> 'rentals_listing_owner_fk' THEN RAISE; END IF;
    END;
END;
$$;

ROLLBACK;
\echo Database constraint checks passed
