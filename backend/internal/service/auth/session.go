package auth

import (
	"ArendaHub/internal/domain"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"time"
)

type Sessions struct {
	DB      *pgxpool.Pool
	Service *Service
}
type Pair struct {
	ID              uuid.UUID
	Access, Refresh string
	Expires         time.Time
}

func Digest(value string) []byte { h := sha256.Sum256([]byte(value)); return h[:] }
func Secret() string             { var buf [32]byte; rand.Read(buf[:]); return hex.EncodeToString(buf[:]) }
func (s *Sessions) ParseToken(token string) (uuid.UUID, error) {
	id, err := s.Service.ParseToken(token)
	if err != nil {
		return uuid.Nil, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	var ok bool
	err = s.DB.QueryRow(ctx, "select exists(select 1 from auth_sessions where user_id=$1 and access_digest=$2 and revoked_at is null and expires_at>now())", id, Digest(token)).Scan(&ok)
	if err != nil || !ok {
		return uuid.Nil, domain.ErrUnauthorized
	}
	return id, nil
}
func (s *Sessions) Open(ctx context.Context, r Result, event string) (Pair, error) {
	p := Pair{Access: r.Token, Refresh: Secret()}
	// Serialize sign-in against password changes and global revocation.
	err := s.DB.QueryRow(ctx, `with account as (select id from users where id=$1 and password_hash=$2 for update),
 audit as (insert into security_audit(actor,event) select id,$5 from account)
 insert into auth_sessions(user_id,access_digest,refresh_digest) select id,$3,$4 from account returning id,expires_at`, r.User.ID, r.User.PasswordHash, Digest(p.Access), Digest(p.Refresh), event).Scan(&p.ID, &p.Expires)
	if errors.Is(err, pgx.ErrNoRows) {
		err = domain.ErrUnauthorized
	}
	return p, err
}
func (s *Sessions) Rotate(ctx context.Context, id uuid.UUID, secret string) (Pair, error) {
	var uid uuid.UUID
	p := Pair{ID: id, Refresh: Secret()}
	tx, e := s.DB.Begin(ctx)
	if e != nil {
		return p, e
	}
	defer tx.Rollback(ctx)
	e = tx.QueryRow(ctx, "select user_id,expires_at from auth_sessions where id=$1 and refresh_digest=$2 and expires_at>now() and revoked_at is null for update", id, Digest(secret)).Scan(&uid, &p.Expires)
	if errors.Is(e, pgx.ErrNoRows) {
		return p, domain.ErrUnauthorized
	}
	if e != nil {
		return p, e
	}
	p.Access, e = s.Service.issueToken(uid)
	if e != nil {
		return p, e
	}
	_, e = tx.Exec(ctx, "update auth_sessions set access_digest=$2,refresh_digest=$3,refreshed_at=now() where id=$1", id, Digest(p.Access), Digest(p.Refresh))
	if e != nil {
		return p, e
	}
	return p, tx.Commit(ctx)
}
