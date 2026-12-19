import Fastify from 'fastify';

export function buildApp(options = {}) {
  const app = Fastify({
    logger: options.logger ?? false,
  });

  // Basic security headers and optional local CORS without extra dependencies
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');

    const allowedOrigin = process.env.CORS_ORIGIN;
    if (allowedOrigin && request.headers.origin === allowedOrigin) {
      reply.header('Access-Control-Allow-Origin', allowedOrigin);
      reply.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      reply.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }

    return payload;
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

  return app;
}
