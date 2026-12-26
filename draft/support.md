# Till health and support access, contract draft

Slice 3 of the platform console: stories 10 and 11 of the PRD "Platform console". Nothing here is built in `lumio-api`. `support.openapi.json` holds what is new, and `support.handlers.ts` answers it with example data. Paths and errors follow the conventions of the released contract. "Tenant" is the shop of the PRD, and "staff" is the staff of Lumio.

## Scope

- Till health shows a permitted role the state of every till of a tenant without the consent of the tenant: last contact, when it locks, and how many operations failed, with their codes and times. It never holds the content of an operation.
- Support access shows the sales and the failed operations of a tenant to one staff member, after the tenant allowed that person. It ends 24 hours after the answer, or when the tenant ends it. The built-in Owner role needs the same consent.
- Every read under support access is an entry in the log of the console and in the history of the tenant.
- Nothing can be changed with it, and no answer holds a PIN, a password or a token in any form, not even as a hash or a mask.
- Not in this draft: the operations with which the tenant allows, refuses and ends access, and its history. They belong to the web back office.

## Permissions

New in `PlatformPermission`. The Owner role holds them all.

| Permission | Meaning |
|---|---|
| `tills.view` | See the state of the tills of every tenant. |
| `support-access.request` | Ask a tenant for access, and read its sales while that access runs. It does not need `tills.view`. |

## Operations

All of them need the cookie of the console, and the one unsafe operation needs `x-csrf-token`. All of them can answer 401 `E-110006`, 403 `E-110011` without the permission, and 404 `E-700011` for an unknown tenant.

### Till health, with `tills.view`

| Operation | Path | Does | Refuses |
|---|---|---|---|
| `listPlatformTills` | `GET /platform/tenants/{tenantId}/tills` | Every connected till, by outlet and then name. No pages. `locksAt` is 7 days after `lastContactAt`. | |
| `listPlatformTillFailedOperations` | `GET /platform/tenants/{tenantId}/tills/{deviceId}/failed-operations` | The failed operations of one till with code and time, newest first, by cursor. | 404 `E-170001` for a till that is not one of this tenant. |

Neither writes an entry in the log.

### Asking, with `support-access.request`

| Operation | Path | Does | Refuses |
|---|---|---|---|
| `getPlatformSupportAccess` | `GET /platform/tenants/{tenantId}/support-access` | The latest request of the caller, or `null` when there is none. Never the request of another person. | |
| `createPlatformSupportAccess` | `POST /platform/tenants/{tenantId}/support-access` | Asks the tenant, with a reason of 1 to 200 characters. The `id` is made by the client, so the same request sent twice is one request and answers 200. | 400 for an empty or long reason. 409 `E-700031` while a request of the caller waits or runs. 409 `E-100009` for an `id` that was used with another reason. |

`state` is `waiting`, `refused`, `running` or `ended`. The API works it out at every read, so an access that is over is `ended` at once. `endedByShopAt` is set only when the tenant ended it before `expiresAt`.

### Reading, with `support-access.request` and a running access

| Operation | Path | Does | Refuses |
|---|---|---|---|
| `listPlatformSupportSales` | `GET /platform/tenants/{tenantId}/support-access/sales` | The items of `listSales`, newest first, by cursor, with the filters `outletId`, `businessDateFrom` and `businessDateTo`. Without `businessDateTo` it goes up to today where the outlet is, and the entry in the log names that day. | 400 `E-600001` when the first day is after the last, `E-600002` for more than 93 days. |
| `getPlatformSupportSale` | `GET /platform/tenants/{tenantId}/support-access/sales/{saleId}` | The answer of `getSale`, with `costAmount` always `null`. | 404 `E-400001` |
| `listPlatformSupportFailedOperations` | `GET /platform/tenants/{tenantId}/support-access/failed-operations` | The failed operations of every till, newest first, by cursor, with the filter `outletId`. | |
| `getPlatformSupportFailedOperation` | `GET /platform/tenants/{tenantId}/support-access/failed-operations/{operationId}` | What the server could read of one operation: type, total, payments, cashier, and the path of the field that was wrong. A part it could not read is `null`. | 404 `E-700032` |

All four answer 403 `E-700030` when the caller has no running access to this tenant. That is decided at every request, so the first request after the end is refused.

## New error codes

| Code | Status | Meaning |
|---|---|---|
| `E-700030` | 403 | The caller has no running support access to this tenant. |
| `E-700031` | 409 | A request of the caller waits for its answer, or access runs. |
| `E-700032` | 404 | No such failed operation in this tenant. |

`E-700019` to `E-700025` belong to the extension and the suspension, see [extend.md](extend.md).

## Log

`PlatformAuditEntry` gets the field `actorKind`: `staff`, `shop` or `server`. For `shop`, `actorName` is the person of the tenant and `actorStaffId` is `null`.

| Action | Actor | Details |
|---|---|---|
| `support_access.request` | staff | `reason` |
| `support_access.allow` | shop | `staffName`, `expiresAt` |
| `support_access.refuse` | shop | `staffName` |
| `support_access.end` | shop | `staffName` |
| `support_access.list_sales` | staff | `outletName` (`null` for all), `businessDateFrom`, `businessDateTo` |
| `support_access.open_sale` | staff | `receiptNumber` |
| `support_access.list_failed_operations` | staff | `outletName` (`null` for all) |
| `support_access.open_failed_operation` | staff | `errorCode`, `deviceName`, `outletName` |

A list writes one entry for its first page and none for the pages after it. The end after 24 hours writes none, because nobody did it and `expiresAt` is in the entry of the consent.

## The frames

`bun run dev:draft`, then open `http://localhost:5174`. It shows this draft and the one of [extend.md](extend.md) with the same shops and people. Choose "Pakai kata sandi": any password and any code of 6 digits work.

- `intan@example.com` has the role Dukungan.
- `maya@example.com` is an Owner.

A change stays until the server stops, and "today" is the day it started. The addresses under `/api/draft/support/` stand in for the shop: open one in the browser, and it answers the request of the person who is signed in and leads to the page that shows the result.

The addresses of shops start with `/shops/0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b`, and the table has the last four digits.

| Frame | Who | Address | Press |
|---|---|---|---|
| `19:2617` Shop details, till health | Intan | `…0006` | |
| `19:2851` Till health, failed operations | Intan | `…0006` | The row "Kasir A" of Kemang |
| `19:3131` Shop details, no till yet | Intan | `…0005` | |
| `19:3238` Ask for access | Intan | `/api/draft/support/close` | "Minta akses" |
| `19:3509` Shop details, waiting for the shop | Intan | `/api/draft/support/ask` | |
| `19:3745` Shop details, refused | Intan | `/api/draft/support/refuse` | |
| `19:3982` Shop details, access running | Intan | `/api/draft/support/allow` | |
| `19:4219` Support access, sales | Intan | `/api/draft/support/allow` | "Buka penjualan" |
| `19:4458` Support access, sale | Intan | After `19:4219` | The row `SDR-A-000418` |
| `19:4732` Support access, failed operation | Intan | After `19:4219` | "Operasi gagal", then the first "Lihat isi" |
| `19:4890` Support access, ended by the shop | Intan | `/api/draft/support/end` | |
| `63:2928` Support access, ended after 24 hours | Intan | `/api/draft/support/expire` | |
| `19:4976` Create role, six permissions | Maya | `/roles` | "Buat peran" |
| `19:5110` Activity log | Maya | `/log` | After some of the addresses above |

`/api/draft/support/close` forgets every request. The access of one person is not the access of the other, the Owner included. For the Owner, the pages of [extend.md](extend.md) show the tills and the access as well.

Between midnight and 02:00 the sales of the last two hours belong to the day before, so "Hari ini" shows fewer of them.

## Open points

The PRD does not answer these. The screens take the first answer.

1. **Can support take back a request?** No. It waits until the tenant answers. Without an answer it waits for ever, so an end after some days may be needed.
2. **Does the tenant end one access or all of them?** One. The entry in the log names no person, as in the frame, although two people can have access at the same time.
3. **How soon can support ask again after a refusal?** At once.
4. **Which day is "Hari ini"?** It starts at the day in WIB and has no last day, so an outlet in WITA or WIT that is a day ahead is in it. An outlet can also close its business day later than midnight, and its sales after midnight are then under "Kemarin".
5. **Is a page of a list after the first an entry of its own?** No. The entry of the list names the outlet and the days.
6. **Which tills are in till health?** The connected ones. A till that was removed is not listed, and its failed operations show only under support access.
7. **How long is a failed operation kept, and does it leave the list when somebody has handled it?** It stays. The console has no button for it.
8. **Does the reason of a refusal reach support?** No, the frame has none.
