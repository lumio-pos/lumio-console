# Browser tests

Playwright tests of the production build. The answers of the API are written in the tests.

`bun run test:e2e` builds the app and runs them, on a developer machine and in CI. They need the browsers once: `bunx playwright install chromium firefox webkit`.
