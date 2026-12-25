package hub

import (
	"context"
	"encoding/json"
	"github.com/gocql/gocql"
	"github.com/jackc/pgx/v5"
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
		// Release the database connection before waiting for Kafka.
		batch, e := pgx.CollectRows(rows, pgx.RowToStructByPos[event])
		if e != nil || len(batch) == 0 {
			return e
		}
		messages := make([]kafka.Message, 0, len(batch))
		ids := make([]int64, 0, len(batch))
		for _, v := range batch {
			b, err := json.Marshal(v)
			if err != nil {
				return err
			}
			messages = append(messages, kafka.Message{Key: []byte(v.Entity), Value: b})
			ids = append(ids, v.ID)
		}
		// Failed or partially acknowledged batches are retried. Consumers deduplicate by ID.
		if e = w.WriteMessages(ctx, messages...); e != nil {
			return e
		}
		_, e = h.db.Exec(ctx, "update hub_events set sent_at=now() where sent_at is null and id=any($1::bigint[])", ids)
		return e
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
