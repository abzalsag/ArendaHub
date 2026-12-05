// Package user holds the user entity and its business rules.
package user

import (
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

type User struct {
	ID           uuid.UUID
	Email        string
	PasswordHash string
	FullName     string
	Phone        string
	CreatedAt    time.Time
	UpdatedAt    time.Time
}

// NewUser is the data needed to create a user. The password is already hashed.
type NewUser struct {
	Email        string
	PasswordHash string
	FullName     string
	Phone        string
}

// ValidateProfile adds a message to fields for every invalid profile value.
func ValidateProfile(fields map[string]string, fullName, phone string) {
	if n := utf8.RuneCountInString(fullName); n < 1 || n > 100 {
		fields["full_name"] = "must be between 1 and 100 characters"
	}
	if utf8.RuneCountInString(phone) > 32 {
		fields["phone"] = "must be at most 32 characters"
	}
}
