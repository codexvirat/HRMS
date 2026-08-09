import { Document, Page, renderToBuffer, StyleSheet, Text, View } from '@react-pdf/renderer';

import { formatCurrency } from '@/lib/format';

export interface PayslipPdfData {
  organizationName: string;
  currency: string;
  employeeName: string;
  employeeCode: string;
  jobTitle: string;
  periodStart: Date;
  periodEnd: Date;
  daysPresent: number;
  daysAbsent: number;
  daysOnLeave: number;
  hoursWorked: number | null;
  basicPay: number;
  deductions: number;
  netPay: number;
  status: string;
}

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: 'Helvetica', color: '#1a1a1a' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  orgName: { fontSize: 16, fontWeight: 700 },
  title: { fontSize: 14, fontWeight: 700, textAlign: 'right' },
  muted: { color: '#6b7280' },
  section: { marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
    borderBottom: '1 solid #f3f4f6',
  },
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

function PayslipDocument({ data }: { data: PayslipPdfData }) {
  const money = (amount: number) => formatCurrency(amount, data.currency);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.orgName}>{data.organizationName}</Text>
          </View>
          <View>
            <Text style={styles.title}>Payslip</Text>
            <Text style={styles.muted}>{data.status}</Text>
            <Text style={styles.muted}>
              {data.periodStart.toLocaleDateString()} – {data.periodEnd.toLocaleDateString()}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={{ fontWeight: 700, marginBottom: 2 }}>{data.employeeName}</Text>
          <Text style={styles.muted}>
            {data.employeeCode} · {data.jobTitle}
          </Text>
        </View>

        <View style={styles.section}>
          <View style={styles.tableRow}>
            <Text>Days present</Text>
            <Text>{data.daysPresent}</Text>
          </View>
          <View style={styles.tableRow}>
            <Text>Days absent</Text>
            <Text>{data.daysAbsent}</Text>
          </View>
          <View style={styles.tableRow}>
            <Text>Days on leave</Text>
            <Text>{data.daysOnLeave}</Text>
          </View>
          {data.hoursWorked !== null && (
            <View style={styles.tableRow}>
              <Text>Hours worked</Text>
              <Text>{data.hoursWorked.toFixed(2)}</Text>
            </View>
          )}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Basic pay</Text>
            <Text>{money(data.basicPay)}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Deductions</Text>
            <Text>{money(data.deductions)}</Text>
          </View>
          <View style={styles.grandTotalRow}>
            <Text>Net pay</Text>
            <Text>{money(data.netPay)}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export async function renderPayslipPdf(data: PayslipPdfData): Promise<Buffer> {
  return renderToBuffer(<PayslipDocument data={data} />);
}
