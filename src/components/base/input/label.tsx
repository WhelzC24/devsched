import type { LabelHTMLAttributes, ReactNode } from "react";
import { HelpCircle } from "lucide-react";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { cx } from "@/utils/cx";

interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
    children: ReactNode;
    isInvalid?: boolean;
    isRequired?: boolean;
    tooltip?: string;
    tooltipDescription?: string;
}

/** Field label — Bootstrap `.form-label`, optional required asterisk and help tooltip. */
export const Label = ({ isInvalid, isRequired, tooltip, tooltipDescription, className, children, ...props }: LabelProps) => {
    return (
        <label {...props} className={cx("form-label d-flex align-items-center gap-1 mb-1", isInvalid && "text-danger", className)}>
            {children}
            {isRequired && <span className={cx("text-primary", isInvalid && "text-danger")}>*</span>}
            {tooltip && (
                <TooltipTrigger>
                    <button type="button" className="btn btn-link p-0 text-secondary" aria-label={tooltip}>
                        <HelpCircle size={14} />
                    </button>
                    <Tooltip title={tooltip} description={tooltipDescription} placement="top" />
                </TooltipTrigger>
            )}
        </label>
    );
};
Label.displayName = "Label";
