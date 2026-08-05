import 'dotenv/config';

import { prisma } from '../src/core/infrastructure/db/prisma';

// There is deliberately no self-service UI for granting isPlatformAdmin —
// nothing in the app can set this flag on itself, for the obvious security
// reason. This one-off script (or an equivalent manual
// `UPDATE users SET "isPlatformAdmin" = true WHERE email = '...'`) is the
// documented way to bootstrap the very first platform admin; run it
// directly against the database by whoever operates the platform.
//
// Usage: npx tsx prisma/grant-platform-admin.ts someone@example.com

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: npx tsx prisma/grant-platform-admin.ts <email>');
    process.exitCode = 1;
    return;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`No user found with email "${email}". They must sign up first.`);
    process.exitCode = 1;
    return;
  }

  if (user.isPlatformAdmin) {
    console.log(`${email} is already a platform admin.`);
    return;
  }

  await prisma.user.update({ where: { id: user.id }, data: { isPlatformAdmin: true } });
  console.log(`Granted platform admin to ${email}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
