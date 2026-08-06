import { DateRangeFilter } from '@/features/finance/components/date-range-filter';
import { NarrativePanel } from '@/features/ai/components/narrative-panel';
import { resolveDateRange } from '@/features/reports/lib/date-range';

export default async function AiNarrativePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const { range, toInput } = resolveDateRange(from, to);

  return (
    <div className="grid gap-6">
      <DateRangeFilter
        from={from ?? range.from.toISOString().slice(0, 10)}
        to={to ?? toInput.toISOString().slice(0, 10)}
      />
      <NarrativePanel
        from={from ?? range.from.toISOString().slice(0, 10)}
        to={to ?? toInput.toISOString().slice(0, 10)}
      />
    </div>
  );
}
