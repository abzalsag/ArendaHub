// Package postgres implements persistence on top of pgx and the sqlc-generated queries.
package postgres

import (
	"context"
	"fmt"
	"github.com/prometheus/client_golang/prometheus"
	"os"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func NewPool(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("invalid database configuration")
	}
	if raw := os.Getenv("DB_MAX_CONNS"); raw != "" {
		n, e := strconv.ParseInt(raw, 10, 32)
		if e != nil || n < 1 || int32(n) < cfg.MinConns {
			return nil, fmt.Errorf("DB_MAX_CONNS must be positive and at least pool_min_conns")
		}
		cfg.MaxConns = int32(n)
	}
	if cfg.MaxConnLifetimeJitter == 0 {
		cfg.MaxConnLifetimeJitter = cfg.MaxConnLifetime / 10
	}
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("create pool: %w", err)
	}

	pingCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	if err := pool.Ping(pingCtx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping database: %w", err)
	}
	return pool, nil
}

// RegisterPoolMetrics belongs to the application bootstrap, not the pool constructor.
func RegisterPoolMetrics(reg prometheus.Registerer, p *pgxpool.Pool) {
	for name, read := range map[string]func(*pgxpool.Stat) int32{
		"in_use": (*pgxpool.Stat).AcquiredConns, "idle": (*pgxpool.Stat).IdleConns, "limit": (*pgxpool.Stat).MaxConns,
	} {
		reg.MustRegister(prometheus.NewGaugeFunc(prometheus.GaugeOpts{Name: "arenda_db_connections_" + name, Help: "PostgreSQL connections per API instance: " + name}, func() float64 { return float64(read(p.Stat())) }))
	}
	reg.MustRegister(prometheus.NewCounterFunc(prometheus.CounterOpts{Name: "arenda_db_pool_waits_total", Help: "Successful acquisitions that had to wait for a connection."}, func() float64 { return float64(p.Stat().EmptyAcquireCount()) }))
}
