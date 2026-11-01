import { useId, type CSSProperties, type FC, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input as UiInput } from "@/components/ui/input";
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
        <div data-ds-ui="" className={cn("tw:relative tw:flex tw:items-center", wrapperClassName)}>
            {Icon && <Icon aria-hidden="true" size={size === "sm" ? 16 : 18} className="tw:pointer-events-none tw:absolute tw:left-3 tw:text-muted-foreground" />}
            <UiInput aria-invalid={isInvalid || undefined} {...props} ref={ref}
                className={cn(size === "sm" && "tw:h-9", Icon && "tw:pl-10", isInvalid && "tw:pr-10", className)} />
            {isInvalid && <AlertCircle aria-hidden="true" size={16} className="tw:pointer-events-none tw:absolute tw:right-3 tw:text-destructive" />}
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
 * Delegates field styling to the locally owned input, preserving label and hint semantics.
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
        <div data-ds-ui="" className={cn("tw:flex tw:w-full tw:flex-col tw:gap-1.5", className)}>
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
