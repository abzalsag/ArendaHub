// Package httpapi assembles the HTTP routes and the middleware chain.
package httpapi

import (
	"context"
	"log/slog"
	"net/http"

	authhttp "ArendaHub/internal/handler/http/auth"
	"ArendaHub/internal/handler/http/httpx"
	usershttp "ArendaHub/internal/handler/http/users"
	"ArendaHub/internal/middleware"
)

type Deps struct {
	Auth     *authhttp.Handler
	Users    *usershttp.Handler
	Verifier middleware.TokenVerifier
	Logger   *slog.Logger
	Ping     func(ctx context.Context) error // database health check
}

func NewRouter(d Deps) http.Handler {
	mux := http.NewServeMux()
	authn := middleware.Authenticate(d.Verifier)

	mux.HandleFunc("GET /healthz", health(d.Ping))

	mux.HandleFunc("POST /api/v1/auth/register", d.Auth.Register)
	mux.HandleFunc("POST /api/v1/auth/login", d.Auth.Login)

	mux.Handle("GET /api/v1/users/me", authn(http.HandlerFunc(d.Users.Me)))
	mux.Handle("PATCH /api/v1/users/me", authn(http.HandlerFunc(d.Users.UpdateMe)))
	mux.HandleFunc("GET /api/v1/users/{id}", d.Users.GetByID)

	return middleware.Chain(mux,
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
