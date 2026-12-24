import type { ReactNode } from "react";
import emptySearch from "../assets/empty-search.svg";
import { focusContent } from "./layout/page.tsx";
import { StateCard } from "./layout/state-card.tsx";
import { Button } from "./ui/button/button.tsx";

type NothingFoundProps = {
  title: string;
  /** Of the button that takes the search or the filter back. */
  actionLabel: string;
  onReset: () => void;
  children: ReactNode;
};

/** For a list that is empty only because of a search or a filter. */
export function NothingFound({
  title,
  actionLabel,
  onReset,
  children,
}: NothingFoundProps) {
  return (
    <StateCard
      illustration={emptySearch}
      title={title}
      headingLevel={2}
      action={
        <Button
          variant="secondary"
          size="small"
          onPress={() => {
            // The pressed button goes away with this card.
            focusContent();
            onReset();
          }}
        >
          {actionLabel}
        </Button>
      }
    >
      {children}
    </StateCard>
  );
}
