# Extend and suspend a shop (LUM-346)

The proposal for `lumio-api`, and how to try its screens. [extend.openapi.json](extend.openapi.json) holds the same operations as a contract, and [extend.handlers.ts](extend.handlers.ts) answers them with example data.

## Operations

| Operation | Who | Body |
|---|---|---|
| `POST /platform/tenants/{tenantId}/extend` | `invoices.view` and `tenants.extend` | `days`, `stateEndsAt`, `reason` |
| `POST /platform/tenants/{tenantId}/suspend` | Owner role | `reason` |
| `POST /platform/tenants/{tenantId}/unsuspend` | Owner role | `reason` |

All three answer with the shop as `GET /platform/tenants/{tenantId}` does. `reason` has 1 to 200 characters. It is for the staff only: no operation of a shop returns it.

### Extend

Moves the end of the running trial or grace period `days` later, at the same hour. `stateEndsAt` is the end that the console showed. It protects against two people who extend at the same time, and it makes a second try after a lost answer safe.

- A role with the permission extends a shop once, by up to 30 days on a trial or 14 on a grace period. The Owner role may do it again and longer.
- On a trial the first paid period starts at the new end. The open invoice follows: its period, and its due date.
- On a grace period no invoice changes. The paid period still starts at the end of the last one, so the extra days are not free.

### Suspend and unsuspend

A shop can be suspended in any state of its subscription. From the next sync of each till it cannot sell or change data. A till that stays offline stops after 7 days at the latest. Sales it already made are still accepted. Reports and export stay open. The shop gets no new invoice, and the dates of the subscription run on. When the suspension ends, the shop returns to the state that its dates give.

Suspending is no permission, so no role can be given it.

## Refusals

| Status | Code | When |
|---|---|---|
| 409 | `E-700018` | No unpaid trial and no grace period is running: the shop has paid meanwhile, or its time is over |
| 409 | `E-700019` | The period does not end at `stateEndsAt`: somebody has extended it meanwhile, or the trial ran out and the grace period began. Field `stateEndsAt` |
| 403 | `E-700020` | The shop was extended before, and the role is not Owner |
| 403 | `E-700021` | More days than the role may add. Field `days` |
| 409 | `E-700022` | The shop is suspended: it cannot be extended, or suspended again |
| 409 | `E-700023` | The shop is not suspended, so there is nothing to end |

Extend checks in this order: 404 `E-700011`, `E-700022`, `E-700018`, `E-700020`, `E-700019`, `E-700021`. A role without the permission gets 403 `E-110011` as everywhere.

## Changes to what exists

- `PlatformPermission` has `tenants.extend`. It needs `invoices.view`, because the dialog shows the open invoice.
- `PlatformTenant` and `PlatformInvoiceTenant` have `suspendedAt`. The list of invoices shows it, and the dialog that marks an invoice paid then does not promise that the tills sell again.
- `PlatformTenantDetail` has `lastExtension` (`days`, `at`, `actorName`) and `suspension` (`at`, `actorName`, `reason`), each `null` when there is none. `subscription.status` stays the state that the dates give.
- `GET /platform/tenants` takes `state`: `trial`, `active`, `grace`, `read_only` or `suspended`. A suspended shop is only in `suspended`.
- `deletionScheduledAt` is not acted on while the shop is suspended, and the console does not show it.
- Two rules of `billing.md` change: an operation can now move the end of a trial by hand, and an extension of a trial moves `periodStart`, `periodEnd` and `dueAt` of the open invoice.
- The log has the actions `tenant.extend` (`state`, `days`, `endsAt`, `reason`), `tenant.suspend` and `tenant.unsuspend` (`reason`).

## Open points

The PRD does not decide these. The screens take the answer in the second column.

| Question | Answer of the screens |
|---|---|
| What happens to an invoice that is open when the shop is suspended? | It stays open and can be paid |
| What happens to an invoice that was due to be issued during the suspension? | It is issued after the suspension ends |
| Is a shop deleted 12 months after it stopped when it is suspended? | No date of deletion shows while it is suspended |
| Can a trial be extended after its first invoice is paid? | No, because a paid invoice never changes |
| Can a suspended shop be extended? | No, the suspension ends first |
| Who sees the reason of a suspension? | Every staff member who opens the shop, not only a role that sees the log |
| Has an extension by the Owner a longest length? | No. But a payment is refused after the period of its invoice has ended (`E-700017`), so a grace period longer than that period leaves a shop that sells and cannot pay. The API needs a limit there, or another period |
| How do the apps of the shop learn of the suspension, to stop the tills and to say how to contact Lumio? Is `sellingAllowed` false? | The console does not use it. The apps of the shop need an answer |
| Do an extension of a trial and one of a grace period count together? | Yes, a role extends a shop once in all |

## Try the screens

`bun run dev:draft`, then open `http://localhost:5174`. Any password and any code of 6 digits work.

- `bagas@example.com` has the role Keuangan, which may extend.
- `maya@example.com` is an Owner.

A change stays until the server stops. The dates move along with today, so "3 hari lagi" is always the same shop. Two browsers show what happens when somebody else was first.

The addresses start with `/shops/0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b`, and the table has the last four digits.

| Frame | Who | Address | Press |
|---|---|---|---|
| `19:98` Shop details, can be extended | Bagas | `…0001` | |
| `19:268` Extend, grace period | Bagas | `…0001` | "Perpanjang masa tenggang", a date 7 days later, a reason |
| `19:488` Extend, trial | Bagas | `…0002` | "Perpanjang masa coba", a date 14 days later, a reason |
| `19:689` Extend, errors | Bagas | `…0001` | "Perpanjang masa tenggang", a date over the limit, no reason, "Perpanjang" |
| `19:907` Shop details, extended | Bagas | `…0001` | After `19:268`, "Perpanjang" |
| `19:1059` Shop details, second extension | Bagas | `…0001` | After `19:907`, point at the button |
| `19:1204` Extend, Owner, second time | Maya | `…0001` | After `19:907`, "Perpanjang masa tenggang" |
| `19:1450` Shop details, more menu | Maya | `…0003` | The button "…" |
| `19:1627` Suspend | Maya | `…0003` | "…", "Bekukan toko" |
| `19:1835` Suspend, reason missing | Maya | `…0003` | After `19:1627`, "Bekukan toko" without a reason |
| `19:2044` Shop details, suspended | Maya | `…0003` | After `19:1627`, a reason, "Bekukan toko" |
| `19:2234` Unsuspend | Maya | `…0003` | After `19:2044`, "Aktifkan lagi" |
| `19:2452` Shops, filtered by suspended | Maya | `/shops?state=suspended` | After `19:2044` |
| `19:5110` Activity log, its sentences | Maya | `/log` | After an extension and a suspension |

`…0004` is a shop that has stopped, and `…0005` a trial without an invoice.
