// Package auth implements registration, login and JWT handling.
package auth

import (
	"context"
	"errors"
	"fmt"
	"net/mail"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"

	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/user"
)

// UserStore is the part of persistence that auth needs.
type UserStore interface {
	Create(ctx context.Context, n user.NewUser) (user.User, error)
	GetByEmail(ctx context.Context, email string) (user.User, error)
}

// bcryptCost is a variable so tests can lower it.
var bcryptCost = 12

type Service struct {
	users  UserStore
	secret []byte
	ttl    time.Duration
}

func NewService(users UserStore, jwtSecret string, ttl time.Duration) *Service {
	return &Service{users: users, secret: []byte(jwtSecret), ttl: min(ttl, 15*time.Minute)}
}

type RegisterInput struct {
	Email    string
	Password string
	FullName string
	Phone    string
}

type LoginInput struct {
	Email    string
	Password string
}

type Result struct {
	User  user.User
	Token string
}

func (s *Service) Register(ctx context.Context, in RegisterInput) (Result, error) {
	in.Email = normalizeEmail(in.Email)
	in.FullName = strings.TrimSpace(in.FullName)
	in.Phone = strings.TrimSpace(in.Phone)

	fields := map[string]string{}
	if a, err := mail.ParseAddress(in.Email); err != nil || a.Address != in.Email || len(in.Email) > 254 {
		fields["email"] = "must be a valid email address"
	}
	if n := len(in.Password); n < 8 || n > 72 { // bcrypt ignores bytes after 72
		fields["password"] = "must be between 8 and 72 bytes"
	}
	user.ValidateProfile(fields, in.FullName, in.Phone)
	if len(fields) > 0 {
		return Result{}, &domain.ValidationError{Fields: fields}
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcryptCost)
	if err != nil {
		return Result{}, fmt.Errorf("hash password: %w", err)
	}

	u, err := s.users.Create(ctx, user.NewUser{
		Email:        in.Email,
		PasswordHash: string(hash),
		FullName:     in.FullName,
		Phone:        in.Phone,
	})
	if err != nil {
		return Result{}, fmt.Errorf("create user: %w", err)
	}

	token, err := s.issueToken(u.ID)
	if err != nil {
		return Result{}, err
	}
	return Result{User: u, Token: token}, nil
}

func (s *Service) Login(ctx context.Context, in LoginInput) (Result, error) {
	if len(in.Password) > 72 {
		return Result{}, domain.ErrUnauthorized
	}
	u, err := s.users.GetByEmail(ctx, normalizeEmail(in.Email))
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return Result{}, domain.ErrUnauthorized
		}
		return Result{}, fmt.Errorf("get user: %w", err)
	}
	if bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(in.Password)) != nil {
		return Result{}, domain.ErrUnauthorized
	}

	token, err := s.issueToken(u.ID)
	if err != nil {
		return Result{}, err
	}
	return Result{User: u, Token: token}, nil
}

// ParseToken validates a JWT and returns the user ID it was issued for.
func (s *Service) ParseToken(token string) (uuid.UUID, error) {
	claims := &jwt.RegisteredClaims{}
	_, err := jwt.ParseWithClaims(token, claims,
		func(*jwt.Token) (any, error) { return s.secret, nil },
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithExpirationRequired(), jwt.WithIssuer("arenda-api"), jwt.WithAudience("arenda-web"),
	)
	if err != nil {
		return uuid.Nil, domain.ErrUnauthorized
	}
	id, err := uuid.Parse(claims.Subject)
	if err != nil {
		return uuid.Nil, domain.ErrUnauthorized
	}
	return id, nil
}

func (s *Service) issueToken(userID uuid.UUID) (string, error) {
	now := time.Now()
	claims := jwt.RegisteredClaims{
		ID: uuid.NewString(), Issuer: "arenda-api", Audience: jwt.ClaimStrings{"arenda-web"}, Subject: userID.String(),
		IssuedAt:  jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(s.ttl)),
	}
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(s.secret)
	if err != nil {
		return "", fmt.Errorf("sign token: %w", err)
	}
	return token, nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}
