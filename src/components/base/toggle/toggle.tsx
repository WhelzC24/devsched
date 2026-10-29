import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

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
            className={cn("ds-native-switch", className)}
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
        <div data-ds-ui="" className={cn("tw:flex tw:min-h-11 tw:items-center tw:gap-3", className)}>
            <label htmlFor={fieldId} className="tw:inline-flex tw:min-h-11 tw:min-w-11 tw:shrink-0 tw:items-center tw:justify-center">
            <input
                {...props}
                id={fieldId}
                type="checkbox"
                role="switch"
                className="ds-native-switch tw:shrink-0"
                style={size === "md" ? { width: "3rem", height: "1.5rem" } : undefined}
            />
            </label>
            {(label || hint) && (
                <label htmlFor={fieldId} className="tw:flex tw:min-h-11 tw:flex-col tw:justify-center tw:py-1">
                    {label && <span className="tw:text-sm tw:font-medium">{label}</span>}
                    {hint && <span className="tw:text-xs tw:text-muted-foreground">{hint}</span>}
                </label>
            )}
        </div>
    );
};
Toggle.displayName = "Toggle";
