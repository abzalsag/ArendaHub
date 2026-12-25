package hub

import (
	"ArendaHub/internal/middleware"
	"github.com/google/uuid"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCatalogGuards(t *testing.T) {
	h := &Hub{}
	m := http.NewServeMux()
	h.Register(m, middleware.Authenticate(testVerifier{}))
	t.Setenv("HUB_ADMIN_IDS", uuid.NewString())
	for target, want := range map[string]int{"catalog?sort=invalid": 400, "catalog?offset=-1": 400, "catalog?max=abc": 400, "admin/overview": 403} {
		r := httptest.NewRequest("GET", "/api/v1/"+target, nil)
		r.Header.Set("Authorization", "Bearer "+uuid.NewString())
		w := httptest.NewRecorder()
		m.ServeHTTP(w, r)
		if w.Code != want {
			t.Errorf("%s: got %d", target, w.Code)
		}
	}
}
