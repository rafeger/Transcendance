// Validation des payloads (ce que fait le ValidationPipe de la gateway).
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateRoomDto, RoomSettingsDto } from './rooms.dto.js';

// mêmes options que le ValidationPipe de EventsGateway
function errorsOf<T extends object>(
  cls: new () => T,
  payload: object,
): string[] {
  const errors = validateSync(plainToInstance(cls, payload), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((e) => e.property);
}

// réglages valides : chaque test n'en change qu'un champ
const MIX_5 = {
  questionCount: 5,
  category: null,
  difficulty: null,
  secondsPerQuestion: 15,
};

describe('RoomSettingsDto', () => {
  it('accepte des réglages complets, et null pour Mix', () => {
    expect(
      errorsOf(RoomSettingsDto, {
        questionCount: 10,
        category: 9,
        difficulty: 'hard',
        secondsPerQuestion: 20,
      }),
    ).toEqual([]);
    expect(errorsOf(RoomSettingsDto, MIX_5)).toEqual([]);
  });

  it('refuse un champ manquant (undefined ≠ null)', () => {
    const { difficulty: _difficulty, ...sansDifficulte } = MIX_5;
    expect(errorsOf(RoomSettingsDto, sansDifficulte)).toEqual(['difficulty']);
    const { secondsPerQuestion: _seconds, ...sansTemps } = MIX_5;
    expect(errorsOf(RoomSettingsDto, sansTemps)).toEqual([
      'secondsPerQuestion',
    ]);
  });

  it('refuse un nombre de questions hors de 5 / 10 / 15', () => {
    expect(errorsOf(RoomSettingsDto, { ...MIX_5, questionCount: 7 })).toEqual([
      'questionCount',
    ]);
    expect(
      errorsOf(RoomSettingsDto, { ...MIX_5, questionCount: '10' }),
    ).toEqual(['questionCount']);
  });

  it('accepte 10, 15, 20 ou 30 s par question, et rien d’autre', () => {
    for (const secondsPerQuestion of [10, 15, 20, 30]) {
      expect(
        errorsOf(RoomSettingsDto, { ...MIX_5, secondsPerQuestion }),
      ).toEqual([]);
    }
    for (const secondsPerQuestion of [5, 25, 60, '15', null]) {
      expect(
        errorsOf(RoomSettingsDto, { ...MIX_5, secondsPerQuestion }),
      ).toEqual(['secondsPerQuestion']);
    }
  });

  it('refuse une difficulté inconnue ou en majuscules', () => {
    expect(errorsOf(RoomSettingsDto, { ...MIX_5, difficulty: 'EASY' })).toEqual(
      ['difficulty'],
    );
  });

  it('refuse une catégorie qui n’est pas un entier positif', () => {
    expect(errorsOf(RoomSettingsDto, { ...MIX_5, category: '9' })).toEqual([
      'category',
    ]);
    expect(errorsOf(RoomSettingsDto, { ...MIX_5, category: 0 })).toEqual([
      'category',
    ]);
  });

  it('refuse un champ en trop', () => {
    expect(errorsOf(RoomSettingsDto, { ...MIX_5, type: 'boolean' })).toEqual([
      'type',
    ]);
  });
});

describe('CreateRoomDto', () => {
  it('limite le salon à 6 joueurs (GAME_SPEC v2)', () => {
    expect(
      errorsOf(CreateRoomDto, { name: 'Quiz', maxPlayers: 6, isPublic: true }),
    ).toEqual([]);
    expect(
      errorsOf(CreateRoomDto, { name: 'Quiz', maxPlayers: 7, isPublic: true }),
    ).toEqual(['maxPlayers']);
  });

  it('accepts a known mode or none; refuses all others', () => {
    const base = { name: 'Quiz', maxPlayers: 4, isPublic: true };
    expect(errorsOf(CreateRoomDto, base)).toEqual([]);
    expect(errorsOf(CreateRoomDto, { ...base, mode: 'TOURNAMENT' })).toEqual(
      [],
    );
    expect(errorsOf(CreateRoomDto, { ...base, mode: 'RANKED' })).toEqual([
      'mode',
    ]);
  });

  const room ={ name: 'Quiz', maxPlayers: 4, isPublic: true };

  it('accepte des réglages choisis dès la création, ou aucun', () => {
    expect(errorsOf(CreateRoomDto, { ...room, settings: MIX_5 })).toEqual([]);
    expect(errorsOf(CreateRoomDto, room)).toEqual([]);
  });

  it('valide ces réglages comme room:settings', () => {
    expect(
      errorsOf(CreateRoomDto, {
        ...room,
        settings: { ...MIX_5, secondsPerQuestion: 12 },
      }),
    ).toEqual(['settings']);
    expect(
      errorsOf(CreateRoomDto, { ...room, settings: { ...MIX_5, extra: 1 } }),
    ).toEqual(['settings']);
    expect(errorsOf(CreateRoomDto, { ...room, settings: 'hard' })).toEqual([
      'settings',
    ]);
  });
});
