import { http } from "msw";
import { expect, onTestFinished, test, vi } from "vitest";
import { apiServer, fail } from "./testing/api-server.ts";
import { findSignInPage } from "./testing/signed-in.ts";
// Loading what main.tsx needs takes many seconds on a busy machine. Here it does
// not count towards the time limit of the test.
import "./providers.tsx";
import "./router.tsx";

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
});
