import {
  ACCESS_TOKEN_COOKIE_NAME,
  createAccessTokenCookieOptions,
  createClearAccessTokenCookieOptions,
} from './access-token-cookie';

describe('access token cookie policy', () => {
  it('uses one explicit cookie name', () => {
    expect(ACCESS_TOKEN_COOKIE_NAME).toBe('access_token');
  });

  it.each([
    ['development', false],
    ['test', false],
    ['production', true],
  ] as const)('applies the policy in %s', (nodeEnv, secure) => {
    expect(createAccessTokenCookieOptions(nodeEnv)).toEqual({
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure,
    });
  });

  it('derives the clear-cookie policy from the access-token policy', () => {
    expect(createClearAccessTokenCookieOptions('production')).toEqual({
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure: true,
    });
  });
});
