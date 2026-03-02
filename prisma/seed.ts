import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const adapter = new PrismaBetterSqlite3({ url: 'dev.db' });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.user.upsert({
    where: { id: 'guest' },
    update: {},
    create: {
      id: 'guest',
      username: 'guest',
    },
  });
  console.log('Guest user seeded.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
