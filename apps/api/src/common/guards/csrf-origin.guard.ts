import type { CanActivate, ExecutionContext } from '@nestjs/common';
import {
  ForbiddenException,
  Injectable,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface CsrfProtectedRequest {
  method: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  private readonly allowedOrigin: string;

  constructor(configService: ConfigService) {
    this.allowedOrigin = normalizeOrigin(
      configService.getOrThrow<string>('WEB_ORIGIN'),
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<CsrfProtectedRequest>();

    if (safeMethods.has(request.method.toUpperCase())) {
      return true;
    }

    this.assertAllowedOrigin(headerValue(request, 'origin'));
    this.assertJsonBody(request);

    return true;
  }

  private assertAllowedOrigin(origin: string | undefined): void {
    if (!origin) {
      throw new ForbiddenException();
    }

    try {
      if (normalizeOrigin(origin) !== this.allowedOrigin) {
        throw new ForbiddenException();
      }
    } catch {
      throw new ForbiddenException();
    }
  }

  private assertJsonBody(request: CsrfProtectedRequest): void {
    const contentType = headerValue(request, 'content-type');
    if (!contentType && !hasBody(request)) {
      return;
    }

    if (contentType?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') {
      throw new UnsupportedMediaTypeException();
    }
  }
}

function normalizeOrigin(value: string): string {
  const url = new URL(value);
  const isHttp = url.protocol === 'http:' || url.protocol === 'https:';
  const hasOnlyOrigin =
    !url.username &&
    !url.password &&
    url.pathname === '/' &&
    !url.search &&
    !url.hash;

  if (!isHttp || !hasOnlyOrigin) {
    throw new TypeError('Invalid HTTP origin');
  }

  return url.origin;
}

function hasBody(request: CsrfProtectedRequest): boolean {
  const contentLength = headerValue(request, 'content-length');
  const transferEncoding = headerValue(request, 'transfer-encoding');

  return (
    request.body !== undefined ||
    transferEncoding !== undefined ||
    (contentLength !== undefined && Number(contentLength) > 0)
  );
}

function headerValue(
  request: CsrfProtectedRequest,
  name: string,
): string | undefined {
  const value = request.headers[name];

  return typeof value === 'string' ? value : undefined;
}
