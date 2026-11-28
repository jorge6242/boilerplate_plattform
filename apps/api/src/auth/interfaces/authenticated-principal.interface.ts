export interface AuthenticatedPrincipal {
  id: string;
  sub: string;
  tenantId: string;
  email: string;
  role: string;
  permissions: string[];
}
