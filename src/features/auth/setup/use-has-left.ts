import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

/**
 * True once the person has left for another document. Back can bring the page
 * out of the memory of the browser as it was then, and `main.tsx` loads it again
 * only after it shows.
 */
export function useHasLeft(): boolean {
  const [hasLeft, setHasLeft] = useState(false);

  useEffect(() => {
    // Without flushSync React renders after this event, when a browser may have
    // stopped the page already.
    const leave = () => flushSync(() => setHasLeft(true));
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);

  return hasLeft;
}
