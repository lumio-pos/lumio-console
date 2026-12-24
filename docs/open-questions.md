# Open questions

Points that are not decided yet and that affect the console. How an open question is handled is set in [CONTRIBUTING.md, section Docs](../CONTRIBUTING.md#docs).

## The owner decides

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
