import { http } from "msw";
import { vi } from "vitest";
import type {
  PlatformRole,
  PlatformStaff,
} from "../lib/api/generated/model/index.valibot.ts";
import { apiServer, ok } from "./api-server.ts";
import { session } from "./session.ts";

type Team = { people: PlatformStaff[]; roles: PlatformRole[] };

/** Every change that arrived, and what came with it. */
export const sent = vi.fn<(request: string, body: unknown) => void>();

/**
 * The API for an Owner. It answers from this object, so a test changes it for
 * what happens behind the page.
 */
export function serveTeam(team: Team): Team {
  sent.mockClear();
  apiServer.use(
    http.get("/api/platform/auth/get-session", () => ok(session())),
    http.get("/api/platform/roles", () =>
      ok(team.roles, { total: team.roles.length }),
    ),
    http.get("/api/platform/staff", ({ request }) => {
      const roleId = new URL(request.url).searchParams.get("roleId");
      const found = team.people.filter(
        ({ role }) => roleId === null || role.id === roleId,
      );
      return ok(found, { total: found.length });
    }),
  );
  return team;
}

/** What the API does and says from now on when this change arrives. */
export function answerChange(
  change: `${"POST" | "PATCH" | "DELETE"} ${string}`,
  answer: () => Response | Promise<Response>,
): void {
  const [method = "", path = ""] = change.split(" ");
  apiServer.use(
    http.all(`/api/platform${path}`, async ({ request }) => {
      if (request.method !== method) return undefined;
      const text = await request.text();
      sent(change, text === "" ? undefined : JSON.parse(text));
      return answer();
    }),
  );
}
