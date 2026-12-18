# react-barg

A small, accessible, SSR-safe bottom sheet for React. Built on native scroll, with no animation libraries.

Work in progress.

## Development

```sh
npm ci
npm run typecheck   # TypeScript
npm test            # Vitest
npm run build       # tsup: ESM + CJS + types, with a 'use client' directive
npm run size        # size-limit budget check
```

CI runs all of the above on Node 22 and runs the tests against React 17, 18 and 19.
