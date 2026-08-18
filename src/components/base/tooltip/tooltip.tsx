import { createContext, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "@/utils/cx";

interface TooltipTriggerContextValue {
    /** True from mount until the hide transition finishes — drives whether the bubble is in the tree. */
    rendered: boolean;
    /** True only while the bubble should be at full opacity — drives the `.fade`/`.show` transition. */
    visible: boolean;
    /** Id shared between the bubble's `id` and the trigger's `aria-describedby`. */
    tooltipId: string;
}
const TooltipTriggerContext = createContext<TooltipTriggerContextValue>({ rendered: false, visible: false, tooltipId: "" });

interface TooltipTriggerProps {
    children: ReactNode;
    className?: string;
    isDisabled?: boolean;
}

/** Show delay — long enough that a cursor sweeping across a row of icon buttons doesn't
 *  strobe a tooltip per button, short enough to still feel responsive on a deliberate hover. */
const SHOW_DELAY_MS = 350;

/** How long the fade-out gets to play before the bubble actually leaves the tree. Matches
 *  Bootstrap's `$transition-fade` (`opacity .15s linear`). */
const HIDE_TRANSITION_MS = 150;

/** Wraps a reference element + its `Tooltip` sibling; shows the tooltip on hover/focus. Hover
 *  is delayed (see `SHOW_DELAY_MS`); focus and hide are both instant.
 *
 *  Mount and opacity are two separate phases: Bootstrap's `.fade` transition needs the bubble to
 *  exist for one frame at `opacity: 0` before `.show` is added, otherwise there is no start value
 *  to animate from and the fade is skipped entirely. On hide the bubble outlives `visible` by
 *  `HIDE_TRANSITION_MS` so the fade-out has somewhere to land. */
export const TooltipTrigger = ({ children, className, isDisabled }: TooltipTriggerProps) => {
    const [rendered, setRendered] = useState(false);
    const [visible, setVisible] = useState(false);
    const showTimer = useRef<number | undefined>(undefined);
    const hideTimer = useRef<number | undefined>(undefined);
    const tooltipId = useId();

    const clearShowTimer = () => {
        window.clearTimeout(showTimer.current);
        showTimer.current = undefined;
    };
    useEffect(
        () => () => {
            window.clearTimeout(showTimer.current);
            window.clearTimeout(hideTimer.current);
        },
        [],
    );

    // Phase the bubble in a frame after it mounts, so `.fade` has an opacity-0 start frame.
    useEffect(() => {
        if (!rendered) return;
        const frame = requestAnimationFrame(() => setVisible(true));
        return () => cancelAnimationFrame(frame);
    }, [rendered]);

    const show = () => {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = undefined;
        // Re-entering mid fade-out: the bubble is still mounted and painted, so flip it straight
        // back to visible. The mount effect above won't re-run, since `rendered` never changed.
        if (rendered) setVisible(true);
        else setRendered(true);
    };
    const hide = () => {
        clearShowTimer();
        setVisible(false);
        window.clearTimeout(hideTimer.current);
        hideTimer.current = window.setTimeout(() => setRendered(false), HIDE_TRANSITION_MS);
    };

    if (isDisabled) return <>{children}</>;
    return (
        <span
            className={cx("position-relative d-inline-flex", className)}
            aria-describedby={visible ? tooltipId : undefined}
            onMouseEnter={() => {
                clearShowTimer();
                showTimer.current = window.setTimeout(show, SHOW_DELAY_MS);
            }}
            onMouseLeave={hide}
            onFocus={show}
            onBlur={hide}
        >
            <TooltipTriggerContext.Provider value={{ rendered, visible, tooltipId }}>{children}</TooltipTriggerContext.Provider>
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

/** The floating bubble — mounted while its parent `TooltipTrigger` is hovered/focused, plus a
 *  brief window on either side so Bootstrap's `.fade` transition has both a start and an end
 *  frame (`.show` is only applied once `visible` flips). */
export const Tooltip = ({ title, description, placement = "top", className }: TooltipProps) => {
    const { rendered, visible, tooltipId } = useContext(TooltipTriggerContext);
    if (!rendered) return null;
    return (
        <span
            id={tooltipId}
            role="tooltip"
            className={cx("tooltip fade position-absolute bs-tooltip-auto", visible && "show", placementClass[placement], className)}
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
