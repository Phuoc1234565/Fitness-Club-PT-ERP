import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { connectionString } from './config';

@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy {
  constructor() {
    // Keep Prisma timestamp serialization independent of the PostgreSQL server's local zone.
    super({ adapter: new PrismaPg({ connectionString: connectionString(), options: '-c timezone=UTC' }) });
  }
  async onModuleDestroy() { await this.$disconnect(); }
}
export type Tx = Prisma.TransactionClient;
// Transaction-scoped locks also protect empty ranges before their first insertion.
export async function lock(tx: Tx, ...keys: string[]) {
  for (const key of [...new Set(keys)].sort()) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}::text, 0))`;
  }
}
