import { useEffect, useRef } from "react";

/**
 * Gives each dialog of the browser a signal. The next dialog ends the one
 * before it, and so does the end of the page: the browser would leave it open.
 */
export function usePasskeyDialog(): () => AbortSignal {
  const last = useRef<AbortController>(null);
  useEffect(() => () => last.current?.abort(), []);

  return () => {
    last.current?.abort();
    last.current = new AbortController();
    return last.current.signal;
  };
}
