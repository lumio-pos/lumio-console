/** How long the API keeps a session without a request. */
const IDLE_MS = 30 * 60_000;
const STORAGE_KEY = "lumio-console.last-request-at";

// For a browser that refuses the storage. The tab then counts for itself.
let lastRequestHere = 0;

/**
 * All tabs share the cookie, so a request in one keeps the session of the
 * others. The storage and not a message, because a frozen tab gets those late.
 */
export function noteRequest(): void {
  lastRequestHere = Date.now();
  try {
    localStorage.setItem(STORAGE_KEY, String(lastRequestHere));
  } catch {
    // The time of this tab is enough.
  }
}

/** Zero or less once the last request of all tabs is 30 minutes ago. */
export function idleTimeLeft(): number {
  return Math.max(lastRequestHere, lastRequestStored()) + IDLE_MS - Date.now();
}

function lastRequestStored(): number {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || 0;
  } catch {
    return 0;
  }
}
