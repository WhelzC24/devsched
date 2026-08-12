import { createContext, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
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

/** Show delay — long enough that a cursor sweeping across a row of icon buttons doesn't
 *  strobe a tooltip per button, short enough to still feel responsive on a deliberate hover. */
const SHOW_DELAY_MS = 350;

/** Wraps a reference element + its `Tooltip` sibling; shows the tooltip on hover/focus. Hover
 *  is delayed (see `SHOW_DELAY_MS`); focus and hide are both instant. */
export const TooltipTrigger = ({ children, className, isDisabled }: TooltipTriggerProps) => {
    const [visible, setVisible] = useState(false);
    const showTimer = useRef<number | undefined>(undefined);

    const clearShowTimer = () => {
        window.clearTimeout(showTimer.current);
        showTimer.current = undefined;
    };
    useEffect(() => clearShowTimer, []);

    if (isDisabled) return <>{children}</>;
    return (
        <span
            className={cx("position-relative d-inline-flex", className)}
            onMouseEnter={() => {
                clearShowTimer();
                showTimer.current = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
            }}
            onMouseLeave={() => {
                clearShowTimer();
                setVisible(false);
            }}
            onFocus={() => setVisible(true)}
            onBlur={() => {
                clearShowTimer();
                setVisible(false);
            }}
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
            className={cx("tooltip fade show position-absolute bs-tooltip-auto", placementClass[placement], className)}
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
