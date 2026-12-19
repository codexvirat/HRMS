import { Badge } from '@/components/ui/badge';

const LABELS: Record<string, string> = {
  FRONT_DESK: 'Front desk',
  WEBSITE: 'Website',
  OTA: 'OTA',
};

export function ReservationSourceBadge({
  source,
  channelName,
}: {
  source: string;
  channelName?: string | null;
}) {
  const label = LABELS[source] ?? source;
  return (
    <Badge variant={source === 'OTA' ? 'default' : 'outline'}>
      {source === 'OTA' && channelName ? `${label} · ${channelName}` : label}
    </Badge>
  );
}

export function NeedsAttentionBadge() {
  return <Badge variant="destructive">Needs attention</Badge>;
}
