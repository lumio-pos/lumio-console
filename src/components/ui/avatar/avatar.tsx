import styles from "./avatar.module.css";

/** Only for the eyes: the name stands beside it. */
export function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className={`lumio-text-caption ${styles.avatar}`}>
      {initials(name)}
    </span>
  );
}

/** Of the first and the last word. */
function initials(name: string): string {
  const words = name.split(" ");
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends
    .map((word) => [...word][0])
    .join("")
    .toUpperCase();
}
