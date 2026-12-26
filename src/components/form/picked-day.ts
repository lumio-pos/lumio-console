import * as v from "valibot";
import type { Day } from "../ui/date-field/date-field.tsx";

/** For the value of a DateField that has to have one. */
export const pickedDay = (emptyMessage: string) =>
  v.custom<Day | null>((day) => day !== null, emptyMessage);
