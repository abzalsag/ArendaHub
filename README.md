# Arenda Hub

![Новогодняя иллюстрация Arenda Hub 2027](docs/images/arenda-hub-2027.png)

Arenda Hub — студенческая площадка аренды в Казахстане. Здесь можно найти ноутбук для презентации или лыжи на выходные, сравнить цены за сутки в тенге и узнать размер залога.

## Серверный режим

В меню ☰ откройте [личный кабинет](http://127.0.0.1:5187/?account). У зарегистрированных пользователей аренды, избранное, сообщения, отзывы, уведомления и бонусы сохраняются в базе. Демо-профили главной страницы работают отдельно. Оплата в обоих режимах учебная.

[Безопасность аккаунта и тестовая почта](docs/market.md#безопасность)

[Запуск backend, описание API и мониторинг](docs/market.md)

## Что попробовать

- **Аренда.** Выберите город и категорию, откройте карточку, найдите место выдачи на карте и добавьте товар в избранное. В каталоге есть Bella Donna, Pascal, Shredder.kz, AlmatyGo и другие площадки.
- **Работа для студентов.** Посмотрите примеры стажировок и подработок на rEvent, hh.kz, Kaspi Job, Halyk Jumys и Enbek.kz.
- **Jarvis.** Спросите «Найди ноутбук в Алматы до 10 000 ₸ в сутки». В меню можно выбрать русский, казахский или английский язык.

> В демо-профилях объявления и вакансии вымышлены. Бронирование, оплата, чат, звонки и бонусы «Пайда Club» работают в деморежиме. Деньги не списываются.

## Технологии

| Компонент | Технологии |
| --- | --- |
| Интерфейс | React, TypeScript, Vite, Tailwind CSS, Lucide |
| Серверная часть | Go 1.26, pgx, JWT, bcrypt |
| База данных | PostgreSQL, golang-migrate, Docker Compose |
| Jarvis | Python 3.11, OpenJarvis, MLX, Qwen2.5 |
| Дополнительные сервисы | Redis, MinIO |

## Запуск на macOS и Linux

Запустите Docker с Compose v2. Установите Go 1.26, Node.js 22.12+ с npm и Python 3.11. Каждый терминал открывайте в папке с этим README. **Если проект уже настроен, переходите к шагу 2.**

### 1. Первая настройка

Создайте локальные пароли. Команда не перезапишет существующий файл `.env`. Не добавляйте его в Git.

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

Для **новой базы** примените миграции, загрузите пять наборов демоданных и установите зависимости интерфейса. Для существующей базы сначала сверьтесь с [инструкцией по миграциям](docs/database/migration-guide.md).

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

### 2. Запуск после перезагрузки

Откройте три терминала и оставьте их работать. Сначала запустите API.

**1 · PostgreSQL + Go API**

Для личного кабинета с загрузкой фото выполните `bash scripts/market.sh` вместо блока ниже. Скрипт применяет миграции и запускает Redis и MinIO. Для расширенного режима используйте `bash scripts/market.sh full`. Обычный запуск без дополнительных сервисов требует уже применённой миграции 10.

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

**3 · Интерфейс**

```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

Откройте [Arenda Hub](http://127.0.0.1:5187). Если каталог пуст, проверьте [состояние API](http://127.0.0.1:8087/healthz) и вывод загрузки демоданных. Для остановки нажмите Ctrl+C в каждом терминале и выполните команду из корня проекта.

```bash
docker compose --env-file .env -f deployments/docker-compose.yml stop postgres
```

### Локальная модель по желанию

Базовый поиск по ключевым словам работает без ключа API. На Mac с Apple Silicon один раз выполните `sh jarvis/setup-local.sh`, затем во втором терминале запускайте OpenJarvis командой `jarvis/.venv/bin/python jarvis/server.py`. Если задан `OPENAI_API_KEY`, вопрос и открытый каталог отправляются выбранному провайдеру. Храните ключ только на сервере, без префикса `VITE_`.

## Кто что сделал

Примеры работ из истории Git. Последняя строка относится к отдельной ветке.

| Участник | Вклад | Коммит |
| --- | --- | --- |
| abzal / abzalsag | Go API, интеграция интерфейса, демокаталог и Jarvis | `554cfd6`, `6c79be8`, `06d7abe` |
| Sagyndyk Albina / sagyndykqyzy | Миграции базы, настройка Docker и инициализация MinIO | `88f532a`, `edab229` |
| Shugyla Doltay | Компоненты аренды, профиля, уведомлений и чата с ассистентом | `2c1b8de` |
| Alua Doltay | Объединение ветки дополнительного интерфейса в PR #5 | `d6f0ad9` |
| Alimbay Azhar | Улучшения интерфейса и слой API в ветке `feature/frontend01` | `bd9c8ae` |

## Документация

[Схема связей](docs/database/er-diagram.md) · [Структура базы данных](docs/database/schema.md) · [Миграции](docs/database/migration-guide.md) · [DataGrip](docs/database/datagrip-setup.md) · [Docker / PowerShell](docs/architecture/infrastructure.md)

Фотографии техники взяты из проекта Fibonacci. Перед публикацией проверьте права на использование.

[Развёртывание на сервере и панель администратора](docs/production.md)
