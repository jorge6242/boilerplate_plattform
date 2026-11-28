import { APP_GUARD } from '@nestjs/core';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { AppModule } from './app.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { AclGuard } from './common/guards/acl.guard';
import { CsrfOriginGuard } from './common/guards/csrf-origin.guard';

interface ClassProvider {
  provide: unknown;
  useClass: object;
}

describe('AppModule', () => {
  it('runs CSRF origin validation before authentication and authorization', () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      AppModule,
    ) as ClassProvider[];
    const globalGuards = providers
      .filter((provider) => provider.provide === APP_GUARD)
      .map((provider) => provider.useClass);

    expect(globalGuards.slice(0, 3)).toEqual([
      CsrfOriginGuard,
      JwtAuthGuard,
      AclGuard,
    ]);
  });
});
