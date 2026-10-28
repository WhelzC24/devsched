import { useId, type OptionHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { HintText } from "@/components/base/input/hint-text";
import { Label } from "@/components/base/input/label";

export interface SelectItemProps extends Omit<OptionHTMLAttributes<HTMLOptionElement>, "children" | "label"> {
    id: string;
    label: ReactNode;
    /** Not renderable inside a native <option> — accepted for API compatibility, ignored visually. */
    icon?: unknown;
    /** Not renderable inside a native <option> — accepted for API compatibility, ignored visually. */
    supportingText?: unknown;
}

/** A single option row inside `Select` — renders a native `<option>`. */
export const SelectItem = ({ id, label, icon, supportingText, ...props }: SelectItemProps) => {
    // icon/supportingText accepted for API compatibility with the old select but not
    // renderable inside a native <option> — reference them so they aren't spread onto the DOM node.
    void icon;
    void supportingText;
    return (
        <option {...props} value={id}>
            {label}
        </option>
    );
};
SelectItem.displayName = "SelectItem";

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size" | "className"> {
    size?: "sm" | "md";
    label?: string;
    hint?: ReactNode;
    isInvalid?: boolean;
    isRequired?: boolean;
    className?: string;
    children: ReactNode;
    ref?: Ref<HTMLSelectElement>;
}

/**
 * Single-select dropdown — a native `<select>` with Bootstrap's `.form-select`.
 * Compose with `SelectItem` (renders an `<option>`) or plain `<option>` children.
 *
 * @example
 * <Select label="Course" value={value} onChange={(e) => setValue(e.target.value)}>
 *   <option value="">Select a course</option>
 *   <SelectItem id="cs101" label="CS 101" />
 * </Select>
 */
export const Select = ({
    size = "md",
    label,
    hint,
    isInvalid,
    isRequired,
    className,
    children,
    ref,
    id,
    required,
    "aria-describedby": ariaDescribedby,
    ...props
}: SelectProps) => {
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
            <select
                {...props}
                id={fieldId}
                ref={ref}
                required={isRequired ?? required}
                aria-invalid={isInvalid || undefined}
                aria-describedby={describedby}
                className={cn("tw:h-10 tw:w-full tw:min-w-0 tw:rounded-md tw:border tw:border-input tw:bg-card tw:px-3 tw:text-base tw:text-foreground tw:focus-visible:ring-3 tw:focus-visible:ring-ring tw:disabled:opacity-50 tw:md:text-sm", size === "sm" && "tw:h-9", isInvalid && "tw:border-destructive")}
            >
                {children}
            </select>
            {hint && <HintText id={hintId} isInvalid={isInvalid}>{hint}</HintText>}
        </div>
    );
};
Select.displayName = "Select";
