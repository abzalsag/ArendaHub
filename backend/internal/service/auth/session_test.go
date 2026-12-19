package auth

import (
	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/user"
	"context"
	"errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"os"
	"testing"
	"time"
)

func TestSessionLifecycle(t *testing.T) {
	dsn := os.Getenv("HUB_TEST_DATABASE")
	if dsn == "" {
		t.Skip("requires disposable migrated database")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	db, e := pgxpool.New(ctx, dsn)
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	s := &Sessions{DB: db, Service: NewService(nil, Secret(), time.Hour)}
	u := user.User{ID: uuid.New(), PasswordHash: "!disabled"}
	if _, e = db.Exec(ctx, "insert into users(id,email,password_hash,full_name) values($1,$2,$3,'Test')", u.ID, u.ID.String()+"@example.invalid", u.PasswordHash); e != nil {
		t.Fatal(e)
	}
	access, e := s.Service.issueToken(u.ID)
	if e != nil {
		t.Fatal(e)
	}
	p, e := s.Open(ctx, Result{User: u, Token: access}, "login")
	if e != nil {
		t.Fatal(e)
	}
	if id, e := s.ParseToken(p.Access); e != nil || id != u.ID {
		t.Fatal("session lookup", e)
	}
	next, e := s.Rotate(ctx, p.ID, p.Refresh)
	if e != nil {
		t.Fatal(e)
	}
	if _, e = s.Rotate(ctx, p.ID, p.Refresh); !errors.Is(e, domain.ErrUnauthorized) {
		t.Fatal("refresh must be single-use")
	}
	if _, e = s.ParseToken(p.Access); !errors.Is(e, domain.ErrUnauthorized) {
		t.Fatal("old access token still active")
	}
	if _, e = db.Exec(ctx, "update auth_sessions set revoked_at=now() where id=$1", p.ID); e != nil {
		t.Fatal(e)
	}
	if _, e = s.ParseToken(next.Access); !errors.Is(e, domain.ErrUnauthorized) {
		t.Fatal("revocation not enforced")
	}
}
