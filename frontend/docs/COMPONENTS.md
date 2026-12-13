# Shared components

| Component | Props | Use |
|---|---|---|
| `Button` | `variant` (primary, secondary, danger), `isLoading`, button attributes | All actions |
| `Card` | div attributes | White panel |
| `Input` | `label`, `error`, input attributes | All form fields |
| `Modal` | `isOpen`, `title`, `onClose`, `children` | Dialogs |
| `Spinner` | `size` (sm, md, lg) | Loading |
| `EmptyState` | `title`, `description` | Nothing to show |
| `ErrorState` | `message`, `onRetry` | Failed request |

```tsx
<Input label="Email" type="email" error={errors.email} />
<ErrorState message="Could not load listings." onRetry={reload} />
```
