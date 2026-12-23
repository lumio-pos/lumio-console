import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "./styles/lumio-tokens.css";
import "./styles/global.css";
import { sessionQuery } from "./features/auth/session.ts";
import { createQueryClient } from "./lib/query-client.ts";
import { Providers } from "./providers.tsx";
import { createAppRouter } from "./router.tsx";

// The router reloads the tab when it recognises the message of a page file that
// did not load. While the server cannot be reached, that swaps the app for the
// error page of the browser. Under another message it shows our error page.
window.addEventListener("vite:preloadError", (event) => {
  event.payload.message = `Page not loaded: ${event.payload.message}`;
});

const queryClient = createQueryClient();

// Back can bring a whole page out of the memory of the browser, with the data
// of a person who has signed out since then. A page without a session stays as
// it was, with everything typed.
window.addEventListener("pageshow", ({ persisted }) => {
  if (persisted && queryClient.getQueryData(sessionQuery.queryKey)) {
    window.location.reload();
  }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers queryClient={queryClient}>
      <RouterProvider router={createAppRouter(queryClient)} />
    </Providers>
  </StrictMode>,
);
