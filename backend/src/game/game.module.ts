import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { QuestionsModule } from '../questions/questions.module.js';
import { GameGateway } from './game.gateway.js';
import { GameSetupService } from './game-setup.service.js';
import { GameResultsService } from './game-results.service.js';
import { TournamentService } from './tournament.service.js';
// import { TournamentService } from './tournament.service.js';

// Module du jeu (#21). PrismaService vient de PrismaModule (global).
// EventsModule fournit les salons (RoomsService), le registre des sockets et
// EventsGateway ; il n'importe pas GameModule (pas d'import circulaire).
@Module({
  imports: [EventsModule, QuestionsModule],
  providers: [ GameSetupService, GameResultsService, GameGateway, TournamentService ],
  exports: [GameSetupService],
})
export class GameModule {}
