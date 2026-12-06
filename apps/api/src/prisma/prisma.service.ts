import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client';

// o adapter do mariadb fala com o MySQL 8; a URL é a mesma do prisma migrate (mysql://...)
function adapterFromUrl(databaseUrl: string): PrismaMariaDb {

  const url = new URL(databaseUrl);

  return new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    // o MySQL 8 usa caching_sha2_password, que precisa buscar a chave pública sem TLS
    allowPublicKeyRetrieval: true,
    connectionLimit: 5,
  });
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {

  constructor() {
    super({ adapter: adapterFromUrl(process.env.DATABASE_URL ?? '') });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
