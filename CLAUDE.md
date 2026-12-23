# CLAUDE.md

The platform console of Lumio, a multi-tenant cloud point of sale for retail and counter-service F&B in Indonesia. It is the web app in which Lumio staff run the business. The backend is the `lumio-api` repository.

@CONTRIBUTING.md

## Fixed

Decided by the owner on 23 December 2026 (PRD LUM-A-36):

- The console is for Lumio staff only. Users of a shop never sign in to it, and staff accounts are separate from the accounts of a shop.
- It has a repository of its own and is served at `console.lumiopos.com`. The repository is public, because GitHub Actions is free for public repositories. So no secret, server address, or personal data goes into it, and hiding something in the console protects nothing: the API refuses what a role lacks.
- Every staff member signs in with a second factor.
- Owner is the only built-in staff role. The Owner creates every other role and picks what it may do.
- Suspending a shop, managing staff and roles, and extending a shop beyond the limit belong to the Owner role only.
- Lumio staff see the sales of a shop only after the shop allows it. This binds the platform Owner too.

Working defaults, which the owner can overturn:

- The stack is the one of `lumio-web`: bun, Vite, React, TanStack Router and Query, React Aria Components, CSS Modules on the Lumio tokens. No outside component library or theme.
- The user interface is in Indonesian.
- The console and the API share one origin in the browser, with every API route under `/api`. The proxy of the console removes the prefix.

## Docs

The index is [docs/README.md](docs/README.md).

- [docs/stack.md](docs/stack.md): the stack of the console and where it differs from `lumio-web`.
- [docs/open-questions.md](docs/open-questions.md): every point not decided yet. Open points live only there.

## API contract

The API is REST. Its contract is the `openapi.json` of a `lumio-api` release, which this repository will commit unchanged together with the first page that calls the API. When the console needs something the file does not describe, ask the owner for the API change instead of guessing.

## UI language

Indonesian. The writing rules are in layer 15 of [docs/stack.md of lumio-web](https://github.com/lumio-pos/lumio-web/blob/develop/docs/stack.md).

## Run

- `bun run dev`: the app on `http://localhost:5174`. It sends `/api` to an API on `http://127.0.0.1:8080`. No page calls the API yet.
- `bun run test:e2e`: browser tests, described in [e2e/README.md](e2e/README.md).

## Checks

CI runs these on Linux (`.github/workflows/ci.yml`). A change to one list changes the other in the same pull request.

```
bun install
bun lint
bun fmt --check
bun check
bun check -p e2e
bun run test
bun run build
bun run test:e2e
```

- `bun fmt` writes the format and `bun lint --fix` applies the lint fixes. Markdown files are not formatted.
- Unit tests run with `bun run test`. `bun test` starts bun's own test runner.
- The browser tests need `bunx playwright install chromium firefox webkit` once per machine.
- Keep `lint`, `fmt` and `check` out of the `package.json` scripts: a script with that name replaces the bun command.

## Releases

Tags follow `CONTRIBUTING.md`, section "Releases". Where the version is set is not set up yet. Who uploads the build is in [docs/open-questions.md](docs/open-questions.md).

## Claude Code

- Always loaded: `.claude/rules/git-workflow.md`, `code-quality.md`, `subagents.md`.
- No path rules yet. A path rule is added when the code it governs exists.
- Agents: researcher, research-lead, implementer, designer, reviewer. When to use each is in `.claude/rules/subagents.md`.
