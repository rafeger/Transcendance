// Protocole temps réel de QuizArena (GAME_SPEC.md v2, §1.1 et §2).
//
// C'est le contrat entre le backend et le front : noms des événements
// socket.io, forme de leurs payloads, codes d'erreur et constantes de jeu.
// Le front en gardera une copie (frontend/src/types/game.ts, commit 10) :
// toute modification ici doit y être reportée, et dans GAME_SPEC.md.
//
// Ce fichier ne contient que des types et des constantes : aucune logique.

// ---------------------------------------------------------------------------
// Constantes de jeu (GAME_SPEC §1.1)
// ---------------------------------------------------------------------------

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

export const QUESTION_COUNTS = [5, 10, 15] as const;
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
/** Temps par question proposés à l'hôte, en secondes. */
export const QUESTION_DURATIONS_SEC = [10, 15, 20, 30] as const;

/** Durée d'une question par défaut (réglage « temps par question »). */
export const QUESTION_DURATION_MS = 15_000;
/** Tolérance de latence : une réponse est acceptée jusqu'à deadline + 300 ms. */
export const ANSWER_GRACE_MS = 300;
/** Durée de la révélation entre deux questions. */
export const REVEAL_DURATION_MS = 4_000;
/** Compte à rebours avant la première question. */
export const COUNTDOWN_MS = 3_000;
/** Délai pour revenir dans le LOBBY après une déconnexion (F5, onglet fermé). */
export const LOBBY_GRACE_MS = 5_000;
/** Délai pour revenir pendant une partie avant d'être déclaré forfait. */
export const GAME_GRACE_MS = 15_000;

/** Pouvoirs (§1.7) : 50/50 ou gel, au choix au moment de l'utiliser. */
export const POWERS = ['fiftyFifty', 'freeze'] as const;
/** Bonnes réponses (ou ratées) d'affilée qui donnent un pouvoir. */
export const POWER_STREAK = 3;
/** Gel : ton chrono s'arrête 5 s (et ton échéance recule d'autant). */
export const FREEZE_MS = 5_000;

export type QuestionCount = (typeof QUESTION_COUNTS)[number];
export type QuestionDurationSec = (typeof QUESTION_DURATIONS_SEC)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];
export type QuestionType = 'multiple' | 'boolean';
export type ChoiceId = 'a' | 'b' | 'c' | 'd';
export type PowerKind = (typeof POWERS)[number];

/** Points d'une bonne réponse instantanée, selon la difficulté (§1.3). */
export const POINTS_BASE: Readonly<Record<Difficulty, number>> = {
  easy: 100,
  medium: 200,
  hard: 300,
};

/** Réglages choisis par l'hôte dans le LOBBY. `null` = Mix. */
export interface RoomSettings {
  questionCount: QuestionCount;
  /** `opentdbId` de la catégorie, ou null pour toutes les catégories. */
  category: number | null;
  difficulty: Difficulty | null;
  /** Temps pour répondre à chaque question, en secondes. */
  secondsPerQuestion: QuestionDurationSec;
}

export const DEFAULT_SETTINGS: Readonly<RoomSettings> = {
  questionCount: 5,
  category: null,
  difficulty: null,
  secondsPerQuestion: 15,
};

// ---------------------------------------------------------------------------
// Accusés de réception et erreurs (GAME_SPEC §2.2 et §2.7)
// ---------------------------------------------------------------------------

export const ERROR_CODES = [
  'BAD_MESSAGE',
  'UNAUTHORIZED',
  'INVALID_STATE',
  'NOT_HOST',
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'ALREADY_IN_ROOM',
  'NOT_ENOUGH_PLAYERS',
  'QUESTIONS_UNAVAILABLE',
  'ALREADY_ANSWERED',
  'WRONG_QUESTION',
  'TOO_LATE',
  'INVALID_CHOICE',
  'NO_POWER',
  'POWER_NOT_ALLOWED',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface AckError {
  ok: false;
  code: ErrorCode;
  /** BAD_MESSAGE : ce qui ne va pas dans le payload (pour déboguer le front). */
  details?: string[];
  /** QUESTIONS_UNAVAILABLE : nombre de questions disponibles pour ces réglages. */
  available?: number;
}

/** Réponse du serveur dans le callback d'un emit (emitWithAck côté front). */
export type Ack<T extends object = object> = ({ ok: true } & T) | AckError;

// ---------------------------------------------------------------------------
// Salons (GAME_SPEC §2.4 et §2.5)
// ---------------------------------------------------------------------------

export type RoomStatus = 'LOBBY' | 'PLAYING' | 'FINISHED';
export const ROOM_MODES = ['CASUAL', 'TOURNAMENT'] as const;
export type RoomMode = (typeof ROOM_MODES)[number];
export const TOURNAMENT_MIN_PLAYERS = 4;
export const TOURNAMENT_MAX_PLAYERS = 4;
/** Pause between two duels of a tournament (bracket shown, then next duel). */
export const TOURNAMENT_PAUSE_MS = 5_000;

export interface PlayerProfile {
  userId: number;
  displayName: string;
  avatarUrl: string | null;
}

export interface RoomPlayer extends PlayerProfile {
  ready: boolean;
  /** Au moins un onglet connecté (false pendant le délai de grâce). */
  connected: boolean;
}

export interface TournamentMatch {
  round: number;
  position: number;
  playerIds: [number | null, number | null];
  gameId: number | null;
  winnerId: number | null;
  status: 'PENDING' | 'LIVE' | 'DONE';
}

export interface TournamentState {
  tournamentId: number;
  matches: TournamentMatch[];
  // index of current match, null if inbetween
  currentMatch: number | null;
  winnerId: number | null;
}

/** tournament:your-turn — sent only to the 2 players of the duel starting. */
export interface YourTurnPayload extends ServerStamp {
  roomCode: string;
  round: number;
  /** in the last round: 0 = final, 1 = 3rd-place match */
  position: number;
  /** last round of the bracket (the final): lets the front name the match */
  lastRound: number;
  opponentId: number;
}

export interface RoomState {
  code: string;
  name: string;
  isPublic: boolean;
  state: RoomStatus;
  hostId: number;
  maxPlayers: number;
  settings: RoomSettings;
  /** Ordre d'arrivée : le premier est l'hôte d'origine. */
  players: RoomPlayer[];
  mode: RoomMode;
  tournament: TournamentState | null;
}

export interface RoomSummary {
  code: string;
  name: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  mode: RoomMode;
}

export interface CreateRoomPayload {
  name: string;
  maxPlayers: number;
  isPublic: boolean;
  mode?: RoomMode;
  /** Réglages choisis dès la création (sinon DEFAULT_SETTINGS). */
  settings?: RoomSettings;
}

export interface JoinRoomPayload {
  roomCode: string;
}

export interface ReadyPayload {
  ready: boolean;
}

export type SettingsPayload = RoomSettings;

export interface SessionSyncResult {
  rooms: RoomSummary[];
  currentRoom: RoomState | null;
  /** Partie en cours (ou terminée) du salon, pour se réafficher après un F5. */
  currentGame: GameSnapshot | null;
}

// ---------------------------------------------------------------------------
// Partie (GAME_SPEC §2.5) — envoyés à partir du commit 9
// Chaque message de jeu porte `ts`, l'heure du serveur (epoch ms, §2.6).
// ---------------------------------------------------------------------------

export type GamePhase = 'COUNTDOWN' | 'QUESTION' | 'REVEAL' | 'FINISHED';

export interface ServerStamp {
  ts: number;
}

export interface Choice {
  id: ChoiceId;
  text: string;
}

export interface CountdownPayload extends ServerStamp {
  startsAt: number;
}

/** Question telle qu'envoyée aux joueurs : jamais la bonne réponse. */
export interface QuestionPayload extends ServerStamp {
  index: number;
  total: number;
  /** Nom de la catégorie, pour l'affichage. */
  category: string;
  difficulty: Difficulty;
  type: QuestionType;
  /** Texte brut : à afficher comme texte, jamais via dangerouslySetInnerHTML. */
  text: string;
  choices: Choice[];
  deadline: number;
  durationMs: number;
}

export interface AnswerPayload {
  questionIndex: number;
  choiceId: ChoiceId;
}

export interface ProgressPayload extends ServerStamp {
  index: number;
  answered: number[];
}

export interface AnswerResult {
  userId: number;
  choiceId: ChoiceId | null;
  correct: boolean;
  points: number;
  /** Temps de réponse ; un gel en retire les secondes où le chrono était arrêté. */
  responseMs: number | null;
  /** Pouvoir utilisé sur cette question. */
  powerUsed: PowerKind | null;
  /** Cette question complète une série de 3 : le joueur gagne un pouvoir. */
  powerGranted: boolean;
}

export interface ScoreLine {
  userId: number;
  score: number;
}

export interface RevealPayload extends ServerStamp {
  index: number;
  correctChoiceId: ChoiceId;
  results: AnswerResult[];
  scores: ScoreLine[];
  /** Réserve et séries de chacun, après cette question. */
  powers: PowerLine[];
  nextAt: number;
}

// ---------------------------------------------------------------------------
// Pouvoirs (GAME_SPEC §1.7)
// ---------------------------------------------------------------------------

/** Réserve et séries d'un joueur. */
export interface PowerLine {
  userId: number;
  /** Un pouvoir en réserve (jamais plus d'un). */
  available: boolean;
  /** Bonnes réponses d'affilée. */
  correctStreak: number;
  /** Réponses ratées d'affilée (fausse ou pas de réponse). */
  missedStreak: number;
}

export interface UsePowerPayload {
  questionIndex: number;
  power: PowerKind;
}

/** Pouvoir utilisé sur la question en cours : seul le joueur le reçoit. */
export interface PowerUse {
  power: PowerKind;
  /** 50/50 : les 2 mauvais choix retirés (vide pour le gel). */
  removed: ChoiceId[];
  /** Mon échéance : celle de la question, + 5 s après un gel. */
  deadline: number;
  /** Gel : fin de l'arrêt de mon chrono (null pour le 50/50). */
  frozenUntil: number | null;
}

/** Diffusé au salon : qui a utilisé quoi (jamais les choix retirés). */
export interface PowerUsedPayload extends ServerStamp {
  index: number;
  userId: number;
  power: PowerKind;
  /** Échéance de ce joueur : la révélation peut attendre jusque-là (gel). */
  deadline: number;
}

export interface RankingLine {
  userId: number;
  score: number;
  correctCount: number;
  totalCorrectMs: number;
  forfeit: boolean;
  /** 1 = vainqueur. */
  rank: number;
}

export interface GameOverPayload extends ServerStamp {
  ranking: RankingLine[];
  winnerId: number | null;
  gameId: number;
}

// --- Récompenses (gamification, #45) ---------------------------------------
// Envoyées juste après game:over, une fois les résultats enregistrés en base
// (XP et succès sont attribués dans la même transaction).

/** XP gagnée, poste par poste. */
export interface XpBreakdown {
  /** Partie finie sans forfait. */
  participation: number;
  /** 10 par bonne réponse. */
  correctAnswers: number;
  victory: number;
}

/** Niveau d'un joueur et bornes de sa barre d'XP. */
export interface LevelProgress {
  /** XP totale. */
  xp: number;
  level: number;
  /** XP totale au début du niveau actuel. */
  levelXp: number;
  /** XP totale pour atteindre le niveau suivant. */
  nextLevelXp: number;
}

/** Un succès, tel qu'affiché. */
export interface AchievementInfo {
  code: string;
  name: string;
  /** Clé i18n OU texte brut. Si des nombres s'y insèrent, c'est une clé i18n
   *  avec des placeholders {{n}} / {{s}}, dont les valeurs sont descriptionParams. */
  description: string;
  icon: string;
  /** Valeurs à injecter dans la description (ex. { n: 10 }). Absent = description simple. */
  descriptionParams?: Record<string, number>;
}

export interface PlayerRewards {
  userId: number;
  xpGained: number;
  breakdown: XpBreakdown;
  /** Niveau avant la partie : différent de progress.level = niveau gagné. */
  previousLevel: number;
  progress: LevelProgress;
  /** Succès débloqués par cette partie. */
  achievements: AchievementInfo[];
}

export interface GameRewardsPayload extends ServerStamp {
  gameId: number;
  /** Un par joueur de la partie (forfaits compris), compte supprimé exclu. */
  rewards: PlayerRewards[];
}

export interface PlayerEventPayload extends ServerStamp {
  userId: number;
}

export interface PlayerDisconnectedPayload extends PlayerEventPayload {
  graceUntil: number;
}

/**
 * État complet d'une partie pour un joueur, envoyé dans session:sync :
 * de quoi réafficher l'écran sans rien avoir gardé côté client.
 */
export interface GameSnapshot extends ServerStamp {
  gameId: number;
  phase: GamePhase;
  countdown: CountdownPayload | null;
  /** Question en cours (ou dernière question révélée). */
  question: QuestionPayload | null;
  /** Ma réponse à la question en cours. */
  myAnswer: ChoiceId | null;
  answered: number[];
  /** Révélation de la question en cours (phase REVEAL). */
  reveal: RevealPayload | null;
  scores: ScoreLine[];
  forfeits: number[];
  /** Réserve et séries de chacun. */
  powers: PowerLine[];
  /** Mon pouvoir utilisé sur la question en cours. */
  myPower: PowerUse | null;
  /** Pouvoirs utilisés sur la question en cours (forme de power:used). */
  powersUsed: PowerUsedPayload[];
  over: GameOverPayload | null;
}

// ---------------------------------------------------------------------------
// Carte des événements, pour typer socket.io des deux côtés :
//   front : io() as Socket<ServerToClientEvents, ClientToServerEvents>
// ---------------------------------------------------------------------------

type AckFn<T extends object = object> = (res: Ack<T>) => void;

export interface ClientToServerEvents {
  'session:sync': (ack: AckFn<SessionSyncResult>) => void;
  'room:create': (
    payload: CreateRoomPayload,
    ack: AckFn<{ room: RoomState }>,
  ) => void;
  'room:join': (
    payload: JoinRoomPayload,
    ack: AckFn<{ room: RoomState }>,
  ) => void;
  'room:leave': (ack: AckFn) => void;
  'room:ready': (payload: ReadyPayload, ack: AckFn) => void;
  'room:settings': (payload: SettingsPayload, ack: AckFn) => void;
  'tournament:start': (ack: AckFn) => void;
  // 'room:start': (ack: AckFn) => void;
  'answer:submit': (payload: AnswerPayload, ack: AckFn) => void;
  'power:use': (
    payload: UsePowerPayload,
    ack: AckFn<{ use: PowerUse }>,
  ) => void;
  'room:rematch': (ack: AckFn) => void;
}

export interface ServerToClientEvents {
  /** Envoyé à chaque connexion : le front répond par session:sync. */
  'session:ready': (payload: { userId: number }) => void;
  'room:state': (room: RoomState) => void;
  'lobby:rooms': (rooms: RoomSummary[]) => void;
  'room:closed': (payload: { code: string }) => void;
  'game:countdown': (payload: CountdownPayload) => void;
  'question:new': (payload: QuestionPayload) => void;
  'question:progress': (payload: ProgressPayload) => void;
  'question:reveal': (payload: RevealPayload) => void;
  'power:used': (payload: PowerUsedPayload) => void;
  'game:over': (payload: GameOverPayload) => void;
  'game:rewards': (payload: GameRewardsPayload) => void;
  'player:disconnected': (payload: PlayerDisconnectedPayload) => void;
  'player:reconnected': (payload: PlayerEventPayload) => void;
  'player:forfeit': (payload: PlayerEventPayload) => void;
  'tournament:state': (payload: TournamentState & ServerStamp) => void;
  'tournament:your-turn': (payload: YourTurnPayload) => void;
}
