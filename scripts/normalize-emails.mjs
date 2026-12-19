import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({ select: { id: true, email: true } });
  const grouped = new Map();
  for (const user of users) {
    const key = user.email.trim().toLowerCase();
    grouped.set(key, [...(grouped.get(key) || []), user]);
  }

  const conflicts = [...grouped.entries()].filter(([, matches]) => matches.length > 1);
  if (conflicts.length) {
    console.error('Email normalization stopped. Resolve these case-insensitive duplicates manually; no rows were changed:');
    for (const [normalized, matches] of conflicts) {
      console.error(`- ${normalized}: ${matches.map((user) => user.email).join(', ')}`);
    }
    process.exitCode = 1;
    return;
  }

  const changes = users.filter((user) => user.email !== user.email.trim().toLowerCase());
  await prisma.$transaction(async (tx) => {
    for (const user of changes) {
      await tx.user.update({ where: { id: user.id }, data: { email: user.email.trim().toLowerCase() } });
    }
  });
  console.info(`Normalized ${changes.length} email address(es).`);
}

main()
  .catch((error) => {
    console.error('Email normalization failed:', error instanceof Error ? error.message : 'unknown error');
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
