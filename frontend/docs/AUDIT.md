# Frontend audit

Audited `main` at d6f0ad9 (12 December 2026). Stack: React 19, TypeScript, Tailwind CSS 4, Vite 8.

Before the changes, `build` and `lint` passed, there was no `any`, and there were no tests.

## High priority: still open

| Problem | Owner |
|---|---|
| No home, catalog, search, product details, login or registration pages in the repository. The brief says they exist, so they may not be pushed yet. | Frontend developer 1 |
| Navigation is component state, not URLs. Reload returns to "My rentals", and Back does not work. Add a router together with the missing pages. | Frontend developer 1 |
| The API has no endpoints for rentals, notifications or the AI assistant. These screens use demo data. | Backend |
| Profile form edits email and university. `PATCH /users/me` accepts only `full_name` and `phone`, and users have no university field. | Backend + design |

## Fixed

| Problem | Fix |
|---|---|
| Rental dates could be in the past | Minimum date and validation |
| The same rental request could be sent repeatedly | Form clears after submit |
| Profile accepted a name made of spaces | Trimmed values, field errors, server length limits |
| Phone and university were required, the server does not require a phone | Both optional, "Not specified" shown |
| Three copies of the empty state | `EmptyState` reused |
| Plain text loading and ad hoc error blocks | `Spinner` and `ErrorState` reused |
| Page padding differed between screens | Same `px-6 py-10` |
| Uneven navigation wrapping on phones | Two-column grid |
| Chat had a fixed 600px height | Follows screen height |
| Two `h1` headings, `main` only on one page | One `h1`, `main` on every page |
| Current page and filter not announced to screen readers | `aria-current`, `aria-pressed` |
| Tab title was "frontend" | "Arenda Hub" |

## Low priority: still open

- `App.tsx` holds all demo data and handlers. Split it when routing is added.
- Booking is hard-coded to one product until the product page exists.
- `RentalStatus` has an `active` style, but the database has no such status.
- `App.css` and `src/assets/*` are unused.

## Performance

The bundle is about 73 kB gzipped, mostly React. No slow renders were evident from the code (not profiled). Lazy loading of pages is not worth it yet; revisit after routing. Listing and rental images now use `loading="lazy"`.
