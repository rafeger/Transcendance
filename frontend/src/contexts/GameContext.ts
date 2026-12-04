import { createContext } from 'react';
import type { GameView } from '../lib/gameReducer';
import type { RoomResult } from './RoomContext';
import type { ChoiceId } from '../types/game';

export type GameContextType = {
  game: GameView;
  /** Envoie ma réponse (une seule fois par question). */
  submitAnswer: (choiceId: ChoiceId) => Promise<RoomResult>;
};

export const GameContext = createContext<GameContextType | undefined>(undefined);
