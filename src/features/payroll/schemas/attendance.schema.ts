import { z } from 'zod';

export const attendanceSchema = z.object({
  employeeId: z.string().min(1),
  date: z.coerce.date(),
  status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'ON_LEAVE']),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export type AttendanceInput = z.infer<typeof attendanceSchema>;
