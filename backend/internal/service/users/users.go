// Package users implements profile reads and updates.
package users

import (
	"context"
	"fmt"
	"strings"

	"github.com/google/uuid"

	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/user"
)

// Store is the part of persistence that this service needs.
type Store interface {
	GetByID(ctx context.Context, id uuid.UUID) (user.User, error)
	UpdateProfile(ctx context.Context, id uuid.UUID, fullName, phone string) (user.User, error)
}

type Service struct {
	store Store
}

func NewService(store Store) *Service {
	return &Service{store: store}
}

// UpdateProfileInput uses pointers so PATCH can tell "not sent" from "empty".
type UpdateProfileInput struct {
	FullName *string
	Phone    *string
}

func (s *Service) GetByID(ctx context.Context, id uuid.UUID) (user.User, error) {
	u, err := s.store.GetByID(ctx, id)
	if err != nil {
		return user.User{}, fmt.Errorf("get user: %w", err)
	}
	return u, nil
}

func (s *Service) UpdateProfile(ctx context.Context, id uuid.UUID, in UpdateProfileInput) (user.User, error) {
	u, err := s.store.GetByID(ctx, id)
	if err != nil {
		return user.User{}, fmt.Errorf("get user: %w", err)
	}

	fullName, phone := u.FullName, u.Phone
	if in.FullName != nil {
		fullName = strings.TrimSpace(*in.FullName)
	}
	if in.Phone != nil {
		phone = strings.TrimSpace(*in.Phone)
	}

	fields := map[string]string{}
	user.ValidateProfile(fields, fullName, phone)
	if len(fields) > 0 {
		return user.User{}, &domain.ValidationError{Fields: fields}
	}

	updated, err := s.store.UpdateProfile(ctx, id, fullName, phone)
	if err != nil {
		return user.User{}, fmt.Errorf("update profile: %w", err)
	}
	return updated, nil
}
