import type { ComponentPropsWithRef, MouseEventHandler } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

/**
 * `success`/`warning`/`error`/`info` are the semantic status colors (enrollment, deadlines,
 * priority, announcements). `coral`/`purple`/`gold` are the decorative brand colors used to
 * tag courses/categories, matching the reference's colored category chips. `neutral` is the
 * unstyled/default fallback.
 */
export type PillColor = "neutral" | "coral" | "purple" | "gold" | "success" | "warning" | "error" | "info";

const colorClasses: Record<PillColor, string> = {
    neutral: "tw:bg-muted tw:text-muted-foreground", coral: "tw:bg-secondary tw:text-secondary-foreground",
    purple: "tw:bg-info tw:text-info-foreground", gold: "tw:bg-warning tw:text-warning-foreground",
    success: "tw:bg-success tw:text-success-foreground", warning: "tw:bg-warning tw:text-warning-foreground",
    error: "tw:bg-destructive tw:text-destructive-foreground", info: "tw:bg-info tw:text-info-foreground",
};
const dotClasses: Record<PillColor, string> = {
    neutral: "tw:bg-muted-foreground", coral: "tw:bg-primary", purple: "tw:bg-info-foreground", gold: "tw:bg-warning-foreground",
    success: "tw:bg-success-foreground", warning: "tw:bg-warning-foreground", error: "tw:bg-destructive", info: "tw:bg-info-foreground",
};
const sizeClasses = { sm: "tw:px-2 tw:py-0.5", md: "tw:px-2.5 tw:py-1" };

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
 * Compact label for status (enrolled/pending/dropped/priority) and category tagging.
 * Square-cornered rather than fully rounded: under the "Registrar" direction chips read as
 * cells in a ruled table, and a pill shape fought every straight edge around it.
 * Pass `onRemove` for the dismissible chip variant.
 */
export const Pill = ({ color = "neutral", size = "md", uppercase, dot, onRemove, removeLabel = "Remove", className, children, ref, ...props }: PillProps) => <Badge ref={ref} {...props} variant="secondary" className={cn(
    "tw:h-auto tw:min-h-6 tw:gap-1.5 tw:overflow-visible tw:rounded-md tw:font-medium",
    uppercase && "tw:uppercase tw:tracking-wide", sizeClasses[size], dot ? colorClasses.neutral : colorClasses[color], className,
)}>
    {dot && <span aria-hidden="true" className={cn("tw:size-1.5 tw:shrink-0 tw:rounded-full", dotClasses[color])} />}
    {children}
    {onRemove && <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label={removeLabel} className="tw:h-6 tw:w-6 tw:text-current"><X aria-hidden="true" className="tw:size-3" /></Button>}
</Badge>;
Pill.displayName = "Pill";
