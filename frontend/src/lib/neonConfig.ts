export const NEON_AUTH_URL = (import.meta.env.VITE_NEON_AUTH_URL || '').trim();
export const NEON_REALTIME_URL = (import.meta.env.VITE_NEON_REALTIME_URL || '').trim();
export const NEON_FUNCTION_URL = (import.meta.env.VITE_NEON_FUNCTION_URL || '').trim().replace(/\/$/, '');
export const FASTAPI_URL = (import.meta.env.VITE_FASTAPI_URL || 'http://127.0.0.1:8000').trim().replace(/\/$/, '');

const isTestEnv = import.meta.env.MODE === 'test';

export const isNeonAuthEnabled = Boolean(NEON_AUTH_URL) && !isTestEnv;
export const isNeonFunctionEnabled = Boolean(NEON_FUNCTION_URL) && !isTestEnv;
export const isNeonRealtimeEnabled = Boolean(NEON_REALTIME_URL && NEON_FUNCTION_URL) && !isTestEnv;
