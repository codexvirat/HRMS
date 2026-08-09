import { z } from 'zod';

export const payrollRunSchema = z
  .object({
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
  })
  .refine((data) => data.periodEnd >= data.periodStart, {
    message: 'Period end must be on or after period start',
    path: ['periodEnd'],
  });

export type PayrollRunInput = z.infer<typeof payrollRunSchema>;

export const payslipDeductionsSchema = z.object({
  deductions: z.coerce.number().min(0, 'Deductions cannot be negative'),
});

export type PayslipDeductionsInput = z.infer<typeof payslipDeductionsSchema>;
