import { z } from 'zod';

export const maintenanceTicketSchema = z.object({
  roomId: z.string().min(1, 'Room is required'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(150),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
});

export type MaintenanceTicketInput = z.infer<typeof maintenanceTicketSchema>;
