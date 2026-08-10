
'use client';

import type { GeneralLedgerEntry } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface GeneralLedgerTableProps {
  data: GeneralLedgerEntry[];
}

export function GeneralLedgerTable({ data }: GeneralLedgerTableProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  if (!data || data.length === 0) {
    return <p className="text-sm text-muted-foreground">Tidak ada data untuk ditampilkan.</p>;
  }

  return (
    <div className="border rounded-md max-h-[60vh] overflow-auto">
      <Table>
        <TableHeader className="sticky top-0 bg-background">
          <TableRow>
            <TableHead>Posting Date</TableHead>
            <TableHead>Account</TableHead>
            <TableHead>Cost Center</TableHead>
            <TableHead className="text-right">Debit</TableHead>
            <TableHead className="text-right">Credit</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((entry, index) => (
            <TableRow key={index}>
              <TableCell>{entry.posting_date}</TableCell>
              <TableCell>{entry.account}</TableCell>
              <TableCell>{entry.cost_center}</TableCell>
              <TableCell className="text-right font-mono">{formatCurrency(entry.debit)}</TableCell>
              <TableCell className="text-right font-mono">{formatCurrency(entry.credit)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
