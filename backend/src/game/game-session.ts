// Moteur d'une partie (GAME_SPEC v2, §1.2 à §1.6 et §2.3).
//
// Une instance = une partie en cours dans un salon. Elle ne connaît ni
// socket.io, ni Nest, ni la base de données :
//   - elle reçoit les joueurs et les questions déjà tirées ;
//   - elle émet ses messages via `emit` (la gateway les diffusera au salon) ;
//   - elle lit l'heure via une Clock injectée (testable sans attendre).
// C'est elle qui fait autorité : timer, acceptation des réponses, points,
// pouvoirs (§1.7).

import { systemClock, type Clock, type TimerHandle } from './clock.js';
import {
  ANSWER_GRACE_MS,
  COUNTDOWN_MS,
  FREEZE_MS,
  POINTS_BASE,
  POWER_STREAK,
  QUESTION_DURATION_MS,
  REVEAL_DURATION_MS,
  type Ack,
  type AnswerResult,
  type CountdownPayload,
  type GameOverPayload,
  type GameSnapshot,
  type PowerKind,
  type PowerLine,
  type PowerUse,
  type PowerUsedPayload,
  type QuestionPayload,
  type RevealPayload,
  type ChoiceId,
  type Choice,
  type Difficulty,
  type GamePhase,
  type QuestionType,
  type RankingLine,
  type ServerToClientEvents,
} from './protocol.js';

/** Question tirée en base, avec sa bonne réponse (ne quitte jamais le serveur). */
export interface SessionQuestion {
  text: string;
  /** Nom de la catégorie, pour l'affichage. */
  category: string;
  difficulty: Difficulty;
  type: QuestionType;
  choices: Choice[];
  correctChoiceId: ChoiceId;
}

/** Événements que le moteur envoie (tous à destination du salon). */
export type SessionEvent =
  | 'game:countdown'
  | 'question:new'
  | 'question:progress'
  | 'question:reveal'
  | 'power:used'
  | 'game:over';

export type SessionEmit = <E extends SessionEvent>(
  event: E,
  payload: Parameters<ServerToClientEvents[E]>[0],
) => void;

/** Statistiques d'un joueur sur la partie (enregistrées, pas envoyées). */
export interface PlayerStats {
  userId: number;
  /** Réponses données, justes ou fausses. */
  answeredCount: number;
  /** Temps moyen de ces réponses (ms, secondes gelées exclues) ; null si aucune. */
  avgResponseMs: number | null;
  /** Plus longue série de bonnes réponses d'affilée (succès, #45). */
  bestStreak: number;
}

/** Résultat final, transmis à `onFinished` (pour l'enregistrement en base). */
export interface SessionResult {
  gameId: number;
  ranking: RankingLine[];
  winnerId: number | null;
  /** true si la partie s'est arrêtée avant la dernière question (forfaits). */
  endedEarly: boolean;
  /** Nombre de questions prévues. */
  questionCount: number;
  stats: PlayerStats[];
}

export interface SessionOptions {
  gameId: number;
  /** userIds dans l'ordre d'arrivée du salon. */
  players: number[];
  questions: SessionQuestion[];
  emit: SessionEmit;
  /** Appelé une fois, à la fin de la partie. */
  onFinished?: (result: SessionResult) => void;
  /** Le joueur a-t-il au moins un onglet connecté ? (défaut : oui) */
  isConnected?: (userId: number) => boolean;
  /** Temps pour répondre à une question (réglage du salon, défaut : 15 s). */
  questionDurationMs?: number;
  clock?: Clock;
  /** Tirage du 50/50, dans [0, 1[ (défaut : Math.random ; fixé dans les tests). */
  random?: () => number;
}

interface PlayerState {
  userId: number;
  score: number;
  correctCount: number;
  /** Somme des temps de réponse des bonnes réponses (départage). */
  totalCorrectMs: number;
  /** Réponses données (justes ou fausses) et somme de leurs temps. */
  answeredCount: number;
  totalAnswerMs: number;
  forfeit: boolean;
  /** Un pouvoir en réserve (au plus un). */
  powerAvailable: boolean;
  correctStreak: number;
  missedStreak: number;
  /** Bonnes réponses d'affilée en cours, et le record de la partie (#45) :
   *  à part de correctStreak, remis à zéro à chaque pouvoir gagné. */
  runStreak: number;
  bestStreak: number;
}

interface Submission {
  choiceId: ChoiceId;
  receivedAt: number;
}

/** Pouvoir utilisé sur la question en cours, et à quel instant. */
interface StoredPowerUse extends PowerUse {
  usedAt: number;
}

/**
 * Points d'une bonne réponse (§1.3) :
 * round(base × (0.5 + 0.5 × temps_restant / temps_total)), temps_restant borné.
 */
export function computePoints(
  difficulty: Difficulty,
  remainingMs: number,
  durationMs: number = QUESTION_DURATION_MS,
): number {
  const remaining = Math.min(Math.max(remainingMs, 0), durationMs);
  return Math.round(
    POINTS_BASE[difficulty] * (0.5 + (0.5 * remaining) / durationMs),
  );
}

/** Ce que le joueur voit de son pouvoir (sans l'heure interne). */
function publicUse(use: StoredPowerUse): PowerUse {
  return {
    power: use.power,
    removed: [...use.removed],
    deadline: use.deadline,
    frozenUntil: use.frozenUntil,
  };
}

type RankInput = Omit<RankingLine, 'rank'>;

/** Ordre du classement (§1.3) : forfaits derniers, score ↓, bonnes réponses ↓, temps ↑. */
function compareLines(a: RankInput, b: RankInput): number {
  return (
    Number(a.forfeit) - Number(b.forfeit) ||
    b.score - a.score ||
    b.correctCount - a.correctCount ||
    a.totalCorrectMs - b.totalCorrectMs
  );
}

/**
 * Classe les joueurs. Égalité parfaite = même rang, et le rang suivant est
 * sauté (1, 1, 3). Le vainqueur est seul au rang 1, sinon `null` (match nul).
 */
export function rankPlayers(lines: RankInput[]): {
  ranking: RankingLine[];
  winnerId: number | null;
} {
  const sorted = [...lines].sort(compareLines);
  const ranking: RankingLine[] = [];
  sorted.forEach((line, i) => {
    const previous = ranking[i - 1];
    const tied = previous !== undefined && compareLines(previous, line) === 0;
    ranking.push({ ...line, rank: tied ? previous.rank : i + 1 });
  });
  const first = ranking.filter((line) => line.rank === 1 && !line.forfeit);
  return { ranking, winnerId: first.length === 1 ? first[0].userId : null };
}

export class GameSession {
  readonly gameId: number;

  private phase: GamePhase | 'WAITING' = 'WAITING';
  private index = -1;
  private questionStartedAt = 0;
  private deadline = 0;
  private timer: TimerHandle | null = null;
  private submissions = new Map<number, Submission>();
  // pouvoirs utilisés sur la question en cours (un au plus par joueur)
  private powerUses = new Map<number, StoredPowerUse>();
  // derniers messages envoyés : de quoi reconstruire l'écran (snapshot)
  private lastCountdown: CountdownPayload | null = null;
  private lastQuestion: QuestionPayload | null = null;
  private lastReveal: RevealPayload | null = null;
  private lastOver: GameOverPayload | null = null;
  private readonly players: PlayerState[];
  private readonly questions: SessionQuestion[];
  private readonly emit: SessionEmit;
  private readonly onFinished?: (result: SessionResult) => void;
  private readonly isConnected: (userId: number) => boolean;
  private readonly questionDurationMs: number;
  private readonly clock: Clock;
  private readonly random: () => number;

  constructor(options: SessionOptions) {
    if (options.players.length === 0 || options.questions.length === 0) {
      throw new Error('A game needs at least one player and one question');
    }
    this.gameId = options.gameId;
    this.players = options.players.map((userId) => ({
      userId,
      score: 0,
      correctCount: 0,
      totalCorrectMs: 0,
      answeredCount: 0,
      totalAnswerMs: 0,
      forfeit: false,
      powerAvailable: false,
      correctStreak: 0,
      missedStreak: 0,
      runStreak: 0,
      bestStreak: 0,
    }));
    this.questions = options.questions;
    this.emit = options.emit;
    this.onFinished = options.onFinished;
    this.isConnected = options.isConnected ?? (() => true);
    this.questionDurationMs =
      options.questionDurationMs ?? QUESTION_DURATION_MS;
    this.clock = options.clock ?? systemClock;
    this.random = options.random ?? Math.random;
  }

  get currentPhase(): GamePhase | 'WAITING' {
    return this.phase;
  }

  get currentIndex(): number {
    return this.index;
  }

  get isFinished(): boolean {
    return this.phase === 'FINISHED';
  }

  /** État complet de la partie vu par ce joueur (reconnexion, F5). */
  snapshot(userId: number): GameSnapshot {
    const inQuestionOrReveal =
      this.phase === 'QUESTION' || this.phase === 'REVEAL';
    return {
      ts: this.clock.now(),
      gameId: this.gameId,
      phase: this.phase === 'WAITING' ? 'COUNTDOWN' : this.phase,
      countdown: this.phase === 'COUNTDOWN' ? this.lastCountdown : null,
      question: this.lastQuestion,
      myAnswer: inQuestionOrReveal
        ? (this.submissions.get(userId)?.choiceId ?? null)
        : null,
      answered: inQuestionOrReveal ? [...this.submissions.keys()] : [],
      reveal: this.phase === 'REVEAL' ? this.lastReveal : null,
      scores: this.players.map((p) => ({ userId: p.userId, score: p.score })),
      forfeits: this.players.filter((p) => p.forfeit).map((p) => p.userId),
      powers: this.powerLines(),
      myPower: inQuestionOrReveal ? this.myPowerUse(userId) : null,
      powersUsed: inQuestionOrReveal ? this.powersUsed() : [],
      over: this.lastOver,
    };
  }

  /** Lance le compte à rebours ; la première question suit 3 s plus tard. */
  start(): void {
    if (this.phase !== 'WAITING') return;
    const now = this.clock.now();
    this.phase = 'COUNTDOWN';
    this.lastCountdown = { ts: now, startsAt: now + COUNTDOWN_MS };
    this.emit('game:countdown', this.lastCountdown);
    this.schedule(COUNTDOWN_MS, () => this.nextQuestion());
  }

  /** answer:submit — une seule réponse par joueur et par question. */
  submitAnswer(userId: number, questionIndex: number, choiceId: string): Ack {
    const now = this.clock.now();
    const player = this.player(userId);
    if (!player || player.forfeit) return { ok: false, code: 'INVALID_STATE' };
    // la question vient de se fermer (révélation en cours) : trop tard
    if (this.phase === 'REVEAL' && questionIndex === this.index) {
      return { ok: false, code: 'TOO_LATE' };
    }
    if (this.phase !== 'QUESTION') return { ok: false, code: 'INVALID_STATE' };
    if (questionIndex !== this.index)
      return { ok: false, code: 'WRONG_QUESTION' };
    if (this.submissions.has(userId))
      return { ok: false, code: 'ALREADY_ANSWERED' };
    if (now > this.deadlineOf(userId) + ANSWER_GRACE_MS)
      return { ok: false, code: 'TOO_LATE' };
    const question = this.questions[this.index];
    const removed = this.powerUses.get(userId)?.removed ?? [];
    if (
      !question.choices.some((c) => c.id === choiceId) ||
      removed.includes(choiceId as ChoiceId)
    ) {
      return { ok: false, code: 'INVALID_CHOICE' };
    }

    this.submissions.set(userId, {
      choiceId: choiceId as ChoiceId,
      receivedAt: now,
    });
    // qui a répondu, jamais quoi (§1.6)
    this.emit('question:progress', {
      ts: now,
      index: this.index,
      answered: [...this.submissions.keys()],
    });
    this.closeQuestionIfEveryoneAnswered();
    return { ok: true };
  }

  /**
   * power:use — utilise le pouvoir en réserve sur la question en cours,
   * avant d'y répondre (§1.7). Le résultat (choix retirés, nouvelle
   * échéance) ne part que dans l'accusé : le salon apprend seulement qui a
   * utilisé quoi.
   */
  usePower(
    userId: number,
    questionIndex: number,
    power: PowerKind,
  ): Ack<{ use: PowerUse }> {
    const now = this.clock.now();
    const player = this.player(userId);
    if (!player || player.forfeit) return { ok: false, code: 'INVALID_STATE' };
    if (this.phase === 'REVEAL' && questionIndex === this.index) {
      return { ok: false, code: 'TOO_LATE' };
    }
    if (this.phase !== 'QUESTION') return { ok: false, code: 'INVALID_STATE' };
    if (questionIndex !== this.index)
      return { ok: false, code: 'WRONG_QUESTION' };
    if (this.submissions.has(userId))
      return { ok: false, code: 'ALREADY_ANSWERED' };
    if (now > this.deadlineOf(userId) + ANSWER_GRACE_MS)
      return { ok: false, code: 'TOO_LATE' };
    if (!player.powerAvailable) return { ok: false, code: 'NO_POWER' };
    const question = this.questions[this.index];
    // un 50/50 sur Vrai / Faux donnerait la réponse : refusé, pouvoir gardé
    if (power === 'fiftyFifty' && question.type === 'boolean') {
      return { ok: false, code: 'POWER_NOT_ALLOWED' };
    }

    const use: StoredPowerUse =
      power === 'fiftyFifty'
        ? {
            power,
            removed: this.pickRemovedChoices(question),
            deadline: this.deadline,
            frozenUntil: null,
            usedAt: now,
          }
        : {
            power,
            removed: [],
            deadline: this.deadline + FREEZE_MS,
            frozenUntil: now + FREEZE_MS,
            usedAt: now,
          };
    player.powerAvailable = false;
    this.powerUses.set(userId, use);
    // gel : la révélation attend la plus lointaine des échéances
    if (power === 'freeze') this.scheduleReveal();
    this.emit('power:used', this.toPowerUsed(userId, use));
    return { ok: true, use: publicUse(use) };
  }

  /** Un joueur s'est (dé)connecté : il ne bloque plus la question en cours. */
  presenceChanged(): void {
    this.closeQuestionIfEveryoneAnswered();
  }

  /**
   * Forfait (room:leave en partie, ou plus de 15 s sans revenir).
   * S'il ne reste qu'un joueur, la partie s'arrête et il gagne.
   */
  forfeit(userId: number): void {
    const player = this.player(userId);
    if (!player || player.forfeit || this.phase === 'FINISHED') return;
    player.forfeit = true;
    this.submissions.delete(userId);

    if (this.activePlayers().length <= 1) {
      this.finish(true);
      return;
    }
    this.closeQuestionIfEveryoneAnswered();
  }

  /** Arrête les minuteries sans rien émettre (salon supprimé). */
  dispose(): void {
    this.clearTimer();
    this.phase = 'FINISHED';
  }

  // -------------------------------------------------------------------------

  private nextQuestion(): void {
    this.index += 1;
    if (this.index >= this.questions.length) {
      this.finish(false);
      return;
    }
    const question = this.questions[this.index];
    const now = this.clock.now();
    this.phase = 'QUESTION';
    this.submissions = new Map();
    this.powerUses = new Map();
    this.questionStartedAt = now;
    this.deadline = now + this.questionDurationMs;

    // construit champ par champ : la bonne réponse ne part jamais (§1.6)
    this.lastReveal = null;
    this.lastQuestion = {
      ts: now,
      index: this.index,
      total: this.questions.length,
      category: question.category,
      difficulty: question.difficulty,
      type: question.type,
      text: question.text,
      choices: question.choices.map((c) => ({ id: c.id, text: c.text })),
      deadline: this.deadline,
      durationMs: this.questionDurationMs,
    };
    this.emit('question:new', this.lastQuestion);
    this.scheduleReveal();
  }

  // les réponses restent acceptées jusqu'à l'échéance + tolérance (§1.1) ;
  // après un gel, c'est l'échéance la plus lointaine qui compte
  private scheduleReveal(): void {
    const latest = Math.max(
      this.deadline,
      ...[...this.powerUses.values()].map((use) => use.deadline),
    );
    this.schedule(latest + ANSWER_GRACE_MS - this.clock.now(), () =>
      this.reveal(),
    );
  }

  private closeQuestionIfEveryoneAnswered(): void {
    if (this.phase !== 'QUESTION') return;
    const waitingFor = this.activePlayers().filter(
      (p) => this.isConnected(p.userId) && !this.submissions.has(p.userId),
    );
    if (waitingFor.length === 0) this.reveal();
  }

  private reveal(): void {
    if (this.phase !== 'QUESTION') return;
    this.clearTimer();
    const now = this.clock.now();
    const question = this.questions[this.index];
    this.phase = 'REVEAL';
    // un pouvoir gagné à la dernière question ne servirait à rien
    const canGrant = this.index < this.questions.length - 1;

    const results: AnswerResult[] = this.players.map((player) => {
      const sub = this.submissions.get(player.userId);
      const powerUsed = this.powerUses.get(player.userId)?.power ?? null;
      if (!sub) {
        player.runStreak = 0;
        return {
          userId: player.userId,
          choiceId: null,
          correct: false,
          points: 0,
          responseMs: null,
          powerUsed,
          powerGranted: this.updateStreak(player, false, canGrant),
        };
      }
      const remaining = this.remainingAt(player.userId, sub.receivedAt);
      // = reçu - début de la question, moins le temps gelé
      const responseMs = this.questionDurationMs - remaining;
      player.answeredCount += 1;
      player.totalAnswerMs += responseMs;
      const correct = sub.choiceId === question.correctChoiceId;
      const points = correct
        ? computePoints(question.difficulty, remaining, this.questionDurationMs)
        : 0;
      if (correct) {
        player.score += points;
        player.correctCount += 1;
        player.totalCorrectMs += responseMs;
        player.runStreak += 1;
        player.bestStreak = Math.max(player.bestStreak, player.runStreak);
      } else {
        player.runStreak = 0;
      }
      return {
        userId: player.userId,
        choiceId: sub.choiceId,
        correct,
        points,
        responseMs,
        powerUsed,
        powerGranted: this.updateStreak(player, correct, canGrant),
      };
    });

    const nextAt = now + REVEAL_DURATION_MS;
    this.lastReveal = {
      ts: now,
      index: this.index,
      correctChoiceId: question.correctChoiceId,
      results,
      scores: this.players.map((p) => ({ userId: p.userId, score: p.score })),
      powers: this.powerLines(),
      nextAt,
    };
    this.emit('question:reveal', this.lastReveal);
    this.schedule(REVEAL_DURATION_MS, () => this.nextQuestion());
  }

  private finish(endedEarly: boolean): void {
    if (this.phase === 'FINISHED') return;
    this.clearTimer();
    this.phase = 'FINISHED';
    const { ranking, winnerId } = rankPlayers(
      this.players.map(
        ({ userId, score, correctCount, totalCorrectMs, forfeit }) => ({
          userId,
          score,
          correctCount,
          totalCorrectMs,
          forfeit,
        }),
      ),
    );
    this.lastOver = {
      ts: this.clock.now(),
      ranking,
      winnerId,
      gameId: this.gameId,
    };
    this.emit('game:over', this.lastOver);
    this.onFinished?.({
      gameId: this.gameId,
      ranking,
      winnerId,
      endedEarly,
      questionCount: this.questions.length,
      stats: this.players.map((p) => ({
        userId: p.userId,
        answeredCount: p.answeredCount,
        avgResponseMs:
          p.answeredCount > 0
            ? Math.round(p.totalAnswerMs / p.answeredCount)
            : null,
        bestStreak: p.bestStreak,
      })),
    });
  }

  /** Mon échéance : celle de la question, repoussée par un gel. */
  private deadlineOf(userId: number): number {
    return this.powerUses.get(userId)?.deadline ?? this.deadline;
  }

  /**
   * Temps restant au moment de la réponse. Gel : le chrono est resté arrêté
   * FREEZE_MS à sa valeur du moment où le pouvoir a été utilisé.
   */
  private remainingAt(userId: number, receivedAt: number): number {
    const use = this.powerUses.get(userId);
    const remaining = this.deadlineOf(userId) - receivedAt;
    if (use?.power !== 'freeze') return remaining;
    return Math.min(this.deadline - use.usedAt, remaining);
  }

  // 50/50 : garde la bonne réponse et UN mauvais choix tiré au hasard (en
  // retirer toujours les mêmes trahirait la bonne réponse)
  private pickRemovedChoices(question: SessionQuestion): ChoiceId[] {
    const wrong = question.choices
      .map((c) => c.id)
      .filter((id) => id !== question.correctChoiceId);
    const kept = wrong[Math.floor(this.random() * wrong.length)];
    return wrong.filter((id) => id !== kept);
  }

  /**
   * Met à jour les séries après une question (§1.7). Une série de 3 repart
   * de zéro ; elle donne un pouvoir si la réserve est vide. Renvoie true si
   * un pouvoir vient d'être gagné.
   */
  private updateStreak(
    player: PlayerState,
    correct: boolean,
    canGrant: boolean,
  ): boolean {
    if (player.forfeit) return false;
    if (correct) {
      player.correctStreak += 1;
      player.missedStreak = 0;
    } else {
      player.missedStreak += 1;
      player.correctStreak = 0;
    }
    if (
      player.correctStreak < POWER_STREAK &&
      player.missedStreak < POWER_STREAK
    ) {
      return false;
    }
    player.correctStreak = 0;
    player.missedStreak = 0;
    if (player.powerAvailable || !canGrant) return false;
    player.powerAvailable = true;
    return true;
  }

  private powerLines(): PowerLine[] {
    return this.players.map((p) => ({
      userId: p.userId,
      available: p.powerAvailable,
      correctStreak: p.correctStreak,
      missedStreak: p.missedStreak,
    }));
  }

  /** Mon pouvoir utilisé sur la question en cours. */
  private myPowerUse(userId: number): PowerUse | null {
    const use = this.powerUses.get(userId);
    return use ? publicUse(use) : null;
  }

  private powersUsed(): PowerUsedPayload[] {
    return [...this.powerUses].map(([userId, use]) =>
      this.toPowerUsed(userId, use),
    );
  }

  private toPowerUsed(userId: number, use: StoredPowerUse): PowerUsedPayload {
    return {
      ts: use.usedAt,
      index: this.index,
      userId,
      power: use.power,
      deadline: use.deadline,
    };
  }

  private activePlayers(): PlayerState[] {
    return this.players.filter((p) => !p.forfeit);
  }

  private player(userId: number): PlayerState | undefined {
    return this.players.find((p) => p.userId === userId);
  }

  private schedule(delayMs: number, fn: () => void): void {
    this.clearTimer();
    this.timer = this.clock.setTimeout(() => {
      this.timer = null;
      fn();
    }, delayMs);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      this.clock.clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
