package postgres

import (
	"context"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ArendaHub/db/sqlc"
	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/listing"
)

type ListingRepository struct {
	pool *pgxpool.Pool
	q    *sqlc.Queries
}

func NewListingRepository(db *pgxpool.Pool) *ListingRepository {
	return &ListingRepository{pool: db, q: sqlc.New(db)}
}

func (r *ListingRepository) ListCategories(ctx context.Context) ([]listing.Category, error) {
	rows, err := r.q.ListCategories(ctx)
	if err != nil {
		return nil, mapError(err)
	}
	out := make([]listing.Category, 0, len(rows))
	for _, c := range rows {
		out = append(out, listing.Category{ID: int(c.ID), Slug: c.Slug, Name: c.Name})
	}
	return out, nil
}

func (r *ListingRepository) GetCategory(ctx context.Context, id int) (listing.Category, error) {
	c, err := r.q.GetCategory(ctx, int16(id))
	if err != nil {
		return listing.Category{}, mapError(err)
	}
	return listing.Category{ID: int(c.ID), Slug: c.Slug, Name: c.Name}, nil
}

func (r *ListingRepository) Create(ctx context.Context, n listing.NewListing) (listing.Listing, error) {
	var result listing.Listing
	err := pgx.BeginTxFunc(ctx, r.pool, pgx.TxOptions{}, func(tx pgx.Tx) error {
		repo := ListingRepository{q: r.q.WithTx(tx)}
		row, err := repo.q.CreateListing(ctx, sqlc.CreateListingParams{
			OwnerID:     n.OwnerID,
			CategoryID:  int16(n.CategoryID),
			Title:       n.Title,
			Description: n.Description,
			PricePerDay: int32(n.PricePerDay),
			Deposit:     int32(n.Deposit),
			City:        n.City,
			Pin:         n.Pin,
			Pickup:      n.Pickup,
		})
		if err != nil {
			return mapError(err)
		}
		if n.CoverKey != "" {
			if _, err = tx.Exec(ctx, "insert into listing_images(listing_id,object_key,position) values($1,$2,0)", row.ID, n.CoverKey); err != nil {
				return mapError(err)
			}
		}
		result, err = repo.Get(ctx, row.ID)
		return err
	})
	if err != nil {
		return listing.Listing{}, err
	}
	return result, nil
}

func (r *ListingRepository) Get(ctx context.Context, id uuid.UUID) (listing.Listing, error) {
	row, err := r.q.GetListing(ctx, id)
	if err != nil {
		return listing.Listing{}, mapError(err)
	}
	return toListing(row.Listing, row.CategorySlug, row.CategoryName, row.OwnerName, row.Image), nil
}

func (r *ListingRepository) Search(ctx context.Context, f listing.Filter) ([]listing.Listing, int, error) {
	q, city := escapeLike(f.Query), escapeLike(f.City)

	// Both statements must see the same catalog during concurrent writes.
	var total int64
	var rows []sqlc.SearchListingsRow
	opts := pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}
	err := pgx.BeginTxFunc(ctx, r.pool, opts, func(tx pgx.Tx) error {
		queries := r.q.WithTx(tx)
		var err error
		total, err = queries.CountListings(ctx, sqlc.CountListingsParams{
			Q:          q,
			CategoryID: int16(f.CategoryID),
			City:       city,
			MinPrice:   int32(f.MinPrice),
			MaxPrice:   int32(f.MaxPrice),
		})
		if err != nil {
			return err
		}
		rows, err = queries.SearchListings(ctx, sqlc.SearchListingsParams{
			Q:          q,
			CategoryID: int16(f.CategoryID),
			City:       city,
			MinPrice:   int32(f.MinPrice),
			MaxPrice:   int32(f.MaxPrice),
			LimitN:     int32(f.Limit),
			OffsetN:    int32(f.Offset),
		})
		return err
	})
	if err != nil {
		return nil, 0, mapError(err)
	}

	out := make([]listing.Listing, 0, len(rows))
	for _, row := range rows {
		out = append(out, toListing(row.Listing, row.CategorySlug, row.CategoryName, row.OwnerName, row.Image))
	}
	return out, int(total), nil
}

func (r *ListingRepository) ListByOwner(ctx context.Context, ownerID uuid.UUID) ([]listing.Listing, error) {
	rows, err := r.q.ListListingsByOwner(ctx, ownerID)
	if err != nil {
		return nil, mapError(err)
	}
	out := make([]listing.Listing, 0, len(rows))
	for _, row := range rows {
		out = append(out, toListing(row.Listing, row.CategorySlug, row.CategoryName, row.OwnerName, row.Image))
	}
	return out, nil
}

func (r *ListingRepository) Update(ctx context.Context, id uuid.UUID, f listing.Fields) (listing.Listing, error) {
	var result listing.Listing
	err := pgx.BeginTxFunc(ctx, r.pool, pgx.TxOptions{}, func(tx pgx.Tx) error {
		repo := ListingRepository{q: r.q.WithTx(tx)}
		_, err := repo.q.UpdateListing(ctx, sqlc.UpdateListingParams{
			ID:          id,
			CategoryID:  int16(f.CategoryID),
			Title:       f.Title,
			Description: f.Description,
			PricePerDay: int32(f.PricePerDay),
			Deposit:     int32(f.Deposit),
			City:        f.City,
			Pin:         f.Pin,
			Pickup:      f.Pickup,
		})
		if err != nil {
			return mapError(err)
		}
		result, err = repo.Get(ctx, id)
		return err
	})
	if err != nil {
		return listing.Listing{}, err
	}
	return result, nil
}

func (r *ListingRepository) Archive(ctx context.Context, id uuid.UUID) error {
	n, err := r.q.ArchiveListing(ctx, id)
	if err != nil {
		return mapError(err)
	}
	if n == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func toListing(l sqlc.Listing, categorySlug, categoryName, ownerName, image string) listing.Listing {
	return listing.Listing{
		ID:          l.ID,
		OwnerID:     l.OwnerID,
		OwnerName:   ownerName,
		Category:    listing.Category{ID: int(l.CategoryID), Slug: categorySlug, Name: categoryName},
		Title:       l.Title,
		Description: l.Description,
		PricePerDay: int(l.PricePerDay),
		Deposit:     int(l.Deposit),
		City:        l.City,
		Pin:         l.Pin,
		Pickup:      l.Pickup, Image: image,
		Status:    listing.Status(l.Status),
		CreatedAt: l.CreatedAt,
		UpdatedAt: l.UpdatedAt,
	}
}

// escapeLike makes user input literal inside ILIKE patterns.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func escapeLike(s string) string { return likeEscaper.Replace(s) }
