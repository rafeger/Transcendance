import { Module } from '@nestjs/common';
import { FriendsController } from './friends.controller.js';
import { FriendsService } from './friends.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { EventsGateway } from '../events/events.gateway.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [FriendsController],
  providers: [FriendsService, EventsGateway],
  exports: [FriendsService, EventsGateway]
})
export class FriendsModule {}
