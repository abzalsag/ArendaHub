-- name: ListCategories :many
SELECT * FROM categories ORDER BY id;

-- name: GetCategory :one
SELECT * FROM categories WHERE id = $1;
