import { z } from 'zod';

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Use 24-hour HH:MM format, e.g. 09:00');

export const shiftTemplateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
  startTime: timeSchema,
  endTime: timeSchema,
});

export type ShiftTemplateInput = z.infer<typeof shiftTemplateSchema>;

export const shiftAssignmentSchema = z.object({
  employeeId: z.string().min(1, 'Select an employee'),
  shiftTemplateId: z.string().min(1, 'Select a shift'),
  date: z.coerce.date(),
});

export type ShiftAssignmentInput = z.infer<typeof shiftAssignmentSchema>;
