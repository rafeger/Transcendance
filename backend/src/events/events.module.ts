import { Module } from '@nestjs/common';
import { EventsGateway } from './events.gateway.js';
import { SocketRegistryService } from './socket-registry.services.js';
import { RoomsService } from './rooms.service.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  // need user module -> user service to get user name + avatar
  imports: [UsersModule],
  providers: [EventsGateway, SocketRegistryService, RoomsService],
})
export class EventsModule {}
