// Package users contains the HTTP handlers for user profiles.
package users

import (
	"net/http"
	"time"

	"github.com/google/uuid"

	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/user"
	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/middleware"
	userssvc "ArendaHub/internal/service/users"
)

type Handler struct {
	svc *userssvc.Service
}

func New(svc *userssvc.Service) *Handler {
	return &Handler{svc: svc}
}

// Response is the private view, returned only to the user themselves.
type Response struct {
	ID        uuid.UUID `json:"id"`
	Email     string    `json:"email"`
	FullName  string    `json:"full_name"`
	Phone     string    `json:"phone"`
	CreatedAt time.Time `json:"created_at"`
}

// PublicResponse is what other users may see.
type PublicResponse struct {
	ID        uuid.UUID `json:"id"`
	FullName  string    `json:"full_name"`
	CreatedAt time.Time `json:"created_at"`
}

type updateRequest struct {
	FullName *string `json:"full_name"`
	Phone    *string `json:"phone"`
}

func ToResponse(u user.User) Response {
	return Response{ID: u.ID, Email: u.Email, FullName: u.FullName, Phone: u.Phone, CreatedAt: u.CreatedAt}
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	id, ok := middleware.UserID(r.Context())
	if !ok {
		httpx.WriteError(w, r, domain.ErrUnauthorized)
		return
	}
	u, err := h.svc.GetByID(r.Context(), id)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, ToResponse(u))
}

func (h *Handler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	id, ok := middleware.UserID(r.Context())
	if !ok {
		httpx.WriteError(w, r, domain.ErrUnauthorized)
		return
	}
	var req updateRequest
	if err := httpx.DecodeJSON(w, r, &req); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	u, err := h.svc.UpdateProfile(r.Context(), id, userssvc.UpdateProfileInput{FullName: req.FullName, Phone: req.Phone})
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, ToResponse(u))
}

func (h *Handler) GetByID(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		httpx.WriteError(w, r, &domain.ValidationError{Fields: map[string]string{"id": "must be a valid UUID"}})
		return
	}
	u, err := h.svc.GetByID(r.Context(), id)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, PublicResponse{ID: u.ID, FullName: u.FullName, CreatedAt: u.CreatedAt})
}
