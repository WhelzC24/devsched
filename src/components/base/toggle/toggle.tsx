import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cx } from "@/utils/cx";

export interface ToggleBaseProps {
    size?: "sm" | "md";
    className?: string;
    checked?: boolean;
    disabled?: boolean;
}

/** The bare switch track+thumb — Bootstrap `.form-switch` input, sized to the design scale. */
export const ToggleBase = ({ className, checked, disabled, size = "sm" }: ToggleBaseProps) => {
    return (
        <input
            type="checkbox"
            role="switch"
            readOnly
            checked={!!checked}
            disabled={disabled}
            className={cx("form-check-input", className)}
            style={size === "md" ? { width: "3rem", height: "1.5rem" } : undefined}
            tabIndex={-1}
            aria-hidden="true"
        />
    );
};
ToggleBase.displayName = "ToggleBase";

export interface ToggleProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type"> {
    size?: "sm" | "md";
    label?: string;
    hint?: ReactNode;
}

/** Labeled on/off switch — Bootstrap `.form-switch`. */
export const Toggle = ({ label, hint, size = "sm", className, id, ...props }: ToggleProps) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    return (
        <div className={cx("form-check form-switch d-flex align-items-start gap-2", className)}>
            <input
                {...props}
                id={fieldId}
                type="checkbox"
                role="switch"
                className="form-check-input flex-shrink-0"
                style={size === "md" ? { width: "3rem", height: "1.5rem" } : undefined}
            />
            {(label || hint) && (
                <label htmlFor={fieldId} className="d-flex flex-column">
                    {label && <span className="form-check-label fw-medium">{label}</span>}
                    {hint && <span className="form-text mt-0">{hint}</span>}
                </label>
            )}
        </div>
    );
};
Toggle.displayName = "Toggle";
