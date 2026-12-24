import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import * as v from "valibot";
import { ShopsPage } from "../../features/shops/shops-page.tsx";
import { ShopsSearch } from "../../features/shops/shops-search.ts";

export const Route = createFileRoute("/_signed-in/shops/")({
  validateSearch: ShopsSearch,
  search: { middlewares: [stripSearchParams(v.getDefaults(ShopsSearch))] },
  component: ShopsPage,
});
