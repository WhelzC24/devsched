import { createContext, useCallback, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type FC, type ReactNode } from "react";
import { Check, MoreVertical } from "lucide-react";
import { cx } from "@/utils/cx";

interface DropdownContextValue {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    close: () => void;
}

const DropdownContext = createContext<DropdownContextValue | null>(null);

function useDropdownContext() {
    const ctx = useContext(DropdownContext);
    if (!ctx) throw new Error("Dropdown.* components must be rendered inside <Dropdown.Root>");
    return ctx;
}

interface DropdownRootProps {
    children: ReactNode;
    className?: string;
}

/** Wraps a trigger + `Dropdown.Popover`. Manages open state itself (not Bootstrap's JS dropdown plugin — a declarative compound component is simpler to reason about than coordinating data-bs-* attributes across a multi-piece React tree), closes on outside-click or Escape. */
const DropdownRoot = ({ children, className }: DropdownRootProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const close = useCallback(() => setIsOpen(false), []);

    useEffect(() => {
        if (!isOpen) return;
        function handlePointerDown(event: MouseEvent) {
            if (rootRef.current && !rootRef.current.contains(event.target as Node)) close();
        }
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") close();
        }
        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, close]);

    return (
        <DropdownContext.Provider value={{ isOpen, setIsOpen, close }}>
            <div ref={rootRef} className={cx("position-relative d-inline-block", className)}>
                {children}
            </div>
        </DropdownContext.Provider>
    );
};
DropdownRoot.displayName = "Dropdown.Root";

interface DropdownTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    children: ReactNode;
}

/** A custom clickable trigger — toggles the dropdown open/closed. */
const DropdownTrigger = ({ children, className, onClick, ...props }: DropdownTriggerProps) => {
    const { isOpen, setIsOpen } = useDropdownContext();
    return (
        <button
            type="button"
            {...props}
            aria-expanded={isOpen}
            aria-haspopup="menu"
            className={className}
            onClick={(event) => {
                onClick?.(event);
                setIsOpen(!isOpen);
            }}
        >
            {children}
        </button>
    );
};
DropdownTrigger.displayName = "Dropdown.Trigger";

interface DropdownPopoverProps {
    children: ReactNode;
    className?: string;
    /** Corner the popover anchors to. Defaults to below, right-aligned. */
    placement?: "bottom right" | "bottom left" | "top right" | "top left";
}

const placementClass: Record<NonNullable<DropdownPopoverProps["placement"]>, string> = {
    "bottom right": "top-100 end-0 mt-1",
    "bottom left": "top-100 start-0 mt-1",
    "top right": "bottom-100 end-0 mb-1",
    "top left": "bottom-100 start-0 mb-1",
};

/** Opposite corner from the anchored placement — the popover grows/shrinks from the corner
 *  nearest its trigger instead of scaling from its (visually wrong) center. */
const transformOrigin: Record<NonNullable<DropdownPopoverProps["placement"]>, string> = {
    "bottom right": "top right",
    "bottom left": "top left",
    "top right": "bottom right",
    "top left": "bottom left",
};

/** How long the exit animation gets to play before the popover actually unmounts. */
const CLOSE_ANIMATION_MS = 150;

/** The floating menu surface — only rendered while `Dropdown.Root` is open (plus a brief
 *  window after close so its exit transition has something to animate from). */
const DropdownPopover = ({ children, className, placement = "bottom right" }: DropdownPopoverProps) => {
    const { isOpen } = useDropdownContext();
    const [rendered, setRendered] = useState(isOpen);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        if (isOpen) {
            queueMicrotask(() => setRendered(true));
            const frame = requestAnimationFrame(() => setVisible(true));
            return () => cancelAnimationFrame(frame);
        }
        queueMicrotask(() => setVisible(false));
        const timer = setTimeout(() => setRendered(false), CLOSE_ANIMATION_MS);
        return () => clearTimeout(timer);
    }, [isOpen]);

    if (!rendered) return null;
    return (
        <div
            className={cx("dropdown-menu shadow-lg position-absolute d-block", placementClass[placement], className)}
            style={{
                minWidth: "16rem",
                maxHeight: "min(24rem, calc(100vh - 5rem))",
                overflowY: "auto",
                transformOrigin: transformOrigin[placement],
                opacity: visible ? 1 : 0,
                transform: visible ? "scale(1)" : "scale(0.95)",
                transition: "transform 160ms cubic-bezier(0.23, 1, 0.32, 1), opacity 160ms ease-out",
            }}
        >
            {children}
        </div>
    );
};
DropdownPopover.displayName = "Dropdown.Popover";

interface DropdownMenuProps {
    children: ReactNode;
    /** Fired when any `Dropdown.Item` is activated, with that item's `id`. */
    onAction?: (id: string) => void;
    className?: string;
}

interface DropdownMenuContextValue {
    onAction?: (id: string) => void;
}
const DropdownMenuContext = createContext<DropdownMenuContextValue>({});

const DropdownMenu = ({ children, onAction, className }: DropdownMenuProps) => (
    <DropdownMenuContext.Provider value={{ onAction }}>
        <div role="menu" className={cx("py-1", className)}>
            {children}
        </div>
    </DropdownMenuContext.Provider>
);
DropdownMenu.displayName = "Dropdown.Menu";

interface DropdownItemProps {
    id: string;
    icon?: FC<{ className?: string; size?: number }>;
    children: ReactNode;
    isDisabled?: boolean;
    isSelected?: boolean;
    className?: string;
}

const DropdownItem = ({ id, icon: Icon, children, isDisabled, isSelected, className }: DropdownItemProps) => {
    const { onAction } = useContext(DropdownMenuContext);
    const { close } = useDropdownContext();
    return (
        <button
            type="button"
            role="menuitem"
            disabled={isDisabled}
            className={cx("dropdown-item d-flex align-items-center gap-2", className)}
            onClick={() => {
                onAction?.(id);
                close();
            }}
        >
            {Icon && <Icon aria-hidden="true" size={16} className="flex-shrink-0" />}
            <span className="flex-grow-1 text-start">{children}</span>
            {isSelected && <Check aria-hidden="true" size={16} className="flex-shrink-0" />}
        </button>
    );
};
DropdownItem.displayName = "Dropdown.Item";

const DropdownSeparator = ({ className }: { className?: string }) => <hr className={cx("dropdown-divider", className)} />;
DropdownSeparator.displayName = "Dropdown.Separator";

/** Icon-only kebab trigger button — table row actions. Combines trigger + dots icon in one. */
const DropdownDotsButton = ({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <DropdownTrigger {...props} className={cx("btn btn-sm btn-link text-secondary p-1", className)} aria-label="Actions">
        <MoreVertical aria-hidden="true" size={18} />
    </DropdownTrigger>
);
DropdownDotsButton.displayName = "Dropdown.DotsButton";

export const Dropdown = {
    Root: DropdownRoot,
    Trigger: DropdownTrigger,
    Popover: DropdownPopover,
    Menu: DropdownMenu,
    Item: DropdownItem,
    Separator: DropdownSeparator,
    DotsButton: DropdownDotsButton,
};
