
import { NestFactory } from '@nestjs/core';
import {
  WINSTON_MODULE_NEST_PROVIDER,
} from 'nest-winston';

import {
  AppModule,
  ObserveInstrument,
} from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  });

  app.useLogger(app.get(WINSTON_MODULE_NEST_PROVIDER));

  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();
