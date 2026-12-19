package hub

import (
	"encoding/json"
	"net/http"
	"time"

	"ArendaHub/internal/handler/http/httpx"
	"github.com/coder/websocket"
	"github.com/google/uuid"
)

// Rental days are civil dates in Kazakhstan, stored as UTC midnight.
var marketZone = time.FixedZone("KZ", 5*60*60)

func marketToday() string { return time.Now().In(marketZone).Format(time.DateOnly) }

func (h *Hub) calendar(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		fail(w, invalid)
		return
	}
	today := marketToday()
	// Return only date ranges, never participants, amounts or rental IDs.
	var periods json.RawMessage
	err = h.db.QueryRow(r.Context(), `select coalesce((
 select json_agg(json_build_object(
 'start',to_char(starts_at at time zone 'UTC','YYYY-MM-DD'),
 'end',to_char(ends_at at time zone 'UTC','YYYY-MM-DD')) order by starts_at)
 from rentals where listing_id=l.id and status in ('confirmed','completed')
 and ends_at > ($2::text::date::timestamp at time zone 'UTC')
 ),'[]'::json) from listings l where l.id=$1 and status='active'`, id, today).Scan(&periods)
	if err != nil {
		fail(w, err)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	httpx.WriteJSON(w, 200, map[string]any{"today": today, "busy": periods})
}

func (h *Hub) calendarSocket(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		fail(w, invalid)
		return
	}
	c, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer c.CloseNow()
	// Isolate public invalidations from authenticated account events.
	h.calendars.watch(c, r, id, nil)
}
