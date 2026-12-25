package main

import (
	"ArendaHub/internal/hub"
	"context"
	"errors"
	"fmt"
	"github.com/prometheus/client_golang/prometheus"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"ArendaHub/internal/config"
	httpapi "ArendaHub/internal/handler/http"
	authhttp "ArendaHub/internal/handler/http/auth"
	listingshttp "ArendaHub/internal/handler/http/listings"
	usershttp "ArendaHub/internal/handler/http/users"
	"ArendaHub/internal/repository/postgres"
	authsvc "ArendaHub/internal/service/auth"
	listingssvc "ArendaHub/internal/service/listings"
	userssvc "ArendaHub/internal/service/users"
)

func main() {
	if err := run(); err != nil {
		slog.Error("fatal", "err", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("load config: %w", err)
	}

	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: cfg.LogLevel}))
	slog.SetDefault(logger)

	// ctx is cancelled on Ctrl+C or SIGTERM (docker stop).
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := postgres.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	postgres.RegisterPoolMetrics(prometheus.DefaultRegisterer, pool)

	// Dependency injection: wire everything by hand.
	userRepo := postgres.NewUserRepository(pool)
	listingRepo := postgres.NewListingRepository(pool)
	authService := authsvc.NewService(userRepo, cfg.JWTSecret, cfg.JWTTTL)
	sessions := &authsvc.Sessions{DB: pool, Service: authService}
	usersService := userssvc.NewService(userRepo)
	listingsService := listingssvc.NewService(listingRepo)

	srv := &http.Server{
		Addr: cfg.HTTPAddr,
		Handler: hub.Observe(httpapi.NewRouter(httpapi.Deps{
			Hub:      hub.New(ctx, pool, sessions),
			Auth:     authhttp.New(authService, sessions),
			Users:    usershttp.New(usersService),
			Listings: listingshttp.New(listingsService),
			Verifier: sessions,
			Logger:   logger,
			Ping:     pool.Ping,
		})),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		logger.Info("server started", "addr", cfg.HTTPAddr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
	}()

	select {
	case err := <-errCh:
		return fmt.Errorf("http server: %w", err)
	case <-ctx.Done():
		logger.Info("shutting down")
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("shutdown: %w", err)
	}
	logger.Info("server stopped")
	return nil
}
