package hub

import (
	"ArendaHub/internal/middleware"
	"ArendaHub/internal/rpc"
	"context"
	"encoding/json"
	"fmt"
	"github.com/coder/websocket"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/grpc/test/bufconn"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

type testVerifier struct{}

func (testVerifier) ParseToken(s string) (uuid.UUID, error) { return uuid.Parse(s) }
func TestPeriod(t *testing.T) {
	for _, p := range [][2]string{{"bad", "bad"}, {"2039-01-01", "2039-01-01"}, {"2038-01-01", "2040-01-01"}} {
		if _, _, e := period(p[0], p[1]); e == nil {
			t.Fatal(p)
		}
	}
}

// Only use a disposable database with migrations 1–4 applied.
func TestMarket(t *testing.T) {
	url := os.Getenv("HUB_TEST_DATABASE")
	if url == "" {
		t.Skip("requires disposable database")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db, e := pgxpool.New(ctx, url)
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	u, o, x, l := uuid.NewString(), uuid.NewString(), uuid.NewString(), uuid.NewString()
	for _, id := range []string{u, o, x} {
		if _, e = db.Exec(ctx, "insert into users(id,email,password_hash,full_name) values($1,$2,'!','Demo')", id, id+"@demo.invalid"); e != nil {
			t.Fatal(e)
		}
	}
	if _, e = db.Exec(ctx, "insert into listings(id,owner_id,title,category_id,price_per_day) values($1,$2,'Camera',1,1500)", l, o); e != nil {
		t.Fatal(e)
	}
	h := New(ctx, db, testVerifier{})
	m := http.NewServeMux()
	h.Register(m, middleware.Authenticate(testVerifier{}))
	call := func(user, path, body string, want int) string {
		parts := strings.SplitN(path, " ", 2)
		r := httptest.NewRequest(parts[0], "/api/v1/"+parts[1], strings.NewReader(body))
		r.Header.Set("Authorization", "Bearer "+user)
		w := httptest.NewRecorder()
		m.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s %d wanted %d %s", path, w.Code, want, w.Body.String())
		}
		return w.Body.String()
	}
	t.Setenv("HUB_ADMIN_IDS", o)
	call(u, "GET admin/overview", "", 403)
	call(o, "GET admin/overview", "", 200)
	if !strings.Contains(call(u, "GET catalog?q=Camera&sort=asc&max=1500", "", 200), l) {
		t.Fatal("missing catalog item")
	}
	if strings.Contains(call(u, "GET catalog?q=Camera&max=1499", "", 200), l) {
		t.Fatal("price filter")
	}
	call(u, "POST club", "", 200)
	call(u, "PUT favorites/"+l, "", 200)
	if !strings.Contains(call(u, "GET favorites", "", 200), l) {
		t.Fatal("favorite")
	}
	call(u, "GET search?q=Camera", "", 200)
	a := time.Now().Add(48 * time.Hour).UTC().Format("2006-01-02")
	b := time.Now().Add(96 * time.Hour).UTC().Format("2006-01-02")
	body := fmt.Sprintf(`{"listing_id":"%s","start_date":"%s","end_date":"%s"}`, l, a, b)
	book := func(user string) string {
		var v struct{ ID string }
		json.Unmarshal([]byte(call(user, "POST rentals", body, 200)), &v)
		return "rentals/" + v.ID
	}
	id := book(u)
	second := book(x)
	call(x, "PATCH "+id+"/confirm", "", 404)
	call(u, "PATCH "+id+"/confirm", "", 400)
	call(o, "PATCH "+id+"/confirm", "", 200)
	call(o, "PATCH "+second+"/confirm", "", 409)
	if !strings.Contains(call(x, "GET "+second, "", 200), `"status":"rejected"`) {
		t.Fatal("overlapping request not rejected")
	}
	if !strings.Contains(call(x, "GET notifications", "", 200), `"reason":"dates_busy"`) {
		t.Fatal("missing conflict notification")
	}
	listener := bufconn.Listen(1 << 20)
	serverRPC := grpc.NewServer()
	rpc.RegisterRentalsServer(serverRPC, h)
	go serverRPC.Serve(listener)
	defer serverRPC.Stop()
	client, e := grpc.NewClient("passthrough:///testing", grpc.WithTransportCredentials(insecure.NewCredentials()), grpc.WithContextDialer(func(ctx context.Context, _ string) (net.Conn, error) { return listener.DialContext(ctx) }))
	if e != nil {
		t.Fatal(e)
	}
	defer client.Close()
	quote, e := rpc.NewRentalsClient(client).Availability(ctx, &rpc.Period{ListingId: l, StartDate: a, EndDate: b})
	if e != nil || quote.Available || quote.TotalKzt != 3000 {
		t.Fatal(quote, e)
	}
	call(u, "PATCH "+id+"/receive", "", 409)
	call(o, "PATCH "+id+"/complete", "", 409)
	call(u, "POST "+id+"/pay", `{"method":"Kaspi","points":10}`, 409)
	results := make(chan int, 2)
	for range 2 {
		go func() {
			req := httptest.NewRequest("POST", "/api/v1/"+id+"/pay", strings.NewReader(`{"method":"Kaspi"}`))
			req.Header.Set("Authorization", "Bearer "+u)
			rec := httptest.NewRecorder()
			m.ServeHTTP(rec, req)
			results <- rec.Code
		}()
	}
	first, last := <-results, <-results
	if !(first == 200 && last == 409 || last == 200 && first == 409) {
		t.Fatal(first, last)
	}
	call(o, "PATCH "+id+"/complete", "", 409)
	call(o, "PATCH "+id+"/receive", "", 400)
	call(u, "PATCH "+id+"/receive", "", 200)
	call(u, "PATCH "+id+"/receive", "", 409)
	call(u, "PATCH "+id+"/cancel", "", 409)
	call(o, "PATCH "+id+"/cancel", "", 409)
	call(u, "PATCH "+id+"/complete", "", 400)
	if strings.Count(call(o, "GET notifications", "", 200), `"kind":"received"`) != 1 {
		t.Fatal("missing or duplicate pickup notice")
	}
	call(o, "PATCH "+id+"/complete", "", 200)
	if !strings.Contains(call(u, "GET notifications", "", 200), `"kind":"completed"`) {
		t.Fatal("missing return notice")
	}
	call(o, "PATCH "+id+"/complete", "", 409)
	call(u, "POST "+id+"/reviews", `{"rating":5,"body":"Great"}`, 200)
	if !strings.Contains(call(u, "GET club", "", 200), `"balance":30`) {
		t.Fatal("balance")
	}
	for _, q := range []string{"rentals/me", "reviews/" + o, "notifications", "payments", "messages", "listings/" + l + "/images"} {
		call(u, "GET "+q, "", 200)
	}
	server := httptest.NewServer(m)
	defer server.Close()
	c, _, e := websocket.Dial(ctx, "ws"+strings.TrimPrefix(server.URL, "http")+"/api/v1/ws", nil)
	if e != nil {
		t.Fatal(e)
	}
	defer c.CloseNow()
	c.Write(ctx, websocket.MessageText, []byte(o))
	if _, _, e = c.Read(ctx); e != nil {
		t.Fatal(e)
	}
	call(u, "POST messages", fmt.Sprintf(`{"listing_id":"%s","recipient":"%s","body":"Hello"}`, l, o), 200)
	if _, _, e = c.Read(ctx); e != nil {
		t.Fatal(e)
	}
	if strings.Contains(call(x, "GET messages", "", 200), "Hello") {
		t.Fatal("chat leak")
	}
	if !strings.Contains(call(o, "GET messages", "", 200), "Hello") {
		t.Fatal("inbox")
	}
	if enabled("HUB_MINIO") {
		call(o, "POST listings/"+l+"/images", "\x89PNG\r\n\x1a\n", 201)
	}
}
