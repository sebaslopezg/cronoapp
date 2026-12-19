import { getPool } from '../config/database.js';
import { mapCalendarRow, slugify } from '../services/subEventTree.js';
import { hexColorPattern, idParamSchema } from '../schemas/common.js';

export async function calendarRoutes(app) {
  app.get(
    '/api/calendars',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            includeInactive: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const pool = getPool();
      const includeInactive = request.query.includeInactive === true;

      const { rows } = await pool.query(
        includeInactive
          ? 'SELECT * FROM calendars ORDER BY sort_order ASC, name ASC'
          : 'SELECT * FROM calendars WHERE is_active = TRUE ORDER BY sort_order ASC, name ASC',
      );

      return { calendars: rows.map(mapCalendarRow) };
    },
  );

  app.post(
    '/api/calendars',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 80 },
            color: { type: 'string', pattern: hexColorPattern },
            description: { type: ['string', 'null'], maxLength: 500 },
            sortOrder: { type: 'integer', minimum: 0, maximum: 1000 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { name, color = '#2563EB', description = null, sortOrder } = request.body;
      const trimmedName = name.trim();
      const baseSlug = slugify(trimmedName);

      // Ensure unique slug if a calendar with similar name exists
      const existingSlugs = await pool.query(
        'SELECT slug FROM calendars WHERE slug = $1 OR slug LIKE $2',
        [baseSlug, `${baseSlug}-%`],
      );
      const used = new Set(existingSlugs.rows.map((r) => r.slug));
      let slug = baseSlug;
      let suffix = 2;
      while (used.has(slug)) {
        slug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }

      let resolvedSortOrder = sortOrder;
      if (resolvedSortOrder === undefined) {
        const maxOrder = await pool.query(
          'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order FROM calendars',
        );
        resolvedSortOrder = Number(maxOrder.rows[0].next_order);
      }

      const { rows } = await pool.query(
        `INSERT INTO calendars (name, slug, color, description, sort_order)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [trimmedName, slug, color, description, resolvedSortOrder],
      );

      return reply.code(201).send({ calendar: mapCalendarRow(rows[0]) });
    },
  );

  app.patch(
    '/api/calendars/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 80 },
            color: { type: 'string', pattern: hexColorPattern },
            description: { type: ['string', 'null'], maxLength: 500 },
            sortOrder: { type: 'integer', minimum: 0, maximum: 1000 },
            isActive: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;
      const fields = [];
      const values = [];

      const pushField = (column, value) => {
        values.push(value);
        fields.push(`${column} = $${values.length}`);
      };

      if (request.body.name !== undefined) pushField('name', request.body.name.trim());
      if (request.body.color !== undefined) pushField('color', request.body.color);
      if (request.body.description !== undefined) pushField('description', request.body.description);
      if (request.body.sortOrder !== undefined) pushField('sort_order', request.body.sortOrder);
      if (request.body.isActive !== undefined) pushField('is_active', request.body.isActive);

      values.push(id);
      const { rows } = await pool.query(
        `UPDATE calendars SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *`,
        values,
      );

      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Calendar not found' });
      }

      return { calendar: mapCalendarRow(rows[0]) };
    },
  );

  app.delete(
    '/api/calendars/:id',
    {
      schema: {
        params: idParamSchema,
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;

      const eventCount = await pool.query(
        'SELECT COUNT(*)::int AS count FROM events WHERE calendar_id = $1',
        [id],
      );

      if (eventCount.rows[0].count > 0) {
        const { rows } = await pool.query(
          'UPDATE calendars SET is_active = FALSE WHERE id = $1 RETURNING id',
          [id],
        );
        if (rows.length === 0) {
          return reply.code(404).send({ error: 'Calendar not found' });
        }
        return { deleted: true, id, mode: 'archived' };
      }

      const { rows } = await pool.query('DELETE FROM calendars WHERE id = $1 RETURNING id', [id]);
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Calendar not found' });
      }

      return { deleted: true, id, mode: 'deleted' };
    },
  );
}
