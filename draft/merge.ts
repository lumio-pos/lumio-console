import { readdirSync, readFileSync } from "node:fs";

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isList = (value: unknown): value is unknown[] => Array.isArray(value);

/** On an object of a draft: it takes the place of the one in the contract. */
const REPLACES = "x-replaces";

/**
 * Objects are joined, lists get what they lack, and descriptions grow. So only
 * an object with `x-replaces` can take something away.
 */
function merge(base: unknown, addition: unknown, key?: string): unknown {
  if (base === undefined) return addition;
  if (isList(base) && isList(addition)) {
    return [...base, ...addition.filter((item) => !base.includes(item))];
  }
  if (isObject(base) && isObject(addition)) {
    if (addition[REPLACES] === true) {
      return Object.fromEntries(
        Object.entries(addition).filter(([name]) => name !== REPLACES),
      );
    }
    const merged = { ...base };
    for (const [name, value] of Object.entries(addition)) {
      merged[name] = merge(base[name], value, name);
    }
    return merged;
  }
  return key === "description" && typeof base === "string"
    ? [base, addition].join("\n")
    : addition;
}

/** Adds what every `*.openapi.json` beside this file proposes to the contract. */
export function mergeDrafts<Contract extends object>(
  contract: Contract,
): Contract {
  let merged: unknown = contract;
  for (const file of readdirSync(import.meta.dirname).toSorted()) {
    if (!file.endsWith(".openapi.json")) continue;
    const draft = JSON.parse(
      readFileSync(`${import.meta.dirname}/${file}`, "utf8"),
    ) as { paths?: Json; components?: Json };
    merged = merge(merged, {
      paths: draft.paths,
      components: draft.components,
    });
  }
  return merged as Contract;
}
