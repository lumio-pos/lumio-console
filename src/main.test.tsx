import { http } from "msw";
import { expect, onTestFinished, test, vi } from "vitest";
import { apiServer, fail } from "./testing/api-server.ts";
import { findSignInPage } from "./testing/signed-in.ts";

test("a page that the browser kept is hidden and loads again on Back", async () => {
  apiServer.use(
    http.get("/api/platform/auth/get-session", () => fail(401, "E-110006")),
  );
  document.body.innerHTML = '<div id="root"></div>';
  await import("./main.tsx");
  await findSignInPage();
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  onTestFinished(() => {
    vi.unstubAllGlobals();
    document.body.hidden = false;
  });

  // Every load ends with this event, so a reload here would never stop.
  window.dispatchEvent(
    new PageTransitionEvent("pageshow", { persisted: false }),
  );
  expect(reload).not.toHaveBeenCalled();
  expect(document.body).toBeVisible();

  window.dispatchEvent(
    new PageTransitionEvent("pageshow", { persisted: true }),
  );
  expect(reload).toHaveBeenCalledOnce();
  expect(document.body).not.toBeVisible();
  // The import loads the whole app, which takes seconds on a busy machine.
}, 20_000);
