import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  empty?: ReactNode;
  className?: string;
}

/** Reusable data table wrapper with sticky header, zebra rows, and hover highlight. */
export function DataTable<T>({ columns, rows, rowKey, empty, className }: DataTableProps<T>) {
  return (
    <div className={cn('overflow-hidden rounded-2xl border border-border bg-card/60 backdrop-blur-sm', className)}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((col) => (
              <TableHead key={col.key} className={col.className}>{col.header}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="py-10 text-center text-sm text-muted-foreground">
                {empty ?? 'No data available.'}
              </TableCell>
            </TableRow>
          ) : rows.map((row, i) => (
            <TableRow key={rowKey(row, i)} className="animate-fade-in">
              {columns.map((col) => (
                <TableCell key={col.key} className={col.className}>{col.cell(row)}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
