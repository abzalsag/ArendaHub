CREATE TABLE favorites (
 user_id uuid REFERENCES users ON DELETE CASCADE,
 listing_id uuid REFERENCES listings ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,listing_id)
);
CREATE TABLE club_cards (
 user_id uuid PRIMARY KEY REFERENCES users,
 number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 balance bigint NOT NULL DEFAULT 0 CHECK(balance>=0)
);
CREATE TABLE demo_payments (
 rental_id uuid PRIMARY KEY REFERENCES rentals,
 method text NOT NULL CHECK(method IN ('Kaspi','Halyk','Forte')),
 amount bigint NOT NULL CHECK(amount>=0),
 points bigint NOT NULL CHECK(points>=0),
 paid_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE club_entries (
 rental_id uuid REFERENCES rentals,
 user_id uuid REFERENCES club_cards,
 kind text CHECK(kind IN ('earned','spent')),
 points bigint NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(rental_id,kind)
);
CREATE TABLE messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 listing_id uuid NOT NULL REFERENCES listings ON DELETE CASCADE,
 sender uuid NOT NULL REFERENCES users,
 recipient uuid NOT NULL REFERENCES users,
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz,
 CHECK(sender<>recipient)
);
CREATE INDEX messages_inbox ON messages(recipient,created_at DESC);
CREATE INDEX messages_sent ON messages(sender,created_at DESC);
CREATE TABLE hub_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 entity uuid NOT NULL, kind text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 sent_at timestamptz
);
CREATE INDEX hub_unsent ON hub_events(id) WHERE sent_at IS NULL;
CREATE FUNCTION hub_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO hub_events(entity,kind) VALUES (NEW.id,CASE WHEN TG_TABLE_NAME='rentals' THEN 'rental.'||(to_jsonb(NEW)->>'status') ELSE TG_TABLE_NAME||'.created' END);
 RETURN NEW;
END $$;
CREATE TRIGGER rental_events AFTER INSERT OR UPDATE OF status ON rentals FOR EACH ROW EXECUTE FUNCTION hub_record();
CREATE TRIGGER message_events AFTER INSERT ON messages FOR EACH ROW EXECUTE FUNCTION hub_record();
CREATE TRIGGER review_events AFTER INSERT ON reviews FOR EACH ROW EXECUTE FUNCTION hub_record();
CREATE TABLE search_queue(listing_id uuid PRIMARY KEY, changed timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE FUNCTION queue_listing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO search_queue(listing_id) VALUES (COALESCE(NEW.id,OLD.id)) ON CONFLICT(listing_id) DO UPDATE SET changed=clock_timestamp();
 RETURN NULL;
END $$;
CREATE TRIGGER listing_changes AFTER INSERT OR UPDATE OR DELETE ON listings FOR EACH ROW EXECUTE FUNCTION queue_listing();
INSERT INTO search_queue(listing_id) SELECT id FROM listings;
CREATE INDEX listings_fts ON listings USING gin(to_tsvector('simple',title||' '||description));
