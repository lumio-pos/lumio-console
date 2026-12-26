# Sign in with an email code (LUM-363)

How to try the screens before a release of `lumio-api` has the operations.

The contract is settled in LUM-361: `openapi.json` and "platform.md" of `lumio-api` say what the operations do and what each code means. [sign-in.openapi.json](sign-in.openapi.json) is the difference between that `openapi.json` and the one of v0.3.0, as far as the console needs it. It leaves out what `merge.ts` cannot do: descriptions that LUM-361 rewrote, and the password of `completePlatformSetup`, which is no longer required. The console still sends one. [sign-in.handlers.ts](sign-in.handlers.ts) answers the operations with example data.

## Try the screens

`bun run dev:draft`, then open `http://localhost:5174/sign-in`. No email goes out. The people are the ones of [extend.md](extend.md): `bagas@example.com` and `maya@example.com`.

| Code | What it does |
|---|---|
| `7K2-M9QX-B4T` | The code of every email. Any other code is wrong, and so is this one for an address of nobody. |
| `000000`, or `00000-00000` as a recovery code | A wrong second step. |
| `111111` | The second step as after its 10 minutes. |
| Any other 6 digits, or 10 characters as a recovery code | Signs in. |

The frames are in the section "Sign in without a password" of the page Auth.

| Frame | Press |
|---|---|
| Email | |
| Email and password | "Pakai kata sandi" |
| Email code | An email, "Kirim kode" |
| Email code, sent again | "Kirim lagi" |
| Email code, refused | Any other 10 characters, "Lanjut" |
| Authenticator, refused | The code of the email, "Lanjut", `000000`, "Masuk" |
| Recovery code | The code of the email, "Lanjut", "Pakai kode pemulihan" |
| Time is up | The code of the email, "Lanjut", `111111`, "Masuk" |

The set-up starts a session too. Open `http://localhost:5174/setup#token=` with 64 times the letter `a` behind it. Any password from 8 characters on and any code but `000000` go through, and "Masuk ke Console" opens the console as Bagas.
