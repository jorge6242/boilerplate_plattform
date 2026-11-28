import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const controller = new HealthController();

  it('returns status ok', () => {
    expect(controller.check()).toEqual({ status: 'ok' });
  });

  it('is marked @Public so the future global JwtAuthGuard lets it through', () => {
    const isPublic: unknown = Reflect.getMetadata(IS_PUBLIC_KEY, HealthController.prototype.check);

    expect(isPublic).toBe(true);
  });
});
