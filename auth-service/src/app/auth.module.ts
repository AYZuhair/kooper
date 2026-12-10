import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { User } from './entities/user.entity';
import { Admin } from './entities/admin.entity';
import { JwtStrategy } from './strategies/jwt.strategy';
import { AgentHistory } from './entities/agent-history.entity';
import { ChatSession } from './entities/chat-session.entity';
import { ScheduleModule } from '@nestjs/schedule';
import { AgentHistoryCleanupService } from './agent-history-cleanup.service';
import { FriendRequest } from './entities/friend-request.entity';
import { AuditLog } from './entities/audit-log.entity';
import { Message } from './entities/message.entity';
import { ChatGateway } from './chat.gateway';
import { TokenUsage } from './entities/token-usage.entity';

@Module({
  imports: [
    ConfigModule.forRoot(),
    ScheduleModule.forRoot(),
    HttpModule,
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DB_HOST'),
        port: configService.get('DB_PORT'),
        username: configService.get('DB_USERNAME'),
        password: configService.get('DB_PASSWORD')?.replace(/^"|"$/g, ''),
        database: configService.get('DB_DATABASE'),
        entities: [User, Admin, AgentHistory, ChatSession, FriendRequest, AuditLog, Message, TokenUsage],
        synchronize: process.env.DB_SYNC === 'true' || process.env.NODE_ENV !== 'production', // Dynamic sync for CI/CD environments
        ssl: {
          rejectUnauthorized: false,
        },
      }),
      inject: [ConfigService],
    }),
    TypeOrmModule.forFeature([User, Admin, AgentHistory, ChatSession, FriendRequest, AuditLog, Message, TokenUsage]),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: { expiresIn: configService.get('JWT_EXPIRES_IN') },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, AgentHistoryCleanupService, ChatGateway],
  exports: [AuthService],
})
export class AuthModule {} 