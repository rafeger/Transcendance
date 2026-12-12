// État de la partie côté front, et ses transitions.
//
// Un « reducer » est une fonction pure : (état actuel, action) → nouvel état.
// Chaque message du serveur devient une action ; React recalcule l'écran à
// partir de l'état obtenu. Rien ici ne parle au réseau : c'est GameProvider
// qui écoute le socket et appelle dispatch(action).

import type {
  ChoiceId,
  CountdownPayload,
  GameOverPayload,
  GameRewardsPayload,
  GamePhase,
  GameSnapshot,
  PlayerDisconnectedPayload,
  PlayerEventPayload,
  PowerLine,
  PowerUse,
  PowerUsedPayload,
  ProgressPayload,
  QuestionPayload,
  RevealPayload,
} from '../types/game';

/** Nom et avatar d'un joueur de la partie (gardés même s'il quitte le salon). */
export type GamePlayer = { displayName: string; avatarUrl: string | null };

export type GameView = {
  gameId: number | null;
  /** userId → nom / avatar, complété au fil des room:state. */
  players: Record<number, GamePlayer>;
  /** IDLE : pas de partie en cours dans le salon. */
  phase: GamePhase | 'IDLE';
  /** Instant serveur du début de la 1re question (compte à rebours). */
  countdownAt: number | null;
  question: QuestionPayload | null;
  /** Ma réponse à la question en cours : choix verrouillé dès l'envoi. */
  myAnswer: ChoiceId | null;
  /** Qui a répondu à la question en cours (jamais quoi). */
  answered: number[];
  reveal: RevealPayload | null;
  /** userId → score cumulé. */
  scores: Record<number, number>;
  /** userId → instant serveur où son délai de grâce expire. */
  disconnected: Record<number, number>;
  forfeits: number[];
  /** userId → pouvoir en réserve et séries en cours (mis à jour à la révélation). */
  powers: Record<number, PowerLine>;
  /** Mon pouvoir utilisé sur la question en cours : choix retirés, gel. */
  myPower: PowerUse | null;
  /** Pouvoirs utilisés sur la question en cours, par tout le monde. */
  powersUsed: PowerUsedPayload[];
  over: GameOverPayload | null;
  /** XP et succès de chacun, reçus juste après game:over (#45). */
  rewards: GameRewardsPayload | null;
  /** Heure serveur − heure locale (ms), recalculée à chaque message. */
  offset: number;
};

export const INITIAL_GAME: GameView = {
  gameId: null,
  players: {},
  phase: 'IDLE',
  countdownAt: null,
  question: null,
  myAnswer: null,
  answered: [],
  reveal: null,
  scores: {},
  disconnected: {},
  forfeits: [],
  powers: {},
  myPower: null,
  powersUsed: [],
  over: null,
  rewards: null,
  offset: 0,
};

/** receivedAt = Date.now() à la réception, pour calculer l'offset. */
export type GameAction =
  | { type: 'countdown'; payload: CountdownPayload; receivedAt: number }
  | { type: 'question'; payload: QuestionPayload; receivedAt: number }
  | { type: 'progress'; payload: ProgressPayload; receivedAt: number }
  | { type: 'reveal'; payload: RevealPayload; receivedAt: number }
  | { type: 'over'; payload: GameOverPayload; receivedAt: number }
  | { type: 'rewards'; payload: GameRewardsPayload }
  | { type: 'disconnected'; payload: PlayerDisconnectedPayload; receivedAt: number }
  | { type: 'reconnected'; payload: PlayerEventPayload; receivedAt: number }
  | { type: 'forfeit'; payload: PlayerEventPayload; receivedAt: number }
  | { type: 'snapshot'; payload: GameSnapshot; receivedAt: number }
  | { type: 'powerUsed'; payload: PowerUsedPayload; receivedAt: number }
  /** Accusé de mon power:use : ce que le pouvoir m'a donné (pour moi seul). */
  | { type: 'myPower'; index: number; use: PowerUse }
  | { type: 'roster'; players: ({ userId: number } & GamePlayer)[] }
  | { type: 'answer'; choiceId: ChoiceId }
  | { type: 'answerFailed'; choiceId: ChoiceId }
  | { type: 'reset' };

function scoresFrom(lines: { userId: number; score: number }[]) {
  return Object.fromEntries(lines.map((l) => [l.userId, l.score]));
}

function powersFrom(lines: PowerLine[]) {
  return Object.fromEntries(lines.map((l) => [l.userId, l]));
}

function without(record: Record<number, number>, userId: number) {
  const copy = { ...record };
  delete copy[userId];
  return copy;
}

export function gameReducer(state: GameView, action: GameAction): GameView {
  switch (action.type) {
    case 'countdown':
      return {
        ...INITIAL_GAME,
        players: state.players,
        phase: 'COUNTDOWN',
        countdownAt: action.payload.startsAt,
        offset: action.payload.ts - action.receivedAt,
      };

    case 'question':
      return {
        ...state,
        phase: 'QUESTION',
        question: action.payload,
        myAnswer: null,
        answered: [],
        reveal: null,
        myPower: null,
        powersUsed: [],
        offset: action.payload.ts - action.receivedAt,
      };

    case 'progress':
      if (action.payload.index !== state.question?.index) return state;
      return {
        ...state,
        answered: action.payload.answered,
        offset: action.payload.ts - action.receivedAt,
      };

    case 'reveal':
      return {
        ...state,
        phase: 'REVEAL',
        reveal: action.payload,
        scores: scoresFrom(action.payload.scores),
        powers: powersFrom(action.payload.powers),
        offset: action.payload.ts - action.receivedAt,
      };

    case 'over':
      return {
        ...state,
        phase: 'FINISHED',
        gameId: action.payload.gameId,
        over: action.payload,
        scores: scoresFrom(action.payload.ranking),
        offset: action.payload.ts - action.receivedAt,
      };

    // XP et succès : seulement ceux de la partie affichée
    case 'rewards':
      if (state.gameId !== null && action.payload.gameId !== state.gameId) {
        return state;
      }
      return { ...state, rewards: action.payload };

    case 'disconnected':
      return {
        ...state,
        disconnected: {
          ...state.disconnected,
          [action.payload.userId]: action.payload.graceUntil,
        },
      };

    case 'reconnected':
      return {
        ...state,
        disconnected: without(state.disconnected, action.payload.userId),
      };

    case 'forfeit':
      return {
        ...state,
        disconnected: without(state.disconnected, action.payload.userId),
        forfeits: [...new Set([...state.forfeits, action.payload.userId])],
      };

    // reconnexion / F5 : le serveur renvoie tout l'état de la partie
    case 'snapshot': {
      const s = action.payload;
      return {
        ...INITIAL_GAME,
        players: state.players,
        gameId: s.gameId,
        phase: s.phase,
        countdownAt: s.countdown?.startsAt ?? null,
        question: s.question,
        myAnswer: s.myAnswer,
        answered: s.answered,
        reveal: s.reveal,
        scores: scoresFrom(s.scores),
        forfeits: s.forfeits,
        powers: powersFrom(s.powers),
        myPower: s.myPower,
        powersUsed: s.powersUsed,
        over: s.over,
        offset: s.ts - action.receivedAt,
      };
    }

    // un joueur (moi compris) vient d'utiliser son pouvoir : sa réserve est vide
    case 'powerUsed': {
      const used = action.payload;
      if (used.index !== state.question?.index) return state;
      const line = state.powers[used.userId];
      return {
        ...state,
        powersUsed: [
          ...state.powersUsed.filter((u) => u.userId !== used.userId),
          used,
        ],
        powers: line
          ? { ...state.powers, [used.userId]: { ...line, available: false } }
          : state.powers,
        offset: used.ts - action.receivedAt,
      };
    }

    // réponse tardive à une question déjà passée : ignorée
    case 'myPower':
      if (action.index !== state.question?.index) return state;
      return { ...state, myPower: action.use };

    // noms et avatars des joueurs du salon ; jamais retirés (un joueur
    // parti reste affiché dans le classement)
    case 'roster': {
      const players = { ...state.players };
      for (const p of action.players) {
        players[p.userId] = { displayName: p.displayName, avatarUrl: p.avatarUrl };
      }
      return { ...state, players };
    }

    // clic sur une réponse : verrouillé tout de suite (pas de double envoi)
    case 'answer':
      if (state.phase !== 'QUESTION' || state.myAnswer) return state;
      return { ...state, myAnswer: action.choiceId };

    // le serveur n'a pas répondu : on rend la main pour réessayer
    case 'answerFailed':
      if (state.myAnswer !== action.choiceId) return state;
      return { ...state, myAnswer: null };

    case 'reset':
      return { ...INITIAL_GAME, players: state.players };
  }
}
