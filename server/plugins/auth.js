import crypto from 'node:crypto';

const COOKIE_NAME = 'cronoapp_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSigningSecret() {
  return process.env.AUTH_SECRET || '';
}

export function isAuthRequired() {
  if (process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)) return true;
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function isAuthConfigured() {
  const passwordOk = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 12);
  const secretOk = Boolean(process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16);
  return passwordOk && secretOk;
}

function signPayload(payloadBase64) {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadBase64)
    .digest('base64url');
}

export function createSessionToken() {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payloadBase64 = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString('base64url');
  const signature = signPayload(payloadBase64);
  return `${payloadBase64}.${signature}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !getSigningSecret()) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [payloadBase64, providedSig] = parts;
  const expectedSig = signPayload(payloadBase64);

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    return (
      payload.role === 'admin' &&
      typeof payload.exp === 'number' &&
      payload.exp > Date.now() / 1000
    );
  } catch {
    return false;
  }
}

export function verifyPassword(candidate) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof candidate !== 'string') return false;

  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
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

export function isRequestAuthenticated(request) {
  const token = parseCookie(request.headers.cookie);
  return verifySessionToken(token);
}

export function buildSessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  const isSecure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const secure = isSecure ? '; Secure' : '';
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export async function requireAdmin(request, reply) {
  if (!isAuthRequired()) return;

  if (!isAuthConfigured()) {
    return reply.code(503).send({ error: 'Admin authentication is not configured' });
  }

  if (!isRequestAuthenticated(request)) {
    return reply.code(401).send({ error: 'Authentication required' });
  }
}
