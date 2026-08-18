import { useEffect, useRef, useState, type ReactNode } from "react";

export interface ModalProps {
    /** Whether the modal is open — controls both mount and the entrance/exit animation. */
    isOpen: boolean;
    onClose: () => void;
    children: ReactNode;
    /** Panel max width in px. @default 420 */
    maxWidth?: number;
    /** Accessible name for the dialog when there's no visible heading to point `ariaLabelledBy` at. Ignored if `ariaLabelledBy` is passed. */
    ariaLabel?: string;
    /** Accessible name via reference to an element id — pass the id of the caller's own header/title element. Takes precedence over `ariaLabel`. */
    ariaLabelledBy?: string;
}

/** How long the exit animation gets to play before the panel actually unmounts. */
const CLOSE_ANIMATION_MS = 200;

/**
 * Shared modal shell — full-viewport blurred backdrop + centered panel, with Escape and
 * backdrop-click dismissal and an entrance/exit scale+fade animation (gated by
 * `prefers-reduced-motion` in `index.scss`). Owns only the backdrop/panel/dismissal machinery —
 * callers render their own header (title + close button) and body as `children`, matching this
 * codebase's existing hand-rolled modals (`AcademicCalendar`, `Projects`, `Tasks`, …), which this
 * component is designed to eventually replace.
 *
 * Focus is moved into the panel on open and restored to the previously-focused element on close.
 * There is deliberately no focus trap: Escape and the caller's own close button already give
 * keyboard users a way out, and a partial trap is worse than none.
 */
export const Modal = ({ isOpen, onClose, children, maxWidth = 420, ariaLabel, ariaLabelledBy }: ModalProps) => {
    const [rendered, setRendered] = useState(isOpen);
    const [visible, setVisible] = useState(false);
    const panelRef = useRef<HTMLDivElement>(null);
    /** Element that had focus when the modal opened, so it can be re-focused on close. */
    const previouslyFocused = useRef<HTMLElement | null>(null);
    /** Whether the pointer gesture currently in flight *started* on the backdrop itself. A
     *  text-selection drag that begins inside the panel and releases outside it must not count
     *  as a dismissal — otherwise selecting a line of text in a form field discards the form. */
    const pressStartedOnBackdrop = useRef(false);

    // Mount/unmount and opacity are separate phases so the entrance and exit transitions each get
    // a start frame. Both are adjusted during render rather than from an effect: opening needs the
    // panel in the tree at `scale(0.96)` *before* the frame that flips it to `scale(1)`, and an
    // effect round-trip would burn that frame (the previous code papered over this with a
    // `queueMicrotask` hop). Only the delayed unmount genuinely needs a timer.
    if (isOpen && !rendered) setRendered(true);
    if (!isOpen && visible) setVisible(false);

    useEffect(() => {
        if (isOpen) {
            const frame = requestAnimationFrame(() => setVisible(true));
            return () => cancelAnimationFrame(frame);
        }
        const timer = setTimeout(() => setRendered(false), CLOSE_ANIMATION_MS);
        return () => clearTimeout(timer);
    }, [isOpen]);

    // `role="dialog"`/`aria-modal` are a promise that focus lives inside the dialog; move it in
    // on open and hand it back to the trigger on close so keyboard/AT users aren't left behind
    // on the (now inert-looking) page underneath.
    useEffect(() => {
        if (!isOpen) return;
        previouslyFocused.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        return () => {
            previouslyFocused.current?.focus();
            previouslyFocused.current = null;
        };
    }, [isOpen]);

    useEffect(() => {
        if (visible) panelRef.current?.focus();
    }, [visible]);

    useEffect(() => {
        if (!isOpen) return;
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") onClose();
        }
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    if (!rendered) return null;
    return (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- decorative backdrop; mouse-only convenience close, keyboard/AT users have Escape + the caller's own close button
        <div
            className="modal-anim-backdrop position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
            style={{
                zIndex: 1080,
                backgroundColor: "rgba(0, 0, 0, 0.6)",
                backdropFilter: "blur(4px)",
                opacity: visible ? 1 : 0,
            }}
            onMouseDown={(event) => {
                pressStartedOnBackdrop.current = event.target === event.currentTarget;
            }}
            onClick={(event) => {
                // Both halves of the gesture must belong to the backdrop: `event.target` alone is
                // satisfied by a selection drag that began in the panel and ended out here, since
                // the click then fires on their common ancestor — this very backdrop.
                if (pressStartedOnBackdrop.current && event.target === event.currentTarget) onClose();
                pressStartedOnBackdrop.current = false;
            }}
        >
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events -- stopPropagation guard only, no real interactive action */}
            <div
                ref={panelRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={ariaLabelledBy ? undefined : ariaLabel}
                aria-labelledby={ariaLabelledBy}
                className="modal-anim-panel w-100 rounded-4 border p-4 shadow-lg"
                style={{
                    maxWidth,
                    // The panel is only ever focused programmatically (tabIndex -1 keeps it out of
                    // the tab order), so a ring around the whole dialog would be noise — matching
                    // Bootstrap's own `.modal { outline: 0 }`.
                    outline: "none",
                    borderColor: "var(--color-border-warm)",
                    backgroundColor: "var(--color-surface)",
                    transformOrigin: "center",
                    opacity: visible ? 1 : 0,
                    transform: visible ? "scale(1)" : "scale(0.96)",
                }}
                onClick={(event) => event.stopPropagation()}
            >
                {children}
            </div>
        </div>
    );
};
Modal.displayName = "Modal";
