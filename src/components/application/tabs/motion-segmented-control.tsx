import { Fragment, useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { SegmentedControlProps } from "./segmented-control";

export function MotionSegmentedControl({ options, value, onChange, className, isDisabled, "aria-label": ariaLabel }: SegmentedControlProps) {
    const groupName = useId();
    const reducedMotion = useReducedMotion();
    const [pointerInteraction, setPointerInteraction] = useState(false);

    return (
        <div
            data-ds-ui="" className={cn("ds-motion-segmented-control", className)}
            role="radiogroup"
            aria-label={ariaLabel}
            onPointerDownCapture={() => setPointerInteraction(true)}
            onKeyDownCapture={event => {
                setPointerInteraction(false);
                if (event.key !== "Home" && event.key !== "End") return;
                const radios = event.currentTarget.querySelectorAll<HTMLInputElement>('input[type="radio"]:not(:disabled)');
                const target = event.key === "Home" ? radios[0] : radios[radios.length - 1];
                if (!target) return;
                event.preventDefault();
                target.focus();
                target.click();
            }}
        >
            {options.map(({ id, label, icon: Icon }) => (
                <Fragment key={id}>
                    <input
                        type="radio"
                        className="ds-segmented-radio"
                        name={groupName}
                        id={`${groupName}-${id}`}
                        autoComplete="off"
                        disabled={isDisabled}
                        checked={value === id}
                        onChange={() => onChange(id)}
                    />
                    <label className="ds-motion-segmented-option" htmlFor={`${groupName}-${id}`}>
                        {value === id && (
                            <motion.span
                                className="ds-motion-segmented-indicator"
                                aria-hidden="true"
                                layoutId={`${groupName}-selection`}
                                initial={false}
                                transition={reducedMotion || !pointerInteraction
                                    ? { duration: 0 }
                                    : { type: "spring", stiffness: 500, damping: 38, mass: 0.6 }}
                            />
                        )}
                        <span className="ds-motion-segmented-label">
                            {Icon && <Icon aria-hidden="true" size={16} />}
                            {label}
                        </span>
                    </label>
                </Fragment>
            ))}
        </div>
    );
}
