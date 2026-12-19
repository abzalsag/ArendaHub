package hub

import (
	"context"
	"encoding/json"
	"github.com/gocql/gocql"
	"github.com/segmentio/kafka-go"
	"time"
)

const topic = "arenda.events"
const broker = "127.0.0.1:19092"

type event struct {
	ID      int64
	Entity  string
	Kind    string
	Created time.Time
}

func (h *Hub) publish(ctx context.Context) {
	w := &kafka.Writer{Addr: kafka.TCP(broker), Topic: topic, AllowAutoTopicCreation: true, RequiredAcks: kafka.RequireAll, Balancer: &kafka.Hash{}, BatchTimeout: 10 * time.Millisecond}
	defer w.Close()
	repeat(ctx, "kafka", func(ctx context.Context) error {
		rows, e := h.db.Query(ctx, "select id,entity::text,kind,created_at from hub_events where sent_at is null order by id limit 100")
		if e != nil {
			return e
		}
		defer rows.Close()
		for rows.Next() {
			var v event
			if e = rows.Scan(&v.ID, &v.Entity, &v.Kind, &v.Created); e != nil {
				return e
			}
			b, _ := json.Marshal(v)
			if e = w.WriteMessages(ctx, kafka.Message{Key: []byte(v.Entity), Value: b}); e != nil {
				return e
			}
			if _, e = h.db.Exec(ctx, "update hub_events set sent_at=now() where id=$1", v.ID); e != nil {
				return e
			}
		}
		return rows.Err()
	})
}
func archive(ctx context.Context) error {
	c := gocql.NewCluster("127.0.0.1")
	c.DisableInitialHostLookup = true
	s, e := c.CreateSession()
	if e != nil {
		return e
	}
	defer s.Close()
	for _, q := range []string{`CREATE KEYSPACE IF NOT EXISTS arenda WITH replication={'class':'SimpleStrategy','replication_factor':1}`, `CREATE TABLE IF NOT EXISTS arenda.events (entity text, id bigint, kind text, created timestamp, PRIMARY KEY(entity,id))`} {
		if e = s.Query(q).WithContext(ctx).Exec(); e != nil {
			return e
		}
	}
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker}, Topic: topic, GroupID: "arenda-archive-v1"})
	defer r.Close()
	for {
		m, e := r.FetchMessage(ctx)
		if e != nil {
			return e
		}
		var v event
		if e = json.Unmarshal(m.Value, &v); e != nil {
			return e
		}
		if e = s.Query("INSERT INTO arenda.events(entity,id,kind,created) VALUES(?,?,?,?)", v.Entity, v.ID, v.Kind, v.Created).WithContext(ctx).Exec(); e != nil {
			return e
		}
		if e = r.CommitMessages(ctx, m); e != nil {
			return e
		}
	}
}
