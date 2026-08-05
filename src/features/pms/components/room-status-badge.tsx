import { Badge } from '@/components/ui/badge';

const VARIANTS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  AVAILABLE: 'default',
  OCCUPIED: 'secondary',
  CLEANING: 'outline',
  MAINTENANCE: 'destructive',
  OUT_OF_ORDER: 'destructive',
};

const LABELS: Record<string, string> = {
  AVAILABLE: 'Available',
  OCCUPIED: 'Occupied',
  CLEANING: 'Cleaning',
  MAINTENANCE: 'Maintenance',
  OUT_OF_ORDER: 'Out of order',
};

export function RoomStatusBadge({ status }: { status: string }) {
  return <Badge variant={VARIANTS[status] ?? 'outline'}>{LABELS[status] ?? status}</Badge>;
}
