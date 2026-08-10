'use client';

import { useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { RefreshCw, Loader2 } from 'lucide-react';

import { useSettings } from '@/hooks/use-settings';
import { getGeneralLedgerData } from '@/app/actions';
import type { GeneralLedgerEntry } from '@/types';
import { useToast } from '@/hooks/use-toast';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DateRangePicker } from '@/components/dashboard/date-range-picker';
import { GeneralLedgerTable } from './general-ledger-table';

export default function GeneralLedgerPage() {
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: addDays(new Date(), -30),
    to: new Date(),
  });
  const [data, setData] = useState<{ dhk: GeneralLedgerEntry[]; toko88: GeneralLedgerEntry[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const { settings, isLoaded: isSettingsLoaded } = useSettings();
  const { toast } = useToast();

  const handleFetchData = async () => {
    if (!isSettingsLoaded) {
      toast({ variant: 'destructive', title: 'Pengaturan belum dimuat.' });
      return;
    }
    if (!dateRange?.from) {
      toast({ variant: 'destructive', title: 'Rentang tanggal harus dipilih.' });
      return;
    }

    setLoading(true);
    setData(null);
    try {
      const result = await getGeneralLedgerData(settings, dateRange);
      setData(result);
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error', description: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Filter Laporan General Ledger</CardTitle>
          <CardDescription>Pilih rentang tanggal untuk melihat data.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col md:flex-row items-start md:items-end gap-4">
          <DateRangePicker dateRange={dateRange} setDateRange={setDateRange} />
          <Button onClick={handleFetchData} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Tarik Data
          </Button>
        </CardContent>
      </Card>

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>DHK General Ledger</CardTitle>
            </CardHeader>
            <CardContent>
              <GeneralLedgerTable data={data.dhk} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>TOKO88 General Ledger</CardTitle>
            </CardHeader>
            <CardContent>
              <GeneralLedgerTable data={data.toko88} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
