import { prisma } from '@/core/infrastructure/db/prisma';

export function getAllPlans() {
  return prisma.plan.findMany({ orderBy: { priceMonthly: 'asc' } });
}

export function getActivePlans() {
  return prisma.plan.findMany({ where: { isActive: true }, orderBy: { priceMonthly: 'asc' } });
}
