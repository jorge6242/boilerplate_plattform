export const DEFAULT_APP_NAME = "Initial Platform";

export function resolveAppName(rawName: string | undefined): string {
  const trimmed = rawName?.trim();
  return trimmed ? trimmed : DEFAULT_APP_NAME;
}

export function getAppName(): string {
  return resolveAppName(process.env.NEXT_PUBLIC_APP_NAME);
}
