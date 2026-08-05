import 'dotenv/config';

import { auth } from '../src/core/infrastructure/auth/auth';
import { prisma } from '../src/core/infrastructure/db/prisma';

const DEMO_EMAIL = 'owner@demo-hotel.test';
const DEMO_PASSWORD = 'Password123';

async function main() {
  let user = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (!user) {
    // Goes through Better Auth's own sign-up so the password is hashed with
    // its configured algorithm — a manually-inserted Account row would not
    // be able to sign in.
    await auth.api.signUpEmail({
      body: { name: 'Demo Owner', email: DEMO_EMAIL, password: DEMO_PASSWORD },
    });
    user = await prisma.user.findUniqueOrThrow({ where: { email: DEMO_EMAIL } });
  }

  const organization = await prisma.organization.upsert({
    where: { slug: 'demo-hotel' },
    update: {},
    create: { name: 'Demo Hotel', slug: 'demo-hotel', status: 'TRIAL' },
  });

  const existingMembership = await prisma.member.findFirst({
    where: { organizationId: organization.id, userId: user.id },
  });
  if (!existingMembership) {
    await prisma.member.create({
      data: {
        id: crypto.randomUUID(),
        organizationId: organization.id,
        userId: user.id,
        role: 'owner',
        createdAt: new Date(),
      },
    });
  }

  console.log('Seeded:', {
    organization: organization.slug,
    demoLogin: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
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
