import { NotificationDispatcher } from './notification-dispatcher.js';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { AuthGuard } from '../common/guards/auth.guard.js';

@Module({
  imports: [AuthModule],
  controllers: [NotificationsController],
  providers: [
    NotificationDispatcher,
    NotificationsService,
    NotificationsGateway,
    AuthGuard,
  ],
  exports: [NotificationsService, NotificationsGateway],
})
export class NotificationsModule {}
