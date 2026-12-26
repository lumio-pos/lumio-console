# Extend and suspend a shop (LUM-346)

How to try the screens before a release of `lumio-api` has the operations.

The contract is settled in LUM-357: `openapi.json`, "platform.md" and "billing.md" of `lumio-api` with the pull requests #163 and #165. They say what the operations do, who may call them and what each code means. [extend.openapi.json](extend.openapi.json) is the difference between that `openapi.json` and the one of v0.3.0, as far as the console needs it. It leaves out the descriptions that LUM-357 rewrote, because `merge.ts` can only add to one. [extend.handlers.ts](extend.handlers.ts) answers the operations with example data.

## Try the screens

`bun run dev:draft`, then open `http://localhost:5174`. Choose "Pakai kata sandi": any password and any code of 6 digits work. [sign-in.md](sign-in.md) has the codes for the way without a password.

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
