import { Badge } from '@/components/ui/badge';

const VARIANTS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  LOW: 'outline',
  MEDIUM: 'secondary',
  HIGH: 'default',
  URGENT: 'destructive',
};

export function MaintenancePriorityBadge({ priority }: { priority: string }) {
  return <Badge variant={VARIANTS[priority] ?? 'outline'}>{priority}</Badge>;
}
