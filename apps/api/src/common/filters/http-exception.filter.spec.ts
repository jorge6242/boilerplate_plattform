import { ArgumentsHost, BadRequestException, NotFoundException } from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

// --- Behavior mocks ---
function createHostMock(url: string) {
  const json = jest.fn<void, [unknown]>();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ url }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  it('maps an HttpException to its status and message', () => {
    const { host, status, json } = createHostMock('/users/1');

    filter.catch(new NotFoundException('User not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        error: 'Not Found',
        message: 'User not found',
        path: '/users/1',
      }),
    );
  });

  it('keeps ValidationPipe message arrays intact', () => {
    const { host, json } = createHostMock('/auth/login');

    filter.catch(new BadRequestException(['email must be an email', 'password is empty']), host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: ['email must be an email', 'password is empty'],
      }),
    );
  });

  it('hides internal details of unknown errors behind a generic 500', () => {
    const { host, status, json } = createHostMock('/boom');
    jest.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);

    filter.catch(new Error('connection string leaked: postgres://secret'), host);

    expect(status).toHaveBeenCalledWith(500);
    const body = json.mock.calls[0][0] as { message: string };
    expect(body.message).toBe('Internal server error');
    expect(JSON.stringify(body)).not.toContain('secret');
  });
});
