import { describe, expect, it } from 'vitest';

import { computePayslip } from './payroll-math';

describe('computePayslip', () => {
  const periodStart = new Date(2026, 0, 1);
  const periodEnd = new Date(2026, 0, 31); // 31-day period

  it('computes prorated monthly pay from mixed attendance', () => {
    const result = computePayslip({
      payType: 'MONTHLY',
      payRate: 3100, // 100/day over 31 days
      periodStart,
      periodEnd,
      attendanceStatuses: [
        'PRESENT',
        'PRESENT',
        'LATE',
        'ABSENT',
        'ON_LEAVE',
        'HALF_DAY',
        'HALF_DAY',
      ],
    });

    expect(result.daysPresent).toBe(3); // PRESENT + PRESENT + LATE
    expect(result.daysAbsent).toBe(1);
    expect(result.daysOnLeave).toBe(1);
    // effective present days = 3 + 1 (leave) + 1 (2 half days) = 5
    expect(result.basicPay).toBeCloseTo(500, 5);
    expect(result.hoursWorked).toBeNull();
  });

  it('pays a full month when every day is present', () => {
    const result = computePayslip({
      payType: 'MONTHLY',
      payRate: 3100,
      periodStart,
      periodEnd,
      attendanceStatuses: Array(31).fill('PRESENT'),
    });

    expect(result.basicPay).toBeCloseTo(3100, 5);
  });

  it('computes hourly pay at 8 hours per effective present day', () => {
    const result = computePayslip({
      payType: 'HOURLY',
      payRate: 20,
      periodStart,
      periodEnd,
      attendanceStatuses: ['PRESENT', 'PRESENT', 'HALF_DAY', 'ABSENT'],
    });

    expect(result.hoursWorked).toBeCloseTo(20, 5); // 2.5 effective days * 8h
    expect(result.basicPay).toBeCloseTo(400, 5);
  });

  it('produces zero pay for an employee absent the entire period', () => {
    const result = computePayslip({
      payType: 'MONTHLY',
      payRate: 3100,
      periodStart,
      periodEnd,
      attendanceStatuses: Array(31).fill('ABSENT'),
    });

    expect(result.basicPay).toBe(0);
    expect(result.daysAbsent).toBe(31);
  });

  it('returns zero pay and zero days for an employee with no attendance records', () => {
    const result = computePayslip({
      payType: 'MONTHLY',
      payRate: 3100,
      periodStart,
      periodEnd,
      attendanceStatuses: [],
    });

    expect(result.basicPay).toBe(0);
    expect(result.daysPresent).toBe(0);
  });
});
