import type { CookieOptions } from 'express';

export const ACCESS_TOKEN_COOKIE_NAME = 'access_token';

export function createAccessTokenCookieOptions(
  nodeEnv: string,
): CookieOptions {
  return {
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    secure: nodeEnv === 'production',
  };
}

export function createClearAccessTokenCookieOptions(
  nodeEnv: string,
): CookieOptions {
  return createAccessTokenCookieOptions(nodeEnv);
}
