# Database schema

The canonical history starts with the backend's unchanged migrations for [users](../../backend/db/migrations/000001_users.up.sql) and [categories and listings](../../backend/db/migrations/000002_categories_listings.up.sql). [Version 000003](../../backend/db/migrations/000003_rental_infrastructure.up.sql) adds images, rentals, reviews, and notifications. See the [ER diagram](er-diagram.md).

| Table | Contract and indexes |
|---|---|
| users | UUID key, unique email, password hash, full name, phone, and timestamps. The backend retains exact email lookups and controls profile updates. |
| categories | SMALLINT identity key and unique slug. Version 000002 seeds eight categories. |
| listings | UUID key, user owner, SMALLINT category, integer price_per_day and deposit, city, and active/archived status. Keeps backend indexes and adds unique (id, owner_id) for the rental foreign key. |
| listing_images | UUID key and required listing. Unique object key and position per listing. Nonnegative position. |
| rentals | UUID key, required listing and verified owner, and a distinct renter. Finite ascending times and immutable whole-KZT agreed total. Listing/owner, participant histories, and GiST exclusion indexes. |
| reviews | UUID key and required completed rental. Only its two participants may review one another. Rating 1 through 5 and at most one review per author per rental. Recipient and author indexes. |
| notifications | UUID key and required recipient. Optional related rental and read time. JSON object payload. Rental, inbox, and unread indexes. |

## Booking and deletion

One listing represents one physical item. PostgreSQL rejects overlapping confirmed or completed periods using a GiST exclusion constraint. Half-open intervals allow adjacent reservations. Pending requests can overlap. The backend should map SQLSTATE 23P01 for rentals_no_overlap to an availability conflict.

The service creates pending requests and authorizes status transitions. PostgreSQL permits pending → confirmed, rejected, or cancelled, and confirmed → completed or cancelled. The remaining states are terminal. The rental update trigger also protects the agreed total, period, and participants. Version 000003 leaves the existing user and listing timestamp behavior to the backend queries.

Use the existing archive action to take a listing out of search. The composite foreign key protects listings with rental history from deletion and ownership changes. Image metadata cascades for deletable listings. The application owns object cleanup and must decide when rentals can be completed and when quotes become binding.

## Upgrade compatibility

Existing databases created with the backend's canonical migrations can apply later versions in order. The superseded feature migration also used version 1 and created a different schema. A version 1 record alone cannot distinguish the two. Before upgrading any existing database, confirm which migration created it. If the feature migration ran, preserve the volume and stop for a separately approved data migration. A migration version override or automated rollback would leave schema and data at risk.

The canonical contract retains the backend's seeded categories, integer listing prices, deposit, city, archive status, and tracked query shapes. Changes to users or listings such as case-insensitive email constraints, user status, UUID category IDs, or revised listing statuses require a separate backend decision. The checked-in generated sqlc code on main contains user code only. The backend developer must regenerate and review the listing and category artifacts before relying on the merged Go package.
