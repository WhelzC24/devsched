import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cx } from "@/utils/cx";

export interface CheckboxBaseProps {
    size?: "sm" | "md";
    className?: string;
    checked?: boolean;
    disabled?: boolean;
}

/** The bare checkbox square — Bootstrap `.form-check-input` sized/rounded to match the design scale. */
export const CheckboxBase = ({ className, checked, disabled, size = "sm" }: CheckboxBaseProps) => {
    return (
        <input
            type="checkbox"
            readOnly
            checked={!!checked}
            disabled={disabled}
            className={cx("form-check-input mt-0", size === "md" && "form-check-input-lg", className)}
            style={size === "md" ? { width: "1.25rem", height: "1.25rem" } : undefined}
            tabIndex={-1}
            aria-hidden="true"
        />
    );
};
CheckboxBase.displayName = "CheckboxBase";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type"> {
    ref?: Ref<HTMLInputElement>;
    size?: "sm" | "md";
    label?: ReactNode;
    hint?: ReactNode;
}

/** Labeled checkbox — Bootstrap `.form-check`. */
export const Checkbox = ({ label, hint, size = "sm", className, ref, id, ...props }: CheckboxProps) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    return (
        <div className={cx("form-check d-flex align-items-start gap-2", className)}>
            <input
                {...props}
                ref={ref}
                id={fieldId}
                type="checkbox"
                className={cx("form-check-input mt-1 flex-shrink-0", size === "md" && "form-check-input-lg")}
                style={size === "md" ? { width: "1.25rem", height: "1.25rem" } : undefined}
            />
            {(label || hint) && (
                <label htmlFor={fieldId} className="d-flex flex-column">
                    {label && <span className={cx("form-check-label", size === "md" && "fs-6")}>{label}</span>}
                    {hint && (
                        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
                        <span
                            className="form-text mt-0"
                            onClick={(event) => event.stopPropagation()}
                        >
                            {hint}
                        </span>
                    )}
                </label>
            )}
        </div>
    );
};
Checkbox.displayName = "Checkbox";
