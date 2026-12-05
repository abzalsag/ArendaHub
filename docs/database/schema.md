# Database schema

[Migration 000001](../../backend/db/migrations/000001_initial_schema.up.sql) defines the schema. See the [ER diagram](er-diagram.md) for relationships. All primary keys default to generated UUIDs. Required columns use NOT NULL. Reviews may omit body text, notifications may omit rental and read time. Timestamps use TIMESTAMPTZ and the database updates updated_at on mutable accounts, categories, listings, and rentals.

| Table | Relationships and integrity | Query indexes |
|---|---|---|
| users | Unique case-insensitive email. Required password hash and full name, with phone defaulting to an empty string. Active or deactivated. | Normalized email lookup |
| categories | Flat categories with unique slug. | Unique slug lookup |
| listings | Owner and category required. Positive daily_rate_kzt. Draft, active, or inactive. | Owner history, category foreign key, active category feed |
| listing_images | Required listing. Unique object key and position per listing. Nonnegative position. | Unique listing and position index also supports image ordering |
| rentals | Required listing, matching owner, and distinct renter. Finite ascending times. Positive immutable agreed_total_kzt. | Listing/owner foreign key, owner and renter history, GiST exclusion |
| reviews | Required completed rental, author, and recipient. The author and recipient must be the two participants. Rating from 1 through 5, one review per author per rental. | Unique rental and author, author lookup, recipient feed |
| notifications | Required recipient, optional related rental, type, JSON object payload, and optional read time. | Rental lookup, inbox paging, unread inbox |

## Booking and deletion

A listing represents one physical item. Pending requests can overlap. Confirmed and completed bookings prevent overlaps using a PostgreSQL exclusion constraint over half-open intervals, so back-to-back bookings work. PostgreSQL enforces the rule during concurrent writes. The backend should use a guarded update scoped to the owner and pending state and map SQLSTATE 23P01 for rentals_no_overlap to an availability conflict.

The service creates pending requests. Valid updates are pending → confirmed, rejected, or cancelled, and confirmed → completed or cancelled. Completed, rejected, and cancelled are terminal. Database triggers enforce transitions on updates, freeze the original rental terms, and enforce reviews. The service authorizes callers, checks listing availability status before creating a request, computes whole-KZT quotes at request time, and decides when a rental can be completed. A confirmed cancellation releases its time slot. A completed booking retains the period protection.

The listing-owner foreign key prevents ownership changes once rental history exists. Deactivate accounts and listings to preserve history. References protect users, categories, listings, and rentals from deletion while dependent rows exist. Deleting an unbooked listing cascades image metadata. The service separately handles object lifecycle. The Go backend supplies the password hash, full name, and phone. Student identity verification remains a backend integration decision. Treat the agreed total as a quote fixed at request time and confirm billing-day calculation before exposing booking flows.
