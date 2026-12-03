import { Module } from '@nestjs/common';
import { QuestionsModule } from '../questions/questions.module.js';
import { GameSetupService } from './game-setup.service.js';

// Module du jeu (#21). PrismaService vient de PrismaModule (global).
// La gateway du jeu (GameGateway) s'y ajoute au commit 9.
@Module({
  imports: [QuestionsModule],
  providers: [GameSetupService],
  exports: [GameSetupService],
})
export class GameModule {}
