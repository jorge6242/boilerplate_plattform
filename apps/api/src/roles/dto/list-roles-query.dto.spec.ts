import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ListRolesQueryDto } from './list-roles-query.dto';

describe('ListRolesQueryDto', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });

  it('defaults status to active and strips unknown query fields', async () => {
    const result: unknown = await pipe.transform(
      { tenantId: 'attacker-tenant' },
      { type: 'query', metatype: ListRolesQueryDto },
    );

    expect(result).toEqual({ status: 'active' });
  });

  it.each(['active', 'inactive', 'all'])('accepts status %s', async (status) => {
    const result: unknown = await pipe.transform(
      { status },
      { type: 'query', metatype: ListRolesQueryDto },
    );

    expect(result).toEqual({ status });
  });

  it('rejects an unsupported status', async () => {
    await expect(
      pipe.transform(
        { status: 'deleted' },
        { type: 'query', metatype: ListRolesQueryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
