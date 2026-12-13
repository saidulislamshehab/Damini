import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react';
import { NEON_AUTH_URL, isNeonAuthEnabled } from './neonConfig';

export const authClient =
  isNeonAuthEnabled && NEON_AUTH_URL
    ? createAuthClient(NEON_AUTH_URL, {
        adapter: BetterAuthReactAdapter(),
      })
    : null;

export async function getAuthBearerToken(): Promise<string | null> {
  if (!authClient) return null;
  try {
    const clientWithToken = authClient as unknown as {
      getToken?: () => Promise<{ data?: { token?: string } | null }>;
      token?: () => Promise<{ data?: { token?: string } | null }>;
    };
    if (typeof clientWithToken.getToken === 'function') {
      const res = await clientWithToken.getToken();
      if (res?.data?.token) return res.data.token;
    }
    if (typeof clientWithToken.token === 'function') {
      const res = await clientWithToken.token();
      if (res?.data?.token) return res.data.token;
    }
    const session = await authClient.getSession();
    const sessionToken = session?.data?.session?.token;
    if (typeof sessionToken === 'string' && sessionToken.split('.').length === 3) {
      return sessionToken;
    }
    if (NEON_AUTH_URL) {
      const resp = await fetch(`${NEON_AUTH_URL}/token`, {
        method: 'GET',
        credentials: 'include',
      });
      if (resp.ok) {
        const json = (await resp.json().catch(() => null)) as { token?: string; data?: { token?: string } } | null;
        const directToken = json?.token || json?.data?.token;
        if (typeof directToken === 'string' && directToken.split('.').length === 3) {
          return directToken;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function requestPasswordResetEmail(email: string, redirectTo: string) {
  if (!authClient) {
    return { error: { message: 'Neon Auth is not enabled in offline mode.' } };
  }
  const clientAny = authClient as unknown as {
    requestPasswordReset?: (opts: { email: string; redirectTo: string }) => Promise<{ error?: { message?: string } | null }>;
    forgetPassword?: (opts: { email: string; redirectTo: string }) => Promise<{ error?: { message?: string } | null }>;
  };
  if (typeof clientAny.requestPasswordReset === 'function') {
    return clientAny.requestPasswordReset({ email, redirectTo });
  }
  if (typeof clientAny.forgetPassword === 'function') {
    return clientAny.forgetPassword({ email, redirectTo });
  }
  return { error: { message: 'Password reset method not available on Neon Auth client.' } };
}

export async function resetPasswordWithToken(newPassword: string, token: string) {
  if (!authClient) {
    return { error: { message: 'Neon Auth is not enabled in offline mode.' } };
  }
  const clientAny = authClient as unknown as {
    resetPassword?: (opts: { newPassword: string; token: string }) => Promise<{ error?: { message?: string } | null }>;
  };
  if (typeof clientAny.resetPassword === 'function') {
    return clientAny.resetPassword({ newPassword, token });
  }
  return { error: { message: 'resetPassword is not available on Neon Auth client.' } };
}
