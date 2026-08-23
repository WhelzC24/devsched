import { useId, type OptionHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from "react";
import { cx } from "@/utils/cx";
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
        <div className={cx("d-flex flex-column gap-1 w-100", className)}>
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
                className={cx("form-select", size === "sm" && "form-select-sm", isInvalid && "is-invalid")}
            >
                {children}
            </select>
            {hint && <HintText id={hintId} isInvalid={isInvalid}>{hint}</HintText>}
        </div>
    );
};
Select.displayName = "Select";
