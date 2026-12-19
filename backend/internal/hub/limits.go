package hub

import (
	"context"
	"crypto/sha256"
	"fmt"
	"github.com/redis/go-redis/v9"
	"net"
	"net/http"
	"strings"
	"time"
)

var increment = redis.NewScript(`
local hits=redis.call("INCR",KEYS[1])
if hits == 1 then redis.call("EXPIRE",KEYS[1],60) end
return hits`)

func (h *Hub) count(ctx context.Context, bucket string) (int, error) {
	if h.cache != nil {
		if n, e := increment.Run(ctx, h.cache, []string{bucket}).Int(); e == nil {
			return n, nil
		}
	}
	var n int
	e := h.db.QueryRow(ctx, `insert into auth_limits values($1,1,now()+interval '1 minute')
 on conflict(bucket) do update set hits=case when auth_limits.until_at<=now() then 1 else auth_limits.hits+1 end,
 until_at=case when auth_limits.until_at<=now() then excluded.until_at else auth_limits.until_at end returning hits`, bucket).Scan(&n)
	return n, e
}
func (h *Hub) Protect(next http.Handler) http.Handler {
	safe := http.NewCrossOriginProtection().Handler(next)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		if r.Header.Get("Authorization") != "" || strings.HasPrefix(r.URL.Path, "/api/v1/auth/") {
			w.Header().Set("Cache-Control", "no-store")
		}
		if h != nil && r.Method == "POST" {
			maxHits := 0
			switch r.URL.Path {
			case "/api/v1/auth/login":
				maxHits = 12
			case "/api/v1/auth/register", "/api/v1/auth/forgot", "/api/v1/auth/verify-request":
				maxHits = 5
			case "/api/v1/auth/reset", "/api/v1/auth/verify":
				maxHits = 10
			case "/api/v1/auth/refresh":
				maxHits = 60
			}
			if maxHits > 0 {
				ip, _, _ := net.SplitHostPort(r.RemoteAddr)
				ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
				defer cancel()
				n, e := h.count(ctx, fmt.Sprintf("ah:limit:%x", sha256.Sum256([]byte(ip+r.URL.Path))))
				if e != nil {
					http.Error(w, "Try later", 503)
					return
				}
				if n > maxHits {
					w.Header().Set("Retry-After", "60")
					http.Error(w, "Try later", 429)
					return
				}
				r.Body = http.MaxBytesReader(w, r.Body, 8192)
			}
		}
		safe.ServeHTTP(w, r)
	})
}
