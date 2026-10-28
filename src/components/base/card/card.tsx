import type { ComponentPropsWithRef, CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { Card as UiCard } from "@/components/ui/card";

/** Background/border color per variant — driven by inline style since none of these have a
 *  matching Bootstrap class (the deep-N, surface, and border tokens are CSS custom properties
 *  only, and the coral/purple/gold tints use fixed rgba mixes, matching the app-wide convention).
 *
 *  Elevation deliberately lives in `.card-surface` (index.scss) rather than here: it composes
 *  `--edge-highlight` with `--card-elevation`, and `.card-interactive:hover` escalates that
 *  custom property. Setting either `boxShadow` or `--card-elevation` inline would win over the
 *  hover rule and kill the lift, so this component supplies neither. */
const variantStyles: Record<string, CSSProperties> = {
    /** Neutral panel — the default surface. */
    default: { backgroundColor: "var(--card)", borderColor: "var(--border)" },
    /** Brand-tinted surface, for a highlighted or active entry point. */
    coral: {
        backgroundColor: "color-mix(in srgb, var(--primary) 7%, var(--card))",
        borderColor: "color-mix(in srgb, var(--primary) 28%, transparent)",
    },
    /** Plum-tinted surface for category tagging. */
    purple: {
        backgroundColor: "color-mix(in srgb, var(--chart-4) 9%, var(--card))",
        borderColor: "color-mix(in srgb, var(--chart-4) 28%, transparent)",
    },
    /** Ochre-tinted surface for category tagging. */
    gold: {
        backgroundColor: "color-mix(in srgb, var(--chart-3) 10%, var(--card))",
        borderColor: "color-mix(in srgb, var(--chart-3) 30%, transparent)",
    },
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
 * The shared surface primitive. Under the "Registrar" direction a card is defined by its
 * hairline rule rather than by elevation, so the border and resting shadow both live in
 * `.card-surface` (index.scss) — this component no longer adds Bootstrap's `.border`, which
 * would double the rule against `.card-surface`'s own.
 */
export const Card = ({ variant = "default", interactive, noPadding, className, style, children, onClick, onKeyDown, ref, ...props }: CardProps) => {
    // A card only becomes a real keyboard/focus target when it's both marked `interactive` and
    // actually wired to a click handler — otherwise it stays a plain, non-focusable container
    // (the common case: `interactive` alone is just the hover-lift affordance).
    const isKeyboardActivatable = interactive && Boolean(onClick);

    return (
        <UiCard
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
            className={cn(
                "tw:block tw:flex-row tw:gap-0 tw:p-0",
                !noPadding && "tw:p-4 tw:md:p-6",
                interactive && "tw:transition-shadow tw:hover:shadow-md",
                interactive && Boolean(onClick) && "tw:cursor-pointer",
                className,
            )}
            style={{ ...variantStyles[variant], ...style }}
        >
            {children}
        </UiCard>
    );
};
Card.displayName = "Card";
