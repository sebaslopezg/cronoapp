import { getPool } from '../config/database.js';
import {
  MAX_SUB_EVENT_DEPTH,
  buildSubEventTree,
  mapEventRow,
} from '../services/subEventTree.js';
import { idParamSchema, uuidPattern } from '../schemas/common.js';

const uuidRegex = new RegExp(uuidPattern);

function sanitizeAssignees(assignees) {
  if (!Array.isArray(assignees)) return [];
  return assignees.map((item) => String(item).trim()).filter(Boolean);
}

export async function eventRoutes(app) {
  app.get(
    '/api/events',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            calendarIds: { type: 'string', maxLength: 1000 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { from, to, calendarIds } = request.query;

      const conditions = [];
      const values = [];

      if (from) {
        values.push(from);
        conditions.push(`e.end_at >= $${values.length}`);
      }
      if (to) {
        values.push(to);
        conditions.push(`e.start_at <= $${values.length}`);
      }
      if (calendarIds) {
        const parsedIds = calendarIds
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean);

        if (parsedIds.some((id) => !uuidRegex.test(id))) {
          return reply.code(400).send({ error: 'Invalid calendarIds parameter' });
        }

        if (parsedIds.length > 0) {
          values.push(parsedIds);
          conditions.push(`e.calendar_id = ANY($${values.length}::uuid[])`);
        }
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const { rows } = await pool.query(
        `SELECT
           e.*,
           c.name AS calendar_name,
           c.color AS calendar_color,
           COUNT(se.id)::int AS sub_event_count
         FROM events e
         JOIN calendars c ON c.id = e.calendar_id
         LEFT JOIN sub_events se ON se.event_id = e.id
         ${whereClause}
         GROUP BY e.id, c.name, c.color
         ORDER BY e.start_at ASC, e.title ASC`,
        values,
      );

      return { events: rows.map(mapEventRow) };
    },
  );

  app.get(
    '/api/events/:id',
    {
      schema: {
        params: idParamSchema,
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;

      const eventResult = await pool.query(
        `SELECT e.*, c.name AS calendar_name, c.color AS calendar_color
         FROM events e
         JOIN calendars c ON c.id = e.calendar_id
         WHERE e.id = $1`,
        [id],
      );

      if (eventResult.rows.length === 0) {
        return reply.code(404).send({ error: 'Event not found' });
      }

      const subEventsResult = await pool.query(
        `WITH RECURSIVE sub_tree AS (
           SELECT se.*, 1 AS depth
           FROM sub_events se
           WHERE se.event_id = $1 AND se.parent_sub_event_id IS NULL
           UNION ALL
           SELECT child.*, st.depth + 1 AS depth
           FROM sub_events child
           JOIN sub_tree st ON child.parent_sub_event_id = st.id
           WHERE st.depth < $2
         )
         SELECT * FROM sub_tree
         ORDER BY depth ASC, sort_order ASC, scheduled_time ASC NULLS LAST, created_at ASC
         LIMIT 1000`,
        [id, MAX_SUB_EVENT_DEPTH],
      );

      const event = mapEventRow(eventResult.rows[0]);
      event.subEvents = buildSubEventTree(subEventsResult.rows);
      event.subEventCount = subEventsResult.rows.length;

      return { event };
    },
  );

  app.post(
    '/api/events',
    {
      schema: {
        body: {
          type: 'object',
          required: ['calendarId', 'title', 'startAt', 'endAt'],
          properties: {
            calendarId: { type: 'string', pattern: uuidPattern },
            title: { type: 'string', minLength: 1, maxLength: 160 },
            description: { type: ['string', 'null'], maxLength: 2000 },
            location: { type: ['string', 'null'], maxLength: 160 },
            assignees: {
              type: 'array',
              maxItems: 30,
              items: { type: 'string', minLength: 1, maxLength: 100 },
            },
            isAllDay: { type: 'boolean' },
            startAt: { type: 'string', format: 'date-time' },
            endAt: { type: 'string', format: 'date-time' },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const {
        calendarId,
        title,
        description = null,
        location = null,
        assignees = [],
        isAllDay = false,
        startAt,
        endAt,
      } = request.body;

      if (new Date(endAt) < new Date(startAt)) {
        return reply.code(400).send({ error: 'endAt must be greater than or equal to startAt' });
      }

      const calendarCheck = await pool.query('SELECT id FROM calendars WHERE id = $1', [
        calendarId,
      ]);
      if (calendarCheck.rows.length === 0) {
        return reply.code(404).send({ error: 'Calendar not found' });
      }

      const { rows } = await pool.query(
        `INSERT INTO events (
           calendar_id, title, description, location, assignees, is_all_day, start_at, end_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          calendarId,
          title.trim(),
          description,
          location,
          sanitizeAssignees(assignees),
          isAllDay,
          startAt,
          endAt,
        ],
      );

      return reply.code(201).send({ event: mapEventRow(rows[0]) });
    },
  );

  app.patch(
    '/api/events/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            calendarId: { type: 'string', pattern: uuidPattern },
            title: { type: 'string', minLength: 1, maxLength: 160 },
            description: { type: ['string', 'null'], maxLength: 2000 },
            location: { type: ['string', 'null'], maxLength: 160 },
            assignees: {
              type: 'array',
              maxItems: 30,
              items: { type: 'string', minLength: 1, maxLength: 100 },
            },
            isAllDay: { type: 'boolean' },
            startAt: { type: 'string', format: 'date-time' },
            endAt: { type: 'string', format: 'date-time' },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;

      const existing = await pool.query('SELECT * FROM events WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return reply.code(404).send({ error: 'Event not found' });
      }

      const current = existing.rows[0];
      const nextStartAt = request.body.startAt ?? current.start_at;
      const nextEndAt = request.body.endAt ?? current.end_at;
      if (new Date(nextEndAt) < new Date(nextStartAt)) {
        return reply.code(400).send({ error: 'endAt must be greater than or equal to startAt' });
      }

      const fields = [];
      const values = [];
      const pushField = (column, value) => {
        values.push(value);
        fields.push(`${column} = $${values.length}`);
      };

      if (request.body.calendarId !== undefined) pushField('calendar_id', request.body.calendarId);
      if (request.body.title !== undefined) pushField('title', request.body.title.trim());
      if (request.body.description !== undefined) pushField('description', request.body.description);
      if (request.body.location !== undefined) pushField('location', request.body.location);
      if (request.body.assignees !== undefined) {
        pushField('assignees', sanitizeAssignees(request.body.assignees));
      }
      if (request.body.isAllDay !== undefined) pushField('is_all_day', request.body.isAllDay);
      if (request.body.startAt !== undefined) pushField('start_at', request.body.startAt);
      if (request.body.endAt !== undefined) pushField('end_at', request.body.endAt);

      values.push(id);
      const { rows } = await pool.query(
        `UPDATE events SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *`,
        values,
      );

      return { event: mapEventRow(rows[0]) };
    },
  );

  app.delete(
    '/api/events/:id',
    {
      schema: {
        params: idParamSchema,
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;

      const { rows } = await pool.query('DELETE FROM events WHERE id = $1 RETURNING id', [id]);
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Event not found' });
      }

      return { deleted: true, id };
    },
  );
}
