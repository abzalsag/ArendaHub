# Arenda Hub

[English](README.md) · [Русский](README.ru.md) · [Қазақша](README.kz.md)

![Arenda Hub 2027](docs/images/arenda-hub-2027.png)

Arenda Hub — Қазақстандағы студенттерге заттарды жалға алуға және беруге арналған платформа. Мұнда презентацияға ноутбук немесе демалысқа шаңғы тауып, тәуліктік бағасын теңгемен салыстыруға және кепілақы мөлшерін білуге болады.
## Не істеуге болады?

- **Жалға алу.** Қала мен санатты таңдаңыз, тауарды ашып, алып кететін орынды картадан қараңыз. Ұнаған затты таңдаулыларға қосыңыз. Каталогта Bella Donna, Pascal, Shredder.kz, AlmatyGo және басқа алаңдар бар.
- **Студенттерге жұмыс.** rEvent, hh.kz, Kaspi Job, Halyk Jumys және Enbek.kz бөлімдерінен тағылымдама мен қосымша жұмыс үлгілерін қараңыз.
- **Jarvis.** «Алматыдан тәулігіне 10 000 ₸-ге дейін ноутбук тауып берші» деп сұрап көріңіз. Мәзірден қазақ, орыс немесе ағылшын тілін таңдауға болады.

> Барлық хабарландыру мен бос жұмыс орны ойдан құрастырылған. Брондау, төлем, чат, қоңырау және «Пайда Club» бонустары демо режимде жұмыс істейді. Шоттан ақша алынбайды.

## Технологиялар

| Бөлік | Технологиялар |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Lucide |
| Backend | Go 1.26, pgx, JWT, bcrypt |
| Дерекқор | PostgreSQL, golang-migrate, Docker Compose |
| Jarvis | Python 3.11, OpenJarvis, MLX, Qwen2.5 |
| Қосымша сервистер | Redis, MinIO |

## macOS және Linux жүйелерінде іске қосу

Compose v2 бар Docker қолданбасын іске қосыңыз. Go 1.26, Node.js 22.12+, npm және Python 3.11 орнатыңыз. Әр терминалды осы README орналасқан қалтадан ашыңыз. **Жоба бұрын бапталған болса, бірден 2-қадамға өтіңіз.**

### 1. Алғашқы баптау

Жергілікті құпиясөздерді жасаңыз. Егер `.env` файлы бар болса, команда оны өзгертпейді. Бұл файлды Git-ке қоспаңыз.

```bash
python3 - <<'PY'
from pathlib import Path
from secrets import token_hex
values = {key: token_hex(24) for key in (
    "JWT_SECRET", "POSTGRES_PASSWORD", "REDIS_PASSWORD", "S3_ACCESS_KEY", "S3_SECRET_KEY"
)}
values["DATABASE_URL"] = f"postgres://arenda:{values['POSTGRES_PASSWORD']}@127.0.0.1:55432/arenda?sslmode=disable"
with Path(".env").open("x") as out:
    for line in Path(".env.example").read_text().splitlines():
        key = line.partition("=")[0]
        print(f"{key}={values[key]}" if key in values else line, file=out)
PY
```

**Жаңа дерекқорға** миграцияларды қолданып, бес демодеректер жинағын жүктеңіз және интерфейске қажетті пакеттерді орнатыңыз. Бұрыннан бар дерекқор үшін алдымен [миграция нұсқаулығын](docs/database/migration-guide.md) оқыңыз.

```bash
(
  set -e
  dc() { docker compose --env-file .env -f deployments/docker-compose.yml "$@"; }
  dc up -d --wait postgres
  dc run --rm migrate up
  for seed in demo holiday partners showcase collections; do
    dc exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < "backend/db/seeds/$seed.sql"
  done
  cd frontend
  npm ci
)
```

### 2. Ноутбукты қайта қосқаннан кейін

Үш терминал ашып, оларды жұмыс істеп тұрған күйде қалдырыңыз. Алдымен API іске қосыңыз.

**1 · PostgreSQL + Go API**

```bash
docker compose --env-file .env -f deployments/docker-compose.yml up -d --wait postgres
set -a
source .env
set +a
cd backend
HTTP_ADDR=127.0.0.1:8087 go run ./cmd/api
```

**2 · Jarvis**

```bash
python3 jarvis/server.py
```

**3 · Frontend**

```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

[Arenda Hub сайтын](http://127.0.0.1:5187) ашыңыз. Каталог бос болса, [API күйін](http://127.0.0.1:8087/healthz) және демодеректерді жүктеу нәтижесін тексеріңіз. Тоқтату үшін әр терминалда Ctrl+C басып, жоба түбірінде мына команданы орындаңыз.

```bash
docker compose --env-file .env -f deployments/docker-compose.yml stop postgres
```

### Жергілікті AI моделін қосу (міндетті емес)

Кілт сөзбен іздеу API кілтінсіз жұмыс істейді. Apple Silicon чипі бар Mac-та `sh jarvis/setup-local.sh` командасын бір рет орындаңыз. Кейін екінші терминалда OpenJarvis-ті `jarvis/.venv/bin/python jarvis/server.py` командасымен қосыңыз. Егер `OPENAI_API_KEY` берілсе, сұрақ пен ашық каталог таңдалған провайдерге жіберіледі. Кілтті тек серверде сақтаңыз, `VITE_` префиксін қолданбаңыз.

## Кім не істеді?

Git тарихынан алынған жұмыс үлгілері. Соңғы жолдағы жұмыс бөлек тармақта жасалған.

| Қатысушы | Үлесі | Коммит |
| --- | --- | --- |
| abzal / abzalsag | Go API, интерфейсті біріктіру, демокаталог және Jarvis | `554cfd6`, `6c79be8`, `06d7abe` |
| Sagyndyk Albina / sagyndykqyzy | Дерекқор миграциялары, Docker және MinIO баптаулары | `88f532a`, `edab229` |
| Shugyla Doltay | Жалға алу, профиль, хабарландыру және көмекшімен сөйлесу компоненттері | `2c1b8de` |
| Alua Doltay | PR #5 арқылы қосымша интерфейс тармағын біріктірді | `d6f0ad9` |
| Alimbay Azhar | `feature/frontend01` тармағында интерфейсті жақсартып, API қабатын қосты | `bd9c8ae` |

## Техникалық құжаттар

[ERD](docs/database/er-diagram.md) · [SQL](docs/database/schema.md) · [Миграциялар](docs/database/migration-guide.md) · [DataGrip](docs/database/datagrip-setup.md) · [Docker / PowerShell](docs/architecture/infrastructure.md)

Техниканың фотолары Fibonacci жобасынан алынған. Жарияламас бұрын пайдалану құқығын тексеріңіз.
