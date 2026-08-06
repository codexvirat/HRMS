import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import {
  isRazorpayConfigured,
  isStripeConfigured,
} from '@/features/integrations/data/config-status';
import { getPaymentLinks } from '@/features/integrations/data/payment-links';
import { getPendingInvoices } from '@/features/finance/data/invoices';
import { PaymentLinkCreateForm } from '@/features/integrations/components/payment-link-create-form';

const STATUS_VARIANT = {
  PENDING: 'secondary',
  PAID: 'default',
  EXPIRED: 'outline',
  FAILED: 'destructive',
} as const;

export default async function IntegrationsPaymentsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [pendingInvoices, paymentLinks] = await Promise.all([
    getPendingInvoices(organizationId),
    getPaymentLinks(organizationId),
  ]);

  const stripeConfigured = isStripeConfigured();
  const razorpayConfigured = isRazorpayConfigured();

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Stripe</CardTitle>
            <Badge variant={stripeConfigured ? 'secondary' : 'outline'}>
              {stripeConfigured ? 'Configured' : 'Not configured'}
            </Badge>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              Hosted Checkout Sessions. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to activate.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Razorpay</CardTitle>
            <Badge variant={razorpayConfigured ? 'secondary' : 'outline'}>
              {razorpayConfigured ? 'Configured' : 'Not configured'}
            </Badge>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              Hosted Payment Links. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and
              RAZORPAY_WEBHOOK_SECRET to activate.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create payment link</CardTitle>
        </CardHeader>
        <CardContent>
          <PaymentLinkCreateForm
            invoices={pendingInvoices.map((invoice) => ({
              id: invoice.id,
              invoiceNumber: invoice.invoiceNumber,
              balance: invoice.balance,
            }))}
            stripeConfigured={stripeConfigured}
            razorpayConfigured={razorpayConfigured}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent payment links</CardTitle>
        </CardHeader>
        <CardContent>
          {paymentLinks.length === 0 ? (
            <p className="text-muted-foreground text-sm">No payment links created yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paymentLinks.map((link) => (
                  <TableRow key={link.id}>
                    <TableCell className="font-medium">{link.invoice.invoiceNumber}</TableCell>
                    <TableCell>{link.provider}</TableCell>
                    <TableCell>${Number(link.amount).toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[link.status]}>{link.status}</Badge>
                    </TableCell>
                    <TableCell>{new Date(link.createdAt).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
