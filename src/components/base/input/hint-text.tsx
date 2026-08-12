import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "@/utils/cx";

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
            className={cx(isInvalid ? "invalid-feedback d-block" : "form-text", size === "sm" && "small", "mb-0", className)}
        />
    );
};
HintText.displayName = "HintText";
