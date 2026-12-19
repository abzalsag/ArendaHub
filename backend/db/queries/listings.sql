-- name: CreateListing :one
INSERT INTO listings (owner_id, category_id, title, description, price_per_day, deposit, city, pickup, pin)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
RETURNING *;

-- name: GetListing :one
SELECT sqlc.embed(listings),
       categories.slug AS category_slug,
       categories.name AS category_name,
       users.full_name AS owner_name,
       COALESCE((SELECT li.id::text FROM listing_images li WHERE li.listing_id = listings.id ORDER BY li.position LIMIT 1), '')::text AS image
FROM listings
JOIN categories ON categories.id = listings.category_id
JOIN users ON users.id = listings.owner_id
WHERE listings.id = $1;

-- name: SearchListings :many
SELECT sqlc.embed(listings),
       categories.slug AS category_slug,
       categories.name AS category_name,
       users.full_name AS owner_name,
       COALESCE((SELECT li.id::text FROM listing_images li WHERE li.listing_id = listings.id ORDER BY li.position LIMIT 1), '')::text AS image
FROM listings
JOIN categories ON categories.id = listings.category_id
JOIN users ON users.id = listings.owner_id
WHERE listings.status = 'active'
  AND (sqlc.arg('q')::text = ''
       OR listings.title ILIKE '%' || sqlc.arg('q')::text || '%'
       OR listings.description ILIKE '%' || sqlc.arg('q')::text || '%')
  AND (sqlc.arg('category_id')::smallint = 0 OR listings.category_id = sqlc.arg('category_id')::smallint)
  AND (sqlc.arg('city')::text = '' OR listings.city ILIKE sqlc.arg('city')::text)
  AND (sqlc.arg('min_price')::int = 0 OR listings.price_per_day >= sqlc.arg('min_price')::int)
  AND (sqlc.arg('max_price')::int = 0 OR listings.price_per_day <= sqlc.arg('max_price')::int)
ORDER BY listings.created_at DESC, listings.id
LIMIT sqlc.arg('limit_n')::int OFFSET sqlc.arg('offset_n')::int;

-- name: CountListings :one
SELECT count(*) FROM listings
WHERE status = 'active'
  AND (sqlc.arg('q')::text = ''
       OR title ILIKE '%' || sqlc.arg('q')::text || '%'
       OR description ILIKE '%' || sqlc.arg('q')::text || '%')
  AND (sqlc.arg('category_id')::smallint = 0 OR category_id = sqlc.arg('category_id')::smallint)
  AND (sqlc.arg('city')::text = '' OR city ILIKE sqlc.arg('city')::text)
  AND (sqlc.arg('min_price')::int = 0 OR price_per_day >= sqlc.arg('min_price')::int)
  AND (sqlc.arg('max_price')::int = 0 OR price_per_day <= sqlc.arg('max_price')::int);

-- name: ListListingsByOwner :many
SELECT sqlc.embed(listings),
       categories.slug AS category_slug,
       categories.name AS category_name,
       users.full_name AS owner_name,
       COALESCE((SELECT li.id::text FROM listing_images li WHERE li.listing_id = listings.id ORDER BY li.position LIMIT 1), '')::text AS image
FROM listings
JOIN categories ON categories.id = listings.category_id
JOIN users ON users.id = listings.owner_id
WHERE listings.owner_id = $1
ORDER BY listings.created_at DESC, listings.id
LIMIT 200;

-- name: UpdateListing :one
UPDATE listings
SET category_id = $2, title = $3, description = $4,
    price_per_day = $5, deposit = $6, city = $7, pickup = $8, pin = $9, updated_at = now()
WHERE id = $1 AND status = 'active'
RETURNING *;

-- name: ArchiveListing :execrows
UPDATE listings SET status = 'archived', updated_at = now()
WHERE id = $1 AND status = 'active';
