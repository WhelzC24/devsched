import { createContext, useContext, type ButtonHTMLAttributes, type FC, type ReactNode } from "react";
import { Check, MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

const ActionContext = createContext<{ onAction?: (id: string) => void }>({});
const DropdownRoot = ({ children, className }: { children: ReactNode; className?: string }) => (
    <DropdownMenu modal={false}><div className={cn("tw:relative tw:inline-block", className)}>{children}</div></DropdownMenu>
);
const DropdownTrigger = ({ children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <DropdownMenuTrigger asChild><button {...props} type="button" data-ds-ui="" className={className}>{children}</button></DropdownMenuTrigger>
);
const DropdownPopover = ({ children, className, placement = "bottom right" }: { children: ReactNode; className?: string; placement?: "bottom right" | "bottom left" | "top right" | "top left" }) => (
    <DropdownMenuContent side={placement.startsWith("top") ? "top" : "bottom"} align={placement.endsWith("right") ? "end" : "start"} className={cn("tw:min-w-56 tw:max-w-[calc(100vw_-_2rem)]", className)}>{children}</DropdownMenuContent>
);
const DropdownMenuAdapter = ({ children, onAction, className }: { children: ReactNode; onAction?: (id: string) => void; className?: string }) => (
    <ActionContext.Provider value={{ onAction }}><div className={className}>{children}</div></ActionContext.Provider>
);
const DropdownItem = ({ id, icon: Icon, children, isDisabled, isSelected, className }: { id: string; icon?: FC<{ className?: string; size?: number }>; children: ReactNode; isDisabled?: boolean; isSelected?: boolean; className?: string }) => {
    const { onAction } = useContext(ActionContext);
    return <DropdownMenuItem disabled={isDisabled} className={cn("tw:min-h-10 tw:cursor-pointer", className)} onSelect={() => onAction?.(id)}>
        {Icon && <Icon aria-hidden="true" size={16} />}<span className="tw:flex-1">{children}</span>{isSelected && <Check aria-hidden="true" size={16} />}
    </DropdownMenuItem>;
};
const DropdownDotsButton = ({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => <DropdownTrigger {...props} className={cn("tw:inline-flex tw:size-10 tw:items-center tw:justify-center tw:rounded-md tw:text-muted-foreground tw:hover:bg-muted", className)} aria-label={props["aria-label"] || "Actions"}><MoreVertical aria-hidden="true" size={18} /></DropdownTrigger>;
export const Dropdown = { Root: DropdownRoot, Trigger: DropdownTrigger, Popover: DropdownPopover, Menu: DropdownMenuAdapter, Item: DropdownItem, Separator: DropdownMenuSeparator, DotsButton: DropdownDotsButton };
