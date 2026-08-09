import type { ReactNode } from "react";
import { ChevronDown } from "@untitledui/icons";
import type { DisclosureGroupProps as AriaDisclosureGroupProps, DisclosureProps as AriaDisclosureProps } from "react-aria-components";
import { Button as AriaButton, Disclosure as AriaDisclosure, DisclosureGroup as AriaDisclosureGroup, DisclosurePanel as AriaDisclosurePanel, Heading as AriaHeading } from "react-aria-components";
import { cx } from "@/utils/cx";

export interface AccordionProps extends Omit<AriaDisclosureGroupProps, "className"> {
    className?: string;
}

/** Rounded container grouping `Accordion.Item` rows, hairline-divided (FAQ/help lists, lesson lists). */
const AccordionRoot = ({ className, ...props }: AccordionProps) => (
    <AriaDisclosureGroup {...props} className={cx("divide-y divide-border-cream overflow-hidden rounded-lg border border-border-cream bg-surface", className)} />
);
AccordionRoot.displayName = "Accordion";

export interface AccordionItemProps extends Omit<AriaDisclosureProps, "className" | "children"> {
    /** The always-visible trigger row content. */
    title: ReactNode;
    /** The expandable content, revealed below the title. */
    children: ReactNode;
    className?: string;
}

const AccordionItem = ({ title, children, className, ...props }: AccordionItemProps) => (
    <AriaDisclosure {...props} className={cx("group", className)}>
        <AriaHeading className="flex">
            <AriaButton
                slot="trigger"
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left outline-hidden transition-colors duration-150 hover:bg-surface-warm/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
                <span className="text-sm font-medium text-deep-100">{title}</span>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-deep-400 transition-transform duration-200 group-data-expanded:rotate-180" />
            </AriaButton>
        </AriaHeading>

        <AriaDisclosurePanel className="motion-safe:group-data-expanded:animate-in motion-safe:group-data-expanded:fade-in motion-safe:group-data-expanded:slide-in-from-top-1">
            <div className="px-5 pb-4 text-sm text-deep-300">{children}</div>
        </AriaDisclosurePanel>
    </AriaDisclosure>
);
AccordionItem.displayName = "Accordion.Item";

export const Accordion = AccordionRoot as typeof AccordionRoot & { Item: typeof AccordionItem };
Accordion.Item = AccordionItem;
