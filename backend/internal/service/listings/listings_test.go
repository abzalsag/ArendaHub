package listings

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"

	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/listing"
)

// fakeStore is an in-memory Store.
type fakeStore struct {
	cats       map[int]listing.Category
	items      map[uuid.UUID]listing.Listing
	lastFilter listing.Filter
}

func newFakeStore() *fakeStore {
	return &fakeStore{
		cats:  map[int]listing.Category{1: {ID: 1, Slug: "books", Name: "Books"}},
		items: map[uuid.UUID]listing.Listing{},
	}
}

func (f *fakeStore) ListCategories(context.Context) ([]listing.Category, error) {
	out := make([]listing.Category, 0, len(f.cats))
	for _, c := range f.cats {
		out = append(out, c)
	}
	return out, nil
}

func (f *fakeStore) GetCategory(_ context.Context, id int) (listing.Category, error) {
	c, ok := f.cats[id]
	if !ok {
		return listing.Category{}, domain.ErrNotFound
	}
	return c, nil
}

func (f *fakeStore) Create(_ context.Context, n listing.NewListing) (listing.Listing, error) {
	l := listing.Listing{
		ID: uuid.New(), OwnerID: n.OwnerID, Category: f.cats[n.CategoryID],
		Title: n.Title, Description: n.Description, PricePerDay: n.PricePerDay,
		Deposit: n.Deposit, City: n.City, Status: listing.StatusActive,
	}
	f.items[l.ID] = l
	return l, nil
}

func (f *fakeStore) Get(_ context.Context, id uuid.UUID) (listing.Listing, error) {
	l, ok := f.items[id]
	if !ok {
		return listing.Listing{}, domain.ErrNotFound
	}
	return l, nil
}

func (f *fakeStore) Search(_ context.Context, flt listing.Filter) ([]listing.Listing, int, error) {
	f.lastFilter = flt
	var out []listing.Listing
	for _, l := range f.items {
		if l.Status == listing.StatusActive {
			out = append(out, l)
		}
	}
	return out, len(out), nil
}

func (f *fakeStore) ListByOwner(_ context.Context, ownerID uuid.UUID) ([]listing.Listing, error) {
	var out []listing.Listing
	for _, l := range f.items {
		if l.OwnerID == ownerID {
			out = append(out, l)
		}
	}
	return out, nil
}

func (f *fakeStore) Update(_ context.Context, id uuid.UUID, fl listing.Fields) (listing.Listing, error) {
	l, ok := f.items[id]
	if !ok || l.Status != listing.StatusActive {
		return listing.Listing{}, domain.ErrNotFound
	}
	l.Category = f.cats[fl.CategoryID]
	l.Title, l.Description, l.City = fl.Title, fl.Description, fl.City
	l.PricePerDay, l.Deposit = fl.PricePerDay, fl.Deposit
	f.items[id] = l
	return l, nil
}

func (f *fakeStore) Archive(_ context.Context, id uuid.UUID) error {
	l, ok := f.items[id]
	if !ok || l.Status != listing.StatusActive {
		return domain.ErrNotFound
	}
	l.Status = listing.StatusArchived
	f.items[id] = l
	return nil
}

func validFields() listing.Fields {
	return listing.Fields{CategoryID: 1, Title: "Mountain bike", Description: "26 inch", PricePerDay: 2000, Deposit: 10000, City: "Almaty"}
}

func TestCreateValidation(t *testing.T) {
	tests := map[string]func(*listing.Fields){
		"title":         func(f *listing.Fields) { f.Title = "ab" },
		"price_per_day": func(f *listing.Fields) { f.PricePerDay = 0 },
		"category_id":   func(f *listing.Fields) { f.CategoryID = 999 }, // valid range, but unknown
	}
	for field, mutate := range tests {
		t.Run(field, func(t *testing.T) {
			f := validFields()
			mutate(&f)
			_, err := NewService(newFakeStore()).Create(context.Background(), uuid.New(), f)
			var ve *domain.ValidationError
			if !errors.As(err, &ve) {
				t.Fatalf("want ValidationError, got %v", err)
			}
			if _, ok := ve.Fields[field]; !ok {
				t.Errorf("no error reported for %q: %v", field, ve.Fields)
			}
		})
	}
}

func TestUpdateOnlyByOwner(t *testing.T) {
	svc, ctx := NewService(newFakeStore()), context.Background()
	owner := uuid.New()
	l, err := svc.Create(ctx, owner, validFields())
	if err != nil {
		t.Fatal(err)
	}

	newTitle := "Road bike"
	if _, err := svc.Update(ctx, uuid.New(), l.ID, UpdateInput{Title: &newTitle}); !errors.Is(err, domain.ErrForbidden) {
		t.Errorf("non-owner: want ErrForbidden, got %v", err)
	}

	updated, err := svc.Update(ctx, owner, l.ID, UpdateInput{Title: &newTitle})
	if err != nil {
		t.Fatalf("owner update: %v", err)
	}
	if updated.Title != "Road bike" || updated.PricePerDay != 2000 {
		t.Errorf("partial update wrong: %+v", updated)
	}
}

func TestDeleteArchivesAndHides(t *testing.T) {
	svc, ctx := NewService(newFakeStore()), context.Background()
	owner := uuid.New()
	l, _ := svc.Create(ctx, owner, validFields())

	if err := svc.Delete(ctx, uuid.New(), l.ID); !errors.Is(err, domain.ErrForbidden) {
		t.Errorf("non-owner delete: want ErrForbidden, got %v", err)
	}
	if err := svc.Delete(ctx, owner, l.ID); err != nil {
		t.Fatalf("owner delete: %v", err)
	}
	if _, err := svc.Get(ctx, l.ID); !errors.Is(err, domain.ErrNotFound) {
		t.Errorf("archived listing must look missing, got %v", err)
	}
}

func TestSearchLimitsAndRange(t *testing.T) {
	store := newFakeStore()
	svc, ctx := NewService(store), context.Background()

	if _, err := svc.Search(ctx, listing.Filter{}); err != nil || store.lastFilter.Limit != 20 {
		t.Errorf("default limit: err=%v limit=%d", err, store.lastFilter.Limit)
	}
	if _, err := svc.Search(ctx, listing.Filter{Limit: 1000}); err != nil || store.lastFilter.Limit != 50 {
		t.Errorf("max limit: err=%v limit=%d", err, store.lastFilter.Limit)
	}

	_, err := svc.Search(ctx, listing.Filter{MinPrice: 500, MaxPrice: 100})
	var ve *domain.ValidationError
	if !errors.As(err, &ve) {
		t.Errorf("min>max: want ValidationError, got %v", err)
	}
}
