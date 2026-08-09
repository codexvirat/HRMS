import { describe, expect, it } from 'vitest';

import { computeGstAmount, splitCgstSgst } from './gst-math';

describe('splitCgstSgst', () => {
  it('splits tax total evenly between CGST and SGST', () => {
    expect(splitCgstSgst(100)).toEqual({ cgst: 50, sgst: 50 });
  });

  it('handles an odd total without losing money (halves may carry decimals)', () => {
    const result = splitCgstSgst(99);
    expect(result.cgst + result.sgst).toBeCloseTo(99, 10);
    expect(result.cgst).toBeCloseTo(49.5, 10);
  });

  it('returns zero for zero tax', () => {
    expect(splitCgstSgst(0)).toEqual({ cgst: 0, sgst: 0 });
  });
});

describe('computeGstAmount', () => {
  it('computes tax at the given rate', () => {
    expect(computeGstAmount(1000, 12)).toBeCloseTo(120, 10);
  });

  it('returns zero for a zero rate', () => {
    expect(computeGstAmount(1000, 0)).toBe(0);
  });
});
