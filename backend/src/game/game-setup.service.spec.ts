import type { PrismaService } from '../prisma/prisma.service.js';
import {
  NotEnoughQuestionsError,
  type QuestionsService,
  type GameQuestion,
} from '../questions/questions.service.js';
import {
  GameSetupService,
  toDbDifficulty,
  toSessionQuestion,
} from './game-setup.service.js';
import type { RoomSettings, RoomState } from './protocol.js';

const question: GameQuestion = {
  index: 0,
  category: 'Geography',
  qId: 7,
  text: 'Capital of France?',
  difficulty: 'easy',
  type: 'multiple',
  choices: [
    { id: 'a', text: 'Lyon' },
    { id: 'b', text: 'Paris' },
  ],
  correctChoiceId: 'b',
};

function room(settings: RoomSettings, playerCount = 2): RoomState {
  return {
    code: 'K7Q2PM',
    name: 'Quiz',
    isPublic: true,
    state: 'PLAYING',
    hostId: 1,
    maxPlayers: 6,
    mode: 'CASUAL',
    tournament: null,
    settings,
    players: Array.from({ length: playerCount }, (_, i) => ({
      userId: i + 1,
      displayName: `p${i + 1}`,
      avatarUrl: null,
      ready: true,
      connected: true,
    })),
  };
}

function setup(
  pick: () => Promise<GameQuestion[]> = () => Promise.resolve([question]),
) {
  const create = vi.fn().mockResolvedValue({ id: 99 });
  const update = vi.fn().mockResolvedValue({});
  const pickQuestion = vi.fn(pick);
  const service = new GameSetupService(
    { game: { create, update } } as unknown as PrismaService,
    { pickQuestion, countAvailable: vi.fn() } as unknown as QuestionsService,
  );
  const createData = () =>
    (create.mock.calls[0] as [{ data: Record<string, unknown> }])[0].data;
  return { service, create, update, pickQuestion, createData };
}

describe('toDbDifficulty', () => {
  it('passe en majuscules, garde null (Mix)', () => {
    expect(toDbDifficulty('easy')).toBe('EASY');
    expect(toDbDifficulty('hard')).toBe('HARD');
    expect(toDbDifficulty(null)).toBeNull();
  });
});

describe('toSessionQuestion', () => {
  it('ne garde que ce dont le moteur a besoin (pas qId ni index)', () => {
    expect(toSessionQuestion(question)).toEqual({
      text: 'Capital of France?',
      category: 'Geography',
      difficulty: 'easy',
      type: 'multiple',
      choices: question.choices,
      correctChoiceId: 'b',
    });
  });

  it('refuse une question sans bonne réponse', () => {
    expect(() =>
      toSessionQuestion({ ...question, correctChoiceId: null }),
    ).toThrow();
  });
});

describe('GameSetupService.prepare', () => {
  it('crée le Game (IN_PROGRESS, titre = code, DUEL à 2) puis tire les questions', async () => {
    const { service, createData, pickQuestion } = setup();
    const prepared = await service.prepare(
      room({
        questionCount: 10,
        category: 9,
        difficulty: 'medium',
        secondsPerQuestion: 15,
      }),
    );

    expect(createData()).toMatchObject({
      title: 'K7Q2PM',
      mode: 'DUEL',
      status: 'IN_PROGRESS',
      difficulty: 'MEDIUM',
      category: { connect: { opentdbId: 9 } },
      startedAt: expect.any(Date),
    });
    expect(pickQuestion).toHaveBeenCalledWith(99, 10);
    expect(prepared).toEqual({
      gameId: 99,
      questions: [toSessionQuestion(question)],
    });
  });

  it('en Mix : pas de catégorie, difficulté null ; MULTIPLAYER au-delà de 2', async () => {
    const { service, createData } = setup();
    await service.prepare(
      room(
        {
          questionCount: 5,
          category: null,
          difficulty: null,
          secondsPerQuestion: 15,
        },
        3,
      ),
    );
    expect(createData()).not.toHaveProperty('category');
    expect(createData()).toMatchObject({
      difficulty: null,
      mode: 'MULTIPLAYER',
    });
  });

  it('si le tirage échoue : Game en CANCELLED, erreur relancée', async () => {
    const { service, update } = setup(() =>
      Promise.reject(new NotEnoughQuestionsError(6, 10)),
    );
    await expect(
      service.prepare(
        room({
          questionCount: 10,
          category: 30,
          difficulty: 'hard',
          secondsPerQuestion: 15,
        }),
      ),
    ).rejects.toBeInstanceOf(NotEnoughQuestionsError);
    expect(update).toHaveBeenCalledWith({
      where: { id: 99 },
      data: { status: 'CANCELLED', endedAt: expect.any(Date) },
    });
  });
});
