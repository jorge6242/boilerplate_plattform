import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ListUsersQueryDto, UserStatusFilter } from './list-users-query.dto';

describe('ListUsersQueryDto', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });

  const transform = (input: Record<string, unknown>) =>
    pipe.transform(input, {
      type: 'query',
      metatype: ListUsersQueryDto,
    });

  it('applies stable defaults', async () => {
    await expect(transform({})).resolves.toEqual({
      page: 1,
      pageSize: 20,
      status: UserStatusFilter.ACTIVE,
    });
  });

  it('transforms pagination numbers and trims search', async () => {
    await expect(
      transform({ page: '2', pageSize: '50', status: 'all', search: '  Ada  ' }),
    ).resolves.toEqual({
      page: 2,
      pageSize: 50,
      status: UserStatusFilter.ALL,
      search: 'Ada',
    });
  });

  it.each([
    { page: '0' },
    { pageSize: '0' },
    { pageSize: '101' },
    { status: 'deleted' },
    { search: 'a'.repeat(255) },
  ])('rejects invalid query %o', async (input) => {
    await expect(transform(input)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('removes unknown query fields', async () => {
    await expect(transform({ tenantId: 'attacker', arbitrary: 'value' })).resolves.toEqual({
      page: 1,
      pageSize: 20,
      status: UserStatusFilter.ACTIVE,
    });
  });
});
