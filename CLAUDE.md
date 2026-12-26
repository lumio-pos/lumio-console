# CLAUDE.md

The platform console of Lumio, a multi-tenant cloud point of sale for retail and counter-service F&B in Indonesia. It is the web app in which Lumio staff run the business. The backend is the `lumio-api` repository. Issues of the console have the Platform `Web Internal`.

@CONTRIBUTING.md

## Fixed

Decided by the owner on 23 December 2026 (PRD LUM-A-36):

- The console is for Lumio staff only. Users of a shop never sign in to it, and staff accounts are separate from the accounts of a shop.
- It has a repository of its own and is served at `console.lumiopos.com`. The repository is public (LUM-154, decided after the PRD), because GitHub Actions is free for public repositories. So no secret, server address, or personal data goes into it, and hiding something in the console protects nothing: the API refuses what a role lacks.
- Every staff member signs in with a second factor.
- Owner is the only built-in staff role. The Owner creates every other role and picks what it may do.
- Suspending a shop, managing staff and roles, and extending a shop beyond the limit belong to the Owner role only. The limit is one extension per shop, by up to 30 days on a trial or 14 days on a grace period.
- Lumio staff see the sales of a shop only after the shop allows it. This binds the platform Owner too.

## Working defaults

The owner can overturn these:

- The stack is the one of `lumio-web`: bun, Vite, React, TanStack Router and Query, React Aria Components, CSS Modules on the Lumio tokens. No outside component library or theme.
- The console and the API share one origin in the browser, with every API route under `/api`. The proxy of the console removes the prefix.
- A component that `lumio-web` has is copied when a page needs it. The two apps share no package.
- The console is for computers, in the two newest versions of Chrome, Edge, Firefox and Safari. A window 320 px wide still works, for people who zoom in, but no page is designed for a phone. Settled by the session on 24 December 2026.
- The log gets a filter by date once `listPlatformAuditEntries` has `from` and `to` (LUM-349). Settled by the session on 25 December 2026.
- The list of shops gets a filter by state together with the operations of LUM-346, and the order by its end later, before there are 50 shops. Settled by the session on 25 December 2026.

## Docs

The index is [docs/README.md](docs/README.md). Open points live only in [docs/open-questions.md](docs/open-questions.md). [docs/stack.md](docs/stack.md) links to the layer notes of `lumio-web` instead of repeating them.

## API contract

The API is REST. Its contract is `openapi.json`, the unchanged file of a `lumio-api` release. `bun run gen:api` writes the client in `src/lib/api/generated` from it, with every operation that has the tag `platform`. `draft/*.openapi.json` proposes operations that no release has yet, and the client has them too. When a release brings them, the files of that slice in `draft/` go. Commit the output and never edit it by hand. When the console needs something the file does not describe, ask the owner for the API change instead of guessing.

## UI language

Indonesian, which the owner can overturn too. The writing rules are in the layer "Localisation" of [docs/stack.md of lumio-web](https://github.com/lumio-pos/lumio-web/blob/develop/docs/stack.md).

## Run

- `bun run dev`: the app on `http://localhost:5174`. It passes `/api` on to an API on `http://127.0.0.1:8080`. That API needs `LUMIO_CONSOLE_ORIGIN=http://localhost:5174`, `LUMIO_OPERATOR_DATABASE_URL` and `LUMIO_CONSOLE_KEY`, which its README describes. Without them it answers every path under `/platform` with 404. Sign in with Chrome or Firefox, because Safari drops the session cookie over `http`.
- `bun run dev:draft`: the app on example data, for the screens whose operations `lumio-api` does not have yet. Every request under `/api` is answered from `draft/*.handlers.ts`. Each `draft/*.md` says what its operations do, how to sign in, and how to open each frame of Figma.
- `bun run gen:api`: writes the API client again after a change to `openapi.json`, `draft/*.openapi.json` or `orval.config.ts`.
- `bun run test:e2e`: builds the app and runs the browser tests in `e2e/` against that build. The tests answer the API themselves.

## Checks

CI runs these on Linux (`.github/workflows/ci.yml`). A change to one list changes the other in the same pull request.

```
bun ci
bun lint
bun fmt --check
bun check
bun check -p e2e
bun run test
rm src/routeTree.gen.ts
bun run build
git diff --exit-code src/routeTree.gen.ts
bun run gen:api
git diff --exit-code src/lib/api/generated
bun run test:e2e
```

- `bun fmt` writes the format and `bun lint --fix` applies the lint fixes. Markdown files are not formatted.
- Unit tests run with `bun run test`. `bun test` starts bun's own test runner.
- The tests and the build write `src/routeTree.gen.ts` again when the routes changed. The first `git diff` fails until that file is staged or committed. When two files claim one route, both go on with the old file, so it is removed before the build.
- The second `git diff` fails when the committed API client does not match `openapi.json`.
- The job `package` of CI is not in the list. It packs the build and tries `deploy/install` with a real Caddy and the Caddyfile of `lumio-api` at the commit `LUMIO_API_COMMIT`. `deploy/test` overwrites the Caddy of the machine, so it runs on a CI runner only. Update the commit when `lumio-api` changes its files in `deploy/caddy`.
- The browser tests need `bunx playwright install` once per machine, and again when the version of `@playwright/test` changes.
- Keep `lint`, `fmt` and `check` out of the `package.json` scripts: a script with that name replaces the bun command.

## Releases

- The version is `version` in `package.json`.
- Tag `vX.Y.Z`, release name `vX.Y.Z`.
- The GitHub Release carries `lumio-console-X.Y.Z.tar.gz` and `lumio-console-X.Y.Z.tar.gz.sha256`, which `/release` attaches. They are the artifact `lumio-console-X.Y.Z` of the CI run for the push of the merge commit to `main`. Find that run with `gh run list --workflow ci.yml --event push --branch main --commit <merge commit>`, wait until it passes, and get them with `gh run download <run-id> --name lumio-console-X.Y.Z --dir <empty directory outside the repository>`.
- Publishing the GitHub Release deploys nothing. A person copies both files to `/root` on the server, because this public repository holds no credential of the server. Settled by the session on 24 December 2026.
- To install, as root in `/root`:
  ```
  sha256sum --check lumio-console-X.Y.Z.tar.gz.sha256
  tar --no-same-owner -xzf lumio-console-X.Y.Z.tar.gz
  lumio-console-X.Y.Z/deploy/install lumio-console-X.Y.Z.tar.gz
  ```
  The last line says `lumio-console-X.Y.Z is served`. When a step fails, the version from before goes on.
- To go back to a version that is in `/opt/lumio-console/releases`: `/opt/lumio-console/current/deploy/install lumio-console-X.Y.Z`. `current` is the version that is served, so its script does the work.

## Claude Code

- Always loaded: `.claude/rules/git-workflow.md`, `code-quality.md`, `subagents.md`.
- No path rules yet. A path rule is added when the code it governs exists.
- Agents: researcher, research-lead, implementer, designer, reviewer. When to use each is in `.claude/rules/subagents.md`.
