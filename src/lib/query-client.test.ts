import {
  MutationObserver,
  onlineManager,
  QueryObserver,
} from "@tanstack/react-query";
import { expect, onTestFinished, test, vi } from "vitest";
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
