// Package auth contains the HTTP handlers for registration and login.
package auth

import (
	"net/http"

	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/handler/http/users"
	authsvc "ArendaHub/internal/service/auth"
)

type Handler struct {
	svc *authsvc.Service
}

func New(svc *authsvc.Service) *Handler {
	return &Handler{svc: svc}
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

type response struct {
	Token string         `json:"token"`
	User  users.Response `json:"user"`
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
	httpx.WriteJSON(w, http.StatusCreated, response{Token: res.Token, User: users.ToResponse(res.User)})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := httpx.DecodeJSON(w, r, &req); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	res, err := h.svc.Login(r.Context(), authsvc.LoginInput{Email: req.Email, Password: req.Password})
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, response{Token: res.Token, User: users.ToResponse(res.User)})
}
