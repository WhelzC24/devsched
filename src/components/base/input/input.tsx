import { useId, type CSSProperties, type FC, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { AlertCircle } from "lucide-react";
import { cx } from "@/utils/cx";
import { HintText } from "./hint-text";
import { Label } from "./label";

export interface InputBaseProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "className"> {
    size?: "sm" | "md";
    isInvalid?: boolean;
    /** Icon rendered inside the field, left-aligned. */
    icon?: FC<{ className?: string; size?: number; style?: CSSProperties }>;
    className?: string;
    wrapperClassName?: string;
    ref?: Ref<HTMLInputElement>;
}

/**
 * The bare input field + wrapper — use directly inside a custom form field,
 * or reach for `Input` below for the common label/hint-wired case.
 */
export const InputBase = ({ size = "md", isInvalid, icon: Icon, className, wrapperClassName, ref, ...props }: InputBaseProps) => {
    return (
        <div className={cx("position-relative d-flex align-items-center", wrapperClassName)}>
            {Icon && (
                <Icon
                    aria-hidden="true"
                    size={size === "sm" ? 16 : 18}
                    className="position-absolute text-body-secondary"
                    style={{ left: 12, pointerEvents: "none" }}
                />
            )}
            <input
                aria-invalid={isInvalid || undefined}
                {...props}
                ref={ref}
                className={cx(
                    "form-control",
                    size === "sm" && "form-control-sm",
                    isInvalid && "is-invalid",
                    Icon && "ps-5",
                    className,
                )}
            />
            {isInvalid && <AlertCircle aria-hidden="true" size={16} className="position-absolute text-danger" style={{ right: 12, pointerEvents: "none" }} />}
        </div>
    );
};
InputBase.displayName = "InputBase";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "className">, Pick<InputBaseProps, "size" | "icon" | "ref"> {
    /** Label text shown above the field. */
    label?: string;
    /** Helper or error text shown below the field. */
    hint?: ReactNode;
    isInvalid?: boolean;
    isRequired?: boolean;
    className?: string;
    inputClassName?: string;
}

/**
 * Single-line text input with an optional label, leading icon, and hint/error text.
 * Bootstrap `.form-control`, coral focus ring via the app's global `:focus-visible` rule.
 */
export const Input = ({
    size = "md",
    label,
    hint,
    icon,
    isInvalid,
    isRequired,
    className,
    inputClassName,
    ref,
    id,
    required,
    "aria-describedby": ariaDescribedby,
    ...props
}: InputProps) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const hintId = hint ? `${fieldId}-hint` : undefined;
    const describedby = [ariaDescribedby, hintId].filter(Boolean).join(" ") || undefined;
    return (
        <div className={cx("d-flex flex-column gap-1 w-100", className)}>
            {label && (
                <Label htmlFor={fieldId} isRequired={isRequired ?? required} isInvalid={isInvalid}>
                    {label}
                </Label>
            )}
            <InputBase
                {...props}
                id={fieldId}
                ref={ref}
                size={size}
                icon={icon}
                isInvalid={isInvalid}
                required={isRequired ?? required}
                aria-describedby={describedby}
                className={inputClassName}
            />
            {hint && (
                <HintText id={hintId} isInvalid={isInvalid} size={size}>
                    {hint}
                </HintText>
            )}
        </div>
    );
};
Input.displayName = "Input";
