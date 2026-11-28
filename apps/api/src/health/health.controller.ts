import { Controller, Get } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';

@Controller('health')
export class HealthController {
  @Get()
  @Public()
  check(this: void): { status: 'ok' } {
    return { status: 'ok' };
  }
}
