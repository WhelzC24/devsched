import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface HintTextProps extends HTMLAttributes<HTMLParagraphElement> {
    /** Indicates that the hint text is an error message. */
    isInvalid?: boolean;
    size?: "sm" | "md";
    children: ReactNode;
}

/** Helper/error text below a field — Bootstrap `.form-text` / `.invalid-feedback`. */
export const HintText = ({ isInvalid, className, size = "md", ...props }: HintTextProps) => {
    return (
        <p
            {...props}
            className={cn("tw:m-0 tw:text-xs tw:leading-relaxed", isInvalid ? "tw:text-destructive" : "tw:text-muted-foreground", size === "sm" && "tw:text-xs", className)}
        />
    );
};
HintText.displayName = "HintText";
