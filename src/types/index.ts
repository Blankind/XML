
export interface ERPInstance {
  id: 'dhk' | 'toko88';
  name: string;
}

export interface ERPConnection {
  url: string;
  key: string;
  secret: string;
}

export interface Settings {
  dhk: ERPConnection;
  toko88: ERPConnection;
}

export interface Invoice {
    instance: string;
    name: string;
    posting_date: string;
    party: string; // customer or supplier name
    grand_total: number;
    status: string;
}

export interface SalesInvoiceItem {
    item_code: string;
    item_name: string;
    qty: number;
    rate: number;
    amount: number;
    net_amount: number;
    uom: string;
}

export interface SalesInvoice {
    instance: string;
    name: string;
    posting_date: string;
    customer_name: string;
    company: string;
    company_address: string;
    customer_address: string;
    npwp_or_nik: string;
    net_total: number;
    grand_total: number;
    additional_discount_percentage: number;
    items: SalesInvoiceItem[];
}
