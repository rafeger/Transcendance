// Validation de ?page= (ValidationPipe global : transform + whitelist).
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { StatsPageQueryDto } from './stats.dto.js';

function check(query: object) {
  const dto = plainToInstance(StatsPageQueryDto, query);
  const errors = validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { page: dto.page, errors: errors.map((e) => e.property) };
}

describe('StatsPageQueryDto', () => {
  it('page 1 par défaut, et le texte de l’URL devient un nombre', () => {
    expect(check({})).toEqual({ page: 1, errors: [] });
    expect(check({ page: '3' })).toEqual({ page: 3, errors: [] });
  });

  it('refuse 0, un nombre négatif, un texte ou un paramètre inconnu', () => {
    expect(check({ page: '0' }).errors).toEqual(['page']);
    expect(check({ page: '-2' }).errors).toEqual(['page']);
    expect(check({ page: 'abc' }).errors).toEqual(['page']);
    expect(check({ page: '2', sort: 'x' }).errors).toEqual(['sort']);
  });
});
