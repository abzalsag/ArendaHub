// Package listing holds the listing and category entities and their business rules.
package listing

import (
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

const (
	MaxPrice      = 10_000_000 // tenge, for price_per_day and deposit
	MaxCategoryID = 32767      // SMALLINT in the database
	MaxOffset     = 1_000_000
)

type Status string

const (
	StatusActive   Status = "active"
	StatusArchived Status = "archived"
)

type Category struct {
	ID   int
	Slug string
	Name string
}

type Listing struct {
	ID          uuid.UUID
	OwnerID     uuid.UUID
	OwnerName   string
	Category    Category
	Title       string
	Description string
	PricePerDay int
	Deposit     int
	City        string
	Status      Status
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// Fields are the editable fields of a listing.
type Fields struct {
	CategoryID  int
	Title       string
	Description string
	PricePerDay int
	Deposit     int
	City        string
}

type NewListing struct {
	OwnerID uuid.UUID
	Fields
}

// Filter describes a public search. Zero values mean "no filter".
type Filter struct {
	Query      string
	CategoryID int
	City       string
	MinPrice   int
	MaxPrice   int
	Limit      int
	Offset     int
}

type Page struct {
	Items  []Listing
	Total  int
	Limit  int
	Offset int
}

func (f Fields) Normalized() Fields {
	f.Title = strings.TrimSpace(f.Title)
	f.Description = strings.TrimSpace(f.Description)
	f.City = strings.TrimSpace(f.City)
	return f
}

// Validate returns a message per invalid field (empty map if all is valid).
func (f Fields) Validate() map[string]string {
	fields := map[string]string{}
	if f.CategoryID < 1 || f.CategoryID > MaxCategoryID {
		fields["category_id"] = "must be a valid category id"
	}
	if n := utf8.RuneCountInString(f.Title); n < 3 || n > 120 {
		fields["title"] = "must be between 3 and 120 characters"
	}
	if utf8.RuneCountInString(f.Description) > 2000 {
		fields["description"] = "must be at most 2000 characters"
	}
	if f.PricePerDay < 1 || f.PricePerDay > MaxPrice {
		fields["price_per_day"] = "must be between 1 and 10000000"
	}
	if f.Deposit < 0 || f.Deposit > MaxPrice {
		fields["deposit"] = "must be between 0 and 10000000"
	}
	if utf8.RuneCountInString(f.City) > 100 {
		fields["city"] = "must be at most 100 characters"
	}
	return fields
}
