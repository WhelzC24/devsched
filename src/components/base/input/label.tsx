import type { LabelHTMLAttributes, ReactNode } from "react";
import { HelpCircle } from "lucide-react";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { cn } from "@/lib/utils";
import { Label as UiLabel } from "@/components/ui/label";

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
        <UiLabel {...props} className={cn("tw:mb-0.5 tw:flex tw:items-center tw:gap-1 tw:leading-normal", isInvalid && "tw:text-destructive", className)}>
            {children}
            {isRequired && <span className={cn("tw:text-primary", isInvalid && "tw:text-destructive")}>*</span>}
            {tooltip && (
                <TooltipTrigger>
                    <button type="button" className="tw:inline-flex tw:size-6 tw:items-center tw:justify-center tw:rounded tw:text-muted-foreground" aria-label={tooltip}>
                        <HelpCircle size={14} />
                    </button>
                    <Tooltip title={tooltip} description={tooltipDescription} placement="top" />
                </TooltipTrigger>
            )}
        </UiLabel>
    );
};
Label.displayName = "Label";
