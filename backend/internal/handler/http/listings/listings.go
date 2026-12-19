// Package listings contains the HTTP handlers for categories and listings.
package listings

import (
	"context"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/listing"
	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/middleware"
	listingssvc "ArendaHub/internal/service/listings"
)

type Handler struct {
	svc *listingssvc.Service
}

func New(svc *listingssvc.Service) *Handler {
	return &Handler{svc: svc}
}

type categoryResponse struct {
	ID   int    `json:"id"`
	Slug string `json:"slug"`
	Name string `json:"name"`
}

type ownerResponse struct {
	ID       uuid.UUID `json:"id"`
	FullName string    `json:"full_name"`
}

type response struct {
	Pin         string           `json:"pin"`
	Pickup      string           `json:"pickup"`
	Image       string           `json:"image,omitempty"`
	ID          uuid.UUID        `json:"id"`
	Owner       ownerResponse    `json:"owner"`
	Category    categoryResponse `json:"category"`
	Title       string           `json:"title"`
	Description string           `json:"description"`
	PricePerDay int              `json:"price_per_day"`
	Deposit     int              `json:"deposit"`
	City        string           `json:"city"`
	Status      string           `json:"status"`
	CreatedAt   time.Time        `json:"created_at"`
	UpdatedAt   time.Time        `json:"updated_at"`
}

type itemsResponse[T any] struct {
	Items []T `json:"items"`
}

type pageResponse struct {
	Items  []response `json:"items"`
	Total  int        `json:"total"`
	Limit  int        `json:"limit"`
	Offset int        `json:"offset"`
}

type createRequest struct {
	Pin         string `json:"pin"`
	Pickup      string `json:"pickup"`
	CategoryID  int    `json:"category_id"`
	Title       string `json:"title"`
	Description string `json:"description"`
	PricePerDay int    `json:"price_per_day"`
	Deposit     int    `json:"deposit"`
	City        string `json:"city"`
}

type updateRequest struct {
	Pin         *string `json:"pin"`
	Pickup      *string `json:"pickup"`
	CategoryID  *int    `json:"category_id"`
	Title       *string `json:"title"`
	Description *string `json:"description"`
	PricePerDay *int    `json:"price_per_day"`
	Deposit     *int    `json:"deposit"`
	City        *string `json:"city"`
}

func toResponse(l listing.Listing) response {
	return response{
		Pin:    l.Pin,
		Pickup: l.Pickup, Image: l.Image,
		ID:          l.ID,
		Owner:       ownerResponse{ID: l.OwnerID, FullName: l.OwnerName},
		Category:    categoryResponse{ID: l.Category.ID, Slug: l.Category.Slug, Name: l.Category.Name},
		Title:       l.Title,
		Description: l.Description,
		PricePerDay: l.PricePerDay,
		Deposit:     l.Deposit,
		City:        l.City,
		Status:      string(l.Status),
		CreatedAt:   l.CreatedAt,
		UpdatedAt:   l.UpdatedAt,
	}
}

func toResponses(ls []listing.Listing) []response {
	out := make([]response, 0, len(ls))
	for _, l := range ls {
		out = append(out, toResponse(l))
	}
	return out
}

func (h *Handler) Categories(w http.ResponseWriter, r *http.Request) {
	cats, err := h.svc.Categories(r.Context())
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	out := make([]categoryResponse, 0, len(cats))
	for _, c := range cats {
		out = append(out, categoryResponse{ID: c.ID, Slug: c.Slug, Name: c.Name})
	}
	httpx.WriteJSON(w, http.StatusOK, itemsResponse[categoryResponse]{Items: out})
}

func (h *Handler) Search(w http.ResponseWriter, r *http.Request) {
	f, err := parseSearch(r.URL.Query())
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	page, err := h.svc.Search(r.Context(), f)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, pageResponse{
		Items: toResponses(page.Items), Total: page.Total, Limit: page.Limit, Offset: page.Offset,
	})
}

func (h *Handler) Get(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	l, err := h.svc.Get(r.Context(), id)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toResponse(l))
}

type CoverStore interface {
	SaveCover(context.Context, []byte) (string, error)
	DiscardCover(string)
}

func (h *Handler) CreateWithPhotos(store CoverStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) { h.create(w, r, store) }
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) { h.create(w, r, nil) }

func (h *Handler) create(w http.ResponseWriter, r *http.Request, store CoverStore) {
	uid, ok := currentUser(w, r)
	if !ok {
		return
	}
	var req createRequest
	var photo []byte
	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/form-data") {
		r.Body = http.MaxBytesReader(w, r.Body, 6<<20)
		if err := r.ParseMultipartForm(6 << 20); err != nil {
			http.Error(w, "invalid multipart", 400)
			return
		}
		defer r.MultipartForm.RemoveAll()
		file, _, err := r.FormFile("photo")
		if err != nil {
			http.Error(w, "missing photo", 400)
			return
		}
		defer file.Close()
		photo, err = io.ReadAll(io.LimitReader(file, (5<<20)+1))
		mime := http.DetectContentType(photo)
		if err != nil || len(photo) > 5<<20 || (mime != "image/jpeg" && mime != "image/png" && mime != "image/webp") {
			http.Error(w, "invalid photo", 422)
			return
		}
		r.Body = io.NopCloser(strings.NewReader(r.PostForm.Get("listing")))
	}
	if err := httpx.DecodeJSON(w, r, &req); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	var key string
	if photo != nil {
		if store == nil {
			http.Error(w, "storage unavailable", 503)
			return
		}
		var err error
		key, err = store.SaveCover(r.Context(), photo)
		if err != nil {
			http.Error(w, "storage unavailable", 503)
			return
		}
	}
	l, err := h.svc.CreateWithCover(r.Context(), uid, listing.Fields{
		Pin:         req.Pin,
		Pickup:      req.Pickup,
		CategoryID:  req.CategoryID,
		Title:       req.Title,
		Description: req.Description,
		PricePerDay: req.PricePerDay,
		Deposit:     req.Deposit,
		City:        req.City,
	}, key)
	if err != nil {
		if key != "" {
			store.DiscardCover(key)
		}
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, toResponse(l))
}

func (h *Handler) Update(w http.ResponseWriter, r *http.Request) {
	uid, ok := currentUser(w, r)
	if !ok {
		return
	}
	id, err := parseID(r)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	var req updateRequest
	if err := httpx.DecodeJSON(w, r, &req); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	l, err := h.svc.Update(r.Context(), uid, id, listingssvc.UpdateInput{
		Pin:         req.Pin,
		Pickup:      req.Pickup,
		CategoryID:  req.CategoryID,
		Title:       req.Title,
		Description: req.Description,
		PricePerDay: req.PricePerDay,
		Deposit:     req.Deposit,
		City:        req.City,
	})
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toResponse(l))
}

func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	uid, ok := currentUser(w, r)
	if !ok {
		return
	}
	id, err := parseID(r)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	if err := h.svc.Delete(r.Context(), uid, id); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) ListMine(w http.ResponseWriter, r *http.Request) {
	uid, ok := currentUser(w, r)
	if !ok {
		return
	}
	items, err := h.svc.ListMine(r.Context(), uid)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, itemsResponse[response]{Items: toResponses(items)})
}

func currentUser(w http.ResponseWriter, r *http.Request) (uuid.UUID, bool) {
	id, ok := middleware.UserID(r.Context())
	if !ok {
		httpx.WriteError(w, r, domain.ErrUnauthorized)
	}
	return id, ok
}

func parseID(r *http.Request) (uuid.UUID, error) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		return uuid.Nil, &domain.ValidationError{Fields: map[string]string{"id": "must be a valid UUID"}}
	}
	return id, nil
}

// parseSearch reads q, category (id), city, min_price, max_price, limit, offset.
func parseSearch(q url.Values) (listing.Filter, error) {
	fields := map[string]string{}
	f := listing.Filter{
		Query:      q.Get("q"),
		City:       q.Get("city"),
		CategoryID: intParam(q, "category", fields),
		MinPrice:   intParam(q, "min_price", fields),
		MaxPrice:   intParam(q, "max_price", fields),
		Limit:      intParam(q, "limit", fields),
		Offset:     intParam(q, "offset", fields),
	}
	if len(fields) > 0 {
		return listing.Filter{}, &domain.ValidationError{Fields: fields}
	}
	return f, nil
}

func intParam(q url.Values, key string, fields map[string]string) int {
	v := q.Get(key)
	if v == "" {
		return 0
	}
	n, err := strconv.Atoi(v)
	if err != nil || n < 0 || n > 1_000_000_000 {
		fields[key] = "must be a non-negative integer"
		return 0
	}
	return n
}
