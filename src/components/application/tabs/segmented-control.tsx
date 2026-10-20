import { Fragment, useId, type FC, type ReactNode } from "react";
import { cx } from "@/utils/cx";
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
        <div className={cx("btn-group flex-wrap", className)} role="group" aria-label={ariaLabel}>
            {options.map(({ id, label, icon: Icon }) => {
                const inputId = `${groupName}-${id}`;
                return (
                    <Fragment key={id}>
                        <input
                            type="radio"
                            className="btn-check"
                            name={groupName}
                            id={inputId}
                            autoComplete="off"
                            disabled={isDisabled}
                            checked={value === id}
                            onChange={() => onChange(id)}
                        />
                        <label className="btn btn-outline-primary d-flex align-items-center justify-content-center gap-1" htmlFor={inputId}>
                            {Icon && <Icon aria-hidden="true" size={16} />}
                            {label}
                        </label>
                    </Fragment>
                );
            })}
        </div>
    );
};
SegmentedControl.displayName = "SegmentedControl";
