import { Module } from '@nestjs/common';
import { AppController, AdminController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Admin } from './entities/admin.entity';
import { ChatSession } from './entities/chat-session.entity';
import { AgentHistory } from './entities/agent-history.entity';
import { AuditLog } from './entities/audit-log.entity';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      User,
      Admin,
      ChatSession,
      AgentHistory,
      AuditLog,
    ]),
  ],
  controllers: [AppController, AdminController],
  providers: [AppService],
})
export class AppModule {}
