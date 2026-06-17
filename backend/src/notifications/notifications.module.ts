import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { CalendarController } from './calendar.controller';
import { NotificationEventsListener } from './notification-events.listener';

@Module({
  controllers: [NotificationsController, CalendarController],
  providers: [NotificationsService, NotificationEventsListener],
  exports: [NotificationsService],
})
export class NotificationsModule {}
