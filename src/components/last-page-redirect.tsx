import { Navigate } from "@tanstack/react-router";
import { PAGE_SIZE } from "../lib/paged-list.ts";

type LastPageRedirectProps = {
  /** The rows of all pages together. */
  total: number;
};

/** For a page without rows, because the list got shorter than its address says. */
export function LastPageRedirect({ total }: LastPageRedirectProps) {
  const page = Math.ceil(total / PAGE_SIZE);
  return <Navigate to="." search={(last) => ({ ...last, page })} replace />;
}
