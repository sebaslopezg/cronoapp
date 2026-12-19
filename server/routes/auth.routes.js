import { getPool } from '../config/database.js';
import {
  ALL_PERMISSIONS,
  buildSessionCookie,
  createSessionToken,
  getAdminUsername,
  isAuthRequired,
  isEnvAdminConfigured,
  resolveRequestUser,
  verifyEnvAdminPassword,
  verifyPasswordHash,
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
    if (!authRequired) {
      return {
        authRequired: false,
        isAuthenticated: true,
        user: {
          id: 'local-dev',
          username: getAdminUsername(),
          roleName: 'Administrador',
          roleSlug: 'admin',
          permissions: ALL_PERMISSIONS,
        },
      };
    }

    const user = await resolveRequestUser(request);
    return {
      authRequired: true,
      isAuthenticated: Boolean(user),
      user,
    };
  });

  app.post(
    '/api/auth/login',
    {
      schema: {
        body: {
          type: 'object',
          required: ['username', 'password'],
          properties: {
            username: { type: 'string', minLength: 1, maxLength: 60 },
            password: { type: 'string', minLength: 1, maxLength: 200 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      if (isRateLimited(request.ip || 'unknown')) {
        return reply.code(429).send({ error: 'Too many login attempts. Please try again later.' });
      }

      const username = request.body.username.trim().toLowerCase();
      const { password } = request.body;

      // 1. Check environment-configured bootstrap admin account (default username: "admin")
      if (username === getAdminUsername() && isEnvAdminConfigured()) {
        if (verifyEnvAdminPassword(password)) {
          const user = {
            id: 'env-admin',
            username: getAdminUsername(),
            roleName: 'Administrador',
            roleSlug: 'admin',
            permissions: ALL_PERMISSIONS,
          };
          const token = createSessionToken({
            userId: user.id,
            username: user.username,
            roleSlug: user.roleSlug,
          });
          reply.header('Set-Cookie', buildSessionCookie(token));
          return { isAuthenticated: true, user };
        }
      }

      // 2. Check database users table
      const pool = getPool();
      const { rows } = await pool.query(
        `SELECT u.id, u.username, u.password_hash, u.is_active,
                r.name AS role_name, r.slug AS role_slug, r.permissions
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE LOWER(u.username) = $1`,
        [username],
      );

      if (rows.length > 0) {
        const row = rows[0];
        if (!row.is_active) {
          return reply.code(403).send({ error: 'User account is disabled' });
        }
        if (verifyPasswordHash(password, row.password_hash)) {
          const user = {
            id: row.id,
            username: row.username,
            roleName: row.role_name,
            roleSlug: row.role_slug,
            permissions: Array.isArray(row.permissions) ? row.permissions : [],
          };
          const token = createSessionToken({
            userId: user.id,
            username: user.username,
            roleSlug: user.roleSlug,
          });
          reply.header('Set-Cookie', buildSessionCookie(token));
          return { isAuthenticated: true, user };
        }
      }

      if (username === getAdminUsername() && !isEnvAdminConfigured() && rows.length === 0) {
        return reply.code(503).send({
          error: 'ADMIN_PASSWORD is not configured on the server (minimum 6 characters)',
        });
      }

      return reply.code(401).send({ error: 'Invalid credentials' });
    },
  );

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.header('Set-Cookie', buildSessionCookie('', 0));
    return { isAuthenticated: false, user: null };
  });
}
