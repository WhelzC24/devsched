import type { ComponentPropsWithRef, MouseEventHandler } from "react";
import { X as CloseX } from "@untitledui/icons";
import { cx, sortCx } from "@/utils/cx";

/**
 * `success`/`warning`/`error`/`info` are the semantic status colors (enrollment, deadlines,
 * priority, announcements). `coral`/`purple`/`gold` are the decorative brand colors used to
 * tag courses/categories, matching the reference's colored category chips. `neutral` is the
 * unstyled/default fallback.
 */
export type PillColor = "neutral" | "coral" | "purple" | "gold" | "success" | "warning" | "error" | "info";

const colors = sortCx({
    neutral: { fill: "bg-surface-warm text-deep-300", dot: "bg-deep-400" },
    coral: { fill: "bg-accent/10 text-accent-dark", dot: "bg-accent" },
    purple: { fill: "bg-purple/15 text-purple-dark", dot: "bg-purple" },
    gold: { fill: "bg-gold/15 text-gold-dark", dot: "bg-gold" },
    success: { fill: "bg-emerald/10 text-emerald-dark", dot: "bg-emerald" },
    warning: { fill: "bg-amber/10 text-amber-dark", dot: "bg-amber" },
    error: { fill: "bg-rose/10 text-rose-dark", dot: "bg-rose" },
    info: { fill: "bg-cyan/10 text-cyan", dot: "bg-cyan" },
});

const sizes = sortCx({
    sm: "gap-1 px-2 py-0.5 text-[10px]",
    md: "gap-1.5 px-2.5 py-1 text-xs",
});

export interface PillProps extends Omit<ComponentPropsWithRef<"span">, "color"> {
    /** @default "neutral" */
    color?: PillColor;
    /** @default "md" */
    size?: keyof typeof sizes;
    /** Uppercase, letter-spaced label (status pills) vs. normal-case (category/name chips). @default false */
    uppercase?: boolean;
    /** Shows a small solid-color dot before the label instead of tinting the whole pill. */
    dot?: boolean;
    /** Renders a trailing remove (×) button — turns the pill into a dismissible chip. */
    onRemove?: MouseEventHandler<HTMLButtonElement>;
    removeLabel?: string;
}

/**
 * Fully-rounded label for status (enrolled/pending/dropped/priority) and decorative
 * category tagging (coral/purple/gold course colors). Pass `onRemove` for the chip variant.
 */
export const Pill = ({ color = "neutral", size = "md", uppercase, dot, onRemove, removeLabel = "Remove", className, children, ref, ...props }: PillProps) => {
    return (
        <span
            ref={ref}
            {...props}
            className={cx(
                "inline-flex w-max shrink-0 items-center rounded-full font-semibold whitespace-nowrap",
                uppercase ? "tracking-wider uppercase" : "tracking-normal",
                sizes[size],
                dot ? "bg-surface-warm text-deep-200" : colors[color].fill,
                className,
            )}
        >
            {dot && <span aria-hidden="true" className={cx("size-1.5 shrink-0 rounded-full", colors[color].dot)} />}
            {children}
            {onRemove && (
                <button
                    type="button"
                    onClick={onRemove}
                    aria-label={removeLabel}
                    className="-mr-0.5 ml-0.5 shrink-0 rounded-full p-0.5 outline-hidden transition-colors hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current"
                >
                    <CloseX aria-hidden="true" className="size-3" />
                </button>
            )}
        </span>
    );
};
Pill.displayName = "Pill";
