import { type ComponentPropsWithRef, type CSSProperties, type FC, type ReactNode, useState } from "react";
import { BadgeCheck, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar as UiAvatar } from "@/components/ui/avatar";

export interface AvatarProps extends Omit<ComponentPropsWithRef<"div">, "children" | "className" | "style" | "color"> {
    size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
    className?: string;
    /**
     * The class name for the main child of the avatar.
     */
    contentClassName?: string;
    src?: string | null;
    alt?: string;
    /**
     * Display an inner contrast border around the avatar image.
     */
    contrastBorder?: boolean;
    /**
     * Whether the avatar should be rounded.
     * @default true
     */
    rounded?: boolean;
    /**
     * Display an outer border around the avatar.
     */
    border?: boolean;
    /**
     * Display a badge (i.e. company logo).
     */
    badge?: ReactNode;
    /**
     * Display a status indicator.
     */
    status?: "online" | "offline";
    /**
     * Display a verified tick icon.
     *
     * @default false
     */
    verified?: boolean;
    /**
     * Display a count badge.
     */
    count?: number;
    /**
     * The initials of the user to display if no image is available.
     */
    initials?: string;
    /**
     * An icon to display if no image is available.
     */
    placeholderIcon?: FC<{ className?: string }>;
    /**
     * A placeholder to display if no image is available.
     */
    placeholder?: ReactNode;
    /**
     * Whether the avatar should show a focus ring when the parent element is focused.
     * For example, when the avatar is wrapped inside a link/button.
     *
     * @default false
     */
    focusable?: boolean;
    /** Inline style merged onto the root element (e.g. for AvatarStack's overlap offset). */
    style?: ComponentPropsWithRef<"div">["style"];
}

interface AvatarSizeSpec {
    box: number;
    initials: string;
    icon: number;
    borderPadding: number;
}

const styles: Record<NonNullable<AvatarProps["size"]>, AvatarSizeSpec> = {
    xs: { box: 24, initials: "0.6875rem", icon: 14, borderPadding: 1 },
    sm: { box: 32, initials: "0.75rem", icon: 18, borderPadding: 1 },
    md: { box: 40, initials: "0.875rem", icon: 22, borderPadding: 1 },
    lg: { box: 48, initials: "1rem", icon: 26, borderPadding: 1.5 },
    xl: { box: 56, initials: "1.125rem", icon: 30, borderPadding: 2 },
    "2xl": { box: 64, initials: "1.375rem", icon: 32, borderPadding: 2 },
};

const statusColors: Record<NonNullable<AvatarProps["status"]>, string> = {
    online: "var(--success-foreground)",
    offline: "var(--muted-foreground)",
};

/** Small dot badge showing online/offline presence, pinned to the bottom-right corner. */
const AvatarStatusDot = ({ status, size }: { status: NonNullable<AvatarProps["status"]>; size: NonNullable<AvatarProps["size"]> }) => {
    const dotSize = size === "xs" ? 8 : size === "sm" ? 9 : 10;
    return (
        <span
            aria-hidden="true"
            className="tw:absolute tw:bottom-0 tw:right-0 tw:rounded-full"
            style={{
                width: dotSize,
                height: dotSize,
                backgroundColor: statusColors[status],
                border: "1.5px solid var(--card)",
            }}
        />
    );
};

/** Small blue checkmark badge, pinned to the bottom-right corner. */
const AvatarVerifiedTick = ({ size }: { size: NonNullable<AvatarProps["size"]> }) => {
    const iconSize = size === "xs" ? 12 : 14;
    return (
        <span
            aria-hidden="true"
            className="tw:absolute tw:bottom-0 tw:right-0 tw:flex tw:items-center tw:justify-center tw:rounded-full tw:bg-info-foreground"
            style={{ width: iconSize + 2, height: iconSize + 2, border: "1.5px solid var(--card)" }}
        >
            <BadgeCheck size={iconSize} strokeWidth={2.5} color="#fff" />
        </span>
    );
};

/** Small numeric badge, pinned to the bottom-right corner. */
const AvatarCountBadge = ({ count }: { count: number }) => (
    <span
        className="tw:absolute tw:bottom-0 tw:right-0 tw:-translate-y-1/2 tw:flex tw:items-center tw:justify-center tw:rounded-full tw:bg-primary tw:text-primary-foreground tw:font-semibold"
        style={{ minWidth: 16, height: 16, fontSize: "0.625rem", padding: "0 4px", border: "1.5px solid var(--card)" }}
    >
        {count > 99 ? "99+" : count}
    </span>
);

/**
 * Circular (or rounded-square) user avatar: renders the image when it loads, falling back to
 * initials, a custom placeholder, or a generic person icon. No Bootstrap-native avatar
 * component exists, so sizing/shape is driven by inline styles against the `styles` size map.
 */
export const Avatar = ({
    size = "md",
    src,
    alt,
    initials,
    placeholder,
    placeholderIcon: PlaceholderIcon,
    border,
    badge,
    status,
    verified,
    count,
    focusable = false,
    rounded = true,
    className,
    contentClassName,
    style,
    ...rest
}: AvatarProps) => {
    // Tracks *which* src failed rather than a bare boolean. A user who replaces a broken
    // picture gets a new URL, and comparing against it means the fresh image is attempted
    // instead of being suppressed by a stale failure from the previous one.
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const spec = styles[size];

    const canShowImage = src && failedSrc !== src;

    const renderMainContent = () => {
        if (canShowImage) {
            return (
                <img
                    data-avatar-img
                    className="tw:h-full tw:w-full"
                    style={{ objectFit: "cover" }}
                    src={src}
                    alt={alt}
                    onError={() => setFailedSrc(src)}
                />
            );
        }

        if (initials) {
            return (
                <span className="tw:font-semibold" style={{ fontSize: spec.initials, color: "var(--muted-foreground)" }}>
                    {initials}
                </span>
            );
        }

        if (PlaceholderIcon) {
            return <PlaceholderIcon className="tw:text-muted-foreground" />;
        }

        return placeholder || <User size={spec.icon} color="var(--muted-foreground)" />;
    };

    const renderBadgeContent = () => {
        if (status) return <AvatarStatusDot status={status} size={size} />;
        if (verified) return <AvatarVerifiedTick size={size} />;
        if (count) return <AvatarCountBadge count={count} />;
        return badge;
    };

    const rootStyle: CSSProperties = {
        width: spec.box,
        height: spec.box,
        padding: border ? spec.borderPadding : 0,
        border: border ? "1px solid var(--border)" : undefined,
        outline: focusable ? "2px solid transparent" : undefined,
        outlineOffset: focusable ? 2 : undefined,
        ...style,
    };

    return (
        <UiAvatar asChild className={cn(!rounded && "tw:rounded-md tw:after:rounded-md")}><div
            data-avatar
            className={cn("tw:relative tw:inline-flex tw:shrink-0", rounded ? "tw:rounded-full" : "tw:rounded-md", className)}
            style={rootStyle}
            {...rest}
        >
            <div
                className={cn(
                    "tw:relative tw:inline-flex tw:h-full tw:w-full tw:shrink-0 tw:items-center tw:justify-center tw:overflow-hidden tw:bg-muted",
                    rounded ? "tw:rounded-full" : "tw:rounded-md",
                    contentClassName,
                )}
            >
                {renderMainContent()}
            </div>
            {renderBadgeContent()}
        </div></UiAvatar>
    );
};
Avatar.displayName = "Avatar";
