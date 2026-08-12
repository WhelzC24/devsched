import type { ComponentPropsWithRef, CSSProperties } from "react";
import { cx } from "@/utils/cx";

export type ProgressBarColor = "coral" | "purple" | "gold" | "success" | "warning" | "error" | "info";

const fillColors: Record<ProgressBarColor, string> = {
    coral: "bg-primary",
    purple: "bg-purple",
    gold: "bg-gold",
    success: "bg-success",
    warning: "bg-warning",
    error: "bg-danger",
    info: "bg-info",
};

const trackHeights: Record<"sm" | "md", string> = {
    sm: "6px",
    md: "8px",
};

export interface ProgressBarProps extends Omit<ComponentPropsWithRef<"div">, "className" | "children" | "color"> {
    /** @default "coral" */
    color?: ProgressBarColor;
    /** @default "md" */
    size?: keyof typeof trackHeights;
    label?: string;
    /** Shows the numeric percentage next to the label. @default false */
    showValue?: boolean;
    value?: number;
    minValue?: number;
    maxValue?: number;
    trackClassName?: string;
    fillClassName?: string;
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
    "aria-label": ariaLabel,
    ...props
}: ProgressBarProps) => {
    const percentage = maxValue > minValue ? Math.min(100, Math.max(0, ((value - minValue) / (maxValue - minValue)) * 100)) : 0;

    return (
        <div className={cx("d-flex w-100 flex-column gap-1", className)} {...props}>
            {(label || showValue) && (
                <div className="d-flex align-items-center justify-content-between small fw-medium" style={{ color: "var(--color-deep-300)" }}>
                    {label && <span>{label}</span>}
                    {showValue && <span>{Math.round(percentage)}%</span>}
                </div>
            )}
            <div
                role="progressbar"
                aria-label={ariaLabel ?? label}
                aria-valuenow={value}
                aria-valuemin={minValue}
                aria-valuemax={maxValue}
                className={cx("progress rounded-pill", trackClassName)}
                style={{ "--bs-progress-height": trackHeights[size], backgroundColor: "var(--color-surface-warm)" } as CSSProperties}
            >
                <div
                    className={cx("progress-bar rounded-pill", fillColors[color], fillClassName)}
                    style={{ width: `${percentage}%`, transition: "width 300ms ease-out" }}
                />
            </div>
        </div>
    );
};
ProgressBar.displayName = "ProgressBar";
