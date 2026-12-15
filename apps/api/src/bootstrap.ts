import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { compressionMiddleware, publicCacheMiddleware } from './common/http-perf.middleware';

export function configureApp(app: INestApplication): void {
  if (process.env.NODE_ENV === 'production') {
    for (const key of ['JWT_ACCESS_SECRET', 'SIGNED_URL_SECRET']) {
      const value = process.env[key] || '';
      if (value.length < 32 || value.startsWith('cn_dev_')) throw new Error(`Set a private production ${key}`);
    }
    for (const key of ['DATABASE_URL', 'CORS_ORIGINS']) {
      if (!process.env[key]) throw new Error(`Set ${key} for production`);
    }
  }
  app.setGlobalPrefix('api/v1');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:', 'http://localhost:9000'],
        },
      },
      crossOriginEmbedderPolicy: false,
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
      },
      frameguard: { action: 'deny' },
    }),
  );

  app.use(cookieParser());
  const expressApp = app as NestExpressApplication;
  expressApp.useBodyParser('json', { limit: '1mb' });
  expressApp.useBodyParser('urlencoded', { extended: true, limit: '1mb' });
  app.use(publicCacheMiddleware);
  app.use(compressionMiddleware);

  const allowedOrigins = (
    process.env.CORS_ORIGINS ||
    'http://localhost:3000,http://127.0.0.1:3000,http://localhost:4000'
  )
    .split(',')
    .map((o) => o.trim());

  app.enableCors({
    origin: (origin, callback) => {
      const isLocalDevOrigin =
        !origin ||
        allowedOrigins.includes(origin) ||
        process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(
          origin,
        );
      if (isLocalDevOrigin) {
        callback(null, true);
      } else {
        callback(new Error('Origin not allowed by CORS policy'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Enforce-CSRF', 'If-None-Match'],
    exposedHeaders: ['ETag', 'Server-Timing', 'Content-Disposition'],
  });

  // Root convenience redirect/status for http://localhost:4000/
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/', (_req: any, res: any) => {
    res.json({
      service: 'CollegeNepal REST API',
      version: '1.0.0',
      status: 'ok',
      apiBaseUrl: '/api/v1',
      docsUrl: '/api/docs',
    });
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('CollegeNepal API')
    .setDescription(
      'Production REST API for CollegeNepal — Nepal College & Course Finder Platform (Web + Mobile)',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addCookieAuth('cn_access_token')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);
}

