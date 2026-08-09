import type { ComponentPropsWithRef } from "react";
import { cx } from "@/utils/cx";
import { Avatar, type AvatarProps } from "./avatar";

const sizes = {
    xs: { root: "size-6", overlap: "-ml-1.5", text: "text-[10px] font-semibold" },
    sm: { root: "size-8", overlap: "-ml-2", text: "text-xs font-semibold" },
    md: { root: "size-10", overlap: "-ml-2.5", text: "text-sm font-semibold" },
    lg: { root: "size-12", overlap: "-ml-3", text: "text-md font-semibold" },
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
 * overflow collapsed into a "+N" pill. Each face gets a `ring-surface` cutout so it reads
 * cleanly against neighboring avatars regardless of surface color (light or dark mode).
 */
export const AvatarStack = ({ members, size = "sm", max = 4, className, avatarClassName, ref, ...props }: AvatarStackProps) => {
    const visible = members.slice(0, max);
    const overflow = members.length - visible.length;

    return (
        <div ref={ref} {...props} className={cx("flex items-center", className)}>
            {visible.map((member, index) => (
                <Avatar
                    key={index}
                    src={member.src}
                    alt={member.alt}
                    initials={member.initials}
                    size={size}
                    className={cx("ring-2 ring-surface", index > 0 && sizes[size].overlap, avatarClassName)}
                />
            ))}

            {overflow > 0 && (
                <div
                    className={cx(
                        "flex shrink-0 items-center justify-center rounded-full bg-surface-warm text-deep-300 ring-2 ring-surface",
                        sizes[size].root,
                        sizes[size].overlap,
                        sizes[size].text,
                    )}
                >
                    +{overflow}
                </div>
            )}
        </div>
    );
};
AvatarStack.displayName = "AvatarStack";
