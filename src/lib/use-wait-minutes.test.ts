import { renderHook } from "@testing-library/react";
import { expect, test } from "vitest";
import { ApiError } from "./api/request.ts";
import { useWaitMinutes } from "./use-wait-minutes.ts";

test("too many requests without a time to wait means one minute", () => {
  const error = new ApiError(429, [
    { code: "E-100007", field: "_root", message: "Not for people." },
  ]);
  const { result } = renderHook(() => useWaitMinutes(error));

  expect(result.current).toBe(1);
});
