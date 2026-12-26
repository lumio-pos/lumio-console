import { useEffect } from "react";

/**
 * The buttons of a page come up where the one that opened it was, so the second
 * click of a double click lands on them. A key and a screen reader count as 0
 * clicks.
 */
export function firstClickOnly(action: () => void) {
  return ({ detail }: { detail: number }) => {
    if (detail < 2) action();
  };
}

/**
 * That second click must not take the focus out of the field of a new page or
 * submit its form either. It is the first that the mouse does there, and React
 * Aria hides it from bubbling. A new `page` says that another one has opened.
 */
export function useIgnoreSecondClick(page: unknown): void {
  useEffect(() => {
    function ignoreSecondClick(event: MouseEvent) {
      if (event.detail > 1) event.preventDefault();
    }
    const options = { capture: true, once: true };
    window.addEventListener("mousedown", ignoreSecondClick, options);
    window.addEventListener("click", ignoreSecondClick, options);
    return () => {
      window.removeEventListener("mousedown", ignoreSecondClick, options);
      window.removeEventListener("click", ignoreSecondClick, options);
    };
  }, [page]);
}
