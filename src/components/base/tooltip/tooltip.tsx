import { Children, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Tooltip as UiTooltip, TooltipContent, TooltipProvider, TooltipTrigger as UiTooltipTrigger } from "@/components/ui/tooltip";

interface TooltipTriggerProps { children: ReactNode; className?: string; isDisabled?: boolean }
/** Compatibility composition: first child is the trigger; remaining children are content. */
export const TooltipTrigger = ({ children, className, isDisabled }: TooltipTriggerProps) => {
    const [trigger, ...content] = Children.toArray(children);
    return <TooltipProvider delayDuration={350}><UiTooltip open={isDisabled ? false : undefined}>
        <span className={cn("tw:inline-flex", className)}><UiTooltipTrigger asChild>{trigger}</UiTooltipTrigger>{content}</span>
    </UiTooltip></TooltipProvider>;
};
interface TooltipProps { title: ReactNode; description?: ReactNode; placement?: "top" | "bottom" | "left" | "right"; className?: string }
export const Tooltip = ({ title, description, placement = "top", className }: TooltipProps) => <TooltipContent side={placement} sideOffset={6} className={cn("tw:block tw:leading-relaxed", className)}><span className="tw:block tw:font-semibold">{title}</span>{description && <span className="tw:block">{description}</span>}</TooltipContent>;
export interface TooltipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { children: ReactNode }
