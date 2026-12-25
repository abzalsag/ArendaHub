// Package httpapi assembles the HTTP routes and the middleware chain.
package httpapi

import (
	"ArendaHub/internal/hub"
	"context"
	"log/slog"
	"net/http"

	authhttp "ArendaHub/internal/handler/http/auth"
	"ArendaHub/internal/handler/http/httpx"
	listingshttp "ArendaHub/internal/handler/http/listings"
	usershttp "ArendaHub/internal/handler/http/users"
	"ArendaHub/internal/middleware"
)

type Deps struct {
	Hub      *hub.Hub
	Auth     *authhttp.Handler
	Users    *usershttp.Handler
	Listings *listingshttp.Handler
	Verifier middleware.TokenVerifier
	Logger   *slog.Logger
	Ping     func(ctx context.Context) error // database health check
}

func NewRouter(d Deps) http.Handler {
	mux := http.NewServeMux()
	authn := middleware.Authenticate(d.Verifier)
	d.Auth.Routes(mux, authn)
	if d.Hub != nil {
		d.Hub.Register(mux, authn)
	}

	mux.HandleFunc("GET /healthz", health(d.Ping))

	mux.HandleFunc("POST /api/v1/auth/register", d.Auth.Register)
	mux.HandleFunc("POST /api/v1/auth/login", d.Auth.Login)

	mux.Handle("GET /api/v1/users/me", authn(http.HandlerFunc(d.Users.Me)))
	mux.Handle("PATCH /api/v1/users/me", authn(http.HandlerFunc(d.Users.UpdateMe)))
	mux.Handle("GET /api/v1/users/me/listings", authn(http.HandlerFunc(d.Listings.ListMine)))
	mux.HandleFunc("GET /api/v1/users/{id}", d.Users.GetByID)

	mux.HandleFunc("GET /api/v1/categories", d.Listings.Categories)
	mux.HandleFunc("GET /api/v1/listings", d.Listings.Search)
	mux.HandleFunc("GET /api/v1/listings/{id}", d.Listings.Get)
	mux.Handle("POST /api/v1/listings", authn(d.Hub.CatalogWrite(d.Listings.CreateWithPhotos(d.Hub))))
	mux.Handle("PATCH /api/v1/listings/{id}", authn(d.Hub.CatalogWrite(d.Listings.Update)))
	mux.Handle("DELETE /api/v1/listings/{id}", authn(d.Hub.CatalogWrite(d.Listings.Delete)))

	return middleware.Chain(d.Hub.Protect(mux),
		middleware.RequestLogger(d.Logger),
		middleware.Recover(d.Logger),
	)
}

func health(ping func(context.Context) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := ping(r.Context()); err != nil {
			slog.ErrorContext(r.Context(), "health check failed", "err", err)
			httpx.WriteJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "unavailable"})
			return
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	}
}
