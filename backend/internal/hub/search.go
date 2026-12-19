package hub

import (
	"ArendaHub/internal/handler/http/httpx"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"github.com/jackc/pgx/v5"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

var elasticClient = &http.Client{Timeout: 5 * time.Second}

func es(ctx context.Context, method, path string, body any) ([]byte, int, error) {
	b, e := json.Marshal(body)
	if e != nil {
		return nil, 0, e
	}
	req, e := http.NewRequestWithContext(ctx, method, "http://127.0.0.1:9200/arenda/"+path, bytes.NewReader(b))
	if e != nil {
		return nil, 0, e
	}
	req.Header.Set("Content-Type", "application/json")
	res, e := elasticClient.Do(req)
	if e != nil {
		return nil, 0, e
	}
	defer res.Body.Close()
	data, e := io.ReadAll(io.LimitReader(res.Body, 2<<20))
	if res.StatusCode >= 300 {
		return nil, res.StatusCode, fmt.Errorf("elastic status %d", res.StatusCode)
	}
	return data, res.StatusCode, e
}
func (h *Hub) index(ctx context.Context) error {
	rows, e := h.db.Query(ctx, `select q.listing_id::text,q.changed,json_build_object('title',l.title,'description',l.description,'city',l.city) doc,l.id is not null from search_queue q left join listings l on q.listing_id=l.id and l.status='active' order by changed,q.listing_id limit 100`)
	if e != nil {
		return e
	}
	// Copy one bounded batch and release the connection before network I/O.
	type document struct {
		ID      string
		Changed time.Time
		Doc     json.RawMessage
		Active  bool
	}
	batch, e := pgx.CollectRows(rows, pgx.RowToStructByPos[document])
	if e != nil {
		return e
	}
	for _, item := range batch {
		id, changed, doc, active := item.ID, item.Changed, item.Doc, item.Active
		method := "PUT"
		if !active {
			method = "DELETE"
			doc = nil
		}
		_, code, err := es(ctx, method, "_doc/"+id, doc)
		if err != nil && (active || code != 404) {
			return err
		}
		if _, e = h.db.Exec(ctx, "delete from search_queue where listing_id=$1 and changed=$2", id, changed); e != nil {
			return e
		}
	}
	return nil
}
func (h *Hub) search(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	v := r.URL.Query()
	q := strings.TrimSpace(v.Get("q"))
	offset, _ := strconv.Atoi(v.Get("offset"))
	if len(q) > 256 || offset < 0 || offset > 1000000 {
		fail(w, invalid)
		return
	}
	key := fmt.Sprintf("hub:search:%x", sha256.Sum256([]byte(q+":"+strconv.Itoa(offset))))
	if h.cache != nil {
		generation, _ := h.cache.Get(ctx, "hub:catalog:version").Result()
		key += ":" + generation
		if data, e := h.cache.Get(ctx, key).Bytes(); e == nil && json.Valid(data) {
			w.Header().Set("X-Cache", "HIT")
			httpx.WriteJSON(w, 200, json.RawMessage(data))
			return
		}
	}
	var ids []string
	if enabled("HUB_ELASTIC") && q != "" && offset < 9980 {
		t, cancel := context.WithTimeout(ctx, 600*time.Millisecond)
		data, _, e := es(t, "POST", "_search", map[string]any{"from": offset, "size": 20, "_source": false, "query": map[string]any{"multi_match": map[string]any{"query": q, "fields": []string{"title^3", "description", "city"}, "fuzziness": "AUTO"}}})
		cancel()
		var res struct {
			Hits struct {
				Hits []struct {
					ID string `json:"_id"`
				}
			}
		}
		if e == nil && json.Unmarshal(data, &res) == nil {
			for _, hit := range res.Hits.Hits {
				ids = append(ids, hit.ID)
			}
		}
	}
	sql := `select id,title,city,price_per_day,owner_id,deposit,description,(select i.id from listing_images i where listing_id=l.id order by position limit 1) image from listings l where status='active' and `
	args := []any{q, offset}
	if len(ids) > 0 {
		sql += "id::text=any($1::text[]) order by array_position($1::text[],id::text)"
		args = []any{ids}
	} else {
		sql += `($1='' or to_tsvector('simple',title||' '||description) @@ plainto_tsquery('simple',$1) or strpos(lower(title||' '||city),lower($1))>0) order by created_at desc,id limit 20 offset $2`
	}
	var result json.RawMessage
	if e := h.db.QueryRow(ctx, "select coalesce(json_agg(x),'[]') from ("+sql+") x", args...).Scan(&result); e != nil {
		fail(w, e)
		return
	}
	if h.cache != nil {
		h.cache.Set(ctx, key, []byte(result), 15*time.Second)
	}
	httpx.WriteJSON(w, 200, result)
}

// CatalogWrite expires every cached query after a listing or photo mutation.
func (h *Hub) CatalogWrite(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		next(w, r)
		if h != nil && h.cache != nil {
			h.cache.Incr(r.Context(), "hub:catalog:version")
		}
	}
}
