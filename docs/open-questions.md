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

## The team decides

### T1. Which Content Security Policy does the console send?

- **Options:**
  - `script-src 'self'` and `style-src 'self'` plus the hash of each `<style>` element React Aria Components adds.
  - The same with `style-src 'self' 'unsafe-inline'`.
  - A nonce, with a server step that rewrites the HTML for each response.
- **Recommendation:** Assessment: the first option with `object-src 'none'`, `base-uri 'none'` and `frame-ancestors 'none'`, in Report-Only mode first. `lumio-web` recommends the same in its T10, for the same stack.
- **Waits on it:** The headers of the web server and the first deploy.

### T2. Which browsers does the console support?

- **Options:**
  - The current and previous version of Chrome, Edge, Firefox and Safari on a computer.
  - The Vite default build target as the floor, phone browsers included.
- **Recommendation:** Assessment: the first option. Only Lumio staff use the console, so their browsers are known and can be kept up to date.
- **Waits on it:** Vite `build.target`, the browser test list and the layout of the first screens.

### T3. Are components copied from `lumio-web` or shared as a package?

- **Options:**
  - Copy a component when the console needs it.
  - Move shared components to a package that both apps install.
- **Recommendation:** Assessment: copy until a component has a third use. A package needs a release process of its own.
- **Waits on it:** The first screen that needs a component `lumio-web` has.
