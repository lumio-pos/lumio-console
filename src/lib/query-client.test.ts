import {
  MutationObserver,
  onlineManager,
  QueryObserver,
} from "@tanstack/react-query";
import { expect, onTestFinished, test, vi } from "vitest";
import { hold } from "../testing/hold.ts";
import { session } from "../testing/session.ts";
import { getGetPlatformSessionQueryKey } from "./api/generated/endpoints.ts";
import { ApiError, ApiTimeoutError } from "./api/request.ts";
import { createQueryClient } from "./query-client.ts";

function goOffline() {
  onlineManager.setOnline(false);
  onTestFinished(() => onlineManager.setOnline(true));
}

test.each([
  { name: "a refusal", error: new ApiError(401), calls: 1 },
  { name: "an outage", error: new ApiError(503), calls: 3 },
  { name: "a timeout", error: new ApiTimeoutError(), calls: 1 },
])(
  "a query that fails with $name runs $calls time(s)",
  async ({ error, calls }) => {
    const queryFn = vi.fn(() => Promise.reject(error));

    await expect(
      createQueryClient().fetchQuery({
        queryKey: ["test"],
        queryFn,
        retryDelay: 0,
      }),
    ).rejects.toBe(error);

    expect(queryFn).toHaveBeenCalledTimes(calls);
  },
);

test("offline, a mutation fails at once instead of being sent later", async () => {
  goOffline();
  const mutationFn = vi.fn(() => Promise.reject(new Error("offline")));
  const mutation = new MutationObserver(createQueryClient(), { mutationFn });

  await expect(mutation.mutate()).rejects.toThrow("offline");
  expect(mutationFn).toHaveBeenCalledTimes(1);
});

test("offline, a query fails and runs again when the connection is back", async () => {
  goOffline();
  const client = createQueryClient();
  client.mount();
  onTestFinished(() => client.unmount());
  const observer = new QueryObserver(client, {
    queryKey: ["test"],
    queryFn: () =>
      onlineManager.isOnline()
        ? Promise.resolve("answer")
        : Promise.reject(new Error("offline")),
    retryDelay: 0,
  });
  onTestFinished(observer.subscribe(() => {}));

  await vi.waitFor(() =>
    expect(observer.getCurrentResult().isError).toBe(true),
  );
  onlineManager.setOnline(true);

  await vi.waitFor(() =>
    expect(observer.getCurrentResult().data).toBe("answer"),
  );
});

const roleRefusal = new ApiError(403, [
  { code: "E-110011", field: "_root", message: "Not for people." },
]);

test("refusals that come together read the session again once", async () => {
  const { released, release } = hold();
  const readSession = vi.fn(() => released.then(() => session()));
  const client = createQueryClient();
  const queryKey = getGetPlatformSessionQueryKey();
  client.setQueryDefaults(queryKey, { queryFn: readSession });
  client.setQueryData(queryKey, session());

  await Promise.allSettled(
    ["shop", "invoices", "log"].map((name) =>
      client.fetchQuery({
        queryKey: [name],
        queryFn: () => Promise.reject(roleRefusal),
      }),
    ),
  );
  expect(readSession).toHaveBeenCalledOnce();
  release();
});

test("a refused read of the session does not start the next one", async () => {
  const readSession = vi
    .fn(() => Promise.resolve(session()))
    .mockRejectedValueOnce(roleRefusal);

  await expect(
    createQueryClient().fetchQuery({
      queryKey: getGetPlatformSessionQueryKey(),
      queryFn: readSession,
    }),
  ).rejects.toBe(roleRefusal);

  expect(readSession).toHaveBeenCalledOnce();
});
