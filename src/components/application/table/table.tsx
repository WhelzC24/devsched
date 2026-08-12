import { createContext, useContext, type ComponentPropsWithRef, type HTMLAttributes, type ReactElement, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes } from "react";
import { MoreHorizontal } from "lucide-react";
import { cx } from "@/utils/cx";
import { Dropdown } from "@/components/base/dropdown/dropdown";

/** Convenience row-actions trigger (kebab icon + popover) — pairs with `Dropdown.Menu`/`Dropdown.Item` children. */
export const TableRowActionsDropdown = ({ children }: { children: ReactNode }) => (
    <Dropdown.Root>
        <Dropdown.Trigger className="btn btn-sm btn-link text-secondary p-1" aria-label="Row actions">
            <MoreHorizontal aria-hidden="true" size={18} />
        </Dropdown.Trigger>
        <Dropdown.Popover>{children}</Dropdown.Popover>
    </Dropdown.Root>
);

const TableContext = createContext<{ size: "sm" | "md" }>({ size: "md" });

interface TableCardRootProps extends HTMLAttributes<HTMLDivElement> {
    size?: "sm" | "md";
}

/** Outer elevated wrapper — matches `Card`'s surface treatment. */
const TableCardRoot = ({ children, className, size = "md", ...props }: TableCardRootProps) => (
    <TableContext.Provider value={{ size }}>
        <div {...props} className={cx("card overflow-hidden", className)}>
            {children}
        </div>
    </TableContext.Provider>
);
TableCardRoot.displayName = "TableCard.Root";

interface TableCardHeaderProps {
    title?: ReactNode;
    badge?: ReactNode;
    description?: ReactNode;
    contentTrailing?: ReactNode;
    className?: string;
}

const TableCardHeader = ({ title, badge, description, contentTrailing, className }: TableCardHeaderProps) => (
    <div className={cx("card-header d-flex align-items-start justify-content-between gap-3", className)}>
        <div>
            <div className="d-flex align-items-center gap-2">
                {title && <h3 className="h6 mb-0">{title}</h3>}
                {badge}
            </div>
            {description && <p className="text-secondary small mb-0 mt-1">{description}</p>}
        </div>
        {contentTrailing}
    </div>
);
TableCardHeader.displayName = "TableCard.Header";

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

const TableHead = ({ className, label, children, ...props }: TableHeadProps) => (
    <th {...props} scope="col" className={cx("text-secondary small text-uppercase", className)}>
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

const TableCard = {
    Root: TableCardRoot,
    Header: TableCardHeader,
};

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

export { Table, TableCard };
