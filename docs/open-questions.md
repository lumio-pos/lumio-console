# Open questions

Points that are not decided yet and that affect the console. How an open question is handled is set in [CONTRIBUTING.md, section Docs](../CONTRIBUTING.md#docs).

The team means the owner and whoever builds the console.

## The owner decides

### O1. How is the console deployed to `console.lumiopos.com`, and who uploads the build?

- **Options:**
  - A tag workflow builds `dist` and attaches it to the GitHub Release, and it is copied to the server by hand.
  - A tag workflow builds it and a deploy step with credentials puts it on the server.
  - The build is made and uploaded by hand.
- **Recommendation:** Assessment: the first option, which keeps no server credential in a public repository. `lumio-web` recommends the same in its T9.
- **Waits on it:** The release job, the `/release` steps, the web server block of the host and the "Releases" section of [CLAUDE.md](../CLAUDE.md).

### O2. Can the list of shops be filtered by state and sorted by the end of it?

- **Options:**
  - Both, as the design draws them: "Semua status" beside the search, and the order "Paling cepat berakhir".
  - Neither. The list has the search and the orders by name and by sign-up.
- **Recommendation:** Assessment: the first option, because it shows at once which shops stop selling next. The API has neither yet.
- **Waits on it:** The parameters of `listPlatformTenants` and the toolbar of the list. Until then the console has the second option.

### O3. Can the log of staff actions be filtered by date?

- **Options:**
  - A fourth filter "Tanggal", as the design draws it.
  - No date filter. The log has the filters by person, shop and action, and "Muat lebih banyak" reaches older entries.
- **Recommendation:** Assessment: the first option, because without it an entry from months ago is found only after many presses. The API has no date parameter yet.
- **Waits on it:** A parameter of `listPlatformAuditEntries` and the fourth filter of the log. Until then the console has the second option.

## The team decides

### T1. Which Content Security Policy does the console send?

- **Options:**
  - `script-src 'self'` and `style-src 'self'` plus the hash of each `<style>` element React Aria Components adds.
  - The same with `style-src 'self' 'unsafe-inline'`.
  - A nonce, with a server step that rewrites the HTML for each response.
- **Recommendation:** Assessment: the first option with `object-src 'none'`, `base-uri 'none'` and `frame-ancestors 'none'`, in Report-Only mode first. `lumio-web` recommends the same in its T10, for the same stack. The build writes the small illustrations into the code as `data:` images, so `img-src` has to allow `data:`.
- **Waits on it:** The headers of the web server and the first deploy.
