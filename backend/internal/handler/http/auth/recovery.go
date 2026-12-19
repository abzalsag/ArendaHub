package auth

import (
	"ArendaHub/internal/domain"
	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/middleware"
	svc "ArendaHub/internal/service/auth"
	"context"
	"errors"
	"fmt"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
	"net"
	"net/http"
	"net/smtp"
	"os"
	"strings"
	"time"
)

// Local development sink only. Never relay recovery codes to an arbitrary host.
func deliver(address, code, purpose string) error {
	conn, e := net.DialTimeout("tcp", "127.0.0.1:11025", 2*time.Second)
	if e != nil {
		return e
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(4 * time.Second))
	c, e := smtp.NewClient(conn, "localhost")
	if e != nil {
		return e
	}
	defer c.Close()
	if e = c.Mail("security@arenda.invalid"); e != nil {
		return e
	}
	if e = c.Rcpt(address); e != nil {
		return e
	}
	msg, e := c.Data()
	if e != nil {
		return e
	}
	_, e = fmt.Fprintf(msg, "From: security@arenda.invalid\r\nTo: %s\r\nSubject: Arenda Hub / %s\r\n\r\n%s\r\n\r\nValid for 15 minutes. Do not share this code.", address, purpose, code)
	if e != nil {
		return e
	}
	return msg.Close()
}
func (h *Handler) requestCode(w http.ResponseWriter, r *http.Request) {
	if os.Getenv("HUB_MAILPIT") != "1" {
		http.Error(w, "Local mail disabled", 503)
		return
	}
	uid, verifiedSession := middleware.UserID(r.Context())
	purpose := "reset"
	var input struct {
		Email string `json:"email"`
	}
	if verifiedSession {
		purpose = "verify"
	} else if e := httpx.DecodeJSON(w, r, &input); e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	email := strings.TrimSpace(strings.ToLower(input.Email))
	if len(email) > 254 {
		http.Error(w, "Invalid email", 400)
		return
	}
	// Keep account lookup and local delivery off the public response path.
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()
		code := svc.Secret()
		var address string
		err := h.sessions.DB.QueryRow(ctx, `with candidate as (
 select id,email from users where (case when $1 then id=$2 else email=$3 end) and password_hash like '$2%' for update),
 inserted as (insert into auth_challenges(user_id,purpose,digest) select id,$4,$5 from candidate
 on conflict(user_id,purpose) do update set digest=excluded.digest,expires_at=excluded.expires_at
 where auth_challenges.expires_at < now()+interval '14 minutes' returning user_id)
 select email from candidate join inserted on id=user_id`, verifiedSession, uid, email, purpose, svc.Digest(code)).Scan(&address)
		if err == nil && deliver(address, code, purpose) != nil {
			h.sessions.DB.Exec(ctx, "delete from auth_challenges where digest=$1", svc.Digest(code))
		}
	}()
	httpx.WriteJSON(w, 202, map[string]bool{"accepted": true})
}
func (h *Handler) finishCode(w http.ResponseWriter, r *http.Request) {
	if os.Getenv("HUB_MAILPIT") != "1" {
		http.Error(w, "Local mail disabled", 503)
		return
	}
	var v struct {
		Code     string `json:"code"`
		Password string `json:"password"`
	}
	if e := httpx.DecodeJSON(w, r, &v); e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	uid, verify := middleware.UserID(r.Context())
	purpose := "reset"
	if verify {
		purpose = "verify"
	}
	if len(v.Code) != 64 || (!verify && (len(v.Password) < 8 || len(v.Password) > 72)) {
		http.Error(w, "Invalid code or password", 400)
		return
	}
	ctx := r.Context()
	tx, e := h.sessions.DB.Begin(ctx)
	if e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	defer tx.Rollback(ctx)
	var id uuid.UUID
	e = tx.QueryRow(ctx, `select u.id from users u join auth_challenges c on c.user_id=u.id where c.digest=$1 and c.purpose=$2 and c.expires_at>now() and (not $3 or u.id=$4) for update of u`, svc.Digest(v.Code), purpose, verify, uid).Scan(&id)
	if errors.Is(e, pgx.ErrNoRows) {
		http.Error(w, "Invalid code", 400)
		return
	}
	if e == nil {
		e = tx.QueryRow(ctx, "delete from auth_challenges where user_id=$1 and digest=$2 and expires_at>now() returning user_id", id, svc.Digest(v.Code)).Scan(&id)
	}
	if e == nil && verify {
		_, e = tx.Exec(ctx, "update users set verified_at=now() where id=$1", id)
	}
	if e == nil && !verify {
		var hash []byte
		hash, e = bcrypt.GenerateFromPassword([]byte(v.Password), 12)
		if e == nil {
			_, e = tx.Exec(ctx, "update users set password_hash=$2 where id=$1", id, string(hash))
		}
		if e == nil {
			_, e = tx.Exec(ctx, "update auth_sessions set revoked_at=now() where user_id=$1 and revoked_at is null", id)
		}
	}
	if e == nil {
		_, e = tx.Exec(ctx, "insert into security_audit(actor,event) values($1,$2)", id, purpose)
	}
	if e == nil {
		e = tx.Commit(ctx)
	}
	if errors.Is(e, pgx.ErrNoRows) {
		e = domain.ErrUnauthorized
	}
	if e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	httpx.WriteJSON(w, 200, map[string]bool{"ok": true})
}
