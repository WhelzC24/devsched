import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

export type ProgressBarColor = "coral" | "purple" | "gold" | "success" | "warning" | "error" | "info";

const fillColors: Record<ProgressBarColor, string> = {
    coral: "tw:bg-primary",
    purple: "tw:bg-chart-4",
    gold: "tw:bg-warning-foreground",
    success: "tw:bg-success-foreground",
    warning: "tw:bg-warning-foreground",
    error: "tw:bg-destructive",
    info: "tw:bg-info-foreground",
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
        <div data-ds-ui="" className={cn("tw:flex tw:w-full tw:flex-col tw:gap-1.5", className)} {...props}>
            {(label || showValue) && (
                <div className="tw:flex tw:items-center tw:justify-between tw:text-xs tw:font-medium tw:text-muted-foreground">
                    {label && <span>{label}</span>}
                    {showValue && <span>{Math.round(percentage)}%</span>}
                </div>
            )}
            <Progress value={percentage} aria-label={ariaLabel ?? label} aria-valuenow={value} aria-valuemin={minValue} aria-valuemax={maxValue}
                getValueLabel={() => `${Math.round(percentage)}%`} className={trackClassName}
                indicatorClassName={cn(fillColors[color], fillClassName)} style={{ height: trackHeights[size] }} />
        </div>
    );
};
ProgressBar.displayName = "ProgressBar";
