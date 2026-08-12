/**
 * Joins conditional class names into a single string, skipping falsy values.
 * Plain classnames-style joiner — Bootstrap classes don't need Tailwind's
 * conflict-resolving merge behavior, since they rarely collide the way
 * utility classes like `p-2 p-4` do.
 */
export function cx(...classes: Array<string | false | null | undefined>): string {
    return classes.filter(Boolean).join(" ");
}

/**
 * Identity helper retained for call sites that group class-name maps by key
 * (role → variant → className) for readability; does not sort or transform.
 */
export function sortCx<T extends Record<string, string | number | Record<string, string | number | Record<string, string | number>>>>(classes: T): T {
    return classes;
}
