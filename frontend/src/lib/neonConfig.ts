const RAW_NEON_AUTH_URL = (import.meta.env.VITE_NEON_AUTH_URL || '').trim();

export const NEON_AUTH_URL = RAW_NEON_AUTH_URL;
export const NEON_REALTIME_URL = (import.meta.env.VITE_NEON_REALTIME_URL || '').trim();
export const NEON_FUNCTION_URL = (import.meta.env.VITE_NEON_FUNCTION_URL || '').trim().replace(/\/$/, '');
const DEFAULT_FASTAPI_URL = import.meta.env.PROD
  ? 'https://damini.onrender.com'
  : 'http://127.0.0.1:8000';

const RAW_FASTAPI_URL = (import.meta.env.VITE_FASTAPI_URL || DEFAULT_FASTAPI_URL)
  .trim()
  .replace(/\/$/, '');

const isHostedOrigin =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1' &&
  window.location.hostname !== '::1';

export const FASTAPI_URL =
  isHostedOrigin && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(RAW_FASTAPI_URL)
    ? 'https://damini.onrender.com'
    : RAW_FASTAPI_URL;

const isTestEnv = import.meta.env.MODE === 'test';

export const isNeonAuthEnabled = Boolean(NEON_AUTH_URL) && !isTestEnv;
export const isNeonFunctionEnabled = Boolean(NEON_FUNCTION_URL) && !isTestEnv;
export const isNeonRealtimeEnabled = Boolean(NEON_REALTIME_URL && NEON_FUNCTION_URL) && !isTestEnv;
