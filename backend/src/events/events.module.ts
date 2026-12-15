import { Module } from '@nestjs/common';
import { EventsGateway } from './events.gateway.js';
import { SocketRegistryService } from './socket-registry.services.js';
import { RoomsService } from './rooms.service.js';
import { UsersModule } from '../users/users.module.js';
import { QuestionsModule } from '../questions/questions.module.js';
import { PresenceService } from './presence.service.js';

// JwtService vient de AuthModule (JwtModule.registerAsync avec global: true) :
// pas besoin de réimporter JwtModule ici.
@Module({
  // need user module -> user service to get user name + avatar
  // questions module -> count the available questions in room:settings
  imports: [UsersModule, QuestionsModule],
  providers: [EventsGateway, SocketRegistryService, RoomsService, PresenceService],
  // utilisés par le module du jeu (#21)
  exports: [SocketRegistryService, RoomsService, EventsGateway],
})
export class EventsModule {}
