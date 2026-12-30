import Fastify from 'fastify';
import { enforceRbac } from './plugins/auth.js';
import { authRoutes } from './routes/auth.routes.js';
import { calendarRoutes } from './routes/calendars.routes.js';
import { eventRoutes } from './routes/events.routes.js';
import { locationsRoutes } from './routes/locations.routes.js';
import { peopleRoutes } from './routes/people.routes.js';
import { personGroupRoutes } from './routes/personGroups.routes.js';
import { personRoleRoutes } from './routes/personRoles.routes.js';
import { subEventRoutes } from './routes/subEvents.routes.js';
import { templatesRoutes } from './routes/templates.routes.js';
import { usersRoutes } from './routes/users.routes.js';

export function buildApp(options = {}) {
  const app = Fastify({
    logger: options.logger ?? false,
  });

  // Security headers and optional local CORS without extra dependencies
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');

    const allowedOrigin = process.env.CORS_ORIGIN;
    if (allowedOrigin && request.headers.origin === allowedOrigin) {
      reply.header('Vary', 'Origin');
      reply.header('Access-Control-Allow-Origin', allowedOrigin);
      reply.header('Access-Control-Allow-Credentials', 'true');
      reply.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      reply.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }

    return payload;
  });

  // Enforce RBAC permissions on protected routes
  app.addHook('preHandler', async (request, reply) => {
    return enforceRbac(request, reply);
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error.validation) {
      return reply.code(400).send({
        error: 'Validation failed',
        details: error.validation.map((item) => item.message),
      });
    }

    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: error.message });
    }

    app.log.error(error);
    return reply.code(500).send({ error: 'Internal server error' });
  });

  app.options('*', async (_request, reply) => {
    return reply.code(204).send();
  });

  app.get('/api/health', async () => {
    return {
      status: 'ok',
      service: 'cronoapp-api',
      timestamp: new Date().toISOString(),
    };
  });

  app.register(authRoutes);
  app.register(calendarRoutes);
  app.register(eventRoutes);
  app.register(subEventRoutes);
  app.register(peopleRoutes);
  app.register(personGroupRoutes);
  app.register(personRoleRoutes);
  app.register(usersRoutes);
  app.register(locationsRoutes);
  app.register(templatesRoutes);

  return app;
}
