# Stack

## The stack at a glance

| Layer | Pick | Version on 23 December 2026 |
|---|---|---|
| Language and runtime | TypeScript, Node for builds and tests | TypeScript 7.1.2, Node 26 |
| Package manager | bun | 1.5.0 |
| Build tool | Vite with `@vitejs/plugin-react`, a client-rendered single page app | Vite 8.4.4, plugin 6.3.1 |
| Routing | TanStack Router with file routes | `@tanstack/react-router` 1.171.0, `@tanstack/router-plugin` 1.170.1 |
| UI | React and React Aria Components | React 19.3.1, `react-aria-components` 1.23.0 |
| Styling | CSS Modules on the Lumio tokens | built into Vite |
| Font | Plus Jakarta Sans | `@fontsource/plus-jakarta-sans` 5.3.1 |
| Data fetching and cache | TanStack Query | `@tanstack/react-query` 5.108.7 |
| Localisation | react-intl | 12.2.3 |
| Unit and component tests | Vitest, jsdom, Testing Library | Vitest 5.1.2, jsdom 31.1.0, `@testing-library/react` 16.3.3, `user-event` 14.6.15, `jest-dom` 8.0.0 |
| Browser tests | Playwright with axe checks | `@playwright/test` 1.66.0, `@axe-core/playwright` 4.14.1 |
| Lint, format and type check | `bun lint`, `bun fmt`, `bun check` | bun 1.5.0 |
| Continuous integration | GitHub Actions on Linux | actions/checkout v7.0.1, actions/setup-node v7.2.0, oven-sh/setup-bun v2.2.0, actions/upload-artifact v7.0.2 |

## Layer notes

The reasons, risks and sources of each layer are in [docs/stack.md of lumio-web](https://github.com/lumio-pos/lumio-web/blob/develop/docs/stack.md), except for the differences below.

## Differences from lumio-web

| Difference | Reason |
|---|---|
| No API client, Valibot or MSW, and no rule on which failed queries are retried | No page calls the API yet. They come with the first page that does. |
| No `QueryClient` in the router context | Nothing reads it before sign-in exists. |
| `index.html` has the page title, and the root route sets none | Every page has the same title. |
| The error page is the default error component of the router, not the one of the root route | The layout stays around a page that fails. |
| No automatic reload when the file of a page does not load | When the server cannot be reached, a reload ends on the error page of the browser, and a file that fails slowly makes it repeat. Our own error page has a button for it. |
| Browser tests with a mocked API only | There is no call to test against a real API. |
| CI has no Windows job | Assessment: nothing in the console depends on the operating system, and the build is made on Linux. |
| The dev server is on port 5174, the browser tests on 4318 | Both apps and their tests can run on one machine at the same time. |
