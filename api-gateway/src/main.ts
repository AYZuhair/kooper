/**
 * This is not a production server yet!
 * This is only a minimal backend to get started.
 */

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';
import * as bodyParser from 'body-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Increase payload size limit
  app.use(bodyParser.json({ limit: '10mb' }));
  app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));

  // CORS Configuration
  const rawOrigins = process.env.CORS_ORIGINS || process.env.FRONTEND_URL || process.env.ALLOWED_ORIGINS || '';
  
  // Extract and normalize all origins (unique list, lowercase, no trailing slashes)
  const corsOrigins = Array.from(new Set(
    rawOrigins.split(',')
      .map(o => o.trim().toLowerCase())
      .filter(o => o.length > 0)
      .map(o => o.endsWith('/') ? o.slice(0, -1) : o)
  ));
  
  if (corsOrigins.length === 0) {
    Logger.warn('⚠️ No CORS_ORIGINS defined in environment. Defaulting to development defaults.');
    corsOrigins.push('http://localhost:4200');
    corsOrigins.push('http://localhost:4201');
  }

  Logger.log(`🔒 CORS Origins enabled: ${corsOrigins.join(', ')}`);
  
  app.enableCors({
    origin: (origin, callback) => {
      // If there is no origin (like a mobile app or server-to-server), let it pass
      if (!origin) return callback(null, true);

      const normalizedOrigin = origin.toLowerCase().endsWith('/') ? origin.toLowerCase().slice(0, -1) : origin.toLowerCase();
      
      const isAllowed = corsOrigins.some(o => normalizedOrigin === o);

      if (isAllowed) {
        // Only log on success in development to keep prod logs cleaner, or remove entirely
        // Logger.debug?.(`✅ CORS ALLOWED: ${origin}`);
        callback(null, true);
      } else {
        Logger.error(`🚫 CORS BLOCKED: Origin [${origin}] not in allowed list [${corsOrigins.join(', ')}]`);
        callback(null, false); 
      }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type', 
      'Authorization', 
      'Accept', 
      'X-Requested-With', 
      'Access-Control-Allow-Origin',
      'Origin',
      'Cache-Control',
      'Pragma',
      'Expires'
    ],
    credentials: true,
    optionsSuccessStatus: 200, // Some older browsers/proxies prefer 200 over 204
  });
  
  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);
  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');
  const serverIp = process.env.SERVER_IP || 'localhost';
  Logger.log(
    `🚀 Application is running on: http://${serverIp}:${port}/${globalPrefix}`
  );
}

bootstrap();
