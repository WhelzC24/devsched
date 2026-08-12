import { createContext, useContext, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "@/utils/cx";

interface TooltipTriggerContextValue {
    visible: boolean;
}
const TooltipTriggerContext = createContext<TooltipTriggerContextValue>({ visible: false });

interface TooltipTriggerProps {
    children: ReactNode;
    className?: string;
    isDisabled?: boolean;
}

/** Wraps a reference element + its `Tooltip` sibling; shows the tooltip on hover/focus. */
export const TooltipTrigger = ({ children, className, isDisabled }: TooltipTriggerProps) => {
    const [visible, setVisible] = useState(false);
    if (isDisabled) return <>{children}</>;
    return (
        <span
            className={cx("position-relative d-inline-flex", className)}
            onMouseEnter={() => setVisible(true)}
            onMouseLeave={() => setVisible(false)}
            onFocus={() => setVisible(true)}
            onBlur={() => setVisible(false)}
        >
            <TooltipTriggerContext.Provider value={{ visible }}>{children}</TooltipTriggerContext.Provider>
        </span>
    );
};
TooltipTrigger.displayName = "TooltipTrigger";

interface TooltipProps {
    title: ReactNode;
    description?: ReactNode;
    placement?: "top" | "bottom" | "left" | "right";
    arrow?: boolean;
    className?: string;
}

const placementClass: Record<NonNullable<TooltipProps["placement"]>, string> = {
    top: "bottom-100 start-50 translate-middle-x mb-2",
    bottom: "top-100 start-50 translate-middle-x mt-2",
    left: "end-100 top-50 translate-middle-y me-2",
    right: "start-100 top-50 translate-middle-y ms-2",
};

/** The floating bubble — only rendered while its parent `TooltipTrigger` is hovered/focused. */
export const Tooltip = ({ title, description, placement = "top", className }: TooltipProps) => {
    const { visible } = useContext(TooltipTriggerContext);
    if (!visible) return null;
    return (
        <span
            role="tooltip"
            className={cx("tooltip show position-absolute bs-tooltip-auto", placementClass[placement], className)}
            style={{ zIndex: 1080, pointerEvents: "none" }}
        >
            <span className="tooltip-inner text-start">
                <span className="d-block fw-semibold">{title}</span>
                {description && <span className="d-block small">{description}</span>}
            </span>
        </span>
    );
};
Tooltip.displayName = "Tooltip";

export interface TooltipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    children: ReactNode;
}
