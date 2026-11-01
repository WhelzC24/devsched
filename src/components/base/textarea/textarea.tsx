import { useId, type ReactNode, type Ref, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Textarea as UiTextarea } from "@/components/ui/textarea";
import { HintText } from "@/components/base/input/hint-text";
import { Label } from "@/components/base/input/label";

export interface TextareaBaseProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> {
    isInvalid?: boolean;
    className?: string;
    ref?: Ref<HTMLTextAreaElement>;
}

/** The bare textarea field — use directly, or reach for `Textarea` below. */
export const TextareaBase = ({ isInvalid, className, ref, rows = 4, ...props }: TextareaBaseProps) => {
    return <UiTextarea aria-invalid={isInvalid || undefined} {...props} ref={ref} rows={rows} className={className} />;
};
TextareaBase.displayName = "TextareaBase";

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> {
    label?: string;
    hint?: ReactNode;
    isInvalid?: boolean;
    isRequired?: boolean;
    rows?: number;
    className?: string;
    textareaClassName?: string;
    ref?: Ref<HTMLTextAreaElement>;
}

/**
 * Multi-line text input with an optional label and hint/error text.
 * Shared semantic textarea styling matching `Input`.
 */
export const Textarea = ({
    label,
    hint,
    isInvalid,
    isRequired,
    rows,
    className,
    textareaClassName,
    ref,
    id,
    required,
    "aria-describedby": ariaDescribedby,
    ...props
}: TextareaProps) => {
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
            <TextareaBase
                {...props}
                id={fieldId}
                ref={ref}
                rows={rows}
                isInvalid={isInvalid}
                required={isRequired ?? required}
                aria-describedby={describedby}
                className={textareaClassName}
            />
            {hint && (
                <HintText id={hintId} isInvalid={isInvalid}>
                    {hint}
                </HintText>
            )}
        </div>
    );
};
Textarea.displayName = "Textarea";
