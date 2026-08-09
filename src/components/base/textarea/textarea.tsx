import type { ReactNode, Ref } from "react";
import type { TextAreaProps as AriaTextAreaProps, TextFieldProps as AriaTextFieldProps } from "react-aria-components";
import { TextArea as AriaTextArea, TextField as AriaTextField } from "react-aria-components";
import { cx } from "@/utils/cx";
import { HintText } from "@/components/base/input/hint-text";
import { Label } from "@/components/base/input/label";

export interface TextareaBaseProps extends Omit<AriaTextAreaProps, "className"> {
    isInvalid?: boolean;
    isDisabled?: boolean;
    className?: string;
    ref?: Ref<HTMLTextAreaElement>;
}

/** The bare textarea field — use directly inside a custom `TextField`, or reach for `Textarea` below. */
export const TextareaBase = ({ isInvalid, isDisabled, className, ref, rows = 4, ...props }: TextareaBaseProps) => {
    return (
        <AriaTextArea
            {...props}
            ref={ref}
            disabled={isDisabled}
            rows={rows}
            data-invalid={isInvalid || undefined}
            className={cx(
                "w-full resize-y rounded-md border border-border-warm bg-surface px-3.5 py-2.5 text-md text-deep-100 shadow-xs placeholder:text-deep-400 outline-hidden transition-shadow duration-100 ease-linear",
                "focus:border-accent focus:ring-2 focus:ring-accent/30",
                isInvalid && "border-rose/60 focus:border-rose focus:ring-rose/30",
                isDisabled && "cursor-not-allowed bg-surface-warm opacity-50",
                className,
            )}
        />
    );
};
TextareaBase.displayName = "TextareaBase";

export interface TextareaProps extends Omit<AriaTextFieldProps, "className"> {
    label?: string;
    placeholder?: string;
    hint?: ReactNode;
    hideRequiredIndicator?: boolean;
    rows?: number;
    className?: string;
    textareaClassName?: string;
    ref?: Ref<HTMLTextAreaElement>;
}

/**
 * Multi-line text input with an optional label and hint/error text.
 * Rounded to `radius-md`, coral focus ring — matches `Input`.
 */
export const Textarea = ({ label, placeholder, hint, hideRequiredIndicator, rows, className, textareaClassName, ref, ...props }: TextareaProps) => {
    return (
        <AriaTextField {...props} className={cx("group flex w-full flex-col gap-1.5", className)}>
            {({ isInvalid, isRequired }) => (
                <>
                    {label && (
                        <Label isRequired={hideRequiredIndicator ? !hideRequiredIndicator : isRequired} isInvalid={isInvalid}>
                            {label}
                        </Label>
                    )}

                    <TextareaBase ref={ref} placeholder={placeholder} rows={rows} isInvalid={isInvalid} className={textareaClassName} />

                    {hint && <HintText isInvalid={isInvalid}>{hint}</HintText>}
                </>
            )}
        </AriaTextField>
    );
};
Textarea.displayName = "Textarea";
