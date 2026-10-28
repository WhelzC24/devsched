import { useId, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Accordion as UiAccordion, AccordionContent, AccordionItem as UiAccordionItem, AccordionTrigger } from "@/components/ui/accordion";
export interface AccordionProps extends HTMLAttributes<HTMLDivElement> { className?: string }
const AccordionRoot = ({ className, ...props }: AccordionProps) => <div {...props} data-ds-ui="" className={cn("tw:divide-y tw:divide-border tw:overflow-hidden tw:rounded-xl tw:border tw:border-border tw:bg-card", className)} />;
export interface AccordionItemProps { title: ReactNode; children: ReactNode; className?: string; defaultOpen?: boolean }
const AccordionItem = ({ title, children, className, defaultOpen }: AccordionItemProps) => {
    const id = useId();
    return <UiAccordion type="single" collapsible defaultValue={defaultOpen ? id : undefined} className={cn("tw:px-4", className)}><UiAccordionItem value={id}>
        <AccordionTrigger className="tw:min-h-12 tw:items-center">{title}</AccordionTrigger><AccordionContent>{children}</AccordionContent>
    </UiAccordionItem></UiAccordion>;
};
export const Accordion = Object.assign(AccordionRoot, { Item: AccordionItem });
