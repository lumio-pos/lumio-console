import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";

// The first test of a file also loads the code of its page, which takes longer
// than the default second on a busy machine.
configure({ asyncUtilTimeout: 10_000 });

// jsdom has no layout. The scroll restoration of the router calls the first,
// StatusBanner the second.
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

// react-intl and React report a missing text, a broken message or a wrong
// render only through console.error, so an unexpected call fails the test. A
// test that expects one asserts it and then clears the mock.
beforeEach(() => {
  vi.spyOn(console, "error");
});

afterEach(() => {
  cleanup();
  expect(console.error).not.toHaveBeenCalled();
});
