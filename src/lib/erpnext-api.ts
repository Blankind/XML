import type { ERPConnection, SalesInvoice } from '@/types';

async function frappeResourceCall(connection: ERPConnection, doctype: string, name?: string, params: Record<string, any> = {}) {
    let url = `${connection.url}/api/resource/${doctype}`;
    if (name) {
        url += `/${encodeURIComponent(name)}`;
    }

    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        queryParams.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
    });

    const finalUrl = queryParams.toString() ? `${url}?${queryParams.toString()}` : url;

    const response = await fetch(finalUrl, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `token ${connection.key}:${connection.secret}`,
        },
    });

    if (!response.ok) {
        let errorMessage = response.statusText;
        try {
            const errorData = await response.json();
            errorMessage = errorData.message || response.statusText;
        } catch (e) {}
        throw new Error(`ERPNext Error: ${errorMessage}`);
    }

    const data = await response.json();
    return data.data;
}

export async function searchSalesInvoices(
    instanceName: string,
    connection: ERPConnection,
    invoiceNumber: string
): Promise<SalesInvoice[]> {
    try {
        const filters = [['name', 'like', `%${invoiceNumber}%`]];
        const documents = await frappeResourceCall(connection, 'Sales Invoice', undefined, {
            filters,
            fields: ['name', 'customer_name', 'posting_date'],
            limit_page_length: 20,
        });

        if (!Array.isArray(documents)) return [];

        return documents.map(doc => ({
            ...doc,
            instance: instanceName
        })) as SalesInvoice[];
    } catch (err) {
        console.error("Search error:", err);
        return [];
    }
}

export async function fetchSingleSalesInvoice(
    instanceName: string,
    connection: ERPConnection,
    invoiceNumber: string
): Promise<SalesInvoice | null> {
    try {
        const doc = await frappeResourceCall(connection, 'Sales Invoice', invoiceNumber);
        if (!doc) return null;

        return {
            instance: instanceName,
            name: doc.name,
            posting_date: doc.posting_date,
            customer_name: doc.customer_name,
            company: doc.company,
            company_address: doc.company_address,
            customer_address: doc.customer_address,
            npwp_or_nik: doc.tax_id || '',
            net_total: doc.net_total,
            grand_total: doc.grand_total,
            additional_discount_percentage: doc.additional_discount_percentage || 0,
            items: (doc.items || []).map((item: any) => ({
                item_code: item.item_code,
                item_name: item.item_name,
                qty: item.qty,
                rate: item.rate,
                amount: item.amount,
                net_amount: item.net_amount,
                uom: item.uom,
            })),
        };
    } catch (error) {
        return null;
    }
}
