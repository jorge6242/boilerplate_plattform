import type { ExecutionContext } from '@nestjs/common';
import {
  ForbiddenException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../decorators/public.decorator';
import { CsrfOriginGuard } from './csrf-origin.guard';

interface RequestFixture {
  method: string;
  headers: Record<string, string | undefined>;
  body?: unknown;
}

describe('CsrfOriginGuard', () => {
  const allowedOrigin = 'https://erp.example.com:8443';
  const config = {
    getOrThrow: jest.fn().mockReturnValue(allowedOrigin),
  };
  const guard = new CsrfOriginGuard(config as unknown as ConfigService);

  beforeEach(() => jest.clearAllMocks());

  it.each(['GET', 'HEAD', 'OPTIONS'])(
    'allows the safe %s method without an Origin header',
    (method) => {
      expect(guard.canActivate(contextFor({ method, headers: {} }))).toBe(true);
    },
  );

  it('allows an exact configured origin for a JSON mutation', () => {
    const context = contextFor({
      method: 'POST',
      headers: {
        origin: allowedOrigin,
        'content-type': 'application/json',
      },
      body: { email: 'admin@example.com' },
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('accepts a JSON content type with a charset', () => {
    const context = contextFor({
      method: 'PATCH',
      headers: {
        origin: allowedOrigin,
        'content-type': 'application/json; charset=utf-8',
      },
      body: { isActive: false },
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it.each([
    ['different scheme', 'http://erp.example.com:8443'],
    ['different port', 'https://erp.example.com:9443'],
    ['subdomain', 'https://admin.erp.example.com:8443'],
  ])('rejects an origin with a %s', (_case, origin) => {
    expect(() =>
      guard.canActivate(contextFor({ method: 'POST', headers: { origin } })),
    ).toThrow(ForbiddenException);
  });

  it.each([undefined, 'not-an-origin', 'null', 'https://erp.example.com/path'])(
    'rejects a missing or malformed origin: %s',
    (origin) => {
      expect(() =>
        guard.canActivate(contextFor({ method: 'DELETE', headers: { origin } })),
      ).toThrow(ForbiddenException);
    },
  );

  it.each([
    'application/x-www-form-urlencoded',
    'multipart/form-data; boundary=abc',
    'text/plain',
  ])('rejects mutation bodies sent as %s', (contentType) => {
    const context = contextFor({
      method: 'POST',
      headers: {
        origin: allowedOrigin,
        'content-type': contentType,
        'content-length': '7',
      },
      body: 'payload',
    });

    expect(() => guard.canActivate(context)).toThrow(
      UnsupportedMediaTypeException,
    );
  });

  it('rejects a body without a content type', () => {
    const context = contextFor({
      method: 'POST',
      headers: { origin: allowedOrigin, 'content-length': '7' },
      body: 'payload',
    });

    expect(() => guard.canActivate(context)).toThrow(
      UnsupportedMediaTypeException,
    );
  });

  it('allows an empty sign-out request without a content type', () => {
    const context = contextFor({
      method: 'POST',
      headers: { origin: allowedOrigin },
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('does not bypass origin validation for public endpoints', () => {
    class PublicController {
      @Public()
      signIn(this: void): void {}
    }
    const request = { method: 'POST', headers: {} };
    const context = contextFor(
      request,
      PublicController.prototype.signIn,
      PublicController,
    );

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});

function contextFor(
  request: RequestFixture,
  handler: () => void = () => undefined,
  controller: object = class TestController {},
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}
