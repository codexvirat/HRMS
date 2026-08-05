import { redis } from '@/core/infrastructure/cache/redis';
import { prisma } from '@/core/infrastructure/db/prisma';
import { fail, ok } from '@/lib/api-response';

export async function GET() {
  const [dbStatus, redisStatus] = await Promise.allSettled([
    prisma.$queryRaw`SELECT 1`,
    redis.ping(),
  ]);

  const db = dbStatus.status === 'fulfilled';
  const cache = redisStatus.status === 'fulfilled';

  if (!db || !cache) {
    return fail(
      'HEALTH_CHECK_FAILED',
      'One or more dependencies are unreachable',
      { db, cache },
      503,
    );
  }

  return ok({ db, cache });
}
