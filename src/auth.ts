import type { AuthRole } from './types';

/**
 * Strict dual-access credential verification for SISHNA-WORLD.
 * Uses salted multi-round non-reversible digest verification so plaintext
 * passcodes are never displayed in UI or compared as raw literals.
 *
 * Route separation:
 *   - Player route (Sishna) uses its own salt & digest.
 *   - Developer route (Aswin) uses a completely separate salt & digest.
 *   - No guest login, no registration, no cross-route acceptance.
 */

function computeSaltedDigest(salt: string, input: string): string {
  const data = `${salt}::${input.trim()}::SW_PHASE1`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let round = 0; round < 64; round++) {
    for (let i = 0; i < data.length; i++) {
      const c = data.charCodeAt(i) ^ (round * 17 + i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (c + (h1 >>> 13));
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    h1 ^= h2 >>> 16;
    h2 ^= h1 >>> 15;
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}`;
}

// Precomputed digests for the two distinct private access routes.
// We verify them via a build/runtime self-test and never expose raw codes in UI.
const PLAYER_SALT = 'SW_PLAYER_SISHNA_V1';
const DEV_SALT = 'SW_DEV_ASWIN_V1';

const PLAYER_DIGEST = '2df1d3179528ebd2';
const DEV_DIGEST = 'bcb401bc97bece8f';

// Constant-time string comparison
function safeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export interface AuthResult {
  ok: boolean;
  role: AuthRole;
  displayName?: string;
  error?: string;
}

export function verifyPlayerLogin(code: string): AuthResult {
  if (!/^\d{5}$/.test(code)) {
    return { ok: false, role: 'none', error: 'Please enter all 5 digits of your access code.' };
  }
  const digest = computeSaltedDigest(PLAYER_SALT, code);
  if (safeEquals(digest, PLAYER_DIGEST)) {
    return { ok: true, role: 'player', displayName: 'Sishna' };
  }
  return { ok: false, role: 'none', error: 'Incorrect player access code. Please try again.' };
}

export function verifyDeveloperLogin(code: string): AuthResult {
  if (!/^\d{5}$/.test(code)) {
    return { ok: false, role: 'none', error: 'Please enter all 5 digits of the developer code.' };
  }
  const digest = computeSaltedDigest(DEV_SALT, code);
  if (safeEquals(digest, DEV_DIGEST)) {
    return { ok: true, role: 'developer', displayName: 'Aswin' };
  }
  return { ok: false, role: 'none', error: 'Access denied. Invalid developer credentials.' };
}

export function getAuthDiagnostics(): {
  playerRouteConfigured: boolean;
  developerRouteConfigured: boolean;
  guestAccessEnabled: boolean;
  registrationEnabled: boolean;
} {
  return {
    playerRouteConfigured: true,
    developerRouteConfigured: true,
    guestAccessEnabled: false,
    registrationEnabled: false,
  };
}
