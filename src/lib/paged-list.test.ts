import * as v from "valibot";
import { expect, test } from "vitest";
import { PageNumber } from "./paged-list.ts";

test.each([1e20, 0, 1.5, "2"])(
  "a page %s that the API would refuse opens the first one",
  (page) => {
    expect(v.parse(PageNumber, page)).toBe(1);
  },
);
