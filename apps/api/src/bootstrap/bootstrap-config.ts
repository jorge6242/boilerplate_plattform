import Joi from 'joi';

export interface BootstrapConfig {
  tenantSlug: string;
  tenantName: string;
  adminEmail: string;
  adminPassword: string;
}

interface BootstrapEnvironment {
  BOOTSTRAP_TENANT_SLUG: string;
  BOOTSTRAP_TENANT_NAME: string;
  BOOTSTRAP_ADMIN_EMAIL: string;
  BOOTSTRAP_ADMIN_PASSWORD: string;
}

const bootstrapEnvironmentSchema = Joi.object<BootstrapEnvironment>({
  BOOTSTRAP_TENANT_SLUG: Joi.string()
    .trim()
    .min(2)
    .max(63)
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .required(),
  BOOTSTRAP_TENANT_NAME: Joi.string().trim().min(2).max(120).required(),
  BOOTSTRAP_ADMIN_EMAIL: Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: { allow: false } })
    .required(),
  BOOTSTRAP_ADMIN_PASSWORD: Joi.string().min(12).required(),
}).unknown(true);

export function validateBootstrapEnvironment(
  environment: NodeJS.ProcessEnv | Record<string, string>,
): BootstrapConfig {
  const validation = bootstrapEnvironmentSchema.validate(environment, {
    abortEarly: false,
  }) as { error?: Joi.ValidationError; value: BootstrapEnvironment };
  const error = validation.error;

  if (error) {
    const fields = error.details.map((detail) => detail.path.join('.')).join(', ');
    throw new Error(`Invalid bootstrap configuration: ${fields}`);
  }

  return {
    tenantSlug: validation.value.BOOTSTRAP_TENANT_SLUG,
    tenantName: validation.value.BOOTSTRAP_TENANT_NAME,
    adminEmail: validation.value.BOOTSTRAP_ADMIN_EMAIL,
    adminPassword: validation.value.BOOTSTRAP_ADMIN_PASSWORD,
  };
}
