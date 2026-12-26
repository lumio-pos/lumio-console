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
| QR code | qrcode.react, drawn in the browser | 4.2.0 |
| Unit and component tests | Vitest, jsdom, Testing Library, MSW for the answers of the API | Vitest 5.1.2, jsdom 31.1.0, `@testing-library/react` 16.3.3, `user-event` 14.6.15, `jest-dom` 8.0.0, msw 3.0.10 |
| Browser tests | Playwright with axe checks | `@playwright/test` 1.66.0, `@axe-core/playwright` 4.14.1 |
| Lint, format and type check | `bun lint`, `bun fmt`, `bun check` | bun 1.5.0 |
| Hosting | Caddy on the VM of the API serves the build and passes `/api` on | Caddy 2.11.9 |
| Security headers | `deploy/caddy/console.caddy`, with an enforced Content Security Policy | |
| Continuous integration | GitHub Actions on Linux | actions/checkout v7.0.1, actions/setup-node v7.2.0, oven-sh/setup-bun v2.2.0, actions/upload-artifact v7.0.2 |

## Layer notes

The reasons, risks and sources of each layer are in [docs/stack.md of lumio-web at b908448](https://github.com/lumio-pos/lumio-web/blob/b908448/docs/stack.md), except for the differences below. Some of these notes describe parts that the console does not have.

The code was copied from that commit too, except for the parts that come from [b867d33](https://github.com/lumio-pos/lumio-web/tree/b867d33): the title and the neutral tone of `StatusBanner`, the border of a read-only field, the session that is read again after a refusal, `Avatar`, `Checkbox`, `ConfirmDialog`, `RowMenu` and `SelectField`.

## Differences from lumio-web

| Difference | Reason |
|---|---|
| `orval.config.ts` takes every operation with the tag `platform`, not a list of operations | The console is the only client of that tag, so a page finds its operations without a change to the file. |
| The sign-in leads back to the page that the person wanted | A link to a shop or an invoice still opens it when the person has to sign in first. The address waits in the state of the history entry and not in the URL, where a link from outside could choose it. It is lost on the way through Google, and the start page opens then. |
| The sign-in starts with a code by email or with Google and has no way with a password | Decided on 26 December 2026 (LUM-363). The API checks the code of the email, or the answer of Google, and then the code of the authenticator app. A passkey signs in alone, or takes the place of the code of the app. |
| The set-up asks for a passkey or an authenticator app and for no password | Decided on 26 December 2026 (LUM-363). A passkey gets no recovery codes. Each try has a new challenge from the API, which makes a new secret for the app too, so the page of the app always shows the last one. |
| Everybody sees and changes only their own passkeys, at `/passkeys` | Decided on 26 December 2026 (LUM-363). The name in the menu leads there. After 10 minutes the API wants a new sign-in for a change, which leads back to the page. |
| Passkeys use the methods of the browser and no package | `parseCreationOptionsFromJSON`, `parseRequestOptionsFromJSON` and `toJSON` are in Chrome and Edge from 129, Firefox from 119 and Safari from 18.4 ([Chrome for Developers](https://developer.chrome.com/blog/passkeys-updates-chrome-129), checked on 26 December 2026). A browser without them shows no passkey button, and the set-up offers the app alone. |
| The sign-in shows the button of Google only when the API says that Google is on | Decided on 26 December 2026 (LUM-363). The page asks before it shows and waits at most half a second. Without an answer it has the email alone, so nothing on it moves later. |
| The email and every code are in the state of the page and nowhere else | A reload starts the sign-in again. |
| Google gets the whole page, and no script of Google runs here | Google sends the browser back to `/sign-in/google` with a code in the address. The router takes it out of the address and the history before the page sends it once. The page goes only to `https://accounts.google.com`, whatever address the API gives. |
| A page that Back brings out of the memory of the browser always loads again | In `lumio-web` a page without a session stays as it was. Here that page can hold what was typed for the sign-in. |
| The sign-in takes the place of the page 30 minutes after the last request of any tab | Decided on 26 December 2026 (LUM-381). The API ends the session by then, but the page would show the data of shops until its next request. The tabs share the time of the last request in `localStorage`, and nothing else is there. |
| A refused read reads the session again too, not only a refused write | A page asks only for what the session allows, so a refusal means that the role has changed, and the page has to close. |
| The router sets no `defaultPreloadStaleTime` | No page is loaded before somebody opens it, so the setting would do nothing. |
| `qrcode.react` draws the QR code for the authenticator app | `lumio-web` has no QR code. This one holds a secret, so no outside service may draw it. |
| The token of the set-up link leaves the address bar | In `lumio-web` the token of a link stays there. Here the link leads on to a page with an address of its own, and the token is only in memory, so after a reload the person opens the link again. |
| The set-up opens the console, and the guard checks whose session it is | The API starts a session with the set-up since LUM-361. An older one does not, and then somebody else can still be signed in in this browser. |
| `FailureBanner` is in `src/components`, not in the feature `auth` | The frame and the pages of every feature show it, and one feature cannot import another. |
| Every date is in WIB, whatever the time zone of the computer | The API counts the days of a subscription and of a transfer in WIB. The unit tests run in the time zone of New York, so a date of the computer fails them. |
| The date field has no date package | Its calendar takes only the objects of `@internationalized/date`, which React Aria Components brings along. So the form keeps the picked object, and turns it into the text for the API, such as `2026-12-24`, when it sends. |
| `index.html` has a title, and the root route sets none | Each page puts its own title before it, and the browser takes the first one. |
| The build writes no font into the stylesheet | In `lumio-web` every browser loads 10.7 kB of unused Cyrillic fonts with it. |
| No automatic reload when the file of a page does not load | When the server cannot be reached, a reload ends on the error page of the browser, and a file that fails slowly makes it repeat. Our own error page has a button for it. |
| CI runs the tests of all three browsers in one job, which installs the browsers itself | On 24 December 2026 they took half a minute together. `lumio-web` gives each browser a job in the Playwright image, whose version has to follow the one of `@playwright/test`. |
| The Content Security Policy is enforced from the first release, not Report-Only | Settled by the session on 24 December 2026. The build has no inline script. It has two texts for a `<style>` element, both of React Aria, and the policy names the hash of each: one for every button, one that a dialog adds on an iPhone or iPad. The browser tests run under the policy that the server sends, so an update that changes the first text fails them. Nothing tests the second one. Blocked, it only lets the page behind a dialog scroll along. |
| The policy starts with `default-src 'none'` | What the console does not use, such as a frame or a worker, stays off. `img-src` allows `data:`, because the build writes the illustrations into the code. |
| `Referrer-Policy` is `no-referrer`, not `strict-origin-when-cross-origin` | Settled by the session on 24 December 2026. The API reads `Origin` and `Sec-Fetch-Site` and no `Referer`, so nothing needs the address of a console page. |
| A person installs a release with `deploy/install` | This repository is public and holds no credential of the server ([CLAUDE.md](../CLAUDE.md), "Releases"). The script changes nothing when `caddy validate` refuses the whole Caddyfile, because one bad site file stops the API too at the next start of Caddy. |
| The files of an older version are not served after an install | A tab from before the install that opens a page for the first time gets the error page, whose button loads the new version. |
| CI has no Windows job | Assessment: nothing in the console depends on the operating system, and the build is made on Linux. |
| No page is designed for a phone | Lumio staff work on computers ([CLAUDE.md](../CLAUDE.md), "Working defaults"). |
| The dev server and the browser tests have ports of their own | Both apps and their tests can run on one machine at the same time. |
