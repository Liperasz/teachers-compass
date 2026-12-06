import { config } from 'dotenv';

// no notebook o .env fica na raiz do repositório; no container as variáveis já vêm do compose
config({ path: ['.env', '../../.env'], quiet: true });
process.env.TZ ||= 'America/Sao_Paulo';

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {

  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  // no notebook só o próprio notebook acessa; no container o Dockerfile troca para 0.0.0.0
  const port = Number(process.env.PORT || 8110);
  await app.listen(port, process.env.HOST || '127.0.0.1');
}

void bootstrap();
