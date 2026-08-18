import { createContext, useContext, type ComponentPropsWithRef, type ReactElement, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes } from "react";
import { cx } from "@/utils/cx";

const TableContext = createContext<{ size: "sm" | "md" }>({ size: "md" });

interface TableRootProps extends Omit<ComponentPropsWithRef<"table">, "className"> {
    size?: "sm" | "md";
    className?: string;
}

/** Bootstrap `.table` — sorting/selection state lives on the consuming page (e.g. via @tanstack/react-table); this component only renders the markup it's given. */
const TableRoot = ({ className, size = "md", children, ...props }: TableRootProps) => (
    <TableContext.Provider value={{ size }}>
        <div className="table-responsive">
            <table {...props} className={cx("table table-hover align-middle mb-0", size === "sm" && "table-sm", className)}>
                {children}
            </table>
        </div>
    </TableContext.Provider>
);
TableRoot.displayName = "Table";

const TableHeader = ({ children, className, ...props }: Omit<ComponentPropsWithRef<"thead">, "className"> & { className?: string }) => (
    <thead {...props} className={className}>
        <tr>{children}</tr>
    </thead>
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
    <th
        {...props}
        scope="col"
        className={cx("text-secondary text-uppercase fw-semibold", className)}
        style={{ fontSize: "var(--text-2xs)", letterSpacing: "var(--tracking-label)", ...style }}
    >
        {label ?? children}
    </th>
);
TableHead.displayName = "TableHead";

interface TableRowProps extends Omit<ComponentPropsWithRef<"tr">, "className"> {
    isSelected?: boolean;
    className?: string;
}

const TableRow = ({ children, className, isSelected, ...props }: TableRowProps) => {
    const { size } = useContext(TableContext);
    return (
        <tr {...props} className={cx(isSelected && "table-active", size === "sm" && "small", className)}>
            {children}
        </tr>
    );
};
TableRow.displayName = "TableRow";

interface TableCellProps extends Omit<TdHTMLAttributes<HTMLTableCellElement>, "className"> {
    className?: string;
}

const TableCell = ({ className, children, ...props }: TableCellProps) => (
    <td {...props} className={className}>
        {children}
    </td>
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

Table.Body = (props) => <tbody {...props} />;

export { Table };
