import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { EnvironmentVariables, envValidationSchema } from './env.validation';

// --- Fixtures ---
const validEnv = {
  NODE_ENV: 'development',
  PORT: '3001',
  DATABASE_URL: 'postgresql://user:pass@db:5432/app?schema=public&connection_limit=10&pool_timeout=20',
  JWT_SECRET: 'unit-test-secret-with-mixed-characters-0123456789-ABC',
  JWT_EXPIRES_IN: '8h',
  WEB_ORIGIN: 'http://localhost:3000',
};

interface EnvValidationResult {
  error?: { message: string };
  value: EnvironmentVariables;
}

function validate(env: Record<string, string | undefined>): EnvValidationResult {
  const result: unknown = envValidationSchema.validate(env, {
    allowUnknown: true,
    abortEarly: false,
  });

  return result as EnvValidationResult;
}

function documentedJwtPlaceholder(): string {
  const envExample = readFileSync(resolve(process.cwd(), '../../.env.example'), 'utf8');
  const jwtSecretLine = envExample
    .split('\n')
    .find((line) => line.startsWith('JWT_SECRET='));

  if (!jwtSecretLine) {
    throw new Error('JWT_SECRET is missing from .env.example');
  }

  return jwtSecretLine.slice('JWT_SECRET='.length);
}

describe('envValidationSchema', () => {
  it('accepts a complete and valid environment', () => {
    const { error, value } = validate(validEnv);

    expect(error).toBeUndefined();
    expect(value.PORT).toBe(3001);
  });

  it.each(['NODE_ENV', 'DATABASE_URL', 'JWT_SECRET', 'JWT_EXPIRES_IN', 'WEB_ORIGIN'])(
    'rejects when %s is missing',
    (key) => {
      const { error } = validate({ ...validEnv, [key]: undefined });

      expect(error?.message).toContain(key);
    },
  );

  it('rejects a JWT_SECRET shorter than 32 chars', () => {
    const { error } = validate({ ...validEnv, JWT_SECRET: 'short' });

    expect(error?.message).toContain('JWT_SECRET');
  });

  it('rejects the documented JWT_SECRET placeholder', () => {
    const { error } = validate({
      ...validEnv,
      JWT_SECRET: documentedJwtPlaceholder(),
    });

    expect(error?.message).toContain('JWT_SECRET');
  });

  it.each(['a'.repeat(32), 'change-me-change-me-change-me-change-me'])(
    'rejects an obviously insecure JWT_SECRET',
    (jwtSecret) => {
      const { error } = validate({ ...validEnv, JWT_SECRET: jwtSecret });

      expect(error?.message).toContain('JWT_SECRET');
    },
  );

  it('rejects a numeric JWT_EXPIRES_IN (must be ms-compatible like "8h")', () => {
    const { error } = validate({ ...validEnv, JWT_EXPIRES_IN: '28800' });

    expect(error?.message).toContain('JWT_EXPIRES_IN');
  });

  it('rejects an unknown NODE_ENV', () => {
    const { error } = validate({ ...validEnv, NODE_ENV: 'staging' });

    expect(error?.message).toContain('NODE_ENV');
  });

  it('defaults PORT to 3001 when absent', () => {
    const { value } = validate({ ...validEnv, PORT: undefined });

    expect(value.PORT).toBe(3001);
  });

  it.each([
    'ftp://erp.example.com',
    'https://user:password@erp.example.com',
    'https://erp.example.com/app',
    'https://erp.example.com?tenant=demo',
    'https://erp.example.com#fragment',
  ])('rejects WEB_ORIGIN values that are not an HTTP origin: %s', (webOrigin) => {
    const { error } = validate({ ...validEnv, WEB_ORIGIN: webOrigin });

    expect(error?.message).toContain('WEB_ORIGIN');
  });
});
