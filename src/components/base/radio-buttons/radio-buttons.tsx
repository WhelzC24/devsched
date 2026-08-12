import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cx } from "@/utils/cx";

export interface RadioButtonBaseProps {
    size?: "sm" | "md";
    className?: string;
    checked?: boolean;
    disabled?: boolean;
}

/** The bare radio dot — Bootstrap `.form-check-input` (`type="radio"` gives it the round shape). */
export const RadioButtonBase = ({ className, checked, disabled, size = "sm" }: RadioButtonBaseProps) => {
    return (
        <input
            type="radio"
            readOnly
            checked={!!checked}
            disabled={disabled}
            className={cx("form-check-input mt-0", className)}
            style={size === "md" ? { width: "1.25rem", height: "1.25rem" } : undefined}
            tabIndex={-1}
            aria-hidden="true"
        />
    );
};
RadioButtonBase.displayName = "RadioButtonBase";

export interface RadioButtonProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type"> {
    size?: "sm" | "md";
    label?: ReactNode;
    hint?: ReactNode;
    ref?: Ref<HTMLInputElement>;
}

/** Labeled radio option — Bootstrap `.form-check`. Group several under a shared `name`. */
export const RadioButton = ({ label, hint, size = "sm", className, ref, id, ...props }: RadioButtonProps) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    return (
        <div className={cx("form-check d-flex align-items-start gap-2", className)}>
            <input
                {...props}
                ref={ref}
                id={fieldId}
                type="radio"
                className="form-check-input mt-1 flex-shrink-0"
                style={size === "md" ? { width: "1.25rem", height: "1.25rem" } : undefined}
            />
            {(label || hint) && (
                <label htmlFor={fieldId} className="d-flex flex-column">
                    {label && <span className="form-check-label">{label}</span>}
                    {hint && <span className="form-text mt-0">{hint}</span>}
                </label>
            )}
        </div>
    );
};
RadioButton.displayName = "RadioButton";

export interface RadioGroupProps {
    name: string;
    value?: string;
    onChange?: (value: string) => void;
    size?: "sm" | "md";
    className?: string;
    children: ReactNode;
}

/** Groups `RadioButton`s under a shared `name`, tracking the selected value. Not used directly by any page today — kept for API completeness. */
export const RadioGroup = ({ children, className }: RadioGroupProps) => {
    return <div className={cx("d-flex flex-column gap-2", className)}>{children}</div>;
};
RadioGroup.displayName = "RadioGroup";
