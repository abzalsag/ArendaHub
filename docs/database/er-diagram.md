# Database ER diagram

```mermaid
erDiagram
    users ||--o{ listings : owns
    categories ||--o{ listings : classifies
    listings ||--o{ listing_images : has
    listings ||--o{ rentals : reserves
    users ||--o{ rentals : requests
    users ||--o{ rentals : owns_via_listing
    rentals ||--o{ reviews : receives
    users ||--o{ reviews : writes
    users ||--o{ reviews : is_reviewed
    users ||--o{ notifications : receives
    rentals o|--o{ notifications : relates_to
    users {
        uuid id PK
        text email "Case-insensitive unique"
    }
    categories {
        smallint id PK
        text slug UK
    }
    listings {
        uuid id PK
        uuid owner_id FK
        smallint category_id FK
    }
    listing_images {
        uuid id PK
        uuid listing_id FK
        text object_key UK
        integer position
    }
    rentals {
        uuid id PK
        uuid listing_id FK
        uuid owner_id FK "Composite FK with listing_id"
        uuid renter_id FK
        timestamptz starts_at
        timestamptz ends_at
        bigint agreed_total_kzt
        text status
    }
    reviews {
        uuid id PK
        uuid rental_id FK
        uuid author_id FK
        uuid recipient_id FK
        smallint rating
    }
    notifications {
        uuid id PK
        uuid recipient_id FK
        uuid rental_id FK "Optional"
    }
```

Rental owner references the user through the listing's composite key. Owner and renter must differ. Confirmed and completed periods for the same listing cannot overlap. Image position is unique per listing. Rating is 1–5 and each author may review a rental once. See [Schema](schema.md) for the full DDL.
