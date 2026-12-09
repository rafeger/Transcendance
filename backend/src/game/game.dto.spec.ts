// Validation des payloads du jeu (ce que fait le ValidationPipe de la gateway).
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AnswerDto, UsePowerDto } from './game.dto.js';

// mêmes options que le ValidationPipe des gateways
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

describe('AnswerDto', () => {
  it('accepte un index et un choix a à d, rien d’autre', () => {
    expect(errorsOf(AnswerDto, { questionIndex: 0, choiceId: 'd' })).toEqual(
      [],
    );
    expect(errorsOf(AnswerDto, { questionIndex: -1, choiceId: 'e' })).toEqual([
      'questionIndex',
      'choiceId',
    ]);
  });
});

describe('UsePowerDto', () => {
  it('accepte fiftyFifty et freeze', () => {
    for (const power of ['fiftyFifty', 'freeze']) {
      expect(errorsOf(UsePowerDto, { questionIndex: 3, power })).toEqual([]);
    }
  });

  it('refuse un pouvoir inconnu, un index manquant ou un champ en trop', () => {
    expect(errorsOf(UsePowerDto, { questionIndex: 3, power: 'skip' })).toEqual([
      'power',
    ]);
    expect(errorsOf(UsePowerDto, { power: 'freeze' })).toEqual([
      'questionIndex',
    ]);
    expect(
      errorsOf(UsePowerDto, { questionIndex: 0, power: 'freeze', extra: 1 }),
    ).toEqual(['extra']);
  });
});
