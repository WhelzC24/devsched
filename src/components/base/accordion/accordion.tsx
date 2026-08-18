import { useState, type HTMLAttributes, type ReactNode } from "react";
import { cx } from "@/utils/cx";

export interface AccordionProps extends HTMLAttributes<HTMLDivElement> {
    className?: string;
}

/** Rounded container grouping `Accordion.Item` rows, hairline-divided (FAQ/help lists). Bootstrap `.accordion`, open state managed per-item via React state (not Bootstrap's JS collapse plugin — simpler to reason about with a handful of independent rows). */
const AccordionRoot = ({ className, ...props }: AccordionProps) => (
    <div {...props} className={cx("accordion", className)} />
);
AccordionRoot.displayName = "Accordion";

export interface AccordionItemProps {
    /** The always-visible trigger row content. */
    title: ReactNode;
    /** The expandable content, revealed below the title. */
    children: ReactNode;
    className?: string;
    /** Starts expanded. */
    defaultOpen?: boolean;
}

const AccordionItem = ({ title, children, className, defaultOpen }: AccordionItemProps) => {
    const [open, setOpen] = useState(!!defaultOpen);
    return (
        <div className={cx("accordion-item", className)}>
            <h2 className="accordion-header">
                <button
                    type="button"
                    className={cx("accordion-button", !open && "collapsed")}
                    onClick={() => setOpen(o => !o)}
                    aria-expanded={open}
                >
                    <span className="flex-grow-1">{title}</span>
                </button>
            </h2>
            <div className={cx("accordion-collapse collapse", open && "show")}>
                <div className="accordion-body">{children}</div>
            </div>
        </div>
    );
};
AccordionItem.displayName = "Accordion.Item";

export const Accordion = AccordionRoot as typeof AccordionRoot & { Item: typeof AccordionItem };
Accordion.Item = AccordionItem;
