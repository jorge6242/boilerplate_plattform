import { validateBootstrapEnvironment } from './bootstrap-config';

describe('validateBootstrapEnvironment', () => {
  const validEnvironment = {
    BOOTSTRAP_TENANT_SLUG: 'acme-health',
    BOOTSTRAP_TENANT_NAME: 'Acme Health',
    BOOTSTRAP_ADMIN_EMAIL: 'admin@example.com',
    BOOTSTRAP_ADMIN_PASSWORD: 'a-secure-password',
  };

  it('accepts and normalizes explicit bootstrap configuration', () => {
    expect(
      validateBootstrapEnvironment({
        ...validEnvironment,
        BOOTSTRAP_ADMIN_EMAIL: ' ADMIN@EXAMPLE.COM ',
      }),
    ).toEqual({
      tenantSlug: 'acme-health',
      tenantName: 'Acme Health',
      adminEmail: 'admin@example.com',
      adminPassword: 'a-secure-password',
    });
  });

  it('accepts a local development domain for the bootstrap admin', () => {
    expect(
      validateBootstrapEnvironment({
        ...validEnvironment,
        BOOTSTRAP_ADMIN_EMAIL: 'admin@erp-demo.local',
      }),
    ).toMatchObject({ adminEmail: 'admin@erp-demo.local' });
  });

  it.each([
    ['missing variables', {}],
    ['an invalid email', { ...validEnvironment, BOOTSTRAP_ADMIN_EMAIL: 'nope' }],
    ['an invalid slug', { ...validEnvironment, BOOTSTRAP_TENANT_SLUG: 'Acme Health!' }],
    ['a short password', { ...validEnvironment, BOOTSTRAP_ADMIN_PASSWORD: 'too-short' }],
  ])('rejects %s', (_description, environment) => {
    expect(() => validateBootstrapEnvironment(environment)).toThrow(
      'Invalid bootstrap configuration',
    );
  });
});
