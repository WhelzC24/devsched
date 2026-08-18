import type { ComponentPropsWithRef, CSSProperties } from "react";
import { cx } from "@/utils/cx";

/** Background/border color per variant — driven by inline style since none of these have a
 *  matching Bootstrap class (the deep-N, surface, and border tokens are CSS custom properties
 *  only, and the coral/purple/gold tints use fixed rgba mixes, matching the app-wide convention).
 *
 *  Elevation deliberately lives in `.card-surface` (index.scss) rather than here: it composes
 *  `--edge-highlight` with `--card-elevation`, and `.card-interactive:hover` escalates that
 *  custom property. Setting either `boxShadow` or `--card-elevation` inline would win over the
 *  hover rule and kill the lift, so this component supplies neither. */
const variantStyles: Record<string, CSSProperties> = {
    /** White/dark-surface panel — the default `.glass-card`-equivalent surface. */
    default: { backgroundColor: "var(--color-surface)", borderColor: "var(--color-border-warm)" },
    /** Coral-tinted surface for the primary brand accent (e.g. a highlighted/active course card). */
    coral: { backgroundColor: "rgba(255, 87, 52, 0.08)", borderColor: "rgba(255, 87, 52, 0.2)" },
    /** Purple-tinted surface for category tagging. */
    purple: { backgroundColor: "rgba(190, 148, 245, 0.12)", borderColor: "rgba(190, 148, 245, 0.25)" },
    /** Yellow-tinted surface for category tagging. */
    gold: { backgroundColor: "rgba(252, 204, 66, 0.12)", borderColor: "rgba(252, 204, 66, 0.25)" },
};

export interface CardProps extends ComponentPropsWithRef<"div"> {
    /**
     * Surface tint — `default` is the neutral white/dark-surface panel; `coral`/`purple`/`gold`
     * are the decorative colored variants used for category/course cards.
     * @default "default"
     */
    variant?: keyof typeof variantStyles;
    /** Adds hover lift + shadow, for cards that act as clickable entry points. */
    interactive?: boolean;
    /** Removes the built-in padding, for cards that manage their own internal layout (e.g. table/list cards). */
    noPadding?: boolean;
}

/**
 * The shared elevated-surface primitive — rounded-3 (20px), soft shadow, optional colored
 * tint. Equivalent to the legacy `.glass-card` utility class, but as a typed component so
 * variant/interactive states don't have to be hand-assembled with raw class strings.
 */
export const Card = ({ variant = "default", interactive, noPadding, className, style, children, onClick, onKeyDown, ref, ...props }: CardProps) => {
    // A card only becomes a real keyboard/focus target when it's both marked `interactive` and
    // actually wired to a click handler — otherwise it stays a plain, non-focusable container
    // (the common case: `interactive` alone is just the hover-lift affordance).
    const isKeyboardActivatable = interactive && Boolean(onClick);

    return (
        <div
            ref={ref}
            {...props}
            role={isKeyboardActivatable ? "button" : props.role}
            tabIndex={isKeyboardActivatable ? 0 : props.tabIndex}
            onClick={onClick}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                if (isKeyboardActivatable && !event.defaultPrevented && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    event.currentTarget.click();
                }
            }}
            className={cx(
                "card-surface rounded-3 border",
                !noPadding && "p-4",
                interactive && "card-interactive",
                interactive && Boolean(onClick) && "cursor-pointer",
                className,
            )}
            style={{ ...variantStyles[variant], ...style }}
        >
            {children}
        </div>
    );
};
Card.displayName = "Card";
