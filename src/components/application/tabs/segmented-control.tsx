import { useId, type FC, type ReactNode } from "react";
import { cx } from "@/utils/cx";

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
    /** @default "pill" */
    variant?: "pill" | "underline";
    className?: string;
    isDisabled?: boolean;
    "aria-label"?: string;
}

/**
 * Controlled single-select button group — Bootstrap's `.btn-group`/`.btn-check` radio pattern
 * for the pill variant, plain underlined buttons for the underline variant. Drives page sections
 * from a `?tab=` search param (admin/instructor dashboards) as well as filter-chip rows.
 */
export const SegmentedControl = ({ options, value, onChange, variant = "pill", className, isDisabled, "aria-label": ariaLabel }: SegmentedControlProps) => {
    const groupName = useId();

    if (variant === "underline") {
        return (
            <div className={cx("d-flex flex-wrap border-bottom", className)} role="tablist" aria-label={ariaLabel}>
                {options.map(({ id, label, icon: Icon }) => (
                    <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={value === id}
                        disabled={isDisabled}
                        onClick={() => onChange(id)}
                        className={cx(
                            "btn btn-link text-decoration-none rounded-0 border-bottom border-2 px-2 py-2 d-flex align-items-center gap-1",
                            value === id ? "border-primary text-primary fw-semibold" : "text-secondary",
                        )}
                        style={value === id ? undefined : { borderBottomColor: "transparent" }}
                    >
                        {Icon && <Icon aria-hidden="true" size={16} />}
                        {label}
                    </button>
                ))}
            </div>
        );
    }

    return (
        <div className={cx("btn-group flex-wrap", className)} role="group" aria-label={ariaLabel}>
            {options.map(({ id, label, icon: Icon }) => {
                const inputId = `${groupName}-${id}`;
                return (
                    <div key={id} style={{ display: "contents" }}>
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
                        <label className="btn btn-outline-primary d-flex align-items-center gap-1" htmlFor={inputId}>
                            {Icon && <Icon aria-hidden="true" size={16} />}
                            {label}
                        </label>
                    </div>
                );
            })}
        </div>
    );
};
SegmentedControl.displayName = "SegmentedControl";
