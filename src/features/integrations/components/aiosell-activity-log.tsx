import { Badge } from '@/components/ui/badge';

import type { ChannelActivityRow } from '../data/aiosell';

/** Last 50 Aiosell pushes + webhooks; JSON (secrets already stripped) expands inline. */
export function AiosellActivityLog({ rows }: { rows: ChannelActivityRow[] }) {
  if (rows.length === 0) {
    return <p className="text-muted-foreground text-sm">No Aiosell activity yet.</p>;
  }
  return (
    <div className="grid gap-1">
      {rows.map((row) => (
        <details key={row.id} className="rounded-md border px-3 py-2 text-sm">
          <summary className="flex cursor-pointer flex-wrap items-center gap-2">
            <span className="text-muted-foreground w-40 shrink-0 text-xs">
              {row.at.toLocaleString()}
            </span>
            <Badge variant="outline">{row.direction === 'IN' ? '← in' : '→ out'}</Badge>
            <span className="font-medium">{row.kind}</span>
            <Badge variant={row.success ? 'secondary' : 'destructive'}>
              {row.success ? 'Success' : 'Failed'}
            </Badge>
            <span className="text-muted-foreground truncate text-xs">{row.summary}</span>
          </summary>
          <pre className="bg-muted mt-2 max-h-80 overflow-auto rounded p-2 text-xs">
            {JSON.stringify(row.detail, null, 2)}
          </pre>
        </details>
      ))}
    </div>
  );
}
