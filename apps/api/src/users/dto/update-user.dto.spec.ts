import { ValidationPipe } from '@nestjs/common';
import { validate } from 'class-validator';
import { UpdateUserDto } from './update-user.dto';

describe('UpdateUserDto', () => {
  const roleId = 'b23ca335-9702-46d8-8a50-02453964b9ce';

  it.each([{ roleId }, { isActive: false }, { roleId, isActive: true }])(
    'accepts supported partial input %o',
    async (input) => {
      await expect(
        validate(Object.assign(new UpdateUserDto(), input)),
      ).resolves.toEqual([]);
    },
  );

  it.each([
    [{ roleId: 'not-a-uuid' }, 'roleId'],
    [{ isActive: 'false' }, 'isActive'],
  ])('rejects invalid input %o', async (input, property) => {
    const errors = await validate(Object.assign(new UpdateUserDto(), input));

    expect(errors.some((error) => error.property === property)).toBe(true);
  });

  it('strips identity, tenant, credentials, and unknown fields', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const result: unknown = await pipe.transform(
      {
        roleId,
        isActive: false,
        id: 'attacker-id',
        tenantId: 'attacker-tenant',
        email: 'attacker@example.com',
        passwordHash: 'attacker-hash',
      },
      { type: 'body', metatype: UpdateUserDto },
    );

    expect(result).toEqual({ roleId, isActive: false });
  });
});
