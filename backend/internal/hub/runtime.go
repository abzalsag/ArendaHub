package hub

import (
	"ArendaHub/internal/middleware"
	"ArendaHub/internal/rpc"
	"context"
	"encoding/json"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
	"github.com/prometheus/client_golang/prometheus/promhttp"
	"github.com/redis/go-redis/v9"
	"google.golang.org/grpc"
	"log/slog"
	"net"
	"net/http"
	"os"
	"time"
)

func enabled(k string) bool { return os.Getenv(k) == "1" }
func env(k, d string) string {
	if s := os.Getenv(k); s != "" {
		return s
	}
	return d
}
func New(ctx context.Context, db *pgxpool.Pool, v middleware.TokenVerifier) *Hub {
	h := &Hub{db: db, verifier: v}
	if enabled("HUB_REDIS") {
		h.cache = redis.NewClient(&redis.Options{Addr: env("HUB_REDIS_ADDR", "127.0.0.1:"+env("REDIS_PORT", "6379")), Password: os.Getenv("REDIS_PASSWORD"), DialTimeout: 100 * time.Millisecond, ReadTimeout: 100 * time.Millisecond, WriteTimeout: 100 * time.Millisecond, MaxRetries: -1})
		go func() { <-ctx.Done(); h.cache.Close() }()
	}
	if enabled("HUB_MINIO") {
		h.bucket = env("S3_BUCKET", "arenda-listing-images")
		c, e := minio.New(env("HUB_MINIO_ADDR", "127.0.0.1:"+env("MINIO_API_PORT", "9000")), &minio.Options{Creds: credentials.NewStaticV4(os.Getenv("S3_ACCESS_KEY"), os.Getenv("S3_SECRET_KEY"), ""), Region: env("S3_REGION", "us-east-1")})
		if e != nil {
			slog.Warn("MinIO configuration", "err", e)
		} else {
			h.store = c
		}
	}
	if enabled("HUB_GRPC") {
		l, e := net.Listen("tcp", "127.0.0.1:9092")
		if e != nil {
			slog.Warn("gRPC", "err", e)
		} else {
			s := grpc.NewServer()
			rpc.RegisterRentalsServer(s, h)
			go s.Serve(l)
			go func() { <-ctx.Done(); s.Stop() }()
		}
	}
	if enabled("HUB_ELASTIC") {
		go repeat(ctx, "elastic", h.index)
	}
	if enabled("HUB_KAFKA") {
		go h.publish(ctx)
	}
	if enabled("HUB_CASSANDRA") {
		go repeat(ctx, "archive", archive)
	}
	return h
}
func repeat(ctx context.Context, name string, run func(context.Context) error) {
	for ctx.Err() == nil {
		delay := time.Second
		if e := run(ctx); e != nil {
			slog.Warn(name, "err", e)
			delay = 10 * time.Second
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(delay):
		}
	}
}

var duration = promauto.NewHistogramVec(prometheus.HistogramOpts{Name: "arenda_request_seconds", Help: "HTTP request latency by route"}, []string{"route"})

func Observe(next http.Handler) http.Handler {
	metrics := promhttp.Handler()
	var conn net.Conn
	if enabled("HUB_GRAYLOG") {
		conn, _ = net.Dial("udp", "127.0.0.1:12201")
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/metrics" {
			metrics.ServeHTTP(w, r)
			return
		}
		start := time.Now()
		next.ServeHTTP(w, r)
		elapsed := time.Since(start).Seconds()
		duration.WithLabelValues(r.Pattern).Observe(elapsed)
		if conn != nil {
			data, _ := json.Marshal(map[string]any{"version": "1.1", "host": "arenda-api", "short_message": "HTTP request", "_route": r.Pattern, "_duration": elapsed})
			conn.Write(data)
		}
	})
}
