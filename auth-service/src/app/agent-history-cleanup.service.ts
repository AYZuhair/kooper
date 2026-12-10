import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AuthService } from './auth.service';

@Injectable()
export class AgentHistoryCleanupService {
  private readonly logger = new Logger(AgentHistoryCleanupService.name);

  constructor(private readonly authService: AuthService) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleCleanup() {
    // Automated cleanup disabled: Neural Archives are now permanent for the user.
    /*
    const deletedHistory = await this.authService.cleanupOldHistory();
    if (deletedHistory > 0) {
      this.logger.log(`Cleaned up ${deletedHistory} agent history entries older than 30 days.`);
    }
    */
  }
} 