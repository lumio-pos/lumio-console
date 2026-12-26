# Sign in and set up without a password (LUM-363)

How to try the screens before a release of `lumio-api` has the operations.

The contract is settled in LUM-361: `openapi.json` and "platform.md" in the `develop` of `lumio-api` say what the operations do and what each code means. [sign-in.openapi.json](sign-in.openapi.json) is the difference between that `openapi.json` and the one of v0.3.0, as far as the console needs it. An operation or a schema with `x-replaces` takes the place of the one in v0.3.0. [sign-in.handlers.ts](sign-in.handlers.ts) answers the operations with example data.

`E-700032` means that Google did not answer. [support.openapi.json](support.openapi.json) has the same code for a failed operation that does not exist, and takes another number later (LUM-347). The same goes for `E-700030` and `E-700031`, which are about passkeys in the API.

## Try the screens

`bun run dev:draft`, then open `http://localhost:5174/sign-in`. No email goes out. The people are the ones of [extend.md](extend.md): `bagas@example.com` and `maya@example.com`.

| Code | What it does |
|---|---|
| `7K2-M9QX-B4T` | The code of every email. Any other code is wrong, and so is this one for an address of nobody. |
| `000000`, or `00000-00000` as a recovery code | A wrong second step. |
| `111111` | The second step as after its 10 minutes. |
| Any other 6 digits, or 10 characters as a recovery code | Signs in. |

Google is turned on. `http://localhost:5174/api/draft/google/off` turns it off and opens the sign-in without the button, and `http://localhost:5174/api/draft/google/on` turns it on again.

"Masuk dengan Google" opens a page of the example server that stands in for Google. Each link on it leads back to the console.

| Link | What it does |
|---|---|
| `bagas@example.com`, `maya@example.com` | The second step of this person, with the codes of the table above. |
| An account that nobody in the console has | Refused. |
| Google does not answer the API | `E-700032` |
| Google was turned off in between | `E-700036` |
| Cancel | Back without a code. |

"Masuk dengan passkey" knows the passkeys that this example server has seen since its start. Make one in the set-up first (below). The browser keeps its passkeys, so after a restart of the server an old one is refused. The server compares the challenge and does not check the signature. Open the console at `localhost`, because a passkey does not work at `127.0.0.1`.

The frames are in the section "Sign in without a password" of the page Auth.

| Frame | Press |
|---|---|
| Email / With Google | |
| Email | Open `/api/draft/google/off` |
| Email code | An email, "Kirim kode" |
| Email code, sent again | "Kirim lagi" |
| Email code, refused | Any other 10 characters, "Lanjut" |
| Authenticator, refused | The code of the email, "Lanjut", `000000`, "Masuk" |
| Recovery code | The code of the email, "Lanjut", "Pakai kode pemulihan" |
| Authenticator after Google | "Masuk dengan Google", `bagas@example.com` |
| Google account refused | "Masuk dengan Google", "An account that nobody in the console has" |
| Passkey not finished | "Masuk dengan passkey", then close the dialog |
| Passkey refused | "Masuk dengan passkey" with a passkey from before a restart |
| Authenticator or passkey | Not here: nobody on the example server has both |
| Passkey only | A set-up with a passkey, "Keluar", then `bagas@example.com` with the code of the email |
| Passkeys: list, add, remove | Sign in as Maya, then her name at the bottom of the menu |
| Passkeys: empty | Sign in as Bagas, then his name |
| Sign in again | `/api/draft/session/old`, then add or remove. So does a session of more than 10 minutes |
| Only way in | A set-up with a passkey, then remove it |
| Time is up | The code of the email, "Lanjut", `111111`, "Masuk" |

The set-up starts a session too. Open `http://localhost:5174/setup#token=` with 64 times the letter `a` behind it. "Buat passkey" opens the dialog of the browser and then the console as Bagas. Behind "Pakai aplikasi autentikator" any code but `000000` goes through, and "Masuk ke Console" opens the console. Each set-up takes away the passkeys that Bagas had.
