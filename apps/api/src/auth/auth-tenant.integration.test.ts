import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { PrismaService } from '../database/prisma.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ACCESS_TOKEN_COOKIE_NAME } from './access-token-cookie';

const PASSWORD = 'integration-password-123';
const ORIGIN = 'http://localhost:3000';

interface Fixture {
  tenantIds: string[];
  userIds: string[];
  emails: string[];
}

type JsonResponse = Record<string, unknown>;

describe('authentication and tenant isolation over HTTP', () => {
  let app!: INestApplication;
  let prisma!: PrismaService;
  let fixture!: Fixture;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'integration-test-secret-that-is-long-enough';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.WEB_ORIGIN = ORIGIN;

    const { AppModule } = await import('../app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    const config = app.get(ConfigService);
    app.use(cookieParser());
    app.use(helmet());
    app.enableCors({ origin: config.getOrThrow<string>('WEB_ORIGIN'), credentials: true });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    await app.listen(0, '127.0.0.1');

    prisma = app.get(PrismaService);
    fixture = await createFixture(prisma);
  }, 15_000);

  afterAll(async () => {
    if (prisma && fixture) await deleteFixture(prisma, fixture);
    if (app) await app.close();
  });

  it('signs in, sets an HttpOnly cookie, resolves me, and isolates users by tenant', async () => {
    const signIn = await request(app, '/auth/sign-in', {
      method: 'POST',
      body: { email: fixture.emails[0], password: PASSWORD },
    });
    expect(signIn.status).toBe(201);
    const cookie = readAccessTokenCookie(signIn.response);
    expect(cookie.httpOnly).toBe(true);

    const session = await request(app, '/auth/me', { cookie: cookie.value });
    expect(session.status).toBe(200);
    expect(session.body).toMatchObject({
      id: fixture.userIds[0],
      tenantId: fixture.tenantIds[0],
      email: fixture.emails[0],
    });

    const users = await request(app, '/users', { cookie: cookie.value });
    expect(users.status).toBe(200);
    const items = users.body.items as Array<Record<string, unknown>>;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: fixture.userIds[0],
      email: fixture.emails[0],
    });
    expect(items).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: fixture.userIds[1] })]),
    );
  }, 15_000);
});

async function createFixture(prisma: PrismaService): Promise<Fixture> {
  const suffix = randomUUID();
  const permissions = await prisma.permission.upsert({
    where: { resource_action: { resource: 'users', action: 'read' } },
    create: { resource: 'users', action: 'read' },
    update: {},
  });
  const tenants = await Promise.all(
    ['one', 'two'].map((name) =>
      prisma.tenant.create({ data: { slug: `http-${name}-${suffix}`, name } }),
    ),
  );
  const roles = await Promise.all(
    tenants.map((tenant, index) =>
      prisma.role.create({
        data: {
          tenantId: tenant.id,
          name: `Reader-${index}-${suffix}`,
          rolePermissions: { create: [{ permissionId: permissions.id }] },
        },
      }),
    ),
  );
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const users = await Promise.all(
    tenants.map((tenant, index) =>
      prisma.user.create({
        data: {
          tenantId: tenant.id,
          roleId: roles[index].id,
          email: `http-${index}-${suffix}@example.test`,
          passwordHash,
        },
      }),
    ),
  );

  return {
    tenantIds: tenants.map(({ id }) => id),
    userIds: users.map(({ id }) => id),
    emails: users.map(({ email }) => email),
  };
}

async function deleteFixture(
  prisma: PrismaService,
  fixture: Fixture | undefined,
): Promise<void> {
  if (!fixture) return;
  await prisma.rolePermission.deleteMany({ where: { role: { tenantId: { in: fixture.tenantIds } } } });
  await prisma.user.deleteMany({ where: { id: { in: fixture.userIds } } });
  await prisma.role.deleteMany({ where: { tenantId: { in: fixture.tenantIds } } });
  await prisma.tenant.deleteMany({ where: { id: { in: fixture.tenantIds } } });
}

async function request(
  app: INestApplication,
  path: string,
  options: { method?: string; body?: JsonResponse; cookie?: string } = {},
): Promise<{ status: number; body: JsonResponse; response: Response }> {
  const baseUrl = await app.getUrl();
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body && { 'content-type': 'application/json' }),
      ...(options.body && { origin: ORIGIN }),
      ...(options.cookie && { cookie: `${ACCESS_TOKEN_COOKIE_NAME}=${options.cookie}` }),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  return { status: response.status, body: (await response.json()) as JsonResponse, response };
}

function readAccessTokenCookie(response: Response): { value: string; httpOnly: boolean } {
  const header = response.headers.get('set-cookie') ?? '';
  const cookie = header.split(';', 1)[0];
  const [name, ...valueParts] = cookie.split('=');
  if (name !== ACCESS_TOKEN_COOKIE_NAME || valueParts.length === 0) {
    throw new Error('The sign-in response did not set the access token cookie');
  }

  return { value: valueParts.join('='), httpOnly: /(?:^|;)\s*httponly(?:;|$)/i.test(header) };
}
