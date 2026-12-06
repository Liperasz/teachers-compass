import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// no notebook o .env fica na raiz do repositório; no container as variáveis já vêm do compose
config({ path: ['.env', '../../.env'], quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  // o generate (no build da imagem) não precisa de banco, por isso não exige a variável
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
