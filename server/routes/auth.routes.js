import {
  buildSessionCookie,
  createSessionToken,
  isAuthConfigured,
  isAuthRequired,
  isRequestAuthenticated,
  verifyPassword,
} from '../plugins/auth.js';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;
const loginAttempts = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const recent = (loginAttempts.get(ip) || []).filter((ts) => now - ts < LOGIN_WINDOW_MS);
  if (recent.length >= MAX_LOGIN_ATTEMPTS) {
    loginAttempts.set(ip, recent);
    return true;
  }
  recent.push(now);
  loginAttempts.set(ip, recent);
  return false;
}

export async function authRoutes(app) {
  app.get('/api/auth/session', async (request) => {
    const authRequired = isAuthRequired();
    return {
      authRequired,
      isAuthenticated: authRequired ? isRequestAuthenticated(request) : true,
    };
  });

  app.post(
    '/api/auth/login',
    {
      schema: {
        body: {
          type: 'object',
          required: ['password'],
          properties: {
            password: { type: 'string', minLength: 1, maxLength: 200 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      if (!isAuthConfigured()) {
        return reply.code(503).send({ error: 'Admin authentication is not configured' });
      }

      if (isRateLimited(request.ip || 'unknown')) {
        return reply.code(429).send({ error: 'Too many login attempts. Please try again later.' });
      }

      if (!verifyPassword(request.body.password)) {
        return reply.code(401).send({ error: 'Invalid credentials' });
      }

      const token = createSessionToken();
      reply.header('Set-Cookie', buildSessionCookie(token));
      return { isAuthenticated: true };
    },
  );

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.header('Set-Cookie', buildSessionCookie('', 0));
    return { isAuthenticated: false };
  });
}
