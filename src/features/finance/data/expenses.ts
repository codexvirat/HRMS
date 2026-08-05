import { prisma } from '@/core/infrastructure/db/prisma';

export function getExpenses(organizationId: string) {
  return prisma.expense.findMany({
    where: { organizationId },
    include: {
      categoryAccount: { select: { id: true, name: true } },
      supplier: { select: { id: true, name: true } },
      taxRate: { select: { id: true, name: true } },
      bankAccount: { select: { id: true, name: true } },
    },
    orderBy: { expenseDate: 'desc' },
  });
}
