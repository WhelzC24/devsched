import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, FC, ReactElement, ReactNode } from "react";
import { isValidElement } from "react";
import { Link as RouterLink } from "react-router-dom";
import { cx } from "@/utils/cx";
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

/** The size variant of the button. Bootstrap only ships `sm`/default/`lg`, so `xs` collapses onto `sm` and `xl` collapses onto `lg`. */
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";

/** Bootstrap class(es) for each color variant. */
const colorClasses: Record<ButtonColor, string> = {
    primary: "btn-primary",
    secondary: "btn-outline-secondary",
    tertiary: "btn-link text-decoration-none text-body-secondary",
    // Alias of `tertiary` — transparent, text-only button matching the brief's "ghost" naming.
    ghost: "btn-link text-decoration-none text-body-secondary",
    "link-color": "btn-link p-0 align-baseline",
    "link-gray": "btn-link p-0 align-baseline text-body-secondary",
    "primary-destructive": "btn-danger",
    "secondary-destructive": "btn-outline-danger",
    "tertiary-destructive": "btn-link text-decoration-none text-danger",
    "link-destructive": "btn-link p-0 align-baseline text-danger",
};

/** Bootstrap size class for each size variant. */
const sizeClasses: Record<ButtonSize, string> = {
    xs: "btn-sm",
    sm: "btn-sm",
    md: "",
    lg: "btn-lg",
    xl: "btn-lg",
};

/** Icon/text gap — slightly tighter on the two small sizes. */
const gapClasses: Record<ButtonSize, string> = {
    xs: "gap-1",
    sm: "gap-1",
    md: "gap-2",
    lg: "gap-2",
    xl: "gap-2",
};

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

/**
 * Bootstrap 5 button. Renders a native `<button>`, or — when `href` is passed — a react-router
 * `Link` (internal paths) or plain `<a>` (external URLs), styled identically via the `btn`
 * classes so callers can swap between the two without a visual change.
 */
export const Button: {
    (props: LinkProps): ReactElement<LinkProps>;
    (props: ButtonProps): ReactElement<ButtonProps>;
    displayName?: string;
} = ({
    size = "sm",
    color = "primary",
    children,
    className,
    noTextPadding,
    iconLeading: IconLeading,
    iconTrailing: IconTrailing,
    isDisabled: disabled,
    isLoading: loading,
    showTextWhileLoading,
    ...props
}: Props) => {
    const href = "href" in props ? props.href : undefined;

    const isIconOnly = !!((IconLeading || IconTrailing) && !children);
    const isPureLink = color === "link-color" || color === "link-gray" || color === "link-destructive";

    noTextPadding = isPureLink || noTextPadding;

    // While loading: icons are always dropped from view. Text stays visible only when
    // `showTextWhileLoading` is set — otherwise it (and the icons) go `invisible` so the
    // button keeps its footprint instead of collapsing around the spinner.
    const hideIcons = loading;
    const hideText = loading && !showTextWhileLoading;

    const content = (
        <>
            {isValidElement(IconLeading) && IconLeading}
            {isReactComponent(IconLeading) && <IconLeading aria-hidden="true" className={cx("flex-shrink-0", hideIcons && (showTextWhileLoading ? "d-none" : "invisible"))} />}

            {loading && (
                <span
                    role="status"
                    aria-hidden="true"
                    className={cx("spinner-border spinner-border-sm", !showTextWhileLoading && "position-absolute top-50 start-50 translate-middle")}
                />
            )}

            {children && <span className={cx(!noTextPadding && "px-1", hideText && "invisible")}>{children}</span>}

            {isValidElement(IconTrailing) && IconTrailing}
            {isReactComponent(IconTrailing) && <IconTrailing aria-hidden="true" className={cx("flex-shrink-0", hideIcons && (showTextWhileLoading ? "d-none" : "invisible"))} />}
        </>
    );

    const rootClassName = cx(
        "btn position-relative d-inline-flex align-items-center justify-content-center",
        gapClasses[size],
        colorClasses[color],
        sizeClasses[size],
        noTextPadding && "p-0",
        isIconOnly && "px-2",
        className,
    );
    const pointerEventsStyle: CSSProperties | undefined = loading ? { pointerEvents: "none" } : undefined;

    if (href !== undefined) {
        const linkProps = props as Omit<LinkProps, "href" | keyof CommonProps>;

        if (disabled) {
            return (
                <span role="link" aria-disabled="true" className={cx(rootClassName, "disabled")} style={{ ...linkProps.style, ...pointerEventsStyle }}>
                    {content}
                </span>
            );
        }

        if (/^(https?:)?\/\//.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")) {
            return (
                <a {...linkProps} href={href} className={rootClassName} style={{ ...linkProps.style, ...pointerEventsStyle }}>
                    {content}
                </a>
            );
        }

        return (
            <RouterLink {...linkProps} to={href} className={rootClassName} style={{ ...linkProps.style, ...pointerEventsStyle }}>
                {content}
            </RouterLink>
        );
    }

    const buttonProps = props as Omit<ButtonProps, "href" | keyof CommonProps>;

    return (
        <button {...buttonProps} type={buttonProps.type || "button"} disabled={disabled || loading} aria-busy={loading || undefined} className={rootClassName} style={{ ...buttonProps.style, ...pointerEventsStyle }}>
            {content}
        </button>
    );
};
Button.displayName = "Button";
