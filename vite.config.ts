import { readFileSync } from "node:fs";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { draftApi } from "./draft/server.ts";

const siteFile = "deploy/caddy/console.caddy";
const policy = /Content-Security-Policy "(.+)"/.exec(
  readFileSync(siteFile, "utf8"),
)?.[1];
if (!policy) throw new Error(`${siteFile} has no Content-Security-Policy`);

export default defineConfig({
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    draftApi(),
  ],
  build: {
    // Vite writes files under 4 kB into the stylesheet. Every visitor would
    // then load the Cyrillic fonts, which no page uses, and the Content
    // Security Policy would have to allow fonts from data: URLs. The
    // illustrations keep the default, because an error page also shows offline.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
  server: {
    // Next to lumio-web, which holds 5173. The API accepts writes from a known
    // origin only, so a taken port has to stop the start instead of moving the
    // app to the next one.
    port: 5174,
    strictPort: true,
    proxy: {
      // The API serves its routes without the /api prefix. The Origin header
      // passes through unchanged, because the API checks it.
      "/api/": {
        target: "http://127.0.0.1:8080",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  preview: {
    // The preview would take over the proxy above. The browser tests answer the
    // API themselves, and a request that a finished test leaves behind must not
    // reach an API on this machine.
    proxy: {},
    // So the browser tests fail on a page that the policy of the server breaks,
    // such as after an update that changes a style element of React Aria.
    headers: { "Content-Security-Policy": policy },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["src/testing/setup.ts"],
    // On a busy machine the default 5 seconds run out in tests that take 3 on a
    // quiet one. It has to stay above asyncUtilTimeout in the setup file.
    testTimeout: 15_000,
    include: ["src/**/*.test.{ts,tsx}"],
    // Far from WIB, so that a date in the time zone of the computer fails.
    env: { TZ: "America/New_York" },
  },
});
