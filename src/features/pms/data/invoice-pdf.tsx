import { Document, Page, renderToBuffer, StyleSheet, Text, View } from '@react-pdf/renderer';

import { formatCurrency } from '@/lib/format';
import { splitCgstSgst } from './gst-math';

export interface InvoicePdfLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  hsnSac: string | null;
  gstRatePercent: number;
}

export interface InvoicePdfPayment {
  method: string;
  amount: number;
  paidAt: Date;
}

export interface InvoicePdfData {
  organizationName: string;
  organizationGstin: string | null;
  currency: string;
  invoiceNumber: string;
  status: string;
  createdAt: Date;
  guestName: string;
  guestEmail: string | null;
  guestPhone: string | null;
  guestGstin: string | null;
  roomTypeName: string;
  roomNumber: string | null;
  checkInDate: Date;
  checkOutDate: Date;
  lineItems: InvoicePdfLineItem[];
  subtotal: number;
  taxTotal: number;
  total: number;
  payments: InvoicePdfPayment[];
}

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: 'Helvetica', color: '#1a1a1a' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  orgName: { fontSize: 16, fontWeight: 700 },
  invoiceTitle: { fontSize: 14, fontWeight: 700, textAlign: 'right' },
  muted: { color: '#6b7280' },
  section: { marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  tableHeader: {
    flexDirection: 'row',
    borderBottom: '1 solid #d1d5db',
    paddingBottom: 4,
    marginBottom: 4,
    fontWeight: 700,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 3,
    borderBottom: '1 solid #f3f4f6',
  },
  colDescription: { flex: 3 },
  colHsn: { flex: 1, textAlign: 'right' },
  colQty: { flex: 1, textAlign: 'right' },
  colUnitPrice: { flex: 1, textAlign: 'right' },
  colAmount: { flex: 1, textAlign: 'right' },
  totals: { marginTop: 12, alignItems: 'flex-end' },
  totalsRow: { flexDirection: 'row', width: 200, justifyContent: 'space-between', marginTop: 2 },
  totalsLabel: { color: '#6b7280' },
  grandTotalRow: {
    flexDirection: 'row',
    width: 200,
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 4,
    borderTop: '1 solid #d1d5db',
    fontWeight: 700,
  },
});

function InvoiceDocument({ data }: { data: InvoicePdfData }) {
  const paid = data.payments.reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, data.total - paid);
  const money = (amount: number) => formatCurrency(amount, data.currency);
  const { cgst, sgst } = splitCgstSgst(data.taxTotal);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.orgName}>{data.organizationName}</Text>
            {data.organizationGstin && (
              <Text style={styles.muted}>GSTIN {data.organizationGstin}</Text>
            )}
          </View>
          <View>
            <Text style={styles.invoiceTitle}>Invoice {data.invoiceNumber}</Text>
            <Text style={styles.muted}>{data.status}</Text>
            <Text style={styles.muted}>{data.createdAt.toLocaleDateString()}</Text>
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.section}>
            <Text style={{ fontWeight: 700, marginBottom: 2 }}>Bill to</Text>
            <Text>{data.guestName}</Text>
            {data.guestEmail && <Text style={styles.muted}>{data.guestEmail}</Text>}
            {data.guestPhone && <Text style={styles.muted}>{data.guestPhone}</Text>}
            {data.guestGstin && <Text style={styles.muted}>GSTIN {data.guestGstin}</Text>}
          </View>
          <View style={styles.section}>
            <Text style={{ fontWeight: 700, marginBottom: 2 }}>Stay details</Text>
            <Text>
              {data.roomTypeName}
              {data.roomNumber ? ` · Room ${data.roomNumber}` : ''}
            </Text>
            <Text style={styles.muted}>
              {data.checkInDate.toLocaleDateString()} – {data.checkOutDate.toLocaleDateString()}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.tableHeader}>
            <Text style={styles.colDescription}>Description</Text>
            <Text style={styles.colHsn}>HSN/SAC</Text>
            <Text style={styles.colQty}>Qty</Text>
            <Text style={styles.colUnitPrice}>Unit price</Text>
            <Text style={styles.colAmount}>Amount</Text>
          </View>
          {data.lineItems.map((item, index) => (
            <View key={index} style={styles.tableRow}>
              <Text style={styles.colDescription}>{item.description}</Text>
              <Text style={styles.colHsn}>{item.hsnSac ?? '—'}</Text>
              <Text style={styles.colQty}>{item.quantity}</Text>
              <Text style={styles.colUnitPrice}>{money(item.unitPrice)}</Text>
              <Text style={styles.colAmount}>{money(item.amount)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Subtotal</Text>
            <Text>{money(data.subtotal)}</Text>
          </View>
          {data.taxTotal > 0 && (
            <>
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>CGST</Text>
                <Text>{money(cgst)}</Text>
              </View>
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>SGST</Text>
                <Text>{money(sgst)}</Text>
              </View>
            </>
          )}
          <View style={styles.grandTotalRow}>
            <Text>Total</Text>
            <Text>{money(data.total)}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Paid</Text>
            <Text>{money(paid)}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Balance due</Text>
            <Text>{money(balance)}</Text>
          </View>
        </View>

        {data.payments.length > 0 && (
          <View style={styles.section}>
            <Text style={{ fontWeight: 700, marginBottom: 4 }}>Payments</Text>
            {data.payments.map((payment, index) => (
              <View key={index} style={styles.row}>
                <Text style={styles.muted}>
                  {payment.method} · {payment.paidAt.toLocaleDateString()}
                </Text>
                <Text>{money(payment.amount)}</Text>
              </View>
            ))}
          </View>
        )}
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return renderToBuffer(<InvoiceDocument data={data} />);
}
