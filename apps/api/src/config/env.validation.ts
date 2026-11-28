import { createHash } from 'node:crypto';

import Joi from 'joi';

const jwtDurationPattern = /^\d+(?:ms|s|m|h|d|w|y)$/;
const documentedJwtSecretPlaceholder =
  'replace-with-a-cryptographically-random-jwt-secret';
const knownInsecureJwtSecrets = new Set([
  documentedJwtSecretPlaceholder,
  'change-me-change-me-change-me-change-me',
]);
const knownInsecureJwtSecretHashes = new Set([
  'f956d3af02994c88f6e030f84e676fffeebe0ccf1769a23edfd560d127230d87',
]);

function isKnownInsecureJwtSecret(value: string): boolean {
  const valueHash = createHash('sha256').update(value).digest('hex');

  return (
    knownInsecureJwtSecrets.has(value) ||
    knownInsecureJwtSecretHashes.has(valueHash)
  );
}

function rejectInsecureJwtSecret(
  value: string,
  helpers: Joi.CustomHelpers,
): string | Joi.ErrorReport {
  const isRepeatedCharacter = /^(.)\1+$/.test(value);

  if (isKnownInsecureJwtSecret(value) || isRepeatedCharacter) {
    return helpers.error('any.invalid');
  }

  return value;
}

function rejectInvalidWebOrigin(
  value: string,
  helpers: Joi.CustomHelpers,
): string | Joi.ErrorReport {
  try {
    const url = new URL(value);
    const isHttp = url.protocol === 'http:' || url.protocol === 'https:';

    if (!isHttp || value !== url.origin) {
      return helpers.error('any.invalid');
    }

    return value;
  } catch {
    return helpers.error('any.invalid');
  }
}

export interface EnvironmentVariables {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  WEB_ORIGIN: string;
}

export const envValidationSchema = Joi.object<EnvironmentVariables>({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').required(),
  PORT: Joi.number().port().default(3001),
  DATABASE_URL: Joi.string().uri().required(),
  JWT_SECRET: Joi.string().min(32).custom(rejectInsecureJwtSecret).required(),
  JWT_EXPIRES_IN: Joi.string().pattern(jwtDurationPattern).required(),
  WEB_ORIGIN: Joi.string().uri().custom(rejectInvalidWebOrigin).required(),
});
