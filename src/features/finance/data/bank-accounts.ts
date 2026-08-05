import { prisma } from '@/core/infrastructure/db/prisma';

export function getBankAccounts(organizationId: string) {
  return prisma.bankAccount.findMany({
    where: { organizationId },
    include: { glAccount: { select: { id: true, code: true, name: true } } },
    orderBy: { name: 'asc' },
  });
}

export function getBankAccountById(organizationId: string, id: string) {
  return prisma.bankAccount.findFirst({
    where: { id, organizationId },
    include: { glAccount: { select: { id: true, code: true, name: true } } },
  });
}
