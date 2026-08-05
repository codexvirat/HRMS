import { DeleteButton } from '@/components/shared/delete-button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteCampaign } from '@/features/crm/actions/campaign.action';
import { CampaignFormDialog } from '@/features/crm/components/campaign-form-dialog';
import { CampaignSendButton } from '@/features/crm/components/campaign-send-button';
import { getCampaigns } from '@/features/crm/data/campaigns';
import { getMembershipTierOptions } from '@/features/crm/data/membership-tiers';

const AUDIENCE_LABELS: Record<string, string> = {
  ALL: 'All customers',
  BIRTHDAY_THIS_MONTH: 'Birthday this month',
  ANNIVERSARY_THIS_MONTH: 'Anniversary this month',
  TIER: 'Tier',
};

export default async function CampaignsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [campaigns, tiers] = await Promise.all([
    getCampaigns(organizationId),
    getMembershipTierOptions(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{campaigns.length} campaigns</p>
        <CampaignFormDialog tiers={tiers} />
      </div>

      {campaigns.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No campaigns yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Audience</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {campaigns.map((campaign) => (
              <TableRow key={campaign.id}>
                <TableCell className="font-medium">{campaign.name}</TableCell>
                <TableCell>{campaign.channel}</TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {campaign.audience === 'TIER'
                    ? `Tier: ${campaign.audienceTier?.name ?? '—'}`
                    : AUDIENCE_LABELS[campaign.audience]}
                </TableCell>
                <TableCell>
                  <Badge variant={campaign.status === 'SENT' ? 'default' : 'secondary'}>
                    {campaign.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {campaign.sentAt ? new Date(campaign.sentAt).toLocaleString() : '—'}
                </TableCell>
                <TableCell className="flex items-center justify-end gap-2">
                  {campaign.status === 'DRAFT' && (
                    <>
                      <CampaignSendButton campaignId={campaign.id} />
                      <DeleteButton
                        action={deleteCampaign.bind(null, campaign.id)}
                        confirmMessage={`Delete campaign "${campaign.name}"?`}
                      />
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
