# API integration

Base path `/api/v1` (override with `VITE_API_URL`). In development Vite proxies `/api` to `localhost:18080`. The server has no CORS headers, so production needs the same origin or CORS support.

| Function | Request | Auth |
|---|---|---|
| `register`, `login` | POST `/auth/register`, `/auth/login` | no |
| `getMe`, `updateMe` | GET, PATCH `/users/me` | yes |
| `getUser` | GET `/users/{id}` | no |
| `getCategories` | GET `/categories` | no |
| `searchListings`, `getListing` | GET `/listings`, `/listings/{id}` | no |
| `createListing`, `updateListing`, `deleteListing` | POST, PATCH, DELETE `/listings` | yes |
| `getMyListings` | GET `/users/me/listings` | yes |

Errors arrive as `{ error: { code, message, fields? } }` and are thrown as `ApiError` (`status`, `code`, `fields`). A network failure has status 0. A 401 on an authenticated request signs the user out.

```ts
try {
  await login({ email, password })
} catch (error) {
  if (error instanceof ApiError && error.status === 401) setMessage('Wrong email or password.')
  else throw error
}
```

The types were written from the backend source. They have **not** been tested against a running server.

## Replacing demo data (after the login page exists)

1. Profile: `getMe` and `toUserProfile`; save with `updateMe` (`full_name`, `phone` only).
2. My listings: `getMyListings` and `toUserProduct`.
3. Rentals, notifications, AI: waiting for backend endpoints.

## Questions for the backend developer

- Will there be a university field, and can email be changed?
- What are the contracts for rentals, notifications and AI chat?
- How will listing images be returned?
