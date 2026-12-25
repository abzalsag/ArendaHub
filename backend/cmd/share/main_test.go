package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

func TestScope(t *testing.T) {
	h := routes(fstest.MapFS{"index.html": {Data: []byte("site")}, "assets/app.js": {Data: []byte("app")}}, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) }))
	for path, status := range map[string]int{"/?account": 200, "/assets/app.js": 200, "/assets/": 404, "/healthz": 204, "/api/v1/listings": 204, "/api/v1/admin/overview": 404, "/api/jarvis": 404, "/metrics": 404, "/.env": 404, "/src/App.tsx": 404} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != status {
			t.Errorf("%s: %d", path, w.Code)
		}
	}
}
