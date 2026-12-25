import { readdirSync } from "node:fs";
import { Readable } from "node:stream";
import type { RequestHandler } from "msw";
import type { Plugin } from "vite";

/**
 * Answers every request under /api/ from the `*.handlers.ts` beside this file,
 * in the mode `draft` of the dev server only.
 */
export function draftApi(): Plugin {
  return {
    name: "draft-api",
    apply: (_config, { command, mode }) =>
      command === "serve" && mode === "draft",
    async configureServer(server) {
      // Every other run of Vite reads this file too, and has no use for it.
      const { getResponse } = await import("msw");
      const files = readdirSync(import.meta.dirname)
        .filter((file) => file.endsWith(".handlers.ts"))
        .toSorted();

      async function answer(request: Request): Promise<Response> {
        // Vite keeps a loaded module, and with it the example data.
        const modules = await Promise.all(
          files.map((file) => server.ssrLoadModule(`/draft/${file}`)),
        );
        const handlers = modules.flatMap(
          (module) => module.handlers as RequestHandler[],
        );
        return (
          (await getResponse(handlers, request)) ??
          new Response(`No draft answers ${request.url}`, { status: 501 })
        );
      }

      server.middlewares.use((req, res, next) => {
        const { url = "", method = "GET", headers } = req;
        if (!url.startsWith("/api/")) return next();
        const hasBody = method !== "GET" && method !== "HEAD";
        const request = new Request(new URL(url, "http://localhost"), {
          method,
          headers: Object.entries(headers).map(([name, value]) => [
            name,
            String(value),
          ]),
          body: hasBody ? (Readable.toWeb(req) as ReadableStream) : null,
          duplex: "half",
        } as RequestInit);
        answer(request)
          .then(async (response) => {
            res.statusCode = response.status;
            res.setHeaders(response.headers);
            res.end(await response.text());
          })
          .catch(next);
      });
    },
  };
}
