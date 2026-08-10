'use server';

import type { Settings, SalesInvoice } from '@/types';
import {
  searchSalesInvoices as searchSalesInvoicesFromApi,
  fetchSingleSalesInvoice as fetchSingleSalesInvoiceFromApi,
} from '@/lib/erpnext-api';
import { format } from 'date-fns';

export async function searchInvoices(settings: Settings, invoiceNumber: string): Promise<SalesInvoice[]> {
  if (!invoiceNumber) throw new Error('Nomor invoice tidak boleh kosong.');
  
  // Mencari di kedua instance (DHK & TOKO88) secara paralel
  try {
    const [dhkInvoices, tokoInvoices] = await Promise.all([
      searchSalesInvoicesFromApi('DHK', settings.dhk, invoiceNumber).catch(() => []),
      searchSalesInvoicesFromApi('TOKO88', settings.toko88, invoiceNumber).catch(() => []),
    ]);
    
    return [...dhkInvoices, ...tokoInvoices];
  } catch (err: any) {
    throw new Error(err.message || 'Gagal mencari Sales Invoice.');
  }
}

export async function getInvoiceDetails(settings: Settings, instance: string, invoiceName: string): Promise<SalesInvoice | null> {
  try {
    const connection = instance === 'DHK' ? settings.dhk : settings.toko88;
    return await fetchSingleSalesInvoiceFromApi(instance, connection, invoiceName);
  } catch (err: any) {
    return null;
  }
}

interface FakturInfo {
  tin: string;
  trxCode: string;
  taxInvoiceOpt: string;
  vatRate: number;
  stlgRate: number;
}

export async function generateFakturPajakXml(batchData: { invoice: SalesInvoice; fakturInfo: FakturInfo }[]): Promise<string> {
  const escapeXml = (unsafe: string = '') => {
    return unsafe.replace(/[<>&"']/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '"': return '&quot;';
        case "'": return '&apos;';
        default: return c;
      }
    });
  };

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'yyyy-MM-dd');
    } catch (e) {
      return dateString;
    }
  };

  const formatNumber = (num: number, decimalPlaces = 2) => num.toFixed(decimalPlaces);
  const cleanTin = (tin: string = '') => tin.replace(/[^0-9]/g, '');

  const unitMap: { [key: string]: string } = {
    'kg': 'UM.0003', 'gram': 'UM.0004', 'unit': 'UM.0018', 'pcs': 'UM.0021', 'piece': 'UM.0021'
  };

  const getUnitCode = (unit: string | null | undefined): string => {
    if (!unit) return 'UM.0018';
    return unitMap[unit.toLowerCase().trim()] || 'UM.0018';
  };

  const sellerTIN = cleanTin(batchData[0]?.fakturInfo.tin || '').padEnd(16, '0').substring(0, 16);

  const listInvoicesXml = batchData.map(({ invoice, fakturInfo }) => {
    const vatRateFromInput = fakturInfo.vatRate;
    const stlgRate = fakturInfo.stlgRate;

    // Perhitungan inclusive tax multiplier (asumsi rate di ERP sudah termasuk PPN 11%)
    const effectiveTaxMultiplier = 1 + (vatRateFromInput / 100);

    const itemsXml = invoice.items.map((item: any) => {
      const pricePerUnitBeforeTax = item.rate / effectiveTaxMultiplier;
      const taxBaseForLineItem = pricePerUnitBeforeTax * item.qty;
      
      // Hitungan diskon proporsional
      const totalTaxBaseBeforeDiscount = invoice.items.reduce((total, i) => total + (i.rate / effectiveTaxMultiplier * i.qty), 0);
      const discountPercentage = invoice.additional_discount_percentage || 0;
      const totalDiscountAmount = (totalTaxBaseBeforeDiscount * discountPercentage) / 100;
      
      let discount = 0;
      if (totalTaxBaseBeforeDiscount > 0 && totalDiscountAmount > 0) {
        discount = totalDiscountAmount * (taxBaseForLineItem / totalTaxBaseBeforeDiscount);
      }
      
      const netTaxBase = taxBaseForLineItem - discount;
      const otherTaxBase = netTaxBase * (11 / 12); // Dasar Pengenaan Pajak (DPP) Nilai Lain
      const vat = netTaxBase * (vatRateFromInput / 100); // PPN dihitung dari DPP
      const stlg = otherTaxBase * (stlgRate / 100);

      return `
        <GoodService>
          <Opt>A</Opt>
          <Code>000000</Code>
          <Name>${escapeXml(item.item_name)}</Name>
          <Unit>${getUnitCode(item.uom)}</Unit>
          <Price>${formatNumber(pricePerUnitBeforeTax, 2)}</Price>
          <Qty>${item.qty}</Qty>
          <TotalDiscount>${formatNumber(discount, 2)}</TotalDiscount>
          <TaxBase>${formatNumber(taxBaseForLineItem, 2)}</TaxBase>
          <OtherTaxBase>${formatNumber(otherTaxBase, 2)}</OtherTaxBase>
          <VATRate>12</VATRate>
          <VAT>${formatNumber(vat, 2)}</VAT>
          <STLGRate>${stlgRate}</STLGRate>
          <STLG>${formatNumber(stlg, 2)}</STLG>
        </GoodService>`;
    }).join('');

    const bTIN = cleanTin(invoice.npwp_or_nik).padEnd(16, '0').substring(0, 16);
    
    return `
    <TaxInvoice>
      <TaxInvoiceDate>${formatDate(invoice.posting_date)}</TaxInvoiceDate>
      <TaxInvoiceOpt>${fakturInfo.taxInvoiceOpt}</TaxInvoiceOpt>
      <TrxCode>${fakturInfo.trxCode}</TrxCode>
      <AddInfo/>
      <CustomDoc/>
      <CustomDocMonthYear/>
      <RefDesc/>
      <FacilityStamp/>
      <SellerIDTKU>${sellerTIN}000000</SellerIDTKU>
      <BuyerTin>${bTIN}</BuyerTin>
      <BuyerDocument>TIN</BuyerDocument>
      <BuyerCountry>IDN</BuyerCountry>
      <BuyerDocumentNumber>-</BuyerDocumentNumber>
      <BuyerName>${escapeXml(invoice.customer_name)}</BuyerName>
      <BuyerAdress>${escapeXml(invoice.customer_address || '')}</BuyerAdress>
      <BuyerEmail/>
      <BuyerIDTKU>${bTIN}000000</BuyerIDTKU>
      <ListOfGoodService>${itemsXml}
      </ListOfGoodService>
    </TaxInvoice>`;
  }).join('');

  const xmlString = `
<TaxInvoiceBulk xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <TIN>${sellerTIN}</TIN>
  <ListOfTaxInvoice>${listInvoicesXml}
  </ListOfTaxInvoice>
</TaxInvoiceBulk>
  `.trim();

  return `<?xml version="1.0" encoding="utf-8"?>\n${xmlString}`;
}
