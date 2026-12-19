package auth

import (
	"ArendaHub/internal/domain"
	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/handler/http/users"
	"ArendaHub/internal/middleware"
	svc "ArendaHub/internal/service/auth"
	"encoding/json"
	"github.com/google/uuid"
	"net/http"
	"os"
	"strings"
)

func (h *Handler) Routes(m *http.ServeMux, auth func(http.Handler) http.Handler) {
	m.HandleFunc("POST /api/v1/auth/refresh", h.refresh)
	m.HandleFunc("POST /api/v1/auth/forgot", h.requestCode)
	m.HandleFunc("POST /api/v1/auth/reset", h.finishCode)
	for route, handler := range map[string]http.HandlerFunc{
		"GET /api/v1/auth/sessions":         h.list,
		"DELETE /api/v1/auth/sessions/{id}": h.logout,
		"POST /api/v1/auth/logout":          h.logout,
		"POST /api/v1/auth/logout-all":      h.logout,
		"POST /api/v1/auth/verify-request":  h.requestCode,
		"POST /api/v1/auth/verify":          h.finishCode,
		"GET /api/v1/admin/audit":           h.list,
		"GET /api/v1/moderation/summary":    h.list,
	} {
		m.Handle(route, auth(handler))
	}
}
func cookie(w http.ResponseWriter, r *http.Request, p svc.Pair) {
	c := &http.Cookie{Name: "ah_refresh_" + p.ID.String(), Path: "/api/v1/auth", HttpOnly: true, SameSite: http.SameSiteStrictMode, Secure: r.TLS != nil || os.Getenv("HUB_SECURE_COOKIES") == "1", Expires: p.Expires, Value: p.Refresh}
	if p.Refresh == "" {
		c.MaxAge = -1
	}
	http.SetCookie(w, c)
}
func (h *Handler) start(w http.ResponseWriter, r *http.Request, res svc.Result, event string, status int) {
	p, e := h.sessions.Open(r.Context(), res, event)
	if e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	cookie(w, r, p)
	httpx.WriteJSON(w, status, map[string]any{"session": p.ID, "token": p.Access, "user": users.ToResponse(res.User)})
}
func (h *Handler) refresh(w http.ResponseWriter, r *http.Request) {
	var v struct {
		Session uuid.UUID `json:"session"`
	}
	if r.Header.Get("X-Arenda-Refresh") != "1" || httpx.DecodeJSON(w, r, &v) != nil {
		httpx.WriteError(w, r, domain.ErrUnauthorized)
		return
	}
	c, e := r.Cookie("ah_refresh_" + v.Session.String())
	if e != nil {
		httpx.WriteError(w, r, domain.ErrUnauthorized)
		return
	}
	p, e := h.sessions.Rotate(r.Context(), v.Session, c.Value)
	if e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	cookie(w, r, p)
	httpx.WriteJSON(w, 200, map[string]any{"token": p.Access, "session": p.ID})
}
func bearer(r *http.Request) []byte {
	return svc.Digest(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
}
func (h *Handler) logout(w http.ResponseWriter, r *http.Request) {
	u, _ := middleware.UserID(r.Context())
	var target uuid.UUID
	if v := r.PathValue("id"); v != "" {
		var err error
		target, err = uuid.Parse(v)
		if err != nil || target == uuid.Nil {
			http.NotFound(w, r)
			return
		}
	}
	all := r.Pattern == "POST /api/v1/auth/logout-all"
	rows, e := h.sessions.DB.Query(r.Context(), `with closed as(update auth_sessions set revoked_at=now() where user_id=$1 and revoked_at is null and ($2 or case when $3::uuid='00000000-0000-0000-0000-000000000000' then access_digest=$4 else id=$3 end) returning id),
 logged as(insert into security_audit(actor,event) select $1,'logout' where exists(select from closed))
 select id from closed`, u, all, target, bearer(r))
	if e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	defer rows.Close()
	for rows.Next() {
		var id uuid.UUID
		if e = rows.Scan(&id); e != nil {
			httpx.WriteError(w, r, e)
			return
		}
		cookie(w, r, svc.Pair{ID: id})
	}
	if e = rows.Err(); e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	httpx.WriteJSON(w, 200, map[string]bool{"ok": true})
}
func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	u, _ := middleware.UserID(r.Context())
	var role string
	var verified bool
	db := h.sessions.DB
	if e := db.QueryRow(r.Context(), "select account_role,verified_at is not null from users where id=$1", u).Scan(&role, &verified); e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	var result json.RawMessage
	sql := `select coalesce(json_agg(x),'[]') from (select id,created_at,refreshed_at,expires_at,access_digest=$2 as current_session from auth_sessions where user_id=$1 and revoked_at is null and expires_at>now() order by created_at desc) x`
	args := []any{u, bearer(r)}
	switch r.Pattern {
	case "GET /api/v1/admin/audit":
		if role != "admin" || !verified {
			http.Error(w, "Forbidden", 403)
			return
		}
		sql = "select coalesce(json_agg(x),'[]') from (select actor,event,created_at from security_audit order by id desc limit 100) x"
		args = nil
	case "GET /api/v1/moderation/summary":
		if !verified || (role != "moderator" && role != "admin") {
			http.Error(w, "Forbidden", 403)
			return
		}
		sql = "select json_build_object('listings',count(*),'archived',count(*) filter(where status='archived')) from listings"
		args = nil
	}
	if e := db.QueryRow(r.Context(), sql, args...).Scan(&result); e != nil {
		httpx.WriteError(w, r, e)
		return
	}
	httpx.WriteJSON(w, 200, map[string]any{"items": result, "role": role, "verified": verified})
}
