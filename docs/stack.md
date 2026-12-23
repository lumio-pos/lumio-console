# Stack

## The stack at a glance

| Layer | Pick | Version on 24 December 2026 |
|---|---|---|
| Language and runtime | TypeScript, Node for builds and tests | TypeScript 7.1.2, Node 26 |
| Package manager | bun | 1.5.0 |
| Build tool | Vite with `@vitejs/plugin-react`, a client-rendered single page app | Vite 8.4.4, plugin 6.3.1 |
| Routing | TanStack Router with file routes | `@tanstack/react-router` 1.171.0, `@tanstack/router-plugin` 1.170.1 |
| UI | React and React Aria Components | React 19.3.1, `react-aria-components` 1.23.0 |
| Styling | CSS Modules on the Lumio tokens | built into Vite |
| Font | Plus Jakarta Sans | `@fontsource/plus-jakarta-sans` 5.3.1 |
| Icons | Phosphor Icons | `@phosphor-icons/react` 2.1.10 |
| Data fetching and cache | TanStack Query | `@tanstack/react-query` 5.108.7 |
| API client | Orval, which writes fetch functions, TanStack Query hooks and Valibot schemas from `openapi.json` | orval 8.52.0 |
| Forms and validation | TanStack Form with Valibot schemas | `@tanstack/react-form` 1.33.6, valibot 1.6.0 |
| Localisation | react-intl | 12.2.3 |
| Unit and component tests | Vitest, jsdom, Testing Library, MSW for the answers of the API | Vitest 5.1.2, jsdom 31.1.0, `@testing-library/react` 16.3.3, `user-event` 14.6.15, `jest-dom` 8.0.0, msw 3.0.10 |
| Browser tests | Playwright with axe checks | `@playwright/test` 1.66.0, `@axe-core/playwright` 4.14.1 |
| Lint, format and type check | `bun lint`, `bun fmt`, `bun check` | bun 1.5.0 |
| Continuous integration | GitHub Actions on Linux | actions/checkout v7.0.1, actions/setup-node v7.2.0, oven-sh/setup-bun v2.2.0, actions/upload-artifact v7.0.2 |

## Layer notes

The reasons, risks and sources of each layer are in [docs/stack.md of lumio-web at b908448](https://github.com/lumio-pos/lumio-web/blob/b908448/docs/stack.md), except for the differences below. The code was copied from that commit too. Some of its notes describe parts that the console does not have.

## Differences from lumio-web

| Difference | Reason |
|---|---|
| `orval.config.ts` takes every operation with the tag `platform`, not a list of operations | The console is the only client of that tag, so a page finds its operations without a change to the file. |
| The sign-in leads back to the page that the person wanted | A link to a shop or an invoice still opens it when the person has to sign in first. The address waits in the state of the history entry and not in the URL, where a link from outside could choose it. |
| `FailureBanner` is in `src/components`, not in the feature `auth` | The frame and the pages of every feature show it, and one feature cannot import another. |
| `index.html` has a title, and the root route sets none | Each page puts its own title before it, and the browser takes the first one. |
| The build writes no font into the stylesheet | In `lumio-web` every browser loads 10.7 kB of unused Cyrillic fonts with it. |
| No automatic reload when the file of a page does not load | When the server cannot be reached, a reload ends on the error page of the browser, and a file that fails slowly makes it repeat. Our own error page has a button for it. |
| CI has no Windows job | Assessment: nothing in the console depends on the operating system, and the build is made on Linux. |
| The dev server and the browser tests have ports of their own | Both apps and their tests can run on one machine at the same time. |
