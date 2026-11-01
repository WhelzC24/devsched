import type { AnchorHTMLAttributes, ButtonHTMLAttributes, FC, ReactElement, ReactNode } from "react";
import { isValidElement } from "react";
import { Link as RouterLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button as UiButton } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { LoaderCircle } from "lucide-react";
import { isReactComponent } from "@/utils/is-react-component";

/** The color variant of the button — mirrors the pre-migration Untitled-UI naming so callers don't need renaming. */
export type ButtonColor =
    | "primary"
    | "secondary"
    | "tertiary"
    | "ghost"
    | "link-color"
    | "link-gray"
    | "primary-destructive"
    | "secondary-destructive"
    | "tertiary-destructive"
    | "link-destructive";

/** Legacy size names retained while callers migrate. */
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";

/**
 * Common props shared between button and anchor variants
 */
export interface CommonProps {
    /** Disables the button and shows a disabled state */
    isDisabled?: boolean;
    /** Shows a loading spinner and disables the button */
    isLoading?: boolean;
    /** The size variant of the button. @default "sm" */
    size?: ButtonSize;
    /** The color variant of the button. @default "primary" */
    color?: ButtonColor;
    /** Icon component or element to show before the text */
    iconLeading?: FC<{ className?: string }> | ReactNode;
    /** Icon component or element to show after the text */
    iconTrailing?: FC<{ className?: string }> | ReactNode;
    /** Removes horizontal padding from the text content */
    noTextPadding?: boolean;
    /** When true, keeps the text visible during loading state */
    showTextWhileLoading?: boolean;

    children?: ReactNode;
    className?: string;
}

/**
 * Props for the button variant (non-link)
 */
export interface ButtonProps extends CommonProps, Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color" | "className" | "children" | "disabled"> {
    href?: undefined;
}

/**
 * Props for the link variant (anchor tag) — rendered via react-router's `Link` for internal
 * paths, or a plain `<a>` for absolute/external URLs (http(s)/mailto/tel).
 */
export interface LinkProps extends CommonProps, Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "color" | "className" | "children" | "href"> {
    href: string;
}

/** Union type of button and link props */
export type Props = ButtonProps | LinkProps;

/** Temporary compatibility adapter over the locally owned shadcn button. */
export const Button: {
    (props: LinkProps): ReactElement<LinkProps>;
    (props: ButtonProps): ReactElement<ButtonProps>;
    displayName?: string;
} = ({
    size = "sm", color = "primary", children, className, noTextPadding,
    iconLeading: IconLeading, iconTrailing: IconTrailing,
    isDisabled: disabled, isLoading: loading, showTextWhileLoading, ...props
}: Props) => {
    const href = "href" in props ? props.href : undefined;
    const blocked = disabled || loading;
    const linkColor = color.startsWith("link-");
    const variant = color === "primary" ? "default"
        : color === "primary-destructive" ? "destructive"
        : color === "secondary" || color === "secondary-destructive" ? "outline"
        : linkColor ? "link" : "ghost";
    const rootClassName = cn(
        buttonVariants({ variant, size: size === "xs" ? "sm" : size === "lg" || size === "xl" ? "lg" : "default" }),
        "tw:relative",
        (noTextPadding || linkColor) && "tw:px-0",
        color.includes("destructive") && color !== "primary-destructive" && "tw:text-destructive",
        color === "link-gray" && "tw:text-muted-foreground",
        blocked && "tw:opacity-50 tw:pointer-events-none",
        className,
    );
    const content = <>
        {isValidElement(IconLeading) && <span className={cn("tw:inline-flex", loading && "tw:invisible")}>{IconLeading}</span>}
        {isReactComponent(IconLeading) && <IconLeading aria-hidden="true" className={cn("tw:shrink-0", loading && "tw:invisible")} />}
        {loading && <LoaderCircle aria-hidden="true" className={cn("tw:size-4 tw:animate-spin", !showTextWhileLoading && "tw:absolute")} />}
        {children && <span className={cn(loading && !showTextWhileLoading && "tw:invisible")}>{children}</span>}
        {isValidElement(IconTrailing) && <span className={cn("tw:inline-flex", loading && "tw:invisible")}>{IconTrailing}</span>}
        {isReactComponent(IconTrailing) && <IconTrailing aria-hidden="true" className={cn("tw:shrink-0", loading && "tw:invisible")} />}
    </>;
    if (href !== undefined) {
        const linkProps = props as Omit<LinkProps, "href" | keyof CommonProps>;
        if (blocked) return <span role="link" aria-disabled="true" aria-busy={loading || undefined} aria-label={linkProps["aria-label"]} className={rootClassName} style={linkProps.style} data-ds-ui="">{content}</span>;
        if (/^(https?:)?\/\//.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")) {
            return <UiButton asChild variant={variant} className={rootClassName}><a {...linkProps} href={href}>{content}</a></UiButton>;
        }
        return <UiButton asChild variant={variant} className={rootClassName}><RouterLink {...linkProps} to={href}>{content}</RouterLink></UiButton>;
    }
    const buttonProps = props as Omit<ButtonProps, "href" | keyof CommonProps>;
    return <UiButton {...buttonProps} type={buttonProps.type || "button"} disabled={blocked} aria-busy={loading || undefined} variant={variant} className={rootClassName}>{content}</UiButton>;
};
Button.displayName = "Button";
