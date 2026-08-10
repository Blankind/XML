'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Search, Loader2, FileText, Upload, Copy, Check, Wand2, Download, Plus, Trash2, Link as LinkIcon, FileJson } from 'lucide-react';
import * as XLSX from 'xlsx';

import { useSettings } from '@/hooks/use-settings';
import { searchInvoices, getInvoiceDetails, generateFakturPajakXml } from '@/app/actions';
import type { SalesInvoice } from '@/types';
import { useToast } from '@/hooks/use-toast';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';

interface CustomerData {
  nama: string;
  npwp: string;
  alamat: string;
}

const fakturSchema = z.object({
  tin: z.string().min(1, 'TIN (NPWP Penjual) diperlukan'),
  trxCode: z.string().min(1, 'Kode Transaksi diperlukan'),
  taxInvoiceOpt: z.string().min(1, 'Opsi Faktur Pajak diperlukan'),
  vatRate: z.coerce.number().min(0, 'Tarif PPN tidak boleh negatif'),
  stlgRate: z.coerce.number().min(0, 'Tarif PPnBM tidak boleh negatif'),
});

export default function FakturPajakPage() {
  const [mounted, setMounted] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [batchInvoices, setBatchInvoices] = useState<any[]>([]);
  const [foundInvoices, setFoundInvoices] = useState<SalesInvoice[]>([]);
  const [isSelectionDialogOpen, setSelectionDialogOpen] = useState(false);
  const [isManualMatchingOpen, setManualMatchingOpen] = useState(false);
  const [activeInvoiceIndex, setActiveInvoiceIndex] = useState<number | null>(null);
  const [excelSearchTerm, setExcelSearchTerm] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [generatingXml, setGeneratingXml] = useState(false);
  const [customerDb, setCustomerDb] = useState<CustomerData[]>([]);
  const [xmlOutput, setXmlOutput] = useState('');
  const [copied, setCopied] = useState(false);

  const { settings, isLoaded: isSettingsLoaded } = useSettings();
  const { toast } = useToast();

  useEffect(() => {
    setMounted(true);
  }, []);

  const form = useForm<z.infer<typeof fakturSchema>>({
    resolver: zodResolver(fakturSchema),
    defaultValues: {
      tin: '07.543.763.2-561.7000',
      trxCode: '04',
      taxInvoiceOpt: 'Normal',
      vatRate: 11,
      stlgRate: 0,
    },
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const json: any[] = XLSX.utils.sheet_to_json(worksheet);
        const parsed = json.map(row => ({
          nama: row['Nama Pembeli BKP/Penerima Manfaat BKP Tidak Berwujud/Penerima JKP'] || row['NAMA'] || '',
          npwp: String(row['NPWP/NIK/Nomor Paspor'] || row['NPWP'] || ''),
          alamat: row['ALAMAT'] || '',
        })).filter(c => c.nama);
        setCustomerDb(parsed);
        toast({ title: 'Database Pelanggan Dimuat', description: `${parsed.length} data berhasil diunggah.` });
      } catch (err) {
        toast({ variant: 'destructive', title: 'Gagal Membaca File' });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleSearch = async () => {
    if (!isSettingsLoaded || !invoiceNumber) return;
    setLoading(true);
    try {
      const results = await searchInvoices(settings, invoiceNumber);
      if (results.length === 1) {
        await handleInvoiceSelect(results[0]);
      } else if (results.length > 1) {
        setFoundInvoices(results);
        setSelectionDialogOpen(true);
      } else {
        toast({ variant: 'destructive', title: 'Tidak Ditemukan', description: `Invoice ${invoiceNumber} tidak ditemukan.` });
      }
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error', description: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleInvoiceSelect = async (invoice: SalesInvoice) => {
    setSelectionDialogOpen(false);
    setLoading(true);
    try {
      const detailed = await getInvoiceDetails(settings, invoice.instance, invoice.name);
      if (detailed) {
        const match = customerDb.find(c => c.nama.trim().toLowerCase() === detailed.customer_name.trim().toLowerCase());
        const finalInvoice = match 
          ? { ...detailed, npwp_or_nik: match.npwp, customer_address: match.alamat, isSynced: true } 
          : { ...detailed, isSynced: false };
        
        if (batchInvoices.some(inv => inv.name === finalInvoice.name)) {
          toast({ title: 'Sudah Ada', description: 'Invoice ini sudah ada dalam antrean.' });
        } else {
          setBatchInvoices([...batchInvoices, finalInvoice]);
          toast({ title: 'Ditambahkan', description: `${finalInvoice.name} berhasil ditambahkan.` });
        }
      }
    } catch(err: any) {
      toast({ variant: 'destructive', title: 'Error' });
    } finally {
      setLoading(false);
      setInvoiceNumber('');
    }
  };

  const openManualMatch = (index: number) => {
    if (customerDb.length === 0) {
      toast({ variant: 'destructive', title: 'Database Kosong', description: 'Harap unggah file Excel database pelanggan terlebih dahulu.' });
      return;
    }
    setActiveInvoiceIndex(index);
    setManualMatchingOpen(true);
  };

  const applyManualMatch = (customer: CustomerData) => {
    if (activeInvoiceIndex === null) return;
    const updatedBatch = [...batchInvoices];
    updatedBatch[activeInvoiceIndex] = {
      ...updatedBatch[activeInvoiceIndex],
      npwp_or_nik: customer.npwp,
      customer_address: customer.alamat,
      isSynced: true
    };
    setBatchInvoices(updatedBatch);
    setManualMatchingOpen(false);
    setActiveInvoiceIndex(null);
    toast({ title: 'Berhasil Sinkron' });
  };

  const removeFromBatch = (name: string) => {
    setBatchInvoices(batchInvoices.filter(inv => inv.name !== name));
  };

  async function onGenerateBulkXml(values: z.infer<typeof fakturSchema>) {
    if (batchInvoices.length === 0) return;
    setGeneratingXml(true);
    try {
      const result = await generateFakturPajakXml(batchInvoices.map(inv => ({ invoice: inv, fakturInfo: values })));
      setXmlOutput(result);
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error' });
    } finally {
      setGeneratingXml(false);
    }
  }

  async function onGenerateSingleXml(invoice: any) {
    setGeneratingXml(true);
    try {
      const values = form.getValues();
      const result = await generateFakturPajakXml([{ invoice, fakturInfo: values }]);
      setXmlOutput(result);
      toast({ title: 'XML Dibuat', description: `XML untuk ${invoice.name} berhasil di-generate.` });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error' });
    } finally {
      setGeneratingXml(false);
    }
  }

  const handleDownloadXml = () => {
    const blob = new Blob([xmlOutput], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Faktur_Pajak_${new Date().getTime()}.xml`;
    a.click();
  };

  const filteredExcelDb = customerDb.filter(c => 
    c.nama.toLowerCase().includes(excelSearchTerm.toLowerCase()) || 
    c.npwp.includes(excelSearchTerm)
  );

  if (!mounted) return null;

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-6">
      <Dialog open={isSelectionDialogOpen} onOpenChange={setSelectionDialogOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader><DialogTitle>Pilih Sales Invoice</DialogTitle></DialogHeader>
          <div className="max-h-[400px] overflow-auto border rounded-md">
            <Table>
              <TableHeader><TableRow><TableHead>Instance</TableHead><TableHead>No. Invoice</TableHead><TableHead>Customer</TableHead><TableHead></TableHead></TableRow></TableHeader>
              <TableBody>
                {foundInvoices.map((invoice) => (
                  <TableRow key={`${invoice.instance}-${invoice.name}`}>
                    <TableCell><Badge variant="outline">{invoice.instance}</Badge></TableCell>
                    <TableCell className="font-mono">{invoice.name}</TableCell>
                    <TableCell>{invoice.customer_name}</TableCell>
                    <TableCell><Button size="sm" onClick={() => handleInvoiceSelect(invoice)}>Pilih</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isManualMatchingOpen} onOpenChange={setManualMatchingOpen}>
        <DialogContent className="sm:max-w-[800px]">
          <DialogHeader>
            <DialogTitle>Pilih Data Pelanggan dari Excel</DialogTitle>
            <DialogDescription>
              Mencocokkan data invoice <b>{activeInvoiceIndex !== null && batchInvoices[activeInvoiceIndex]?.name}</b> dengan database Excel.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input 
              placeholder="Cari nama atau NPWP..." 
              value={excelSearchTerm} 
              onChange={(e) => setExcelSearchTerm(e.target.value)} 
            />
            <div className="h-[400px] border rounded-md overflow-hidden">
              <ScrollArea className="h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead>Nama di Excel</TableHead>
                      <TableHead>NPWP</TableHead>
                      <TableHead>Alamat</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredExcelDb.map((cust, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium text-xs">{cust.nama}</TableCell>
                        <TableCell className="font-mono text-xs">{cust.npwp}</TableCell>
                        <TableCell className="text-xs max-w-[200px] truncate">{cust.alamat}</TableCell>
                        <TableCell><Button size="sm" variant="ghost" onClick={() => applyManualMatch(cust)}>Pilih</Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Cari & Tambah</CardTitle>
              <CardDescription>Cari invoice ERP dan unggah database NPWP.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex space-x-2">
                <Input
                  placeholder="No. Invoice"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
                <Button onClick={handleSearch} disabled={loading}>
                  {loading ? <Loader2 className="animate-spin" /> : <Plus className="h-4 w-4" />}
                </Button>
              </div>
              <Separator />
              <Button asChild variant="outline" className="w-full text-xs h-9">
                <label className="cursor-pointer">
                  <Upload className="mr-2 h-4 w-4" /> Database NPWP (Excel)
                  <input type="file" className="hidden" accept=".xlsx" onChange={handleFileUpload} />
                </label>
              </Button>
              {customerDb.length > 0 && <p className="text-[10px] text-green-600 font-medium text-center">{customerDb.length} data termuat.</p>}
            </CardContent>
          </Card>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onGenerateBulkXml)} className="space-y-6">
              <Card>
                <CardHeader><CardTitle className="text-lg">Informasi Pajak</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <FormField control={form.control} name="tin" render={({ field }) => (
                    <FormItem><FormLabel className="text-xs">NPWP Penjual</FormLabel><FormControl><Input className="h-8 text-xs" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="trxCode" render={({ field }) => (
                    <FormItem><FormLabel className="text-xs">Kode Transaksi</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="01">01 - Umum</SelectItem>
                          <SelectItem value="04">04 - Nilai Lain</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="vatRate" render={({ field }) => (
                      <FormItem><FormLabel className="text-xs">PPN (%)</FormLabel><FormControl><Input className="h-8 text-xs" type="number" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="stlgRate" render={({ field }) => (
                      <FormItem><FormLabel className="text-xs">PPnBM (%)</FormLabel><FormControl><Input className="h-8 text-xs" type="number" {...field} /></FormControl></FormItem>
                    )} />
                  </div>
                  <Button type="submit" className="w-full" disabled={batchInvoices.length === 0 || generatingXml}>
                    {generatingXml ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="mr-2 h-4 w-4" />}
                    Generate Bulk XML
                  </Button>
                </CardContent>
              </Card>
            </form>
          </Form>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Antrean Transaksi ({batchInvoices.length})</CardTitle>
                <CardDescription>Daftar invoice untuk diproses ke XML.</CardDescription>
              </div>
              {batchInvoices.length > 0 && <Button variant="destructive" size="sm" onClick={() => setBatchInvoices([])}>Bersihkan</Button>}
            </CardHeader>
            <CardContent>
              {batchInvoices.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground border-2 border-dashed rounded-lg">Belum ada invoice.</div>
              ) : (
                <div className="border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>No. Invoice</TableHead>
                        <TableHead>Pelanggan (ERP)</TableHead>
                        <TableHead>Status Sync</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {batchInvoices.map((inv: any, index: number) => (
                        <TableRow key={`${inv.instance}-${inv.name}`}>
                          <TableCell className="py-2">
                            <div className="flex flex-col">
                              <span className="font-mono text-xs font-bold">{inv.name}</span>
                              <Badge variant="outline" className="w-fit text-[9px] h-4 px-1">{inv.instance}</Badge>
                            </div>
                          </TableCell>
                          <TableCell className="py-2 max-w-[180px] truncate text-xs">{inv.customer_name}</TableCell>
                          <TableCell className="py-2">
                            <div className="flex flex-col gap-1">
                              {inv.isSynced ? (
                                <Badge className="bg-green-600 text-[9px] h-4 px-1 w-fit">Synced (Excel)</Badge>
                              ) : (
                                <span className="text-[10px] text-destructive italic">Belum Sinkron</span>
                              )}
                              <Button variant="link" className="h-4 p-0 text-[10px] w-fit" onClick={() => openManualMatch(index)}>
                                <LinkIcon className="h-2 w-2 mr-1" /> Match Manual
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell className="py-2 text-right font-mono text-xs">{new Intl.NumberFormat('id-ID').format(inv.grand_total)}</TableCell>
                          <TableCell className="py-2 text-right">
                            <div className="flex justify-end gap-1">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-primary" 
                                title="Generate XML Transaksi Ini"
                                onClick={() => onGenerateSingleXml(inv)}
                                disabled={generatingXml}
                              >
                                <FileText className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeFromBatch(inv.name)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {xmlOutput && (
            <Card className="border-primary/50">
              <CardHeader className="bg-primary/5 py-4">
                <CardTitle className="text-md flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    <span>XML Berhasil Digenerate</span>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(xmlOutput); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
                      {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                      <span className="ml-2">{copied ? 'Copied' : 'Copy'}</span>
                    </Button>
                    <Button variant="default" size="sm" onClick={handleDownloadXml}>
                      <Download className="h-4 w-4 mr-2" /> Simpan XML
                    </Button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Textarea readOnly value={xmlOutput} className="font-mono text-[10px] h-[350px] bg-slate-50 border-0 focus-visible:ring-0 rounded-none rounded-b-lg p-4" />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

