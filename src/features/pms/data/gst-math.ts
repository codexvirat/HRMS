// Pure GST math, deliberately free of any Prisma/env import so it can be
// unit-tested without pulling in the database/env-validation chain (same
// rationale as inventory/data/stock-math.ts).
//
// Hotel accommodation and restaurant services have their place of supply
// fixed at the establishment's own location (Section 12(3), IGST Act), so
// these supplies are always intra-state — always CGST+SGST split 50/50,
// never IGST, regardless of the guest's home state.

export interface CgstSgstSplit {
  cgst: number;
  sgst: number;
}

export function splitCgstSgst(taxTotal: number): CgstSgstSplit {
  const half = taxTotal / 2;
  return { cgst: half, sgst: half };
}

export function computeGstAmount(taxableAmount: number, gstRatePercent: number): number {
  return taxableAmount * (gstRatePercent / 100);
}
