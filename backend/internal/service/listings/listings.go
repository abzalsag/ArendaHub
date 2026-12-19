// Package listings implements categories and rental listings.
package listings

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"

	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/listing"
)

const (
	defaultLimit = 20
	maxLimit     = 50
)

// Store is the part of persistence that this service needs.
type Store interface {
	ListCategories(ctx context.Context) ([]listing.Category, error)
	GetCategory(ctx context.Context, id int) (listing.Category, error)
	Create(ctx context.Context, n listing.NewListing) (listing.Listing, error)
	Get(ctx context.Context, id uuid.UUID) (listing.Listing, error)
	Search(ctx context.Context, f listing.Filter) ([]listing.Listing, int, error)
	ListByOwner(ctx context.Context, ownerID uuid.UUID) ([]listing.Listing, error)
	Update(ctx context.Context, id uuid.UUID, f listing.Fields) (listing.Listing, error)
	Archive(ctx context.Context, id uuid.UUID) error
}

type Service struct {
	store Store
}

func NewService(store Store) *Service {
	return &Service{store: store}
}

// UpdateInput uses pointers so PATCH can tell "not sent" from "empty".
type UpdateInput struct {
	Pin         *string
	Pickup      *string
	CategoryID  *int
	Title       *string
	Description *string
	PricePerDay *int
	Deposit     *int
	City        *string
}

func (s *Service) Categories(ctx context.Context) ([]listing.Category, error) {
	cats, err := s.store.ListCategories(ctx)
	if err != nil {
		return nil, fmt.Errorf("list categories: %w", err)
	}
	return cats, nil
}

func (s *Service) Create(ctx context.Context, ownerID uuid.UUID, f listing.Fields) (listing.Listing, error) {
	return s.CreateWithCover(ctx, ownerID, f, "")
}

func (s *Service) CreateWithCover(ctx context.Context, ownerID uuid.UUID, f listing.Fields, key string) (listing.Listing, error) {
	f = f.Normalized()
	if err := s.validate(ctx, f); err != nil {
		return listing.Listing{}, err
	}
	l, err := s.store.Create(ctx, listing.NewListing{OwnerID: ownerID, Fields: f, CoverKey: key})
	if err != nil {
		return listing.Listing{}, fmt.Errorf("create listing: %w", err)
	}
	return l, nil
}

// Get returns an active listing; archived ones look like they do not exist.
func (s *Service) Get(ctx context.Context, id uuid.UUID) (listing.Listing, error) {
	l, err := s.store.Get(ctx, id)
	if err != nil {
		return listing.Listing{}, fmt.Errorf("get listing: %w", err)
	}
	if l.Status != listing.StatusActive {
		return listing.Listing{}, fmt.Errorf("get listing: %w", domain.ErrNotFound)
	}
	return l, nil
}

func (s *Service) Search(ctx context.Context, f listing.Filter) (listing.Page, error) {
	f.Query = strings.TrimSpace(f.Query)
	f.City = strings.TrimSpace(f.City)

	fields := map[string]string{}
	if f.CategoryID > listing.MaxCategoryID {
		fields["category"] = "must be a valid category id"
	}
	if f.MinPrice > listing.MaxPrice {
		fields["min_price"] = "must be at most 10000000"
	}
	if f.MaxPrice > listing.MaxPrice {
		fields["max_price"] = "must be at most 10000000"
	}
	if f.MinPrice > 0 && f.MaxPrice > 0 && f.MinPrice > f.MaxPrice {
		fields["min_price"] = "must not exceed max_price"
	}
	if f.Offset > listing.MaxOffset {
		fields["offset"] = "must be at most 1000000"
	}
	if len(fields) > 0 {
		return listing.Page{}, &domain.ValidationError{Fields: fields}
	}

	if f.Limit <= 0 {
		f.Limit = defaultLimit
	}
	if f.Limit > maxLimit {
		f.Limit = maxLimit
	}

	items, total, err := s.store.Search(ctx, f)
	if err != nil {
		return listing.Page{}, fmt.Errorf("search listings: %w", err)
	}
	return listing.Page{Items: items, Total: total, Limit: f.Limit, Offset: f.Offset}, nil
}

func (s *Service) ListMine(ctx context.Context, ownerID uuid.UUID) ([]listing.Listing, error) {
	items, err := s.store.ListByOwner(ctx, ownerID)
	if err != nil {
		return nil, fmt.Errorf("list own listings: %w", err)
	}
	return items, nil
}

func (s *Service) Update(ctx context.Context, userID, id uuid.UUID, in UpdateInput) (listing.Listing, error) {
	cur, err := s.store.Get(ctx, id)
	if err != nil {
		return listing.Listing{}, fmt.Errorf("get listing: %w", err)
	}
	if cur.OwnerID != userID {
		return listing.Listing{}, domain.ErrForbidden
	}

	f := listing.Fields{
		CategoryID:  cur.Category.ID,
		Title:       cur.Title,
		Description: cur.Description,
		PricePerDay: cur.PricePerDay,
		Deposit:     cur.Deposit,
		City:        cur.City,
		Pin:         cur.Pin,
		Pickup:      cur.Pickup,
	}
	if in.CategoryID != nil {
		f.CategoryID = *in.CategoryID
	}
	if in.Title != nil {
		f.Title = *in.Title
	}
	if in.Description != nil {
		f.Description = *in.Description
	}
	if in.PricePerDay != nil {
		f.PricePerDay = *in.PricePerDay
	}
	if in.Deposit != nil {
		f.Deposit = *in.Deposit
	}
	if in.Pin != nil {
		f.Pin = *in.Pin
	} else if in.City != nil && *in.City != cur.City || in.Pickup != nil && *in.Pickup != cur.Pickup {
		f.Pin = ""
	}
	if in.Pickup != nil {
		f.Pickup = *in.Pickup
	}
	if in.City != nil {
		f.City = *in.City
	}

	f = f.Normalized()
	if err := s.validate(ctx, f); err != nil {
		return listing.Listing{}, err
	}
	updated, err := s.store.Update(ctx, id, f)
	if err != nil {
		return listing.Listing{}, fmt.Errorf("update listing: %w", err)
	}
	return updated, nil
}

// Delete archives the listing (soft delete) so rental history stays intact.
func (s *Service) Delete(ctx context.Context, userID, id uuid.UUID) error {
	cur, err := s.store.Get(ctx, id)
	if err != nil {
		return fmt.Errorf("get listing: %w", err)
	}
	if cur.OwnerID != userID {
		return domain.ErrForbidden
	}
	if err := s.store.Archive(ctx, id); err != nil {
		return fmt.Errorf("archive listing: %w", err)
	}
	return nil
}

func (s *Service) validate(ctx context.Context, f listing.Fields) error {
	fields := f.Validate()
	if _, bad := fields["category_id"]; !bad {
		if _, err := s.store.GetCategory(ctx, f.CategoryID); err != nil {
			if !errors.Is(err, domain.ErrNotFound) {
				return fmt.Errorf("get category: %w", err)
			}
			fields["category_id"] = "does not exist"
		}
	}
	if len(fields) > 0 {
		return &domain.ValidationError{Fields: fields}
	}
	return nil
}
