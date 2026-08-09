import type { FC, ReactNode } from "react";
import { ToggleButton, ToggleButtonGroup, type ToggleButtonGroupProps } from "react-aria-components";
import { cx } from "@/utils/cx";

export interface SegmentedControlOption {
    id: string | number;
    label: ReactNode;
    icon?: FC<{ className?: string }>;
}

export interface SegmentedControlProps extends Omit<ToggleButtonGroupProps, "children" | "className" | "disallowEmptySelection" | "selectionMode"> {
    options: SegmentedControlOption[];
    /** @default "pill" */
    variant?: "pill" | "underline";
    className?: string;
}

/**
 * Controlled single-select button group — no `TabPanel` wiring, so it fits DevSched's existing
 * simple pattern of driving page sections from a `?tab=` search param (admin/instructor
 * dashboards) as well as filter-chip rows (reference's "All courses / Marketing / …"). For
 * genuine content-panel switching within one view, use `Tabs` instead.
 */
export const SegmentedControl = ({ options, variant = "pill", className, ...props }: SegmentedControlProps) => (
    <ToggleButtonGroup
        {...props}
        disallowEmptySelection
        selectionMode="single"
        className={cx(
            "flex items-center gap-1",
            variant === "pill" && "w-max flex-wrap rounded-full border border-border-cream bg-surface p-1",
            variant === "underline" && "flex-wrap gap-5 border-b border-border-cream",
            className,
        )}
    >
        {options.map(({ id, label, icon: Icon }) => (
            <ToggleButton
                key={id}
                id={id}
                className={(state) =>
                    cx(
                        "flex cursor-pointer items-center gap-1.5 font-semibold whitespace-nowrap outline-hidden transition-all duration-150",
                        state.isDisabled && "cursor-not-allowed opacity-50",
                        state.isFocusVisible && "outline-2 outline-offset-2 outline-accent",

                        variant === "pill" && [
                            "rounded-full px-4 py-1.5 text-sm text-deep-300",
                            state.isSelected ? "bg-accent text-white shadow-xs" : "hover:bg-surface-warm hover:text-deep-100",
                        ],

                        variant === "underline" && [
                            "-mb-px border-b-2 px-0.5 py-2.5 text-sm",
                            state.isSelected ? "border-accent text-accent-dark" : "border-transparent text-deep-300 hover:text-deep-100",
                        ],
                    )
                }
            >
                {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
                {label}
            </ToggleButton>
        ))}
    </ToggleButtonGroup>
);
SegmentedControl.displayName = "SegmentedControl";
