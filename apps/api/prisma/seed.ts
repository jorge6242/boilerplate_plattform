import { PrismaClient } from '@prisma/client';
import { BootstrapService } from '../src/bootstrap/bootstrap.service';
import { validateBootstrapEnvironment } from '../src/bootstrap/bootstrap-config';

async function main(): Promise<void> {
  const config = validateBootstrapEnvironment(process.env);
  const prisma = new PrismaClient();

  try {
    const result = await new BootstrapService(prisma).run(config);
    console.info(
      `Bootstrap completed for tenant ${result.tenantSlug} and admin ${result.adminEmail}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`Bootstrap failed: ${message}`);
  process.exitCode = 1;
});
