package postgres

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"ArendaHub/db/sqlc"
	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/user"
)

const pgUniqueViolation = "23505"

type UserRepository struct {
	q *sqlc.Queries
}

// NewUserRepository accepts a *pgxpool.Pool, a pgx.Conn or a pgx.Tx.
func NewUserRepository(db sqlc.DBTX) *UserRepository {
	return &UserRepository{q: sqlc.New(db)}
}

func (r *UserRepository) Create(ctx context.Context, n user.NewUser) (user.User, error) {
	row, err := r.q.CreateUser(ctx, sqlc.CreateUserParams{
		Email:        n.Email,
		PasswordHash: n.PasswordHash,
		FullName:     n.FullName,
		Phone:        n.Phone,
	})
	if err != nil {
		return user.User{}, mapError(err)
	}
	return toUser(row), nil
}

func (r *UserRepository) GetByID(ctx context.Context, id uuid.UUID) (user.User, error) {
	row, err := r.q.GetUserByID(ctx, id)
	if err != nil {
		return user.User{}, mapError(err)
	}
	return toUser(row), nil
}

func (r *UserRepository) GetByEmail(ctx context.Context, email string) (user.User, error) {
	row, err := r.q.GetUserByEmail(ctx, email)
	if err != nil {
		return user.User{}, mapError(err)
	}
	return toUser(row), nil
}

func (r *UserRepository) UpdateProfile(ctx context.Context, id uuid.UUID, fullName, phone string) (user.User, error) {
	row, err := r.q.UpdateUserProfile(ctx, sqlc.UpdateUserProfileParams{
		ID:       id,
		FullName: fullName,
		Phone:    phone,
	})
	if err != nil {
		return user.User{}, mapError(err)
	}
	return toUser(row), nil
}

func toUser(u sqlc.User) user.User {
	return user.User{
		ID:           u.ID,
		Email:        u.Email,
		PasswordHash: u.PasswordHash,
		FullName:     u.FullName,
		Phone:        u.Phone,
		CreatedAt:    u.CreatedAt,
		UpdatedAt:    u.UpdatedAt,
	}
}

// mapError translates driver errors into domain errors.
func mapError(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.ErrNotFound
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == pgUniqueViolation {
		return domain.ErrConflict
	}
	return err
}
