import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import * as express from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    throw new Error('JWT_SECRET must be set to a random string of at least 16 characters');
  }
  if (process.env.NODE_ENV === 'production' && !process.env.SMTP_HOST) {
    throw new Error(
      'SMTP_HOST must be set in production. Email codes are required for account security changes. ' +
      'Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM in your environment.',
    );
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('trust proxy', 1);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  if (process.env.NODE_ENV === 'production') {
    const prodOrigin = process.env.PUBLIC_SITE_URL || false;
    app.enableCors({
      origin: prodOrigin,
      credentials: false,
    });
  } else {
    app.enableCors({
      origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(','),
      credentials: false,
    });
  }

  // Uploaded images and downloadable files
  const uploadsDir = process.env.UPLOADS_DIR || join(process.cwd(), 'uploads');
  if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });
  app.use(
    '/uploads',
    (_req: express.Request, res: express.Response, next: express.NextFunction) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
    express.static(uploadsDir),
  );

  // Serve the built React app from the same server when it exists
  const dist = process.env.FRONTEND_DIST || (existsSync(join(process.cwd(), '..', 'frontend', 'dist'))
    ? join(process.cwd(), '..', 'frontend', 'dist')
    : join(process.cwd(), 'client'));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      res.sendFile(join(dist, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 5000;
  await app.listen(port);
  console.log(`Portfolio API on http://localhost:${port}/api`);
}
bootstrap();
