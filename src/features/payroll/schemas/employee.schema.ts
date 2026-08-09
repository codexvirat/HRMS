import { z } from 'zod';

export const employeeSchema = z.object({
  memberId: z.string().min(1, 'Select a member'),
  employeeCode: z.string().trim().min(1, 'Employee code is required').max(50),
  jobTitle: z.string().trim().min(1, 'Job title is required').max(100),
  department: z.string().trim().max(100).optional().or(z.literal('')),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT']),
  payType: z.enum(['HOURLY', 'MONTHLY']),
  payRate: z.coerce.number().positive('Pay rate must be greater than 0'),
  hireDate: z.coerce.date(),
});

export type EmployeeInput = z.infer<typeof employeeSchema>;

export const updateEmployeeSchema = employeeSchema.omit({ memberId: true });

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
