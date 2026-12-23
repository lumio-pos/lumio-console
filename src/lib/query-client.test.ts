import {
  MutationObserver,
  onlineManager,
  QueryObserver,
} from "@tanstack/react-query";
import {
  afterEach,
  beforeEach,
  expect,
  onTestFinished,
  test,
  vi,
} from "vitest";
import { createQueryClient } from "./query-client.ts";

beforeEach(() => onlineManager.setOnline(false));
afterEach(() => onlineManager.setOnline(true));

test("offline, a mutation fails at once instead of being sent later", async () => {
  const mutationFn = vi.fn(() => Promise.reject(new Error("offline")));
  const mutation = new MutationObserver(createQueryClient(), { mutationFn });

  await expect(mutation.mutate()).rejects.toThrow("offline");
  expect(mutationFn).toHaveBeenCalledTimes(1);
});

test("offline, a query fails and runs again when the connection is back", async () => {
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
