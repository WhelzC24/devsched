import { createContext, useContext } from "react";
import type { TabListProps as AriaTabListProps, TabPanelProps as AriaTabPanelProps, TabProps as AriaTabProps, TabsProps as AriaTabsProps } from "react-aria-components";
import { Tab as AriaTab, TabList as AriaTabList, TabPanel as AriaTabPanel, Tabs as AriaTabs } from "react-aria-components";
import { cx } from "@/utils/cx";

export type TabsVariant = "pill" | "underline";

const TabsVariantContext = createContext<TabsVariant>("underline");

export interface TabsRootProps extends AriaTabsProps {}

/** Root — owns selection state, orientation, and keyboard navigation between `Tab`/`TabPanel`. */
const TabsRoot = ({ className, ...props }: TabsRootProps) => (
    <AriaTabs {...props} className={cx("flex flex-col gap-4", typeof className === "function" ? undefined : className)} />
);
TabsRoot.displayName = "Tabs";

export interface TabListProps<T extends object = object> extends AriaTabListProps<T> {
    /**
     * `pill` — fully-rounded segmented control (reference's "All courses / Marketing / …" filter chips).
     * `underline` — text tabs with a bottom border indicator (reference's "Description / Materials / …" content tabs).
     * @default "underline"
     */
    variant?: TabsVariant;
}

const TabList = <T extends object>({ variant = "underline", className, ...props }: TabListProps<T>) => (
    <TabsVariantContext.Provider value={variant}>
        <AriaTabList
            {...props}
            className={cx(
                "flex items-center gap-1",
                variant === "pill" && "w-max rounded-full border border-border-cream bg-surface p-1",
                variant === "underline" && "gap-5 border-b border-border-cream",
                typeof className === "function" ? undefined : className,
            )}
        />
    </TabsVariantContext.Provider>
);
TabList.displayName = "Tabs.List";

export interface TabProps extends AriaTabProps {}

const Tab = ({ className, ...props }: TabProps) => {
    const variant = useContext(TabsVariantContext);

    return (
        <AriaTab
            {...props}
            className={(state) =>
                cx(
                    "cursor-pointer font-semibold whitespace-nowrap outline-hidden transition-all duration-150",
                    state.isDisabled && "cursor-not-allowed opacity-50",
                    state.isFocusVisible && "outline-2 outline-offset-2 outline-accent",

                    variant === "pill" && [
                        "rounded-full px-4 py-1.5 text-sm text-deep-300",
                        state.isSelected ? "bg-accent text-white shadow-xs" : "hover:bg-surface-warm hover:text-deep-100",
                    ],

                    variant === "underline" && [
                        "-mb-px border-b-2 px-0.5 py-2.5 text-sm",
                        state.isSelected ? "border-accent text-accent-dark" : "border-transparent text-deep-300 hover:text-deep-100",
                    ],

                    typeof className === "function" ? className(state) : className,
                )
            }
        />
    );
};
Tab.displayName = "Tabs.Tab";

export interface TabPanelProps extends AriaTabPanelProps {}

const TabPanel = ({ className, ...props }: TabPanelProps) => (
    <AriaTabPanel {...props} className={cx("outline-hidden", typeof className === "function" ? undefined : className)} />
);
TabPanel.displayName = "Tabs.Panel";

export const Tabs = TabsRoot as typeof TabsRoot & { List: typeof TabList; Tab: typeof Tab; Panel: typeof TabPanel };
Tabs.List = TabList;
Tabs.Tab = Tab;
Tabs.Panel = TabPanel;
