import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/utils";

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
            className={cn("ds-native-check", size === "md" && "tw:size-5", className)}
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
        <div data-ds-ui="" className={cn("tw:flex tw:min-h-11 tw:items-center tw:gap-2.5", className)}>
            <input
                {...props}
                ref={ref}
                id={fieldId}
                type="checkbox"
                className={cn("ds-native-check tw:shrink-0", size === "md" && "tw:size-5")}
                style={size === "md" ? { width: "1.25rem", height: "1.25rem" } : undefined}
            />
            {(label || hint) && (
                <label htmlFor={fieldId} className="tw:flex tw:min-h-11 tw:flex-col tw:justify-center tw:py-1">
                    {label && <span className={cn("tw:text-sm", size === "md" && "tw:text-base")}>{label}</span>}
                    {hint && (
                        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
                        <span
                            className="tw:text-xs tw:text-muted-foreground"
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
