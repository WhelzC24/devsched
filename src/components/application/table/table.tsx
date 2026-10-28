import { createContext, useContext, type ComponentPropsWithRef, type ReactElement, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Table as UiTable, TableHeader as UiTableHeader, TableHead as UiTableHead, TableRow as UiTableRow, TableCell as UiTableCell, TableBody as UiTableBody } from "@/components/ui/table";

const TableContext = createContext<{ size: "sm" | "md" }>({ size: "md" });

interface TableRootProps extends Omit<ComponentPropsWithRef<"table">, "className"> {
    size?: "sm" | "md";
    className?: string;
}

/** Bootstrap `.table` — sorting/selection state lives on the consuming page (e.g. via @tanstack/react-table); this component only renders the markup it's given. */
const TableRoot = ({ className, size = "md", children, ...props }: TableRootProps) => (
    <TableContext.Provider value={{ size }}>
        <UiTable {...props} className={cn("tw:border-collapse", size === "sm" && "tw:[&_td]:py-2", className)}>{children}</UiTable>
    </TableContext.Provider>
);
TableRoot.displayName = "Table";

const TableHeader = ({ children, className, ...props }: Omit<ComponentPropsWithRef<"thead">, "className"> & { className?: string }) => (
    <UiTableHeader {...props} className={cn("tw:bg-muted", className)}><UiTableRow>{children}</UiTableRow></UiTableHeader>
);
TableHeader.displayName = "TableHeader";

interface TableHeadProps extends Omit<ThHTMLAttributes<HTMLTableCellElement>, "children"> {
    label?: ReactNode;
    children?: ReactNode;
}

/**
 * The single source of truth for column-header treatment. Every table in the app
 * (student, instructor, admin) renders headers through here, and `index.scss` makes
 * any `.btn` nested inside a `th` inherit this typography — so a sortable header and
 * a plain one are visually identical, and the three portals cannot drift apart.
 */
const TableHead = ({ className, label, children, style, ...props }: TableHeadProps) => (
    <UiTableHead
        {...props}
        scope="col"
        className={cn("tw:px-4 tw:text-xs tw:font-semibold tw:text-muted-foreground", className)}
        style={{  ...style }}
    >
        {label ?? children}
    </UiTableHead>
);
TableHead.displayName = "TableHead";

interface TableRowProps extends Omit<ComponentPropsWithRef<"tr">, "className"> {
    isSelected?: boolean;
    className?: string;
}

const TableRow = ({ children, className, isSelected, ...props }: TableRowProps) => {
    const { size } = useContext(TableContext);
    return (
        <UiTableRow {...props} data-state={isSelected ? "selected" : undefined} className={cn(size === "sm" && "tw:text-xs", className)}>
            {children}
        </UiTableRow>
    );
};
TableRow.displayName = "TableRow";

interface TableCellProps extends Omit<TdHTMLAttributes<HTMLTableCellElement>, "className"> {
    className?: string;
}

const TableCell = ({ className, children, ...props }: TableCellProps) => (
    <UiTableCell {...props} className={cn("tw:px-4 tw:py-3 tw:whitespace-normal", className)}>
        {children}
    </UiTableCell>
);
TableCell.displayName = "TableCell";

const Table = TableRoot as typeof TableRoot & {
    Header: typeof TableHeader;
    Head: typeof TableHead;
    Row: typeof TableRow;
    Cell: typeof TableCell;
    Body: (props: Omit<ComponentPropsWithRef<"tbody">, "className"> & { className?: string }) => ReactElement;
};
Table.Header = TableHeader;
Table.Head = TableHead;
Table.Row = TableRow;
Table.Cell = TableCell;

Table.Body = (props) => <UiTableBody {...props} />;

export { Table };
