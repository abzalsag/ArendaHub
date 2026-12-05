BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL CHECK (email <> '' AND email = btrim(email)),
    password_hash text NOT NULL CHECK (password_hash <> ''),
    full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 1 AND 100),
    phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 32),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deactivated')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    name text NOT NULL CHECK (btrim(name) <> ''),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE listings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    title text NOT NULL CHECK (btrim(title) <> ''),
    description text NOT NULL,
    daily_rate_kzt bigint NOT NULL CHECK (daily_rate_kzt > 0),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'inactive')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, owner_id)
);
CREATE INDEX listings_owner_created_idx ON listings (owner_id, created_at DESC, id DESC);
CREATE INDEX listings_category_idx ON listings (category_id);
CREATE INDEX listings_active_category_feed_idx
    ON listings (category_id, created_at DESC, id DESC) WHERE status = 'active';

CREATE TABLE listing_images (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    object_key text NOT NULL UNIQUE CHECK (btrim(object_key) <> ''),
    position integer NOT NULL CHECK (position >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (listing_id, position)
);

CREATE TABLE rentals (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    renter_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    agreed_total_kzt bigint NOT NULL CHECK (agreed_total_kzt > 0),
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'completed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT rentals_listing_owner_fk FOREIGN KEY (listing_id, owner_id)
        REFERENCES listings(id, owner_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT rentals_distinct_participants CHECK (owner_id <> renter_id),
    CONSTRAINT rentals_valid_period CHECK (
        isfinite(starts_at) AND isfinite(ends_at) AND starts_at < ends_at
    ),
    CONSTRAINT rentals_no_overlap EXCLUDE USING gist (
        listing_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    ) WHERE (status IN ('confirmed', 'completed'))
);
CREATE INDEX rentals_listing_owner_idx ON rentals (listing_id, owner_id);
CREATE INDEX rentals_owner_created_idx ON rentals (owner_id, created_at DESC, id DESC);
CREATE INDEX rentals_renter_created_idx ON rentals (renter_id, created_at DESC, id DESC);

CREATE TABLE reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    rental_id uuid NOT NULL REFERENCES rentals(id) ON DELETE RESTRICT,
    author_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    recipient_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
    body text,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (rental_id, author_id),
    CHECK (author_id <> recipient_id)
);
CREATE INDEX reviews_author_idx ON reviews (author_id);
CREATE INDEX reviews_recipient_created_idx ON reviews (recipient_id, created_at DESC, id DESC);

CREATE TABLE notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    rental_id uuid REFERENCES rentals(id) ON DELETE RESTRICT,
    kind text NOT NULL CHECK (btrim(kind) <> ''),
    payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_rental_idx ON notifications (rental_id) WHERE rental_id IS NOT NULL;
CREATE INDEX notifications_inbox_idx ON notifications (recipient_id, created_at DESC, id DESC);
CREATE INDEX notifications_unread_idx
    ON notifications (recipient_id, created_at DESC, id DESC) WHERE read_at IS NULL;

CREATE FUNCTION enforce_rental_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF ROW(NEW.listing_id, NEW.owner_id, NEW.renter_id, NEW.starts_at, NEW.ends_at, NEW.agreed_total_kzt)
       IS DISTINCT FROM
       ROW(OLD.listing_id, OLD.owner_id, OLD.renter_id, OLD.starts_at, OLD.ends_at, OLD.agreed_total_kzt) THEN
        RAISE EXCEPTION 'Rental participants, period, and agreed price are fixed'
            USING ERRCODE = '23514', CONSTRAINT = 'rentals_fixed_terms';
    END IF;
    IF NEW.status <> OLD.status AND NOT (
        (OLD.status = 'pending' AND NEW.status IN ('confirmed', 'rejected', 'cancelled')) OR
        (OLD.status = 'confirmed' AND NEW.status IN ('completed', 'cancelled'))
    ) THEN
        RAISE EXCEPTION 'Invalid rental status transition'
            USING ERRCODE = '23514', CONSTRAINT = 'rentals_status_transition';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER rentals_enforce_update
BEFORE UPDATE ON rentals FOR EACH ROW EXECUTE FUNCTION enforce_rental_update();

CREATE FUNCTION enforce_completed_rental_review() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    booking rentals%ROWTYPE;
BEGIN
    SELECT * INTO booking FROM rentals WHERE id = NEW.rental_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Rental does not exist' USING ERRCODE = '23503';
    END IF;
    IF booking.status <> 'completed' OR NOT (
        (NEW.author_id = booking.owner_id AND NEW.recipient_id = booking.renter_id) OR
        (NEW.author_id = booking.renter_id AND NEW.recipient_id = booking.owner_id)
    ) THEN
        RAISE EXCEPTION 'Reviews require a completed rental and its two participants'
            USING ERRCODE = '23514', CONSTRAINT = 'reviews_completed_rental_participants';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER reviews_enforce_participants
BEFORE INSERT OR UPDATE OF rental_id, author_id, recipient_id ON reviews
FOR EACH ROW EXECUTE FUNCTION enforce_completed_rental_review();

CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := statement_timestamp();
    RETURN NEW;
END;
$$;

CREATE TRIGGER users_set_updated_at
BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER categories_set_updated_at
BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER listings_set_updated_at
BEFORE UPDATE ON listings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER rentals_set_updated_at
BEFORE UPDATE ON rentals FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
