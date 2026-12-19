package postgres

import (
	"ArendaHub/internal/domain/listing"
	"context"
	"github.com/google/uuid"
	"os"
	"testing"
	"time"
)

// Requires a disposable database with migrations applied.
func TestCatalogSingleConnection(t *testing.T) {
	dsn := os.Getenv("HUB_TEST_DATABASE")
	if dsn == "" {
		t.Skip("HUB_TEST_DATABASE not set")
	}
	t.Setenv("DB_MAX_CONNS", "1")
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	pool, err := NewPool(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	if pool.Stat().MaxConns() != 1 {
		t.Fatal("pool cap not applied")
	}
	owner := uuid.New()
	_, err = pool.Exec(ctx, "insert into users(id,email,password_hash,full_name) values($1,$2,'!','Test')", owner, owner.String()+"@test.invalid")
	if err != nil {
		t.Fatal(err)
	}
	repo := NewListingRepository(pool)
	f := listing.Fields{CategoryID: 1, Title: owner.String(), PricePerDay: 200}
	item, err := repo.Create(ctx, listing.NewListing{OwnerID: owner, Fields: f})
	if err != nil {
		t.Fatal(err)
	}
	f.PricePerDay = 300
	item, err = repo.Update(ctx, item.ID, f)
	if err != nil || item.PricePerDay != 300 {
		t.Fatal(item, err)
	}
	items, n, err := repo.Search(ctx, listing.Filter{Query: f.Title, Limit: 20})
	if err != nil || n != 1 || len(items) != 1 || items[0].ID != item.ID {
		t.Fatal(items, n, err)
	}
	if err = repo.Archive(ctx, item.ID); err != nil {
		t.Fatal(err)
	}
	items, n, err = repo.Search(ctx, listing.Filter{Query: f.Title, Limit: 20})
	if err != nil || n != 0 || len(items) != 0 {
		t.Fatal(items, n, err)
	}
}
