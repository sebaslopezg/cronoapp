import { getPool } from '../config/database.js';
import {
  findMissingGroupIds,
  loadAssigneeGroups,
  sanitizeGroupIds,
} from '../services/assigneeGroups.js';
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

const assigneeGroupIdsSchema = {
  type: 'array',
  maxItems: 30,
  uniqueItems: true,
  items: { type: 'string', pattern: uuidPattern },
};

const assigneeGroupsSelect = `(
  SELECT COALESCE(json_agg(json_build_object('id', g.id, 'name', g.name) ORDER BY g.name ASC), '[]'::json)
  FROM person_groups g
  WHERE g.id = ANY(e.assignee_group_ids)
) AS assignee_groups`;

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
           ${assigneeGroupsSelect},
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
        `SELECT e.*, c.name AS calendar_name, c.color AS calendar_color,
                ${assigneeGroupsSelect}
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
            assigneeGroupIds: assigneeGroupIdsSchema,
            isAllDay: { type: 'boolean' },
            startAt: { type: 'string', format: 'date-time' },
            endAt: { type: 'string', format: 'date-time' },
            subEvents: { type: 'array' },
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
        assigneeGroupIds = [],
        isAllDay = false,
        startAt,
        endAt,
        subEvents = [],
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

      const cleanAssigneeGroupIds = sanitizeGroupIds(assigneeGroupIds);
      const missingGroupIds = await findMissingGroupIds(pool, cleanAssigneeGroupIds);
      if (missingGroupIds.length > 0) {
        return reply.code(400).send({ error: 'One or more assignee groups do not exist' });
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          `INSERT INTO events (
             calendar_id, title, description, location, assignees, assignee_group_ids,
             is_all_day, start_at, end_at
           )
           VALUES ($1, $2, $3, $4, $5, $6::uuid[], $7, $8, $9)
           RETURNING *`,
          [
            calendarId,
            title.trim(),
            description,
            location,
            sanitizeAssignees(assignees),
            cleanAssigneeGroupIds,
            isAllDay,
            startAt,
            endAt,
          ],
        );

        const createdEvent = rows[0];
        createdEvent.assignee_groups = await loadAssigneeGroups(client, cleanAssigneeGroupIds);
        const insertNodes = async (parentId, nodes, depth = 1) => {
          if (!Array.isArray(nodes) || depth > MAX_SUB_EVENT_DEPTH) return;
          for (let i = 0; i < nodes.length; i += 1) {
            const node = nodes[i];
            if (!node || !node.title || !String(node.title).trim()) continue;
            const subRes = await client.query(
              `INSERT INTO sub_events (
                 event_id, parent_sub_event_id, title, scheduled_time,
                 minute_offset, duration_minutes, assignees, comments, sort_order
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
               RETURNING id`,
              [
                createdEvent.id,
                parentId,
                String(node.title).trim().slice(0, 160),
                node.scheduledTime ? String(node.scheduledTime).slice(0, 5) : null,
                node.minuteOffset ?? null,
                node.durationMinutes ?? null,
                sanitizeAssignees(node.assignees),
                node.comments ? String(node.comments).trim().slice(0, 2000) : null,
                i + 1,
              ],
            );
            if (Array.isArray(node.children) && node.children.length > 0) {
              await insertNodes(subRes.rows[0].id, node.children, depth + 1);
            }
          }
        };

        if (Array.isArray(subEvents) && subEvents.length > 0) {
          await insertNodes(null, subEvents);
        }

        await client.query('COMMIT');
        return reply.code(201).send({ event: mapEventRow(createdEvent) });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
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
            assigneeGroupIds: assigneeGroupIdsSchema,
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
      if (request.body.assigneeGroupIds !== undefined) {
        const cleanAssigneeGroupIds = sanitizeGroupIds(request.body.assigneeGroupIds);
        const missingGroupIds = await findMissingGroupIds(pool, cleanAssigneeGroupIds);
        if (missingGroupIds.length > 0) {
          return reply.code(400).send({ error: 'One or more assignee groups do not exist' });
        }
        values.push(cleanAssigneeGroupIds);
        fields.push(`assignee_group_ids = $${values.length}::uuid[]`);
      }
      if (request.body.isAllDay !== undefined) pushField('is_all_day', request.body.isAllDay);
      if (request.body.startAt !== undefined) pushField('start_at', request.body.startAt);
      if (request.body.endAt !== undefined) pushField('end_at', request.body.endAt);

      values.push(id);
      const { rows } = await pool.query(
        `UPDATE events SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *`,
        values,
      );

      const updatedEvent = rows[0];
      updatedEvent.assignee_groups = await loadAssigneeGroups(pool, updatedEvent.assignee_group_ids);

      return { event: mapEventRow(updatedEvent) };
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
