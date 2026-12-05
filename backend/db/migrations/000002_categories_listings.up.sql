CREATE TABLE categories (
    id   SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL
);

INSERT INTO categories (slug, name) VALUES
    ('books', 'Books'),
    ('electronics', 'Electronics'),
    ('sports', 'Sports'),
    ('tools', 'Tools'),
    ('kitchen', 'Kitchen'),
    ('clothing', 'Clothing'),
    ('transport', 'Transport'),
    ('other', 'Other');

CREATE TABLE listings (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id      UUID NOT NULL REFERENCES users(id),
    category_id   SMALLINT NOT NULL REFERENCES categories(id),
    title         TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    price_per_day INTEGER NOT NULL CHECK (price_per_day > 0),
    deposit       INTEGER NOT NULL DEFAULT 0 CHECK (deposit >= 0),
    city          TEXT NOT NULL DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX listings_owner_idx ON listings (owner_id);
CREATE INDEX listings_search_idx ON listings (status, category_id, created_at DESC);
