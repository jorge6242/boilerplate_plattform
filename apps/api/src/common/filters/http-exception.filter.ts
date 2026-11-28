import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

interface NestErrorResponse {
  error?: unknown;
  message?: unknown;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const statusCode = this.getStatusCode(exception);

    if (!(exception instanceof HttpException)) {
      this.logger.error('Unhandled exception', exception instanceof Error ? exception.stack : undefined);
    }

    response.status(statusCode).json({
      statusCode,
      error: this.getError(exception, statusCode),
      message: this.getMessage(exception),
      path: request.url,
      timestamp: new Date().toISOString(),
    } satisfies ErrorResponseBody);
  }

  private getStatusCode(exception: unknown): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private getError(exception: unknown, statusCode: number): string {
    if (!(exception instanceof HttpException)) {
      return 'Internal Server Error';
    }

    const payload = exception.getResponse();
    if (typeof payload === 'object' && payload !== null) {
      const error = (payload as NestErrorResponse).error;
      if (typeof error === 'string') {
        return error;
      }
    }

    return HttpStatus[statusCode] ?? 'Error';
  }

  private getMessage(exception: unknown): string | string[] {
    if (!(exception instanceof HttpException)) {
      return 'Internal server error';
    }

    const payload = exception.getResponse();
    if (typeof payload === 'string') {
      return payload;
    }

    if (typeof payload === 'object' && payload !== null) {
      const message = (payload as NestErrorResponse).message;
      if (typeof message === 'string' || this.isStringArray(message)) {
        return message;
      }
    }

    return exception.message;
  }

  private isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((item) => typeof item === 'string');
  }
}
