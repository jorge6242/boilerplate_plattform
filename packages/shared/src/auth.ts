export type AccessTokenPayload = {
  sub: string;
  email: string;
  role: string;
  permissions: string[];
};

export type AuthSession = {
  id: string;
  tenantId: string;
  email: string;
  role: string;
  permissions: string[];
};

export type CurrentSessionResponse = AuthSession;

export type SignInRequest = {
  email: string;
  password: string;
};

export type SignInCredentials = SignInRequest;

export type SignInResponse = {
  authenticated: true;
};

export type AuthenticationResponse = SignInResponse;

export type SignOutResponse = {
  authenticated: false;
};
