import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  configureApp(app);

  const port = Number(process.env.API_PORT || 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`CollegeNepal API running on http://localhost:${port}/api/v1`);
  console.log(`Swagger OpenAPI Docs at http://localhost:${port}/api/docs`);
}

bootstrap();

