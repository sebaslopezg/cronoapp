import { getPool } from '../config/database.js';
import { idParamSchema } from '../schemas/common.js';

export async function locationsRoutes(app) {
  app.get('/api/locations', async () => {
    const pool = getPool();
    const { rows } = await pool.query('SELECT id, name, created_at FROM locations ORDER BY name ASC');
    return {
      locations: rows.map((row) => ({
        id: row.id,
        name: row.name,
        createdAt: row.created_at,
      })),
    };
  });

  app.post(
    '/api/locations',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 160 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const name = request.body.name.trim();
      if (!name) {
        return reply.code(400).send({ error: 'Location name is required' });
      }

      const { rows } = await pool.query(
        `INSERT INTO locations (name)
         VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, name, created_at`,
        [name],
      );

      return reply.code(201).send({
        location: {
          id: rows[0].id,
          name: rows[0].name,
          createdAt: rows[0].created_at,
        },
      });
    },
  );

  app.delete(
    '/api/locations/:id',
    {
      schema: { params: idParamSchema },
    },
    async (request, reply) => {
      const pool = getPool();
      const { rows } = await pool.query('DELETE FROM locations WHERE id = $1 RETURNING id', [
        request.params.id,
      ]);
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Location not found' });
      }
      return { deleted: true, id: request.params.id };
    },
  );
}
