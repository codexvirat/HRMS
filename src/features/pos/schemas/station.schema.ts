import { z } from 'zod';

export const stationSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  /** '' = no printer (KOTs for this station print via the browser dialog). */
  printerId: z
    .string()
    .trim()
    .transform((v) => v || null),
});
