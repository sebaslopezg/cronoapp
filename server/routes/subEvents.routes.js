import { getPool } from '../config/database.js';
import { MAX_SUB_EVENT_DEPTH, mapSubEventRow } from '../services/subEventTree.js';
import {
  eventIdParamSchema,
  idParamSchema,
  timePattern,
  uuidPattern,
} from '../schemas/common.js';

function sanitizeAssignees(assignees) {
  if (!Array.isArray(assignees)) return [];
  return assignees.map((item) => String(item).trim()).filter(Boolean);
}

async function getNodeDepth(pool, subEventId) {
  const { rows } = await pool.query(
    `WITH RECURSIVE ancestors AS (
       SELECT id, parent_sub_event_id, 1 AS depth
       FROM sub_events
       WHERE id = $1
       UNION ALL
       SELECT parent.id, parent.parent_sub_event_id, a.depth + 1
       FROM sub_events parent
       JOIN ancestors a ON parent.id = a.parent_sub_event_id
       WHERE a.depth < $2
     )
     SELECT MAX(depth)::int AS depth FROM ancestors`,
    [subEventId, MAX_SUB_EVENT_DEPTH + 1],
  );
  return rows[0]?.depth ?? 0;
}

async function isDescendant(pool, nodeId, candidateDescendantId) {
  const { rows } = await pool.query(
    `WITH RECURSIVE descendants AS (
       SELECT id, 1 AS depth
       FROM sub_events
       WHERE parent_sub_event_id = $1
       UNION ALL
       SELECT child.id, d.depth + 1
       FROM sub_events child
       JOIN descendants d ON child.parent_sub_event_id = d.id
       WHERE d.depth < $2
     )
     SELECT 1 FROM descendants WHERE id = $3 LIMIT 1`,
    [nodeId, MAX_SUB_EVENT_DEPTH + 1, candidateDescendantId],
  );
  return rows.length > 0;
}

export async function subEventRoutes(app) {
  app.post(
    '/api/events/:eventId/sub-events',
    {
      schema: {
        params: eventIdParamSchema,
        body: {
          type: 'object',
          required: ['title'],
          properties: {
            parentSubEventId: { type: ['string', 'null'], pattern: uuidPattern },
            title: { type: 'string', minLength: 1, maxLength: 160 },
            scheduledTime: { type: ['string', 'null'], pattern: timePattern },
            minuteOffset: { type: ['integer', 'null'], minimum: 0, maximum: 10080 },
            durationMinutes: { type: ['integer', 'null'], minimum: 1, maximum: 1440 },
            assignees: {
              type: 'array',
              maxItems: 30,
              items: { type: 'string', minLength: 1, maxLength: 100 },
            },
            comments: { type: ['string', 'null'], maxLength: 2000 },
            sortOrder: { type: 'integer', minimum: 0, maximum: 10000 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { eventId } = request.params;
      const {
        parentSubEventId = null,
        title,
        scheduledTime = null,
        minuteOffset = null,
        durationMinutes = null,
        assignees = [],
        comments = null,
        sortOrder,
      } = request.body;

      const eventCheck = await pool.query('SELECT id FROM events WHERE id = $1', [eventId]);
      if (eventCheck.rows.length === 0) {
        return reply.code(404).send({ error: 'Event not found' });
      }

      if (parentSubEventId) {
        const parentCheck = await pool.query(
          'SELECT id, event_id FROM sub_events WHERE id = $1',
          [parentSubEventId],
        );
        if (parentCheck.rows.length === 0) {
          return reply.code(404).send({ error: 'Parent sub-event not found' });
        }
        if (parentCheck.rows[0].event_id !== eventId) {
          return reply
            .code(400)
            .send({ error: 'Parent sub-event must belong to the same event' });
        }

        const parentDepth = await getNodeDepth(pool, parentSubEventId);
        if (parentDepth >= MAX_SUB_EVENT_DEPTH) {
          return reply
            .code(400)
            .send({ error: `Maximum sub-event nesting depth (${MAX_SUB_EVENT_DEPTH}) exceeded` });
        }
      }

      let resolvedSortOrder = sortOrder;
      if (resolvedSortOrder === undefined) {
        const maxOrder = await pool.query(
          `SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
           FROM sub_events
           WHERE event_id = $1 AND parent_sub_event_id IS NOT DISTINCT FROM $2`,
          [eventId, parentSubEventId],
        );
        resolvedSortOrder = Number(maxOrder.rows[0].next_order);
      }

      const { rows } = await pool.query(
        `INSERT INTO sub_events (
           event_id,
           parent_sub_event_id,
           title,
           scheduled_time,
           minute_offset,
           duration_minutes,
           assignees,
           comments,
           sort_order
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
          eventId,
          parentSubEventId,
          title.trim(),
          scheduledTime,
          minuteOffset,
          durationMinutes,
          sanitizeAssignees(assignees),
          comments,
          resolvedSortOrder,
        ],
      );

      return reply.code(201).send({ subEvent: mapSubEventRow(rows[0]) });
    },
  );

  app.patch(
    '/api/sub-events/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            parentSubEventId: { type: ['string', 'null'], pattern: uuidPattern },
            title: { type: 'string', minLength: 1, maxLength: 160 },
            scheduledTime: { type: ['string', 'null'], pattern: timePattern },
            minuteOffset: { type: ['integer', 'null'], minimum: 0, maximum: 10080 },
            durationMinutes: { type: ['integer', 'null'], minimum: 1, maximum: 1440 },
            assignees: {
              type: 'array',
              maxItems: 30,
              items: { type: 'string', minLength: 1, maxLength: 100 },
            },
            comments: { type: ['string', 'null'], maxLength: 2000 },
            sortOrder: { type: 'integer', minimum: 0, maximum: 10000 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;

      const existing = await pool.query('SELECT * FROM sub_events WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return reply.code(404).send({ error: 'Sub-event not found' });
      }
      const current = existing.rows[0];

      if (request.body.parentSubEventId !== undefined && request.body.parentSubEventId !== null) {
        const nextParentId = request.body.parentSubEventId;
        if (nextParentId === id) {
          return reply.code(400).send({ error: 'A sub-event cannot be its own parent' });
        }

        const parentCheck = await pool.query(
          'SELECT id, event_id FROM sub_events WHERE id = $1',
          [nextParentId],
        );
        if (parentCheck.rows.length === 0) {
          return reply.code(404).send({ error: 'Parent sub-event not found' });
        }
        if (parentCheck.rows[0].event_id !== current.event_id) {
          return reply
            .code(400)
            .send({ error: 'Parent sub-event must belong to the same event' });
        }

        if (await isDescendant(pool, id, nextParentId)) {
          return reply
            .code(400)
            .send({ error: 'Cannot move a sub-event inside one of its own descendants' });
        }

        const parentDepth = await getNodeDepth(pool, nextParentId);
        if (parentDepth >= MAX_SUB_EVENT_DEPTH) {
          return reply
            .code(400)
            .send({ error: `Maximum sub-event nesting depth (${MAX_SUB_EVENT_DEPTH}) exceeded` });
        }
      }

      const fields = [];
      const values = [];
      const pushField = (column, value) => {
        values.push(value);
        fields.push(`${column} = $${values.length}`);
      };

      if (request.body.parentSubEventId !== undefined) {
        pushField('parent_sub_event_id', request.body.parentSubEventId);
      }
      if (request.body.title !== undefined) pushField('title', request.body.title.trim());
      if (request.body.scheduledTime !== undefined) {
        pushField('scheduled_time', request.body.scheduledTime);
      }
      if (request.body.minuteOffset !== undefined) {
        pushField('minute_offset', request.body.minuteOffset);
      }
      if (request.body.durationMinutes !== undefined) {
        pushField('duration_minutes', request.body.durationMinutes);
      }
      if (request.body.assignees !== undefined) {
        pushField('assignees', sanitizeAssignees(request.body.assignees));
      }
      if (request.body.comments !== undefined) pushField('comments', request.body.comments);
      if (request.body.sortOrder !== undefined) pushField('sort_order', request.body.sortOrder);

      values.push(id);
      const { rows } = await pool.query(
        `UPDATE sub_events SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *`,
        values,
      );

      return { subEvent: mapSubEventRow(rows[0]) };
    },
  );

  app.patch(
    '/api/events/:eventId/sub-events/reorder',
    {
      schema: {
        params: eventIdParamSchema,
        body: {
          type: 'object',
          required: ['orderedIds'],
          properties: {
            parentSubEventId: { type: ['string', 'null'], pattern: uuidPattern },
            orderedIds: {
              type: 'array',
              minItems: 1,
              maxItems: 500,
              uniqueItems: true,
              items: { type: 'string', pattern: uuidPattern },
            },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { eventId } = request.params;
      const { parentSubEventId = null, orderedIds } = request.body;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (let index = 0; index < orderedIds.length; index += 1) {
          await client.query(
            `UPDATE sub_events
             SET sort_order = $1
             WHERE id = $2
               AND event_id = $3
               AND parent_sub_event_id IS NOT DISTINCT FROM $4`,
            [index + 1, orderedIds[index], eventId, parentSubEventId],
          );
        }
        await client.query('COMMIT');
        return { reordered: true };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  );

  app.delete(
    '/api/sub-events/:id',
    {
      schema: {
        params: idParamSchema,
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;

      const { rows } = await pool.query('DELETE FROM sub_events WHERE id = $1 RETURNING id', [id]);
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Sub-event not found' });
      }

      return { deleted: true, id };
    },
  );
}
