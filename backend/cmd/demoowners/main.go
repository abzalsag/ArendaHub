// Command demoowners initializes local seeded listings without touching registered users.
package main

import (
	"bytes"
	"context"
	"crypto/rand"
	_ "embed"
	"encoding/base64"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"golang.org/x/crypto/bcrypt"
	"image"
	"image/jpeg"
	"log"
	"os"
	"time"
)

//go:embed owners.jpg
var portraits []byte

//go:embed other.jpg
var other []byte

func must(e error) {
	if e != nil {
		log.Fatal(e)
	}
}
func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}
func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	cfg, err := pgx.ParseConfig(os.Getenv("DATABASE_URL"))
	must(err)
	if (cfg.Host != "127.0.0.1" && cfg.Host != "localhost") || cfg.Port != 55432 || cfg.Database != "arenda" {
		log.Fatal("only local arenda database supported")
	}
	db, err := pgx.ConnectConfig(ctx, cfg)
	must(err)
	defer db.Close(ctx)
	s, err := minio.New("127.0.0.1:"+env("MINIO_API_PORT", "9000"), &minio.Options{Creds: credentials.NewStaticV4(os.Getenv("S3_ACCESS_KEY"), os.Getenv("S3_SECRET_KEY"), ""), Region: env("S3_REGION", "us-east-1")})
	must(err)
	bucket := env("S3_BUCKET", "arenda-listing-images")
	a, e := jpeg.Decode(bytes.NewReader(portraits))
	must(e)
	b, e := jpeg.Decode(bytes.NewReader(other))
	must(e)
	var output bytes.Buffer
	fmt.Fprintln(&output, "ArendaHub7 · Жергілікті демо аккаунттар\nАты-жөні | Email | Пароль | Тауар үлгісі")
	tx, e := db.Begin(ctx)
	must(e)
	defer tx.Rollback(ctx)
	activated := 0
	for i := 0; i < 30; i++ {
		legacy := []string{"alua", "aliya", "arman", "madina", "ainur", "dana", "madi", "sultan", "dias", "eldar"}
		var email, pattern string
		switch {
		case i < 4:
			email = fmt.Sprintf("owner%d@arendahub.invalid", i+1)
			pattern = fmt.Sprintf("ae000000-0000-4000-8000-%012d", i+1)
		case i < 12:
			email = fmt.Sprintf("holiday%d@arendahub.invalid", i-3)
			pattern = fmt.Sprintf("ae200000-0000-4000-8000-%012d", i-3)
		case i < 22:
			email = "demo." + legacy[i-12] + "@arendahub.kz"
			pattern = "%"
		default:
			email = fmt.Sprintf("store%d@arendahub.invalid", i-22)
			pattern = fmt.Sprintf("ae400000-0000-4000-8000-%012d", i-22)
		}
		var id, name, title string
		var disabled bool
		e = tx.QueryRow(ctx, `select id::text,full_name,password_hash='!disabled',
    (select title from listings where owner_id=users.id order by id limit 1)
    from users where email=$1 and id::text like $2 and account_role='user'
    and ($2<>'%' or password_hash like '!%') for update`, email, pattern).Scan(&id, &name, &disabled, &title)
		if e == pgx.ErrNoRows {
			continue
		}
		must(e)
		key := "profiles/" + id + "/avatar"
		_, err = s.StatObject(ctx, bucket, key, minio.StatObjectOptions{})
		if err != nil {
			if minio.ToErrorResponse(err).Code != "NoSuchKey" {
				must(err)
			}
			src, n, cols := a, i, 4
			if i >= 12 {
				src, n, cols = b, i-12, 6
			}
			w, h := src.Bounds().Dx()/cols, src.Bounds().Dy()/3
			side := min(w, h) - 6
			x, y := n%cols*w+(w-side)/2, n/cols*h+(h-side)/2
			face := src.(interface {
				SubImage(image.Rectangle) image.Image
			}).SubImage(image.Rect(x, y, x+side, y+side))
			var buf bytes.Buffer
			must(jpeg.Encode(&buf, face, &jpeg.Options{Quality: 91}))
			_, err = s.PutObject(ctx, bucket, key, &buf, int64(buf.Len()), minio.PutObjectOptions{ContentType: "image/jpeg"})
			must(err)
		}
		if i < 12 && disabled {
			secret := make([]byte, 12)
			_, err = rand.Read(secret)
			must(err)
			pass := base64.RawURLEncoding.EncodeToString(secret)
			hash, err := bcrypt.GenerateFromPassword([]byte(pass), 12)
			must(err)
			_, err = tx.Exec(ctx, "update users set password_hash=$1 where id=$2 and password_hash='!disabled'", string(hash), id)
			must(err)
			fmt.Fprintf(&output, "%s | %s | %s | %s\n", name, email, pass, title)
			activated++
		}
		_, err = tx.Exec(ctx, `with spots(city,place,lat,lng) as (values
   ('Алматы','Площадь Республики',43.23860,76.94530),
   ('Астана','Площадь у Байтерека',51.12828,71.43051),
   ('Шымкент','Парк Абая',42.32541,69.58573),
   ('Атырау','Площадь Исатая и Махамбета',47.10686,51.90292),
   ('Караганда','У монумента «Шахтёрская слава»',49.809414,73.083822))
   update listings l set pickup=place||' · демо-точка '||($2::int+1),
    pin=(lat+($2::int%5-2)*0.000065)::text||','||(lng+($2::int/5-2)*0.000085)::text
    from spots where owner_id=$1 and pickup='' and pin='' and
    (case when l.city='Almaty' then 'Алматы' else l.city end)=spots.city`, id, i)
		must(err)
	}
	if activated > 0 {
		f, e := os.OpenFile("../demo-owners.txt", os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		must(e)
		_, e = f.Write(output.Bytes())
		must(e)
		must(f.Sync())
		must(f.Close())
	}
	must(tx.Commit(ctx))
	fmt.Println("Demo logins activated:", activated)
}
