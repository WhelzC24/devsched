import type { ComponentPropsWithRef, MouseEventHandler } from "react";
import { cx } from "@/utils/cx";

/**
 * `success`/`warning`/`error`/`info` are the semantic status colors (enrollment, deadlines,
 * priority, announcements). `coral`/`purple`/`gold` are the decorative brand colors used to
 * tag courses/categories, matching the reference's colored category chips. `neutral` is the
 * unstyled/default fallback.
 */
export type PillColor = "neutral" | "coral" | "purple" | "gold" | "success" | "warning" | "error" | "info";

/** Bootstrap `text-bg-*`/custom utility class per color, applied to the pill (or just its dot when `dot` is set). */
const colorClasses: Record<PillColor, string> = {
    neutral: "text-bg-light",
    coral: "text-bg-primary",
    purple: "bg-purple text-dark",
    gold: "bg-gold text-dark",
    success: "text-bg-success",
    warning: "text-bg-warning",
    error: "text-bg-danger",
    info: "text-bg-info",
};

/** Solid background color for the `dot` variant's indicator circle (dot is always colored even though the pill body stays neutral). */
const dotClasses: Record<PillColor, string> = {
    neutral: "bg-secondary",
    coral: "bg-primary",
    purple: "bg-purple",
    gold: "bg-gold",
    success: "bg-success",
    warning: "bg-warning",
    error: "bg-danger",
    info: "bg-info",
};

/** Whether the close (×) icon needs Bootstrap's white glyph to stay legible — `true` for the
 *  saturated/dark-background variants, `false` for the light-background ones (which get the
 *  default dark glyph instead). */
const closeIsWhiteVariant: Record<PillColor, boolean> = {
    neutral: false,
    coral: true,
    purple: false,
    gold: false,
    success: true,
    warning: false,
    error: true,
    info: true,
};

/** Both tiers stay on Bootstrap's `.badge` font-size (`.75em`) and differ only in horizontal
 *  breathing room — an explicit `fs-*` here would override the badge baseline and invert the
 *  scale (the old `md: … fs-6` made the default pill *larger* than a stock badge). */
const sizeClasses = {
    sm: "gap-1 px-2 py-1",
    md: "gap-2 px-3 py-1",
};

export interface PillProps extends Omit<ComponentPropsWithRef<"span">, "color"> {
    /** @default "neutral" */
    color?: PillColor;
    /** @default "md" */
    size?: keyof typeof sizeClasses;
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
                "badge rounded-pill d-inline-flex align-items-center fw-semibold text-nowrap",
                uppercase ? "text-uppercase" : undefined,
                sizeClasses[size],
                dot ? "text-bg-light" : colorClasses[color],
                className,
            )}
        >
            {dot && <span aria-hidden="true" className={cx("rounded-circle flex-shrink-0", dotClasses[color])} style={{ width: "0.375rem", height: "0.375rem" }} />}
            {children}
            {onRemove && (
                <button
                    type="button"
                    onClick={onRemove}
                    aria-label={removeLabel}
                    className={cx("btn-close flex-shrink-0", !dot && closeIsWhiteVariant[color] && "btn-close-white")}
                    style={{ fontSize: "var(--text-2xs)", padding: "0.4rem" }}
                >
                    <span className="visually-hidden">{removeLabel}</span>
                </button>
            )}
        </span>
    );
};
Pill.displayName = "Pill";
