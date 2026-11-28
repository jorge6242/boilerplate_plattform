import { validate } from 'class-validator';
import { SignInDto } from './sign-in.dto';

describe('SignInDto', () => {
  it('accepts a valid email and non-empty password', async () => {
    const dto = Object.assign(new SignInDto(), {
      email: 'user@example.com',
      password: 'password',
    });

    await expect(validate(dto)).resolves.toEqual([]);
  });

  it.each([
    [{ email: 'not-an-email', password: 'password' }, 'email'],
    [{ email: 'user@example.com', password: '' }, 'password'],
    [{ email: 'user@example.com', password: 123 }, 'password'],
  ])('rejects invalid credentials %o', async (credentials, property) => {
    const dto = Object.assign(new SignInDto(), credentials);

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === property)).toBe(true);
  });
});
