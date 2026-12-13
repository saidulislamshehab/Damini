import { createRealtimeClient, type RealtimeClient } from '@neon/realtime/client';
import { NEON_REALTIME_URL, isNeonRealtimeEnabled } from './neonConfig';

let _client: RealtimeClient | null = null;

export function getRealtimeClient(): RealtimeClient | null {
  if (!isNeonRealtimeEnabled || !NEON_REALTIME_URL) {
    return null;
  }
  if (!_client) {
    _client = createRealtimeClient({ url: NEON_REALTIME_URL });
  }
  return _client;
}
