package hub

import (
	"ArendaHub/internal/handler/http/httpx"
	"ArendaHub/internal/middleware"
	"encoding/json"
	"github.com/google/uuid"
	"net/http"
	"os"
	"strconv"
	"strings"
)

func (h *Hub) overview(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	user, ok := middleware.UserID(r.Context())
	allowed := false
	for _, id := range strings.Split(os.Getenv("HUB_ADMIN_IDS"), ",") {
		if admin, e := uuid.Parse(strings.TrimSpace(id)); e == nil && admin != uuid.Nil && ok && user == admin {
			allowed = true
			break
		}
	}
	if !allowed {
		http.Error(w, "Forbidden", 403)
		return
	}
	var data json.RawMessage
	err := h.db.QueryRow(r.Context(), `select json_build_object(
 'users',(select count(*) from users),
 'active',(select count(*) from listings where status='active'),
 'messages',(select count(*) from messages),
 'rentals',(select coalesce(json_object_agg(status,n),'{}') from (select status,count(*) n from rentals group by status) x),
 'cities',(select coalesce(json_object_agg(city,n),'{}') from (select city,count(*) n from listings where status='active' group by city order by n desc limit 10) x))`).Scan(&data)
	if err != nil {
		fail(w, err)
		return
	}
	httpx.WriteJSON(w, 200, data)
}

func (h *Hub) catalog(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	offset, maxPrice := 0, 0
	for name, dest := range map[string]*int{"offset": &offset, "max": &maxPrice} {
		if s := q.Get(name); s != "" {
			n, e := strconv.Atoi(s)
			if e != nil || n < 0 || n > 2147483647 {
				fail(w, invalid)
				return
			}
			*dest = n
		}
	}
	order := map[string]string{"": "l.created_at desc", "asc": "l.price_per_day", "desc": "l.price_per_day desc"}[q.Get("sort")]
	if order == "" || len(q.Get("q")) > 512 {
		fail(w, invalid)
		return
	}
	if owner := q.Get("owner"); owner != "" {
		if _, err := uuid.Parse(owner); err != nil {
			fail(w, invalid)
			return
		}
	}
	var page json.RawMessage
	err := h.db.QueryRow(r.Context(), `
 with filtered as (
 select l.*,u.full_name,c.slug,c.name, row_number() over(order by `+order+`,l.id) as pos
 from listings l join users u on l.owner_id=u.id join categories c on c.id=l.category_id
 where l.status='active' and l.id::text not like 'ae500000-%'
 and ($1::text='' or strpos(lower(concat_ws(' ',l.title,l.description,u.full_name,c.name)),lower($1))>0)
 and ($2::text='' or l.city=$2 or ($2='Алматы' and l.city='Almaty'))
 and ($3::integer=0 or l.price_per_day<=$3)
 and (not $4::boolean or l.deposit=0)
 and ($6::text='' or c.slug=$6) and ($7::text='' or l.owner_id::text=$7)
 ), page as (select * from filtered order by pos limit 24 offset $5)
 select json_build_object('total',(select count(*) from filtered),
 'cities',(select array_agg(distinct city order by city) from listings where status='active'),
 'items',coalesce((select json_agg(json_build_object(
 'id',p.id,'title',p.title,'description',p.description,'city',p.city,'pickup',p.pickup,'pin',p.pin,
 'price_per_day',p.price_per_day,'deposit',p.deposit,
 'category',json_build_object('name',p.name,'slug',p.slug),
 'owner',json_build_object('id',p.owner_id,'full_name',p.full_name),
 'image',(select id from listing_images where listing_id=p.id order by position limit 1)
 ) order by pos) from page p),'[]'))`, strings.TrimSpace(q.Get("q")), q.Get("city"), maxPrice, q.Get("free") == "1", offset, q.Get("category"), q.Get("owner")).Scan(&page)
	if err != nil {
		fail(w, err)
		return
	}
	httpx.WriteJSON(w, 200, page)
}
