// Package auth contains the HTTP handlers for registration and login.
package auth

import (
	"ArendaHub/internal/domain"
	"errors"
	"net/http"

	"ArendaHub/internal/handler/http/httpx"

	authsvc "ArendaHub/internal/service/auth"
)

type Handler struct {
	svc      *authsvc.Service
	sessions *authsvc.Sessions
}

func New(svc *authsvc.Service, sessions *authsvc.Sessions) *Handler {
	return &Handler{svc: svc, sessions: sessions}
}

type registerRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	FullName string `json:"full_name"`
	Phone    string `json:"phone"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if err := httpx.DecodeJSON(w, r, &req); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	res, err := h.svc.Register(r.Context(), authsvc.RegisterInput{
		Email: req.Email, Password: req.Password, FullName: req.FullName, Phone: req.Phone,
	})
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	h.start(w, r, res, "register", 201)
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := httpx.DecodeJSON(w, r, &req); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	res, err := h.svc.Login(r.Context(), authsvc.LoginInput{Email: req.Email, Password: req.Password})
	if errors.Is(err, domain.ErrUnauthorized) {
		_, _ = h.sessions.DB.Exec(r.Context(), "insert into security_audit(event) values('login_failed')")
	}
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	h.start(w, r, res, "login", 200)
}
