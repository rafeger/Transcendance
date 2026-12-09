import { createContext } from 'react';
import type { GameView } from '../lib/gameReducer';
import type { RoomResult } from './RoomContext';
import type { ChoiceId, PowerKind, PowerUse } from '../types/game';

export type GameContextType = {
  game: GameView;
  /** Envoie ma réponse (une seule fois par question). */
  submitAnswer: (choiceId: ChoiceId) => Promise<RoomResult>;
  /** Utilise mon pouvoir sur la question en cours (avant d'y répondre). */
  activatePower: (power: PowerKind) => Promise<RoomResult<{ use: PowerUse }>>;
};

export const GameContext = createContext<GameContextType | undefined>(undefined);
