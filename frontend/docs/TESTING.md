# Testing

```sh
npm install
npm test            # run once
npm run test:watch  # re-run on changes
npm run lint
npm run build
```

Vitest with React Testing Library and jsdom. Tests are in `src/test/`: shared components, forms and validation, navigation, protected routes, API errors. `setup.ts` stubs the dialog and scroll APIs that jsdom lacks.
