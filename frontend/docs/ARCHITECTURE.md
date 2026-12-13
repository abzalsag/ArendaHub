# Frontend architecture

```
src/
  api/          HTTP client, response types, one module per resource
  components/   shared UI, no business logic
  features/     auth, profile, rentals, notifications, ai
  test/         Vitest tests
  App.tsx       layout, navigation, demo data
```

Feature components receive data and callbacks through props. Requests belong in `api/`, not in components.

## Authentication (prepared, not yet switched on)

`AuthProvider` keeps the session, `useAuth()` exposes `login`, `register`, `logout`, `status`, and `ProtectedRoute` hides content from signed-out users. It is not wired into `App` because there is no login page yet, and protecting the demo screens would lock everyone out.

```tsx
<AuthProvider>
  <ProtectedRoute fallback={<LoginPage />}>
    <App />
  </ProtectedRoute>
</AuthProvider>
```

The token is kept in `localStorage` (memory if blocked). Any script on the page can read it, so discuss an HttpOnly cookie with the backend developer before real users. There is no refresh token: the session ends when the token expires (24h by default).
