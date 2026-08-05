import 'dotenv/config';

import { prisma } from '../src/core/infrastructure/db/prisma';

async function upsertSystemRole(name: string) {
  // organizationId is nullable, and Postgres treats NULLs as distinct in unique
  // constraints, so the @@unique([organizationId, name]) index can't back a
  // Prisma upsert() here — find-then-create keeps this idempotent instead.
  const existing = await prisma.role.findFirst({ where: { organizationId: null, name } });
  if (existing) return existing;
  return prisma.role.create({ data: { name, isSystem: true, organizationId: null } });
}

async function main() {
  const ownerRole = await upsertSystemRole('Owner');
  const staffRole = await upsertSystemRole('Staff');

  await prisma.permission.upsert({
    where: { key: 'platform.settings.manage' },
    update: {},
    create: {
      key: 'platform.settings.manage',
      module: 'platform',
      description: 'Manage organization-wide settings',
    },
  });

  const organization = await prisma.organization.upsert({
    where: { slug: 'demo-hotel' },
    update: {},
    create: {
      name: 'Demo Hotel',
      slug: 'demo-hotel',
      status: 'TRIAL',
    },
  });

  console.log('Seeded:', {
    organization: organization.slug,
    roles: [ownerRole.name, staffRole.name],
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
