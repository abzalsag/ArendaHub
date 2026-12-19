# Серверный режим Arenda Hub

Используйте локальную базу из README и Docker Desktop. При первом запуске убедитесь, что база принадлежит проекту. Скрипт применяет миграции до версии 4. Он не загружает демоданные. Для пустого каталога выполните шаг 1 из README.

## Запуск

В первом терминале вместо обычного запуска Go выполните одну команду из таблицы. Во втором и третьем терминалах запустите Jarvis и Vite по README. Перед сменой режима остановите предыдущий API через Ctrl+C.

| Команда из корня проекта | Что запускается |
| --- | --- |
| `bash scripts/market.sh` | PostgreSQL, Redis, MinIO, Go HTTP и gRPC |
| `bash scripts/market.sh full` | Дополнительно Kafka, Cassandra, Elasticsearch и Prometheus |
| `bash scripts/market.sh logs` | Также Graylog, MongoDB и отдельный OpenSearch для логов |

Если 6379 занят, задайте в локальном файле `.env` свободный `REDIS_PORT`, например 6388. Дополнительные контейнеры требуют заметного объёма памяти. Порты предназначены только для локальной разработки. При запуске Go вручную можно независимо включать переменные `HUB_REDIS=1`, `HUB_MINIO=1`, `HUB_GRPC=1`, `HUB_ELASTIC=1`, `HUB_KAFKA=1`, `HUB_CASSANDRA=1` и `HUB_GRAYLOG=1`.

Откройте [личный кабинет](http://127.0.0.1:5187/?account) из меню ☰. Для проверки используйте два браузера или обычное и приватное окно. В первом создайте аккаунт и объявление через «Сдать вещь». Во втором зарегистрируйте арендатора, добавьте карту, выберите товар и даты. Владелец подтверждает заявку в разделе «Аренды». Арендатор имитирует оплату без банковских данных. После подтверждения возврата владельцем начисляется один бонус за каждые 100 ₸ суммы после списания бонусов. Отзыв доступен каждому участнику один раз. Оплаченную аренду нельзя отменить, возвраты платежей не реализованы. Учётные записи демонстрационных магазинов отключены.

## API и хранение данных

HTTP работает на 127.0.0.1:8087. Для личных данных нужен заголовок `Authorization: Bearer <token>` из `POST /api/v1/auth/login`. Пути ниже указаны относительно `/api/v1`.

| Метод и путь | Назначение |
| --- | --- |
| GET /search?q=камера&offset=0 | До 20 результатов, кэш Redis на 15 секунд. При недоступности Elasticsearch используется PostgreSQL |
| GET /rentals/me, GET /rentals/{id} | Аренды участника |
| POST /rentals | Поля listing_id, start_date и end_date в формате YYYY-MM-DD. Интервал с начала первого дня до начала последнего по UTC, максимум 365 суток |
| PATCH /rentals/{id}/{action} | confirm, reject, cancel, complete |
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

Из backend запустите `go test ./...` и `go vet ./...`. Для TestMarket задайте HUB_TEST_DATABASE с адресом отдельной временной базы с миграциями 1–4. Тест создаёт пользователей, объявления и аренды. Не направляйте его в рабочую базу.
