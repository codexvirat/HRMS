import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// A plain GET form, following the same URL-search-params pattern as
// src/features/finance/components/date-range-filter.tsx — the audit log
// page's own server component reads and applies these directly, no client
// state needed.
export function AuditLogFilters({
  actions,
  entityTypes,
  action,
  entityType,
  from,
  to,
}: {
  actions: string[];
  entityTypes: string[];
  action?: string;
  entityType?: string;
  from?: string;
  to?: string;
}) {
  return (
    <form className="flex flex-wrap items-end gap-3" method="get">
      <div className="grid gap-1.5">
        <Label htmlFor="filter-action">Action</Label>
        <Select name="action" defaultValue={action ?? 'all'}>
          <SelectTrigger id="filter-action" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actions</SelectItem>
            {actions.map((a) => (
              <SelectItem key={a} value={a}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="filter-entity">Entity type</Label>
        <Select name="entityType" defaultValue={entityType ?? 'all'}>
          <SelectTrigger id="filter-entity" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All entities</SelectItem>
            {entityTypes.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="filter-from">From</Label>
        <Input id="filter-from" name="from" type="date" defaultValue={from} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="filter-to">To</Label>
        <Input id="filter-to" name="to" type="date" defaultValue={to} />
      </div>
      <Button type="submit" variant="outline">
        Apply
      </Button>
    </form>
  );
}
