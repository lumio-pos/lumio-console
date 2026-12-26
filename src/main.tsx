import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "./styles/lumio-tokens.css";
import "./styles/global.css";
import { createQueryClient } from "./lib/query-client.ts";
import { Providers } from "./providers.tsx";
import { createAppRouter } from "./router.tsx";

// The router reloads the tab when it recognises the message of a page file that
// did not load. While the server cannot be reached, that swaps the app for the
// error page of the browser. Under another message it shows our error page.
window.addEventListener("vite:preloadError", (event) => {
  event.payload.message = `Page not loaded: ${event.payload.message}`;
});

// Back can bring a whole page out of the memory of the browser, with the data
// of a person who has signed out since then. Unlike in lumio-web a page without
// a session loads again too, because the sign-in holds what was typed for its
// next page.
window.addEventListener("pageshow", ({ persisted }) => {
  if (!persisted) return;
  // The kept page stays in use until the server answers.
  document.body.hidden = true;
  window.location.reload();
});

const queryClient = createQueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers queryClient={queryClient}>
      <RouterProvider router={createAppRouter(queryClient)} />
    </Providers>
  </StrictMode>,
);
