import type { ComponentPropsWithRef } from "react";
import { ProgressBar as AriaProgressBar, type ProgressBarProps as AriaProgressBarProps } from "react-aria-components";
import { cx, sortCx } from "@/utils/cx";

export type ProgressBarColor = "coral" | "purple" | "gold" | "success" | "warning" | "error" | "info";

const fillColors = sortCx({
    coral: "bg-accent",
    purple: "bg-purple",
    gold: "bg-gold",
    success: "bg-emerald",
    warning: "bg-amber",
    error: "bg-rose",
    info: "bg-cyan",
});

const trackSizes = sortCx({
    sm: "h-1.5",
    md: "h-2",
});

export interface ProgressBarProps extends Omit<AriaProgressBarProps, "className" | "children"> {
    /** @default "coral" */
    color?: ProgressBarColor;
    /** @default "md" */
    size?: keyof typeof trackSizes;
    label?: string;
    /** Shows the numeric percentage next to the label. @default false */
    showValue?: boolean;
    trackClassName?: ComponentPropsWithRef<"div">["className"];
    fillClassName?: ComponentPropsWithRef<"div">["className"];
    className?: string;
}

/**
 * Fully-rounded progress track + fill (task/enrollment/project completion). Value defaults
 * to a 0–100 percentage scale unless `minValue`/`maxValue` are overridden.
 */
export const ProgressBar = ({
    color = "coral",
    size = "md",
    label,
    showValue,
    value = 0,
    minValue = 0,
    maxValue = 100,
    trackClassName,
    fillClassName,
    className,
    ...props
}: ProgressBarProps) => {
    return (
        <AriaProgressBar {...props} value={value} minValue={minValue} maxValue={maxValue} className={cx("flex w-full flex-col gap-1.5", className)}>
            {({ percentage }) => (
                <>
                    {(label || showValue) && (
                        <div className="flex items-center justify-between text-xs font-medium text-deep-300">
                            {label && <span>{label}</span>}
                            {showValue && <span>{Math.round(percentage ?? 0)}%</span>}
                        </div>
                    )}
                    <div className={cx("w-full overflow-hidden rounded-full bg-surface-warm", trackSizes[size], trackClassName)}>
                        <div
                            className={cx("h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none", fillColors[color], fillClassName)}
                            style={{ width: `${percentage ?? 0}%` }}
                        />
                    </div>
                </>
            )}
        </AriaProgressBar>
    );
};
ProgressBar.displayName = "ProgressBar";
