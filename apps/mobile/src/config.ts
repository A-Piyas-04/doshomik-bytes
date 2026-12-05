import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Where the API lives. Never hardcode a host in a screen: this is the only
 * place a host is resolved, so dev, preview and the VPS differ by config only.
 *
 * Resolution order:
 *   1. `EXPO_PUBLIC_API_URL` (inlined at bundle time, see .env) — always wins.
 *      Set it for preview/production builds, or to point dev at a remote API.
 *   2. In dev: the machine Metro is served from. The device already reached
 *      the bundler over the current network, so that host is reachable; this
 *      is why changing wifi needs no edit. Port comes from
 *      `EXPO_PUBLIC_API_PORT` (default 3000).
 *   3. Platform fallback: 10.0.2.2 on Android (the emulator's host machine),
 *      localhost everywhere else.
 */
const API_PORT = process.env.EXPO_PUBLIC_API_PORT ?? '3000';

const platformFallback =
  Platform.OS === 'android' ? `http://10.0.2.2:${API_PORT}` : `http://localhost:${API_PORT}`;

/** Host Metro (or, on web, the page itself) is served from, when known. */
function devHost(): string | undefined {
  if (Platform.OS === 'web') {
    return typeof window === 'undefined' ? undefined : window.location.hostname;
  }
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    // Bare dev clients expose it here.
    (Constants.manifest2?.extra?.expoGo?.debuggerHost as string | undefined);
  const host = hostUri?.split('/')[0]?.split(':')[0]?.trim();
  return host && host.length > 0 ? host : undefined;
}

function resolveApiUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (explicit) return explicit;

  if (__DEV__) {
    const host = devHost();
    // Metro reached over adb reverse / a simulator reports loopback, which on
    // an Android emulator means the emulator itself, not this machine.
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:${API_PORT}`;
    }
  }

  return platformFallback;
}

export const API_URL = resolveApiUrl().replace(/\/$/, '');
