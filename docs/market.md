# Серверный режим Arenda Hub


## Запуск

В первом терминале вместо обычного запуска Go выполните одну команду из таблицы. Во втором и третьем терминалах запустите Jarvis и Vite по README. Перед сменой режима остановите предыдущий API через Ctrl+C.

| Команда из корня проекта | Что запускается |
| --- | --- |
| `bash scripts/market.sh` | PostgreSQL, Redis, MinIO, Go HTTP и gRPC |
| `bash scripts/market.sh full` | Дополнительно Kafka, Cassandra, Elasticsearch и Prometheus |
| `bash scripts/market.sh logs` | Также Graylog, MongoDB и отдельный OpenSearch для логов |

Если 6379 занят, задайте в локальном файле `.env` свободный `REDIS_PORT`, например 6388. Дополнительные контейнеры требуют заметного объёма памяти. Порты предназначены только для локальной разработки. При запуске Go вручную можно независимо включать переменные `HUB_REDIS=1`, `HUB_MINIO=1`, `HUB_GRPC=1`, `HUB_ELASTIC=1`, `HUB_KAFKA=1`, `HUB_CASSANDRA=1` и `HUB_GRAYLOG=1`.


## Безопасность

После миграции 5 войдите заново. В личном кабинете нажмите «Безопасность», чтобы посмотреть активные сеансы или завершить их. Токен доступа действует до 15 минут и хранится в памяти страницы. При обновлении страницы браузер отправляет HttpOnly cookie с политикой SameSite=Strict. Сервер обновляет пару токенов и проверяет состояние сеанса при каждом авторизованном запросе. Максимальный срок сеанса — 14 дней. Для HTTPS задайте HUB_SECURE_COOKIES=1. Смена пароля завершает все сеансы.

Вход ограничен 12 запросами в минуту на IP, регистрация и запросы писем — пятью на маршрут. Счётчики хранятся в Redis с резервным вариантом в PostgreSQL. За Vite запросы могут делить IP прокси. Роли user, moderator и admin хранятся в PostgreSQL. Новые пользователи получают user. Повышение роли доступно только через администрирование базы. Для GET /api/v1/admin/audit требуется подтверждённый admin, для GET /api/v1/moderation/summary — подтверждённый moderator или admin. Журнал хранит события входа, выхода, регистрации и смены пароля без кодов и токенов.

### Локальная проверка писем

Только на личном компьютере с тестовыми данными запустите вместо обычной команды API

```bash
HUB_MAILPIT=1 bash scripts/market.sh full
```

Откройте [Mailpit](http://127.0.0.1:18025) и скопируйте одноразовый код из письма в «Безопасность» или «Забыли пароль?». Код действует 15 минут. Mailpit показывает все тестовые письма любому, у кого есть доступ к локальному интерфейсу. Не используйте этот режим для реальных аккаунтов или для выдачи привилегий. Внешняя отправка не настроена. Для отключения перезапустите API без HUB_MAILPIT и остановите контейнер mailpit.

## API и хранение данных

HTTP работает на 127.0.0.1:8087. Для личных данных нужен заголовок `Authorization: Bearer <token>` из `POST /api/v1/auth/login`. Пути ниже указаны относительно `/api/v1`.

| Метод и путь | Назначение |
| --- | --- |
| GET /search?q=камера&offset=0 | До 20 результатов, кэш Redis на 15 секунд. При недоступности Elasticsearch используется PostgreSQL |
| GET /rentals/me, GET /rentals/{id} | Аренды участника |
| POST /rentals | Поля listing_id, start_date и end_date в формате YYYY-MM-DD. Интервал с начала первого дня до начала последнего по UTC, максимум 365 суток |
| POST /rentals/{id}/pay, GET /payments | Демо-оплата. Поля method (Kaspi, Halyk, Forte) и points |
| GET /club, POST /club | Карта, баланс и история |
| POST /rentals/{id}/reviews, GET /reviews/{userID} | Оценка rating от 1 до 5 и текст body |
| GET /favorites, PUT или DELETE /favorites/{listingID} | Избранное |
| GET или POST /messages, PATCH /messages/{id}/read | Сообщения по объявлению. Поля listing_id, recipient, body |
| GET /notifications, PATCH /notifications/{id}/read | Уведомления |
| GET /presence/{id}, WS /ws | JWT передаётся первым сообщением. Событие refresh обновляет данные через HTTP. Подключения хранятся в одном процессе |
| POST или GET /listings/{id}/images, GET /images/{id} | До 10 фото. Передайте тело файла JPEG, PNG или WebP до 5 МиБ |

Личные списки возвращают до 100 записей. [Контракт Protobuf](../backend/internal/rpc/rental.proto) определяет метод arenda.v1.Rentals/Availability на 127.0.0.1:9092. Он проверяет доступность и рассчитывает стоимость без залога.

PostgreSQL сохраняет события в hub_events в одной транзакции с изменениями. Kafka на 19092 доставляет их в топик arenda.events с возможностью повторной доставки. Группа arenda-archive-v1 записывает идентификаторы, тип и время в Cassandra (arenda.events, 9042). Тексты чатов остаются в PostgreSQL. Elasticsearch на 9200 получает изменения из search_queue. Для восстановления потерянного индекса выполните `INSERT INTO search_queue(listing_id) SELECT id FROM listings ON CONFLICT DO NOTHING;` в базе проекта.

## Мониторинг

Проверьте [метрики Go](http://127.0.0.1:8087/metrics) и [цели Prometheus](http://127.0.0.1:19090/targets). Пример запроса — `sum by (route) (rate(arenda_request_seconds_count[5m]))`. Конфигурация рассчитана на Docker Desktop для Mac. На Linux проверьте доступность хоста из контейнера.

Для Graylog сохраните в локальном `.env` случайный GRAYLOG_PASSWORD_SECRET из `openssl rand -hex 48` и GRAYLOG_ROOT_PASSWORD_SHA2 — SHA-256 выбранного пароля в шестнадцатеричном формате. Запустите режим logs, откройте [Graylog](http://127.0.0.1:19001/), войдите как admin. В System → Inputs создайте глобальный GELF UDP на 0.0.0.0:12201 внутри контейнера. API отправляет шаблон маршрута и время выполнения без тела запроса и токена.

Для остановки контейнеров без удаления данных выполните из корня проекта после Ctrl+C

```bash
docker compose --env-file .env -f deployments/docker-compose.yml -f deployments/extended.yml --profile "*" stop
```

## Тесты


## Масштабирование

DB_MAX_CONNS ограничивает число подключений на процесс API. По умолчанию работает pgxpool. Следите за arenda_db_connections_in_use, arenda_db_connections_idle, arenda_db_connections_limit и rate(arenda_db_pool_waits_total[5m]) в Prometheus. Запускайте только один процесс с HUB_KAFKA=1 и HUB_ELASTIC=1 для обработки очередей. Kafka публикует до 100 событий за вызов, повторная доставка возможна. Миграция 6 создаёт четыре индекса, на больших таблицах планируйте окно обслуживания.
