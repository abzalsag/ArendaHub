package hub

import (
	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/middleware"
	"bytes"
	"context"
	"fmt"
	"github.com/coder/websocket"
	"github.com/google/uuid"
	"github.com/minio/minio-go/v7"
	"image/jpeg"
	"io"
	"net/http"
	"sync"
	"time"
)

type presence struct {
	sync.Mutex
	users map[uuid.UUID]map[chan struct{}]bool
}

func (p *presence) signal(ids ...uuid.UUID) {
	p.Lock()
	defer p.Unlock()
	for _, id := range ids {
		for c := range p.users[id] {
			select {
			case c <- struct{}{}:
			default:
			}
		}
	}
}
func (h *Hub) socket(w http.ResponseWriter, r *http.Request) {
	c, e := websocket.Accept(w, r, nil)
	if e != nil {
		return
	}
	defer c.CloseNow()
	c.SetReadLimit(4096)
	auth, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	_, token, e := c.Read(auth)
	cancel()
	if e != nil {
		return
	}
	id, e := h.verifier.ParseToken(string(token))
	if e != nil {
		return
	}
	h.live.watch(c, r, id, func() bool {
		_, err := h.verifier.ParseToken(string(token))
		return err == nil
	})
}

func (p *presence) watch(c *websocket.Conn, r *http.Request, id uuid.UUID, valid func() bool) {
	ch := make(chan struct{}, 1)
	p.Lock()
	if p.users == nil {
		p.users = make(map[uuid.UUID]map[chan struct{}]bool)
	}
	if p.users[id] == nil {
		p.users[id] = map[chan struct{}]bool{}
	}
	ch <- struct{}{}
	p.users[id][ch] = true
	p.Unlock()
	defer func() {
		p.Lock()
		delete(p.users[id], ch)
		if len(p.users[id]) == 0 {
			delete(p.users, id)
		}
		p.Unlock()
	}()
	ctx := c.CloseRead(r.Context())
	tick := time.NewTicker(20 * time.Second)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			if valid != nil && !valid() {
				return
			}
			if c.Ping(ctx) != nil {
				return
			}
			continue
		case <-ch:
		}
		if c.Write(ctx, websocket.MessageText, []byte("refresh")) != nil {
			return
		}
	}
}
func (h *Hub) online(w http.ResponseWriter, r *http.Request) {
	id, e := uuid.Parse(r.PathValue("id"))
	if e != nil {
		fail(w, invalid)
		return
	}
	h.live.Lock()
	online := len(h.live.users[id]) > 0
	h.live.Unlock()
	httpx.WriteJSON(w, 200, map[string]bool{"online": online})
}
func (h *Hub) SaveCover(ctx context.Context, data []byte) (string, error) {
	if h == nil || h.store == nil {
		return "", fmt.Errorf("MinIO disabled")
	}
	key := "listings/" + uuid.NewString()
	_, err := h.store.PutObject(ctx, h.bucket, key, bytes.NewReader(data), int64(len(data)), minio.PutObjectOptions{ContentType: http.DetectContentType(data)})
	return key, err
}

func (h *Hub) DiscardCover(key string) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	// A lost commit response does not mean the transaction rolled back.
	var used bool
	if err := h.db.QueryRow(ctx, "select exists(select 1 from listing_images where object_key=$1)", key).Scan(&used); err == nil && !used {
		h.store.RemoveObject(ctx, h.bucket, key, minio.RemoveObjectOptions{})
	}
}

func (h *Hub) upload(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		http.Error(w, "MinIO disabled", 503)
		return
	}
	ctx := r.Context()
	u, _ := middleware.UserID(ctx)
	id := r.PathValue("id")
	data, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 5<<20))
	mime := http.DetectContentType(data)
	if e != nil || mime != "image/jpeg" && mime != "image/png" && mime != "image/webp" {
		fail(w, invalid)
		return
	}
	tx, e := h.db.Begin(ctx)
	if e != nil {
		fail(w, e)
		return
	}
	defer tx.Rollback(ctx)
	var owner uuid.UUID
	if e = tx.QueryRow(ctx, "select owner_id from listings where id=$1 and owner_id=$2 and status='active' for update", id, u).Scan(&owner); e != nil {
		fail(w, e)
		return
	}
	key := "listings/" + uuid.NewString()
	var image string
	e = tx.QueryRow(ctx, "insert into listing_images(listing_id,object_key,position) select $1,$2,coalesce(max(position)+1,0) from listing_images where listing_id=$1 having count(*)<10 returning id::text", id, key).Scan(&image)
	if e != nil {
		fail(w, e)
		return
	}
	if _, e = h.store.PutObject(ctx, h.bucket, key, bytes.NewReader(data), int64(len(data)), minio.PutObjectOptions{ContentType: mime}); e != nil {
		http.Error(w, "MinIO unavailable", 503)
		return
	}
	if e = tx.Commit(ctx); e != nil {
		fail(w, e)
		return
	}
	httpx.WriteJSON(w, 201, map[string]string{"id": image})
}
func (h *Hub) image(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		http.Error(w, "MinIO disabled", 503)
		return
	}
	var key string
	ctx := r.Context()
	e := h.db.QueryRow(ctx, "select object_key from listing_images i join listings l on l.id=i.listing_id where i.id=$1 and status='active'", r.PathValue("id")).Scan(&key)
	if e != nil {
		fail(w, e)
		return
	}
	h.serveImage(w, r, key)
}

func (h *Hub) profileImage(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		http.Error(w, "MinIO disabled", 503)
		return
	}
	kind := r.PathValue("kind")
	if kind != "avatar" && kind != "cover" {
		http.NotFound(w, r)
		return
	}
	ctx := r.Context()
	if r.Method == http.MethodGet {
		id, err := uuid.Parse(r.PathValue("id"))
		if err != nil {
			fail(w, invalid)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		h.serveImage(w, r, "profiles/"+id.String()+"/"+kind)
		return
	}
	user, ok := middleware.UserID(ctx)
	if !ok {
		http.Error(w, "unauthorized", 401)
		return
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 5<<20))
	if err != nil {
		fail(w, invalid)
		return
	}
	cfg, err := jpeg.DecodeConfig(bytes.NewReader(data))
	if err != nil || cfg.Width > 1920 || cfg.Height > 1920 {
		fail(w, invalid)
		return
	}
	if _, err = jpeg.Decode(bytes.NewReader(data)); err != nil {
		fail(w, invalid)
		return
	}
	_, err = h.store.PutObject(ctx, h.bucket, "profiles/"+user.String()+"/"+kind, bytes.NewReader(data), int64(len(data)), minio.PutObjectOptions{ContentType: "image/jpeg"})
	if err != nil {
		http.Error(w, "MinIO unavailable", 503)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Hub) serveImage(w http.ResponseWriter, r *http.Request, key string) {
	ctx := r.Context()
	obj, e := h.store.GetObject(ctx, h.bucket, key, minio.GetObjectOptions{})
	if e != nil {
		http.NotFound(w, r)
		return
	}
	defer obj.Close()
	info, e := obj.Stat()
	if e != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Type", info.ContentType)
	io.Copy(w, obj)
}
