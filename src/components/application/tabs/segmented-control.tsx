import { useId, type FC, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { MotionSegmentedControl } from "./motion-segmented-control";

export interface SegmentedControlOption {
    id: string | number;
    label: ReactNode;
    icon?: FC<{ className?: string; size?: number }>;
}

export interface SegmentedControlProps {
    options: SegmentedControlOption[];
    /** Currently-selected option id. */
    value: string | number;
    onChange: (id: string | number) => void;
    className?: string;
    isDisabled?: boolean;
    appearance?: "outline" | "animated";
    "aria-label"?: string;
}

/**
 * Controlled single-select button group — Bootstrap's `.btn-group`/`.btn-check` radio pattern.
 * Drives page sections from a `?tab=` search param (admin/instructor dashboards) as well as
 * filter-chip rows.
 */
export const SegmentedControl = ({ options, value, onChange, className, isDisabled, appearance = "outline", "aria-label": ariaLabel }: SegmentedControlProps) => {
    const groupName = useId();

    if (appearance === "animated") {
        return <MotionSegmentedControl options={options} value={value} onChange={onChange} className={className} isDisabled={isDisabled} aria-label={ariaLabel} />;
    }

    return (
        <div data-ds-ui="" className={cn("tw:inline-flex tw:max-w-full tw:flex-wrap tw:gap-1 tw:rounded-xl tw:bg-muted tw:p-1", className)} role="group" aria-label={ariaLabel}>
            {options.map(({ id, label, icon: Icon }) => {
                const inputId = `${groupName}-${id}`;
                return (
                    <span key={id} className="tw:relative tw:flex tw:min-w-0">
                        <input
                            type="radio"
                            className="tw:peer tw:sr-only"
                            name={groupName}
                            id={inputId}
                            autoComplete="off"
                            disabled={isDisabled}
                            checked={value === id}
                            onChange={() => onChange(id)}
                        />
                        <label className="tw:flex tw:min-h-10 tw:cursor-pointer tw:items-center tw:justify-center tw:gap-1.5 tw:rounded-md tw:px-3 tw:py-2 tw:text-sm tw:font-medium tw:text-muted-foreground tw:peer-checked:bg-card tw:peer-checked:text-foreground tw:peer-checked:shadow-sm tw:peer-focus-visible:outline-2 tw:peer-focus-visible:outline-offset-2 tw:peer-focus-visible:outline-ring tw:peer-disabled:cursor-default tw:peer-disabled:opacity-50" htmlFor={inputId}>
                            {Icon && <Icon aria-hidden="true" size={16} />}
                            {label}
                        </label>
                    </span>
                );
            })}
        </div>
    );
};
SegmentedControl.displayName = "SegmentedControl";
