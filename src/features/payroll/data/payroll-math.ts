// Pure payroll-calculation math, deliberately free of any Prisma/env import
// so it can be unit-tested without pulling in the database/env-validation
// chain (same rationale as inventory/data/stock-math.ts).
//
// This is one reasonable default pay model, not a statutory/tax-table
// payroll engine: PRESENT/LATE count as a full day, HALF_DAY as half a day,
// ON_LEAVE is treated as paid leave (counts as a full day), ABSENT earns
// nothing. Standard workday length for hourly pay is assumed to be 8 hours.

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE';

const STANDARD_HOURS_PER_DAY = 8;

export interface PayslipComputationInput {
  payType: 'HOURLY' | 'MONTHLY';
  payRate: number;
  periodStart: Date;
  periodEnd: Date;
  attendanceStatuses: AttendanceStatus[];
}

export interface PayslipComputationResult {
  daysPresent: number;
  daysAbsent: number;
  daysOnLeave: number;
  hoursWorked: number | null;
  basicPay: number;
}

function totalDaysInPeriod(periodStart: Date, periodEnd: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const days = Math.round((periodEnd.getTime() - periodStart.getTime()) / msPerDay) + 1;
  return Math.max(1, days);
}

export function computePayslip(input: PayslipComputationInput): PayslipComputationResult {
  const daysPresent = input.attendanceStatuses.filter(
    (status) => status === 'PRESENT' || status === 'LATE',
  ).length;
  const daysAbsent = input.attendanceStatuses.filter((status) => status === 'ABSENT').length;
  const daysOnLeave = input.attendanceStatuses.filter((status) => status === 'ON_LEAVE').length;
  const halfDays = input.attendanceStatuses.filter((status) => status === 'HALF_DAY').length;

  const effectivePresentDays = daysPresent + daysOnLeave + halfDays * 0.5;

  if (input.payType === 'HOURLY') {
    const hoursWorked = effectivePresentDays * STANDARD_HOURS_PER_DAY;
    return {
      daysPresent,
      daysAbsent,
      daysOnLeave,
      hoursWorked,
      basicPay: input.payRate * hoursWorked,
    };
  }

  const perDayRate = input.payRate / totalDaysInPeriod(input.periodStart, input.periodEnd);
  return {
    daysPresent,
    daysAbsent,
    daysOnLeave,
    hoursWorked: null,
    basicPay: perDayRate * effectivePresentDays,
  };
}
