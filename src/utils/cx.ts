/**
 * Joins conditional class names into a single string, skipping falsy values.
 * Plain classnames-style joiner — Bootstrap classes don't need Tailwind's
 * conflict-resolving merge behavior, since they rarely collide the way
 * utility classes like `p-2 p-4` do.
 */
export function cx(...classes: Array<string | false | null | undefined>): string {
    return classes.filter(Boolean).join(" ");
}
