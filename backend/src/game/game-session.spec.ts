// Tests du moteur de partie. vi.useFakeTimers() remplace Date.now() et
// setTimeout : on avance le temps avec vi.advanceTimersByTime(ms) au lieu
// d'attendre 15 s par question.
import {
  GameSession,
  computePoints,
  rankPlayers,
  type SessionEmit,
  type SessionQuestion,
  type SessionResult,
} from './game-session.js';
import {
  ANSWER_GRACE_MS,
  COUNTDOWN_MS,
  FREEZE_MS,
  QUESTION_DURATION_MS,
  REVEAL_DURATION_MS,
  type ChoiceId,
  type GameOverPayload,
  type PowerUsedPayload,
  type ProgressPayload,
  type QuestionPayload,
  type RevealPayload,
} from './protocol.js';

const ALICE = 1;
const BOB = 2;
const CAROL = 3;
const T0 = new Date('2026-11-27T12:00:00Z').getTime();

const capitals: SessionQuestion = {
  text: 'Capital of France?',
  category: 'Geography',
  difficulty: 'easy',
  type: 'multiple',
  choices: [
    { id: 'a', text: 'Lyon' },
    { id: 'b', text: 'Paris' },
    { id: 'c', text: 'Nice' },
    { id: 'd', text: 'Lille' },
  ],
  correctChoiceId: 'b',
};

const trueFalse: SessionQuestion = {
  text: 'The Sun is a star.',
  category: 'Science & Nature',
  difficulty: 'hard',
  type: 'boolean',
  choices: [
    { id: 'a', text: 'True' },
    { id: 'b', text: 'False' },
  ],
  correctChoiceId: 'a',
};

interface Sent {
  event: string;
  payload: unknown;
}

function setup(
  options: {
    players?: number[];
    questions?: SessionQuestion[];
    connected?: Set<number>;
    questionDurationMs?: number;
    random?: () => number;
  } = {},
) {
  const sent: Sent[] = [];
  const results: SessionResult[] = [];
  const emit: SessionEmit = (event, payload) => sent.push({ event, payload });
  const connected = options.connected;
  const session = new GameSession({
    gameId: 42,
    players: options.players ?? [ALICE, BOB],
    questions: options.questions ?? [capitals, trueFalse],
    emit,
    onFinished: (r) => results.push(r),
    isConnected: connected ? (id) => connected.has(id) : undefined,
    questionDurationMs: options.questionDurationMs,
    random: options.random,
  });
  const last = <T>(event: string): T =>
    sent.filter((s) => s.event === event).at(-1)?.payload as T;
  const count = (event: string) => sent.filter((s) => s.event === event).length;
  return { session, sent, results, last, count };
}

/** Démarre et avance jusqu'à la première question. */
function startToFirstQuestion(game: ReturnType<typeof setup>) {
  game.session.start();
  vi.advanceTimersByTime(COUNTDOWN_MS);
}

/**
 * Joue la question `index` : chacun répond (null = pas de réponse), on attend
 * la fin du temps si besoin, puis on passe à la question suivante. Renvoie
 * la révélation.
 */
function playQuestion(
  game: ReturnType<typeof setup>,
  index: number,
  answers: Record<number, ChoiceId | null>,
): RevealPayload {
  for (const [userId, choice] of Object.entries(answers)) {
    if (choice) game.session.submitAnswer(Number(userId), index, choice);
  }
  if (game.session.currentPhase === 'QUESTION') {
    vi.advanceTimersByTime(QUESTION_DURATION_MS + ANSWER_GRACE_MS);
  }
  const reveal = game.last<RevealPayload>('question:reveal');
  vi.advanceTimersByTime(REVEAL_DURATION_MS);
  return reveal;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('computePoints', () => {
  it('donne la base pour une réponse instantanée, la moitié à la dernière seconde', () => {
    expect(computePoints('easy', QUESTION_DURATION_MS)).toBe(100);
    expect(computePoints('medium', QUESTION_DURATION_MS)).toBe(200);
    expect(computePoints('hard', QUESTION_DURATION_MS)).toBe(300);
    expect(computePoints('easy', 0)).toBe(50);
    expect(computePoints('hard', 0)).toBe(150);
  });

  it('arrondit, et borne le temps restant (tolérance, horloge)', () => {
    expect(computePoints('easy', 7_500)).toBe(75);
    expect(computePoints('easy', 1)).toBe(50);
    expect(computePoints('easy', -300)).toBe(50); // dans la tolérance de 300 ms
    expect(computePoints('easy', 99_000)).toBe(100);
  });
});

describe('rankPlayers', () => {
  const line = (
    userId: number,
    score: number,
    correctCount = 0,
    totalCorrectMs = 0,
    forfeit = false,
  ) => ({
    userId,
    score,
    correctCount,
    totalCorrectMs,
    forfeit,
  });

  it('classe par score, puis bonnes réponses, puis temps', () => {
    const { ranking, winnerId } = rankPlayers([
      line(1, 150, 2, 9000),
      line(2, 150, 2, 4000), // même score et même nombre : plus rapide
      line(3, 150, 1, 1000),
      line(4, 300, 1, 1000),
    ]);
    expect(ranking.map((r) => [r.userId, r.rank])).toEqual([
      [4, 1],
      [2, 2],
      [1, 3],
      [3, 4],
    ]);
    expect(winnerId).toBe(4);
  });

  it('égalité parfaite : même rang, rang suivant sauté, pas de vainqueur', () => {
    const { ranking, winnerId } = rankPlayers([
      line(1, 100, 1, 500),
      line(2, 100, 1, 500),
      line(3, 0),
    ]);
    expect(ranking.map((r) => r.rank)).toEqual([1, 1, 3]);
    expect(winnerId).toBeNull();
  });

  it('met les forfaits derniers, même avec plus de points', () => {
    const { ranking, winnerId } = rankPlayers([
      line(1, 900, 3, 100, true),
      line(2, 10, 1, 100),
    ]);
    expect(ranking.map((r) => r.userId)).toEqual([2, 1]);
    expect(winnerId).toBe(2);
  });
});

describe('GameSession', () => {
  describe('déroulement', () => {
    it('envoie le compte à rebours, puis la première question 3 s après', () => {
      const game = setup();
      game.session.start();
      expect(game.last('game:countdown')).toEqual({
        ts: T0,
        startsAt: T0 + COUNTDOWN_MS,
      });
      expect(game.count('question:new')).toBe(0);

      vi.advanceTimersByTime(COUNTDOWN_MS);
      const q = game.last<QuestionPayload>('question:new');
      expect(q).toMatchObject({
        ts: T0 + COUNTDOWN_MS,
        index: 0,
        total: 2,
        category: 'Geography',
        difficulty: 'easy',
        type: 'multiple',
        text: 'Capital of France?',
        deadline: T0 + COUNTDOWN_MS + QUESTION_DURATION_MS,
        durationMs: QUESTION_DURATION_MS,
      });
      expect(q.choices).toHaveLength(4);
      expect(game.session.currentPhase).toBe('QUESTION');
    });

    it("n'envoie jamais la bonne réponse dans question:new", () => {
      const game = setup();
      startToFirstQuestion(game);
      const q = game.last<QuestionPayload>('question:new');
      expect(JSON.stringify(q)).not.toContain('correct');
      expect(Object.keys(q.choices[0])).toEqual(['id', 'text']);
    });

    it('ne démarre pas deux fois', () => {
      const game = setup();
      game.session.start();
      game.session.start();
      expect(game.count('game:countdown')).toBe(1);
    });

    it('enchaîne : timeout → révélation 4 s → question suivante → fin', () => {
      const game = setup();
      startToFirstQuestion(game);

      vi.advanceTimersByTime(QUESTION_DURATION_MS + ANSWER_GRACE_MS);
      expect(game.session.currentPhase).toBe('REVEAL');
      const reveal = game.last<RevealPayload>('question:reveal');
      expect(reveal.index).toBe(0);
      expect(reveal.nextAt).toBe(reveal.ts + REVEAL_DURATION_MS);

      vi.advanceTimersByTime(REVEAL_DURATION_MS);
      expect(game.last<QuestionPayload>('question:new').index).toBe(1);

      vi.advanceTimersByTime(
        QUESTION_DURATION_MS + ANSWER_GRACE_MS + REVEAL_DURATION_MS,
      );
      expect(game.session.currentPhase).toBe('FINISHED');
      expect(game.count('game:over')).toBe(1);
      expect(game.results).toHaveLength(1);
      expect(game.results[0].endedEarly).toBe(false);
    });
  });

  describe('réponses', () => {
    it('accepte une réponse, prévient le salon de QUI a répondu (pas quoi)', () => {
      const game = setup();
      startToFirstQuestion(game);
      expect(game.session.submitAnswer(BOB, 0, 'c')).toEqual({ ok: true });
      const progress = game.last<ProgressPayload>('question:progress');
      expect(progress).toEqual({
        ts: expect.any(Number),
        index: 0,
        answered: [BOB],
      });
    });

    it('refuse une 2e réponse, une mauvaise question, un choix inexistant', () => {
      const game = setup();
      startToFirstQuestion(game);
      game.session.submitAnswer(ALICE, 0, 'b');
      expect(game.session.submitAnswer(ALICE, 0, 'a')).toEqual({
        ok: false,
        code: 'ALREADY_ANSWERED',
      });
      expect(game.session.submitAnswer(BOB, 1, 'a')).toEqual({
        ok: false,
        code: 'WRONG_QUESTION',
      });
      expect(game.session.submitAnswer(BOB, 0, 'e')).toEqual({
        ok: false,
        code: 'INVALID_CHOICE',
      });
    });

    it('refuse c et d sur une question Vrai / Faux', () => {
      const game = setup({ questions: [trueFalse] });
      startToFirstQuestion(game);
      expect(game.session.submitAnswer(ALICE, 0, 'c')).toEqual({
        ok: false,
        code: 'INVALID_CHOICE',
      });
      expect(game.session.submitAnswer(ALICE, 0, 'a')).toEqual({ ok: true });
    });

    it('refuse un joueur hors de la partie, et toute réponse pendant le compte à rebours', () => {
      const game = setup();
      game.session.start();
      expect(game.session.submitAnswer(ALICE, 0, 'b')).toEqual({
        ok: false,
        code: 'INVALID_STATE',
      });
      vi.advanceTimersByTime(COUNTDOWN_MS);
      expect(game.session.submitAnswer(CAROL, 0, 'b')).toEqual({
        ok: false,
        code: 'INVALID_STATE',
      });
    });

    it('accepte dans la tolérance de 300 ms, puis répond TOO_LATE', () => {
      const game = setup();
      startToFirstQuestion(game);
      vi.advanceTimersByTime(QUESTION_DURATION_MS + 200); // après la deadline, dans la tolérance
      expect(game.session.submitAnswer(ALICE, 0, 'b')).toEqual({ ok: true });

      vi.advanceTimersByTime(100); // la question se ferme : révélation
      expect(game.session.submitAnswer(BOB, 0, 'b')).toEqual({
        ok: false,
        code: 'TOO_LATE',
      });
      // réponse tardive mais juste : le minimum de points
      const reveal = game.last<RevealPayload>('question:reveal');
      expect(reveal.results.find((r) => r.userId === ALICE)?.points).toBe(50);
    });

    it('ferme la question dès que tout le monde a répondu', () => {
      const game = setup();
      startToFirstQuestion(game);
      game.session.submitAnswer(ALICE, 0, 'b');
      expect(game.count('question:reveal')).toBe(0);
      game.session.submitAnswer(BOB, 0, 'a');
      expect(game.count('question:reveal')).toBe(1);
      expect(game.last<RevealPayload>('question:reveal').ts).toBe(
        T0 + COUNTDOWN_MS,
      );
    });
  });

  describe('temps par question (réglage du salon)', () => {
    it('15 s par défaut', () => {
      const game = setup();
      startToFirstQuestion(game);
      const q = game.last<QuestionPayload>('question:new');
      expect(q.durationMs).toBe(QUESTION_DURATION_MS);
      expect(q.deadline - q.ts).toBe(QUESTION_DURATION_MS);
    });

    it('applique la durée choisie : échéance, fermeture de la question et points', () => {
      const game = setup({ questionDurationMs: 10_000 });
      startToFirstQuestion(game);
      const q = game.last<QuestionPayload>('question:new');
      expect(q.durationMs).toBe(10_000);
      expect(q.deadline - q.ts).toBe(10_000);

      vi.advanceTimersByTime(5_000);
      game.session.submitAnswer(ALICE, 0, 'b'); // juste, 5 s restantes sur 10
      // Bob ne répond pas : la question se ferme à 10 s (+ tolérance), pas à 15 s
      vi.advanceTimersByTime(5_000 + ANSWER_GRACE_MS - 1);
      expect(game.count('question:reveal')).toBe(0);
      vi.advanceTimersByTime(1);
      const reveal = game.last<RevealPayload>('question:reveal');
      // capitals est « easy » : 100 × (0,5 + 0,5 × 5/10) = 75
      expect(reveal.results.find((r) => r.userId === ALICE)?.points).toBe(75);
    });
  });

  describe('révélation et points', () => {
    it('donne correct / points / temps de réponse, et cumule les scores', () => {
      const game = setup();
      startToFirstQuestion(game);
      vi.advanceTimersByTime(3_000);
      game.session.submitAnswer(ALICE, 0, 'b'); // juste, à 3 s : 12 s restantes
      vi.advanceTimersByTime(1_000);
      game.session.submitAnswer(BOB, 0, 'a'); // faux

      const reveal = game.last<RevealPayload>('question:reveal');
      expect(reveal.correctChoiceId).toBe('b');
      expect(reveal.results).toEqual([
        {
          userId: ALICE,
          choiceId: 'b',
          correct: true,
          points: 90,
          responseMs: 3_000,
          powerUsed: null,
          powerGranted: false,
        },
        {
          userId: BOB,
          choiceId: 'a',
          correct: false,
          points: 0,
          responseMs: 4_000,
          powerUsed: null,
          powerGranted: false,
        },
      ]);
      expect(reveal.scores).toEqual([
        { userId: ALICE, score: 90 },
        { userId: BOB, score: 0 },
      ]);

      // question 2 (hard) : bob répond juste instantanément
      vi.advanceTimersByTime(REVEAL_DURATION_MS);
      game.session.submitAnswer(BOB, 1, 'a');
      vi.advanceTimersByTime(QUESTION_DURATION_MS + ANSWER_GRACE_MS);
      const second = game.last<RevealPayload>('question:reveal');
      expect(second.results[0]).toEqual({
        userId: ALICE,
        choiceId: null,
        correct: false,
        points: 0,
        responseMs: null,
        powerUsed: null,
        powerGranted: false,
      });
      expect(second.scores).toEqual([
        { userId: ALICE, score: 90 },
        { userId: BOB, score: 300 },
      ]);
    });

    it('termine avec le classement complet et le vainqueur', () => {
      const game = setup();
      startToFirstQuestion(game);
      game.session.submitAnswer(ALICE, 0, 'b');
      game.session.submitAnswer(BOB, 0, 'b');
      vi.advanceTimersByTime(REVEAL_DURATION_MS);
      vi.advanceTimersByTime(1_000);
      game.session.submitAnswer(ALICE, 1, 'b');
      game.session.submitAnswer(BOB, 1, 'a');
      vi.advanceTimersByTime(REVEAL_DURATION_MS);

      const over = game.last<GameOverPayload>('game:over');
      expect(over.gameId).toBe(42);
      expect(over.winnerId).toBe(BOB);
      expect(over.ranking).toEqual([
        {
          userId: BOB,
          score: 100 + 290,
          correctCount: 2,
          totalCorrectMs: 1_000,
          forfeit: false,
          rank: 1,
        },
        {
          userId: ALICE,
          score: 100,
          correctCount: 1,
          totalCorrectMs: 0,
          forfeit: false,
          rank: 2,
        },
      ]);
      expect(game.results[0]).toMatchObject({
        gameId: 42,
        winnerId: BOB,
        endedEarly: false,
      });
    });
  });

  describe('statistiques enregistrées (#27)', () => {
    it('réponses données et temps moyen par joueur, justes ou fausses', () => {
      const game = setup(); // capitals puis trueFalse
      startToFirstQuestion(game);
      vi.advanceTimersByTime(3_000);
      game.session.submitAnswer(ALICE, 0, 'b'); // juste, 3 s
      vi.advanceTimersByTime(1_000);
      game.session.submitAnswer(BOB, 0, 'a'); // faux, 4 s
      vi.advanceTimersByTime(REVEAL_DURATION_MS + 1_000);
      game.session.submitAnswer(ALICE, 1, 'b'); // faux, 1 s ; bob ne répond pas
      vi.advanceTimersByTime(QUESTION_DURATION_MS + REVEAL_DURATION_MS);

      expect(game.results[0].stats).toEqual([
        {
          userId: ALICE,
          answeredCount: 2,
          avgResponseMs: 2_000,
          bestStreak: 1,
        },
        { userId: BOB, answeredCount: 1, avgResponseMs: 4_000, bestStreak: 0 },
      ]);
    });

    it('aucune réponse : temps moyen null', () => {
      const game = setup({ questions: [capitals] });
      startToFirstQuestion(game);
      game.session.submitAnswer(ALICE, 0, 'b');
      vi.advanceTimersByTime(
        QUESTION_DURATION_MS + ANSWER_GRACE_MS + REVEAL_DURATION_MS,
      );
      expect(game.results[0].stats[1]).toEqual({
        userId: BOB,
        answeredCount: 0,
        avgResponseMs: null,
        bestStreak: 0,
      });
    });
  });

  describe('séries et nombre de questions (succès, #45)', () => {
    it("meilleure série de bonnes réponses d'affilée, malgré les pouvoirs gagnés", () => {
      // 7 questions : alice juste ×4, faux, juste ×2 ; bob juste, pas de réponse, juste ×5
      const questions = Array.from({ length: 7 }, () => capitals);
      const game = setup({ questions });
      startToFirstQuestion(game);
      const alice = ['b', 'b', 'b', 'b', 'a', 'b', 'b'] as const;
      const bob = ['b', null, 'b', 'b', 'b', 'b', 'b'] as const;
      for (let i = 0; i < questions.length; i += 1) {
        playQuestion(game, i, { [ALICE]: alice[i], [BOB]: bob[i] });
      }
      const result = game.results[0];
      expect(result.questionCount).toBe(7);
      // la série de 3 donne un pouvoir et remet correctStreak à zéro :
      // bestStreak, lui, continue de compter
      expect(result.stats.map((s) => [s.userId, s.bestStreak])).toEqual([
        [ALICE, 4],
        [BOB, 5],
      ]);
    });
  });

  describe('joueurs déconnectés et forfaits', () => {
    it("n'attend pas un joueur déconnecté pour fermer la question", () => {
      const connected = new Set([ALICE, BOB]);
      const game = setup({ connected });
      startToFirstQuestion(game);
      connected.delete(BOB);
      game.session.presenceChanged();
      expect(game.count('question:reveal')).toBe(0); // alice n'a pas répondu
      game.session.submitAnswer(ALICE, 0, 'b');
      expect(game.count('question:reveal')).toBe(1);
    });

    it('un forfait est classé dernier et ne peut plus répondre', () => {
      const game = setup({ players: [ALICE, BOB, CAROL] });
      startToFirstQuestion(game);
      game.session.submitAnswer(CAROL, 0, 'b');
      game.session.forfeit(CAROL);
      expect(game.session.submitAnswer(CAROL, 1, 'a')).toEqual({
        ok: false,
        code: 'INVALID_STATE',
      });
      game.session.submitAnswer(ALICE, 0, 'a');
      game.session.submitAnswer(BOB, 0, 'a');
      expect(game.count('question:reveal')).toBe(1); // carol n'est plus attendue
    });

    it("s'arrête quand il ne reste qu'un joueur : il gagne", () => {
      const game = setup();
      startToFirstQuestion(game);
      game.session.forfeit(BOB);
      expect(game.session.currentPhase).toBe('FINISHED');
      const over = game.last<GameOverPayload>('game:over');
      expect(over.winnerId).toBe(ALICE);
      expect(over.ranking.map((r) => [r.userId, r.forfeit])).toEqual([
        [ALICE, false],
        [BOB, true],
      ]);
      expect(game.results[0].endedEarly).toBe(true);
      vi.advanceTimersByTime(60_000);
      expect(game.count('question:new')).toBe(1); // plus rien ne part
    });
  });

  describe('snapshot (reconnexion)', () => {
    it('pendant une question : question, ma réponse, qui a répondu, scores', () => {
      const game = setup();
      game.session.start();
      expect(game.session.snapshot(ALICE)).toMatchObject({
        phase: 'COUNTDOWN',
        countdown: { startsAt: T0 + COUNTDOWN_MS },
      });
      vi.advanceTimersByTime(COUNTDOWN_MS);
      game.session.submitAnswer(BOB, 0, 'c');

      const forBob = game.session.snapshot(BOB);
      expect(forBob).toMatchObject({
        gameId: 42,
        phase: 'QUESTION',
        myAnswer: 'c',
        answered: [BOB],
        reveal: null,
        over: null,
      });
      expect(forBob.question).toEqual(
        game.last<QuestionPayload>('question:new'),
      );
      expect(game.session.snapshot(ALICE).myAnswer).toBeNull();
      expect(JSON.stringify(forBob.question)).not.toContain('correct');
    });

    it('pendant la révélation puis après la fin', () => {
      const game = setup({ questions: [capitals] });
      startToFirstQuestion(game);
      game.session.submitAnswer(ALICE, 0, 'b');
      game.session.submitAnswer(BOB, 0, 'a');
      expect(game.session.snapshot(ALICE)).toMatchObject({
        phase: 'REVEAL',
        reveal: game.last<RevealPayload>('question:reveal'),
        scores: [
          { userId: ALICE, score: 100 },
          { userId: BOB, score: 0 },
        ],
      });
      vi.advanceTimersByTime(REVEAL_DURATION_MS);
      const end = game.session.snapshot(BOB);
      expect(end).toMatchObject({
        phase: 'FINISHED',
        reveal: null,
        myAnswer: null,
      });
      expect(end.over).toEqual(game.last<GameOverPayload>('game:over'));
      expect(game.session.isFinished).toBe(true);
    });

    it('liste les forfaits', () => {
      const game = setup({ players: [ALICE, BOB, CAROL] });
      startToFirstQuestion(game);
      game.session.forfeit(CAROL);
      expect(game.session.snapshot(ALICE).forfeits).toEqual([CAROL]);
    });
  });

  describe('pouvoirs (§1.7)', () => {
    const series = (n: number) => Array.from({ length: n }, () => capitals);

    /** Alice et Bob répondent juste aux 3 premières questions : 1 pouvoir chacun. */
    function earnPowers(game: ReturnType<typeof setup>) {
      startToFirstQuestion(game);
      for (const index of [0, 1, 2]) {
        playQuestion(game, index, { [ALICE]: 'b', [BOB]: 'b' });
      }
      expect(game.session.currentIndex).toBe(3);
    }

    it('3 bonnes réponses ou 3 ratées d’affilée donnent un pouvoir, puis la série repart de zéro', () => {
      const game = setup({ questions: series(5) });
      startToFirstQuestion(game);
      const first = playQuestion(game, 0, { [ALICE]: 'b', [BOB]: 'a' });
      expect(first.powers).toEqual([
        { userId: ALICE, available: false, correctStreak: 1, missedStreak: 0 },
        { userId: BOB, available: false, correctStreak: 0, missedStreak: 1 },
      ]);
      playQuestion(game, 1, { [ALICE]: 'b', [BOB]: 'a' });
      const third = playQuestion(game, 2, { [ALICE]: 'b', [BOB]: 'a' });
      expect(third.results.map((r) => r.powerGranted)).toEqual([true, true]);
      expect(third.powers).toEqual([
        { userId: ALICE, available: true, correctStreak: 0, missedStreak: 0 },
        { userId: BOB, available: true, correctStreak: 0, missedStreak: 0 },
      ]);
    });

    it('une absence de réponse compte comme ratée ; une bonne réponse coupe la série', () => {
      const game = setup({ questions: series(4) });
      startToFirstQuestion(game);
      playQuestion(game, 0, { [ALICE]: null, [BOB]: 'a' });
      playQuestion(game, 1, { [ALICE]: 'a', [BOB]: 'b' });
      const third = playQuestion(game, 2, { [ALICE]: null, [BOB]: 'a' });
      expect(third.results[0].powerGranted).toBe(true); // raté, faux, raté
      expect(third.results[1].powerGranted).toBe(false);
      expect(third.powers[1]).toMatchObject({
        available: false,
        correctStreak: 0,
        missedStreak: 1,
      });
    });

    it("jamais plus d'un pouvoir en réserve, et aucun à la dernière question", () => {
      const game = setup({ questions: series(7) });
      startToFirstQuestion(game);
      const reveals = [0, 1, 2, 3, 4, 5, 6].map((index) =>
        playQuestion(game, index, {
          [ALICE]: 'b',
          [BOB]: index < 4 ? 'a' : 'b',
        }),
      );
      // alice : pouvoir à la 3e ; à la 6e elle en a déjà un, la série repart de 0
      expect(reveals[2].results[0].powerGranted).toBe(true);
      expect(reveals[5].results[0].powerGranted).toBe(false);
      expect(reveals[5].powers[0]).toMatchObject({
        available: true,
        correctStreak: 0,
      });
      // bob : 3 justes aux questions 5 à 7, mais la 7e est la dernière
      expect(reveals[6].results[1].powerGranted).toBe(false);
      expect(reveals[6].powers[1].available).toBe(true); // celui des 3 erreurs
      expect(game.count('game:over')).toBe(1);
    });

    it('sans pouvoir en réserve : NO_POWER', () => {
      const game = setup();
      startToFirstQuestion(game);
      expect(game.session.usePower(ALICE, 0, 'freeze')).toEqual({
        ok: false,
        code: 'NO_POWER',
      });
      expect(game.count('power:used')).toBe(0);
    });

    it('50/50 : retire 2 mauvais choix pour moi seul, le salon sait seulement qui', () => {
      const game = setup({ questions: series(5), random: () => 0 });
      earnPowers(game);
      const question = game.last<QuestionPayload>('question:new');

      // mauvais choix : a, c, d ; random 0 → on garde « a », on retire c et d
      expect(game.session.usePower(ALICE, 3, 'fiftyFifty')).toEqual({
        ok: true,
        use: {
          power: 'fiftyFifty',
          removed: ['c', 'd'],
          deadline: question.deadline,
          frozenUntil: null,
        },
      });
      const used = game.last<PowerUsedPayload>('power:used');
      expect(used).toEqual({
        ts: Date.now(),
        index: 3,
        userId: ALICE,
        power: 'fiftyFifty',
        deadline: question.deadline,
      });
      expect(JSON.stringify(used)).not.toContain('removed');

      expect(game.session.usePower(ALICE, 3, 'freeze').ok).toBe(false); // déjà utilisé
      expect(game.session.submitAnswer(ALICE, 3, 'c')).toEqual({
        ok: false,
        code: 'INVALID_CHOICE',
      });
      expect(game.session.submitAnswer(ALICE, 3, 'b')).toEqual({ ok: true });
      game.session.submitAnswer(BOB, 3, 'b');
      expect(
        game.last<RevealPayload>('question:reveal').results[0],
      ).toMatchObject({
        correct: true,
        powerUsed: 'fiftyFifty',
      });
    });

    it('50/50 : le mauvais choix gardé est tiré au hasard', () => {
      const game = setup({ questions: series(5), random: () => 0.99 });
      earnPowers(game);
      const res = game.session.usePower(BOB, 3, 'fiftyFifty');
      expect(res.ok && res.use.removed).toEqual(['a', 'c']); // garde « d »
    });

    it('50/50 refusé sur une question Vrai / Faux : le pouvoir est gardé', () => {
      const game = setup({ questions: [...series(3), trueFalse, capitals] });
      earnPowers(game);
      expect(game.session.usePower(ALICE, 3, 'fiftyFifty')).toEqual({
        ok: false,
        code: 'POWER_NOT_ALLOWED',
      });
      expect(game.session.usePower(ALICE, 3, 'freeze').ok).toBe(true);
    });

    it('gel : mon échéance recule de 5 s, pas celle des autres, et la révélation m’attend', () => {
      const game = setup({ questions: series(5) });
      earnPowers(game);
      const { deadline } = game.last<QuestionPayload>('question:new');
      vi.advanceTimersByTime(6_000); // 9 s restantes

      const res = game.session.usePower(ALICE, 3, 'freeze');
      expect(res).toEqual({
        ok: true,
        use: {
          power: 'freeze',
          removed: [],
          deadline: deadline + FREEZE_MS,
          frozenUntil: Date.now() + FREEZE_MS,
        },
      });
      expect(game.last<PowerUsedPayload>('power:used').deadline).toBe(
        deadline + FREEZE_MS,
      );

      // l'échéance commune passe : bob est en retard, alice non
      vi.advanceTimersByTime(deadline + ANSWER_GRACE_MS + 1 - Date.now());
      expect(game.session.currentPhase).toBe('QUESTION');
      expect(game.session.submitAnswer(BOB, 3, 'b')).toEqual({
        ok: false,
        code: 'TOO_LATE',
      });

      // révélation à l'échéance d'alice + tolérance, pas avant
      vi.advanceTimersByTime(FREEZE_MS - 2);
      expect(game.session.currentPhase).toBe('QUESTION');
      vi.advanceTimersByTime(1);
      expect(game.session.currentPhase).toBe('REVEAL');
    });

    it('gel : les points et le temps de réponse comptent le chrono arrêté', () => {
      // réponse pendant le gel : comme si elle était donnée au moment du gel
      const during = setup({ questions: series(5) });
      earnPowers(during);
      vi.advanceTimersByTime(6_000);
      during.session.usePower(ALICE, 3, 'freeze');
      vi.advanceTimersByTime(3_000);
      during.session.submitAnswer(ALICE, 3, 'b');
      during.session.submitAnswer(BOB, 3, 'a');
      expect(
        during.last<RevealPayload>('question:reveal').results[0],
      ).toMatchObject({
        points: 80, // 9 s restantes sur 15
        responseMs: 6_000,
        powerUsed: 'freeze',
      });

      // réponse après le gel : le chrono a repris 5 s plus tard
      const after = setup({ questions: series(5) });
      earnPowers(after);
      vi.advanceTimersByTime(6_000);
      after.session.usePower(ALICE, 3, 'freeze');
      after.session.submitAnswer(BOB, 3, 'a');
      vi.advanceTimersByTime(11_000); // 17 s après le début de la question
      after.session.submitAnswer(ALICE, 3, 'b');
      expect(
        after.last<RevealPayload>('question:reveal').results[0],
      ).toMatchObject({
        points: 60, // 3 s restantes sur 15
        responseMs: 12_000, // 17 s moins les 5 s gelées
      });
    });

    it('refusé sur une autre question, après avoir répondu, pendant la révélation', () => {
      const game = setup({ questions: series(5) });
      earnPowers(game);
      expect(game.session.usePower(ALICE, 2, 'freeze')).toEqual({
        ok: false,
        code: 'WRONG_QUESTION',
      });
      game.session.submitAnswer(ALICE, 3, 'b');
      expect(game.session.usePower(ALICE, 3, 'freeze')).toEqual({
        ok: false,
        code: 'ALREADY_ANSWERED',
      });
      game.session.submitAnswer(BOB, 3, 'b');
      expect(game.session.usePower(BOB, 3, 'freeze')).toEqual({
        ok: false,
        code: 'TOO_LATE',
      });
      expect(game.session.snapshot(ALICE).powers[0].available).toBe(true);
    });

    it('snapshot : mon pouvoir et ceux des autres, pour se réafficher après un F5', () => {
      const game = setup({ questions: series(5), random: () => 0 });
      earnPowers(game);
      game.session.usePower(ALICE, 3, 'fiftyFifty');
      const forAlice = game.session.snapshot(ALICE);
      expect(forAlice.myPower).toMatchObject({ removed: ['c', 'd'] });
      expect(forAlice.powers[0].available).toBe(false);
      const forBob = game.session.snapshot(BOB);
      expect(forBob.myPower).toBeNull();
      expect(forBob.powersUsed).toEqual([
        game.last<PowerUsedPayload>('power:used'),
      ]);
      expect(JSON.stringify(forBob)).not.toContain('removed');
    });
  });

  it('dispose() arrête tout sans rien émettre', () => {
    const game = setup();
    startToFirstQuestion(game);
    const before = game.sent.length;
    game.session.dispose();
    vi.advanceTimersByTime(120_000);
    expect(game.sent).toHaveLength(before);
    expect(game.results).toHaveLength(0);
  });
});
