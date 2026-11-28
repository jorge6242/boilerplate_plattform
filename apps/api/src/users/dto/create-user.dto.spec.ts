import { ValidationPipe } from '@nestjs/common';
import { validate } from 'class-validator';
import { CreateUserDto } from './create-user.dto';

describe('CreateUserDto', () => {
  const valid = {
    email: 'user@example.com',
    password: 'twelve-chars',
    roleId: 'b23ca335-9702-46d8-8a50-02453964b9ce',
  };

  it('accepts a valid user creation command', async () => {
    const dto = Object.assign(new CreateUserDto(), valid);

    await expect(validate(dto)).resolves.toEqual([]);
  });

  it.each([
    [{ ...valid, email: 'invalid' }, 'email'],
    [{ ...valid, password: 'too-short' }, 'password'],
    [{ ...valid, roleId: 'not-a-uuid' }, 'roleId'],
  ])('rejects invalid input %o', async (input, property) => {
    const errors = await validate(Object.assign(new CreateUserDto(), input));

    expect(errors.some((error) => error.property === property)).toBe(true);
  });

  it('strips tenant and persistence-controlled fields with the global whitelist policy', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const result: unknown = await pipe.transform(
      {
        ...valid,
        tenantId: 'attacker-tenant',
        isActive: false,
        passwordHash: 'attacker-hash',
        arbitrary: 'value',
      },
      { type: 'body', metatype: CreateUserDto },
    );

    expect(result).toEqual(valid);
  });
});
