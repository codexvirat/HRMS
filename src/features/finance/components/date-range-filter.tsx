import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// A plain GET form — no client state needed, the date range lives in the
// URL's search params so a report page's own server component reads and
// applies it directly. No date-range picker exists elsewhere in the
// codebase yet, so this is a new, deliberately minimal pattern rather than
// reusing something that isn't there.
export function DateRangeFilter({ from, to }: { from?: string; to?: string }) {
  return (
    <form className="flex flex-wrap items-end gap-3" method="get">
      <div className="grid gap-1.5">
        <Label htmlFor="range-from">From</Label>
        <Input id="range-from" name="from" type="date" defaultValue={from} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="range-to">To</Label>
        <Input id="range-to" name="to" type="date" defaultValue={to} />
      </div>
      <Button type="submit" variant="outline">
        Apply
      </Button>
    </form>
  );
}
