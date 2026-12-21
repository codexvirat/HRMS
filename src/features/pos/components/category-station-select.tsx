'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { setCategoryStation } from '../actions/station.action';

/** Small inline select routing a category's KOTs to a station. */
export function CategoryStationSelect({
  categoryId,
  categoryName,
  stationId,
  stations,
}: {
  categoryId: string;
  categoryName: string;
  stationId: string | null;
  stations: { id: string; name: string }[];
}) {
  const [pending, startTransition] = useTransition();
  return (
    <select
      aria-label={`KOT station for ${categoryName}`}
      defaultValue={stationId ?? ''}
      disabled={pending}
      onChange={(e) => {
        const value = e.target.value;
        startTransition(async () => {
          const result = await setCategoryStation(categoryId, value);
          if (!result.success) toast.error(result.error ?? 'Could not update the station.');
          else
            toast.success(
              `${categoryName} KOTs → ${stations.find((s) => s.id === value)?.name ?? 'no station'}`,
            );
        });
      }}
      className="border-input dark:bg-input/30 h-7 rounded-md border bg-transparent px-2 text-xs font-normal"
    >
      <option value="">KOT: no station</option>
      {stations.map((s) => (
        <option key={s.id} value={s.id}>
          KOT → {s.name}
        </option>
      ))}
    </select>
  );
}
