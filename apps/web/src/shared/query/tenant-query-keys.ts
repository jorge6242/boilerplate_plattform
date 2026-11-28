export const tenantQueryKeys = {
  all: ["tenant"] as const,
  scope: (tenantId: string | undefined) => ["tenant", tenantId] as const,
};

