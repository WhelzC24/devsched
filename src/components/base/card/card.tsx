import type { ComponentPropsWithRef } from "react";
import { cx, sortCx } from "@/utils/cx";

const variants = sortCx({
    /** White/dark-surface panel — the default `.glass-card`-equivalent surface. */
    default: "bg-surface border border-border-warm",
    /** Coral-tinted surface for the primary brand accent (e.g. a highlighted/active course card). */
    coral: "bg-accent/8 border border-accent/20",
    /** Purple-tinted surface for category tagging. */
    purple: "bg-purple/12 border border-purple/25",
    /** Yellow-tinted surface for category tagging. */
    gold: "bg-gold/12 border border-gold/25",
});

export interface CardProps extends ComponentPropsWithRef<"div"> {
    /**
     * Surface tint — `default` is the neutral white/dark-surface panel; `coral`/`purple`/`gold`
     * are the decorative colored variants used for category/course cards.
     * @default "default"
     */
    variant?: keyof typeof variants;
    /** Adds hover lift + shadow, for cards that act as clickable entry points. */
    interactive?: boolean;
    /** Removes the built-in padding, for cards that manage their own internal layout (e.g. table/list cards). */
    noPadding?: boolean;
}

/**
 * The shared elevated-surface primitive — rounded-lg (20px), soft shadow, optional colored
 * tint. Equivalent to the legacy `.glass-card` utility class, but as a typed component so
 * variant/interactive states don't have to be hand-assembled with raw class strings.
 */
export const Card = ({ variant = "default", interactive, noPadding, className, children, onClick, onKeyDown, ref, ...props }: CardProps) => {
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
                "rounded-3 shadow transition-[transform,box-shadow] duration-200",
                !noPadding && "p-5",
                variants[variant],
                interactive && "cursor-pointer hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99]",
                isKeyboardActivatable && "outline-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                className,
            )}
        >
            {children}
        </div>
    );
};
Card.displayName = "Card";

export interface CardHeaderProps extends ComponentPropsWithRef<"div"> {}

/** Optional header row — title/description on the left, actions on the right. */
export const CardHeader = ({ className, ...props }: CardHeaderProps) => (
    <div {...props} className={cx("mb-4 flex items-start justify-between gap-3", className)} />
);
CardHeader.displayName = "CardHeader";

export interface CardFooterProps extends ComponentPropsWithRef<"div"> {}

/** Optional footer row, separated from the body by a hairline border. */
export const CardFooter = ({ className, ...props }: CardFooterProps) => (
    <div {...props} className={cx("mt-4 flex items-center justify-between gap-3 border-t border-border-cream pt-4", className)} />
);
CardFooter.displayName = "CardFooter";
