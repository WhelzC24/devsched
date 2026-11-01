import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils";
import { Avatar, type AvatarProps } from "./avatar";

const sizes = {
    xs: { box: 24, overlap: -6, text: "0.625rem" },
    sm: { box: 32, overlap: -8, text: "0.75rem" },
    md: { box: 40, overlap: -10, text: "0.875rem" },
    lg: { box: 48, overlap: -12, text: "1rem" },
} as const;

export interface AvatarStackMember {
    src?: string | null;
    alt?: string;
    initials?: string;
}

export interface AvatarStackProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
    members: AvatarStackMember[];
    /** @default "sm" */
    size?: keyof typeof sizes;
    /** How many faces to render before collapsing the rest into a "+N" pill. @default 4 */
    max?: number;
    avatarClassName?: AvatarProps["className"];
}

/**
 * Overlapping avatar cluster (team/member groups on course + project cards), with the
 * overflow collapsed into a "+N" pill. Each face gets a surface-colored ring so it reads
 * cleanly against neighboring avatars regardless of surface color (light or dark mode).
 */
export const AvatarStack = ({ members, size = "sm", max = 4, className, avatarClassName, ref, ...props }: AvatarStackProps) => {
    const visible = members.slice(0, max);
    const overflow = members.length - visible.length;
    const spec = sizes[size];

    return (
        <div data-ds-ui="" ref={ref} {...props} className={cn("tw:flex tw:items-center", className)}>
            {visible.map((member, index) => (
                <Avatar
                    key={index}
                    src={member.src}
                    alt={member.alt}
                    initials={member.initials}
                    size={size}
                    className={avatarClassName}
                    style={{
                        marginLeft: index > 0 ? spec.overlap : 0,
                        boxShadow: "0 0 0 2px var(--card)",
                    }}
                />
            ))}

            {overflow > 0 && (
                <div
                    className="tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:font-semibold"
                    style={{
                        width: spec.box,
                        height: spec.box,
                        marginLeft: spec.overlap,
                        fontSize: spec.text,
                        backgroundColor: "var(--muted)",
                        color: "var(--muted-foreground)",
                        boxShadow: "0 0 0 2px var(--card)",
                    }}
                >
                    +{overflow}
                </div>
            )}
        </div>
    );
};
AvatarStack.displayName = "AvatarStack";
