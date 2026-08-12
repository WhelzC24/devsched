import type { ComponentPropsWithRef, CSSProperties } from "react";
import { cx } from "@/utils/cx";

/** Background/border color per variant — driven by inline style since none of these have a
 *  matching Bootstrap class (the deep-N, surface, and border tokens are CSS custom properties
 *  only, and the coral/purple/gold tints use fixed rgba mixes, matching the app-wide convention). */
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
                "rounded-3 shadow border",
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

export interface CardHeaderProps extends ComponentPropsWithRef<"div"> {}

/** Optional header row — title/description on the left, actions on the right. */
export const CardHeader = ({ className, ...props }: CardHeaderProps) => (
    <div {...props} className={cx("mb-4 d-flex align-items-start justify-content-between gap-3", className)} />
);
CardHeader.displayName = "CardHeader";

export interface CardFooterProps extends ComponentPropsWithRef<"div"> {}

/** Optional footer row, separated from the body by a hairline border. */
export const CardFooter = ({ className, style, ...props }: CardFooterProps) => (
    <div
        {...props}
        className={cx("mt-4 d-flex align-items-center justify-content-between gap-3 border-top pt-4", className)}
        style={{ borderColor: "var(--color-border-cream)", ...style }}
    />
);
CardFooter.displayName = "CardFooter";
