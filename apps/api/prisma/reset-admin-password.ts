import { PrismaClient } from '@prisma/client';
import { BootstrapService } from '../src/bootstrap/bootstrap.service';
import { validateBootstrapEnvironment } from '../src/bootstrap/bootstrap-config';

async function main(): Promise<void> {
  const config = validateBootstrapEnvironment(process.env);
  const prisma = new PrismaClient();

  try {
    await new BootstrapService(prisma).resetAdminPassword(config);
    console.info('Bootstrap admin password reset successfully');
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`Admin password reset failed: ${message}`);
  process.exitCode = 1;
});
