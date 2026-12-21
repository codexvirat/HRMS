/** Roles allowed to cancel issued bills (Member.role may hold several, comma-separated). */
const CANCEL_ROLES = new Set(['owner', 'admin', 'manager']);

export function canCancelBills(role: string | null | undefined): boolean {
  return (role ?? '')
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .some((r) => CANCEL_ROLES.has(r));
}
