import type { FC, ReactNode, Ref } from "react";
import { Check, ChevronDown } from "@untitledui/icons";
import type { ListBoxItemProps as AriaListBoxItemProps, PopoverProps as AriaPopoverProps, SelectProps as AriaSelectProps } from "react-aria-components";
import {
    Button as AriaButton,
    ListBox as AriaListBox,
    ListBoxItem as AriaListBoxItem,
    Popover as AriaPopover,
    Select as AriaSelect,
    SelectValue as AriaSelectValue,
} from "react-aria-components";
import { cx } from "@/utils/cx";
import { HintText } from "@/components/base/input/hint-text";
import { Label } from "@/components/base/input/label";

export interface SelectItemProps extends Omit<AriaListBoxItemProps, "children"> {
    label: ReactNode;
    icon?: FC<{ className?: string }>;
    supportingText?: ReactNode;
}

/** A single option row inside `Select`. */
export const SelectItem = ({ label, icon: Icon, supportingText, ...props }: SelectItemProps) => {
    return (
        <AriaListBoxItem
            {...props}
            textValue={typeof label === "string" ? label : undefined}
            className={(state) =>
                cx(
                    "group/item flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-deep-200 outline-hidden select-none",
                    "hover:bg-surface-warm",
                    state.isFocused && "bg-surface-warm",
                    state.isDisabled && "cursor-not-allowed opacity-50",
                    state.isFocusVisible && "outline-2 -outline-offset-2 outline-accent",
                )
            }
        >
            {({ isSelected }) => (
                <>
                    {Icon && <Icon aria-hidden="true" className="size-4 shrink-0 text-deep-400" />}
                    <span className="grow truncate">{label}</span>
                    {supportingText && <span className="shrink-0 text-xs text-deep-400">{supportingText}</span>}
                    <Check aria-hidden="true" className={cx("size-4 shrink-0 stroke-[2.25px] text-accent", !isSelected && "invisible")} />
                </>
            )}
        </AriaListBoxItem>
    );
};
SelectItem.displayName = "SelectItem";

const SelectPopover = (props: AriaPopoverProps) => (
    <AriaPopover
        placement="bottom"
        {...props}
        className={(state) =>
            cx(
                "w-(--trigger-width) origin-(--trigger-anchor-point) overflow-auto rounded-lg border border-border-cream bg-surface shadow-lg will-change-transform",
                state.isEntering && "duration-150 ease-out animate-in fade-in slide-in-from-top-0.5",
                state.isExiting && "duration-100 ease-in animate-out fade-out slide-out-to-top-0.5",
                typeof props.className === "function" ? props.className(state) : props.className,
            )
        }
    >
        <AriaListBox className="max-h-72 overflow-y-auto p-1 outline-hidden">{props.children as ReactNode}</AriaListBox>
    </AriaPopover>
);

export interface SelectProps<T extends object> extends Omit<AriaSelectProps<T>, "className" | "children"> {
    size?: "sm" | "md";
    label?: string;
    placeholder?: string;
    hint?: ReactNode;
    hideRequiredIndicator?: boolean;
    className?: string;
    children: ReactNode;
    ref?: Ref<HTMLButtonElement>;
}

const sizes = {
    sm: "px-3 py-2 text-sm",
    md: "px-3.5 py-2.5 text-md",
};

/**
 * Single-select dropdown. Trigger matches `Input`'s rounded-md box + coral focus ring;
 * options render in a rounded-lg popover matching `Card`'s surface.
 *
 * @example
 * <Select label="Course" placeholder="Select a course" selectedKey={value} onSelectionChange={setValue}>
 *   <SelectItem id="cs101" label="CS 101" />
 * </Select>
 */
export const Select = <T extends object>({
    size = "md",
    label,
    placeholder,
    hint,
    hideRequiredIndicator,
    className,
    children,
    ref,
    ...props
}: SelectProps<T>) => {
    return (
        <AriaSelect {...props} className={cx("group flex w-full flex-col gap-1.5", className)}>
            {({ isInvalid, isRequired, isDisabled, isOpen }) => (
                <>
                    {label && (
                        <Label isRequired={hideRequiredIndicator ? !hideRequiredIndicator : isRequired} isInvalid={isInvalid}>
                            {label}
                        </Label>
                    )}

                    <AriaButton
                        ref={ref}
                        className={cx(
                            "flex w-full cursor-pointer items-center gap-2 rounded-md border border-border-warm bg-surface text-left text-deep-100 shadow-xs outline-hidden transition-shadow duration-100 ease-linear",
                            sizes[size],
                            "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30",
                            isOpen && "border-accent ring-2 ring-accent/30",
                            isInvalid && "border-rose/60 focus-visible:border-rose focus-visible:ring-rose/30",
                            isDisabled && "cursor-not-allowed bg-surface-warm opacity-50",
                        )}
                    >
                        <AriaSelectValue className="grow truncate data-placeholder:text-deep-400">
                            {({ selectedText }) => selectedText || placeholder}
                        </AriaSelectValue>
                        <ChevronDown aria-hidden="true" className={cx("size-4 shrink-0 text-deep-400 transition-transform duration-150", isOpen && "rotate-180")} />
                    </AriaButton>

                    <SelectPopover>{children}</SelectPopover>

                    {hint && <HintText isInvalid={isInvalid}>{hint}</HintText>}
                </>
            )}
        </AriaSelect>
    );
};
Select.displayName = "Select";
