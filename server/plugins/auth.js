import crypto from 'node:crypto';
import { getPool } from '../config/database.js';

const COOKIE_NAME = 'cronoapp_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const ALL_PERMISSIONS = [
  'calendars:read',
  'calendars:write',
  'calendars:delete',
  'events:read',
  'events:write',
  'events:delete',
  'sub_events:write',
  'sub_events:delete',
  'people:read',
  'people:write',
  'people:delete',
  'users:manage',
];

function getSigningSecret() {
  return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || '';
}

export function getAdminUsername() {
  return (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
}

export function isAuthRequired() {
  if (process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)) return true;
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function isEnvAdminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 6);
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordHash(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyEnvAdminPassword(candidate) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof candidate !== 'string') return false;
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payloadBase64) {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadBase64)
    .digest('base64url');
}

export function createSessionToken({ userId, username, roleSlug }) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payloadBase64 = Buffer.from(
    JSON.stringify({ userId, username, roleSlug, exp }),
  ).toString('base64url');
  const signature = signPayload(payloadBase64);
  return `${payloadBase64}.${signature}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !getSigningSecret()) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadBase64, providedSig] = parts;
  const expectedSig = signPayload(payloadBase64);

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now() / 1000) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookie(cookieHeader, name = COOKIE_NAME) {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function buildSessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  const isSecure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const secure = isSecure ? '; Secure' : '';
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export async function resolveRequestUser(request) {
  if (request.authUser !== undefined) return request.authUser;

  const token = parseCookie(request.headers.cookie);
  const payload = verifySessionToken(token);
  if (!payload) {
    request.authUser = null;
    return null;
  }

  if (payload.userId === 'env-admin') {
    request.authUser = {
      id: 'env-admin',
      username: getAdminUsername(),
      roleName: 'Administrador',
      roleSlug: 'admin',
      permissions: ALL_PERMISSIONS,
    };
    return request.authUser;
  }

  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT u.id, u.username, u.is_active, r.name AS role_name, r.slug AS role_slug, r.permissions
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1`,
    [payload.userId],
  );

  if (rows.length === 0 || !rows[0].is_active) {
    request.authUser = null;
    return null;
  }

  request.authUser = {
    id: rows[0].id,
    username: rows[0].username,
    roleName: rows[0].role_name,
    roleSlug: rows[0].role_slug,
    permissions: Array.isArray(rows[0].permissions) ? rows[0].permissions : [],
  };
  return request.authUser;
}

export function getRequiredPermission(method, url) {
  const path = url.split('?')[0];

  if (path.startsWith('/api/auth/') || path === '/api/health') return null;

  if (path.startsWith('/api/users') || path.startsWith('/api/roles')) {
    return 'users:manage';
  }

  if (path.match(/^\/api\/people\/[^/]+\/convert-to-user$/)) {
    return 'users:manage';
  }

  if (path.startsWith('/api/person-groups') || path.startsWith('/api/person-roles')) {
    if (method === 'GET') return 'people:read';
    if (method === 'DELETE') return 'people:delete';
    return 'people:write';
  }

  if (path.startsWith('/api/people')) {
    if (method === 'GET') return 'people:read';
    if (method === 'DELETE') return 'people:delete';
    return 'people:write';
  }

  if (path.startsWith('/api/calendars')) {
    if (method === 'GET') return null;
    if (method === 'DELETE') return 'calendars:delete';
    return 'calendars:write';
  }

  if (path.startsWith('/api/sub-events') || path.includes('/sub-events')) {
    if (method === 'DELETE') return 'sub_events:delete';
    return 'sub_events:write';
  }

  if (path.startsWith('/api/events') || path.startsWith('/api/templates') || path.startsWith('/api/locations')) {
    if (method === 'GET') return null;
    if (method === 'DELETE') return 'events:delete';
    return 'events:write';
  }

  return null;
}

export async function enforceRbac(request, reply) {
  const permission = getRequiredPermission(request.method, request.url);
  if (!permission) return;

  if (!isAuthRequired()) {
    return;
  }

  const user = await resolveRequestUser(request);
  if (!user) {
    return reply.code(401).send({ error: 'Authentication required' });
  }

  if (!user.permissions.includes(permission)) {
    return reply.code(403).send({ error: 'Insufficient permissions' });
  }
}
