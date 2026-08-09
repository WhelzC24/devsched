import type { FC, ReactNode, Ref } from "react";
import { AlertCircle } from "@untitledui/icons";
import type { InputProps as AriaInputProps, TextFieldProps as AriaTextFieldProps } from "react-aria-components";
import { Input as AriaInput, TextField as AriaTextField } from "react-aria-components";
import { cx, sortCx } from "@/utils/cx";
import { HintText } from "./hint-text";
import { Label } from "./label";

const sizes = sortCx({
    sm: {
        input: cx("px-3 py-2 text-sm"),
        iconLeading: "left-3 size-4",
        iconTrailing: "right-3",
    },
    md: {
        input: cx("px-3.5 py-2.5 text-md"),
        iconLeading: "left-3.5 size-5",
        iconTrailing: "right-3.5",
    },
});

export interface InputBaseProps extends Omit<AriaInputProps, "size" | "className"> {
    size?: keyof typeof sizes;
    isInvalid?: boolean;
    isDisabled?: boolean;
    /** Icon rendered inside the field, left-aligned. */
    icon?: FC<{ className?: string }>;
    className?: string;
    wrapperClassName?: string;
    ref?: Ref<HTMLInputElement>;
}

/**
 * The bare input field + wrapper — use directly inside a custom `TextField`,
 * or reach for `Input` below for the common label/hint-wired case.
 */
export const InputBase = ({ size = "md", isInvalid, isDisabled, icon: Icon, className, wrapperClassName, ref, ...props }: InputBaseProps) => {
    return (
        <div
            data-invalid={isInvalid || undefined}
            data-disabled={isDisabled || undefined}
            className={cx(
                "group/input relative flex w-full flex-row items-center rounded-md border border-border-warm bg-surface shadow-xs transition-shadow duration-100 ease-linear",
                "has-[input:focus]:border-accent has-[input:focus]:ring-2 has-[input:focus]:ring-accent/30",
                isInvalid && "border-rose/60 has-[input:focus]:border-rose has-[input:focus]:ring-rose/30",
                isDisabled && "cursor-not-allowed bg-surface-warm opacity-50",
                wrapperClassName,
            )}
        >
            {Icon && <Icon aria-hidden="true" className={cx("pointer-events-none absolute text-deep-400", sizes[size].iconLeading)} />}

            <AriaInput
                {...props}
                ref={ref}
                disabled={isDisabled}
                className={cx("w-full min-w-0 bg-transparent text-deep-100 placeholder:text-deep-400 outline-hidden", sizes[size].input, Icon && "pl-10", className)}
            />

            {isInvalid && <AlertCircle aria-hidden="true" className={cx("pointer-events-none absolute size-4 text-rose", sizes[size].iconTrailing)} />}
        </div>
    );
};
InputBase.displayName = "InputBase";

export interface InputProps extends Omit<AriaTextFieldProps, "className">, Pick<InputBaseProps, "size" | "icon" | "ref"> {
    /** Label text shown above the field. */
    label?: string;
    /** Placeholder text shown inside the field when empty. */
    placeholder?: string;
    /** Helper or error text shown below the field. */
    hint?: ReactNode;
    hideRequiredIndicator?: boolean;
    className?: string;
    inputClassName?: string;
}

/**
 * Single-line text input with an optional label, leading icon, and hint/error text.
 * Rounded to `radius-md`, coral focus ring — matches `Button`/`Card` surface tokens.
 */
export const Input = ({
    size = "md",
    label,
    placeholder,
    hint,
    icon,
    hideRequiredIndicator,
    className,
    inputClassName,
    ref,
    ...props
}: InputProps) => {
    return (
        <AriaTextField {...props} className={cx("group flex w-full flex-col gap-1.5", className)}>
            {({ isInvalid, isRequired }) => (
                <>
                    {label && (
                        <Label isRequired={hideRequiredIndicator ? !hideRequiredIndicator : isRequired} isInvalid={isInvalid}>
                            {label}
                        </Label>
                    )}

                    <InputBase ref={ref} size={size} icon={icon} placeholder={placeholder} isInvalid={isInvalid} className={inputClassName} />

                    {hint && (
                        <HintText isInvalid={isInvalid} className={cx(size === "sm" && "text-xs")}>
                            {hint}
                        </HintText>
                    )}
                </>
            )}
        </AriaTextField>
    );
};
Input.displayName = "Input";
