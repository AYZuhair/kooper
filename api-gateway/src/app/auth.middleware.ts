import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    const isLenientPath = req.originalUrl.includes('/agents') || req.originalUrl.includes('/generate');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      if (isLenientPath) return next();
      throw new UnauthorizedException('No token provided');
    }

    const token = authHeader.substring(7);

    try {
      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('JWT_SECRET'),
      });
      req['user'] = payload;
      next();
    } catch (error) {
      if (isLenientPath) return next();
      throw new UnauthorizedException('Invalid token');
    }
  }
} 