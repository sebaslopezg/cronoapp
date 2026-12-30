import { getPool } from '../config/database.js';
import {
  findMissingGroupIds,
  loadAssigneeGroups,
  sanitizeGroupIds,
} from '../services/assigneeGroups.js';
import { MAX_SUB_EVENT_DEPTH, mapEventRow } from '../services/subEventTree.js';
import { idParamSchema, timePattern, uuidPattern } from '../schemas/common.js';

const assigneeGroupIdsSchema = {
  type: 'array',
  maxItems: 30,
  uniqueItems: true,
  items: { type: 'string', pattern: uuidPattern },
};

function mapTemplateRow(row) {
  return {
    id: row.id,
    name: row.name,
    calendarId: row.calendar_id ?? null,
    calendarName: row.calendar_name ?? null,
    calendarColor: row.calendar_color ?? null,
    title: row.title,
    description: row.description ?? null,
    location: row.location ?? null,
    assignees: Array.isArray(row.assignees) ? row.assignees : [],
    assigneeGroupIds: Array.isArray(row.assignee_group_ids) ? row.assignee_group_ids : [],
    assigneeGroups: Array.isArray(row.assignee_groups) ? row.assignee_groups : [],
    isAllDay: row.is_all_day,
    defaultStartTime: row.default_start_time ? String(row.default_start_time).slice(0, 5) : '09:00',
    defaultEndTime: row.default_end_time ? String(row.default_end_time).slice(0, 5) : '11:00',
    subEvents: Array.isArray(row.sub_events) ? row.sub_events : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sanitizeSubEventNodes(nodes, depth = 1) {
  if (!Array.isArray(nodes) || depth > MAX_SUB_EVENT_DEPTH) return [];
  return nodes
    .filter((node) => node && typeof node.title === 'string' && node.title.trim())
    .map((node, index) => ({
      title: node.title.trim().slice(0, 160),
      scheduledTime: node.scheduledTime ? String(node.scheduledTime).slice(0, 5) : null,
      minuteOffset:
        node.minuteOffset !== null && node.minuteOffset !== undefined
          ? Number(node.minuteOffset)
          : null,
      durationMinutes:
        node.durationMinutes !== null && node.durationMinutes !== undefined
          ? Number(node.durationMinutes)
          : null,
      assignees: Array.isArray(node.assignees)
        ? node.assignees.map((a) => String(a).trim()).filter(Boolean)
        : [],
      comments: node.comments ? String(node.comments).trim().slice(0, 2000) : null,
      sortOrder: index + 1,
      children: sanitizeSubEventNodes(node.children, depth + 1),
    }));
}

async function insertSubEventNodes(client, eventId, parentId, nodes) {
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    const { rows } = await client.query(
      `INSERT INTO sub_events (
         event_id, parent_sub_event_id, title, scheduled_time,
         minute_offset, duration_minutes, assignees, comments, sort_order
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        eventId,
        parentId,
        node.title,
        node.scheduledTime || null,
        node.minuteOffset ?? null,
        node.durationMinutes ?? null,
        Array.isArray(node.assignees) ? node.assignees : [],
        node.comments || null,
        i + 1,
      ],
    );
    if (Array.isArray(node.children) && node.children.length > 0) {
      await insertSubEventNodes(client, eventId, rows[0].id, node.children);
    }
  }
}

export async function templatesRoutes(app) {
  app.get('/api/templates', async () => {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT t.*, c.name AS calendar_name, c.color AS calendar_color,
              (
                SELECT COALESCE(json_agg(json_build_object('id', g.id, 'name', g.name) ORDER BY g.name ASC), '[]'::json)
                FROM person_groups g
                WHERE g.id = ANY(t.assignee_group_ids)
              ) AS assignee_groups
       FROM event_templates t
       LEFT JOIN calendars c ON c.id = t.calendar_id
       ORDER BY t.name ASC`,
    );
    return { templates: rows.map(mapTemplateRow) };
  });

  app.post(
    '/api/templates',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name', 'title'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 120 },
            calendarId: { type: ['string', 'null'], pattern: uuidPattern },
            title: { type: 'string', minLength: 1, maxLength: 160 },
            description: { type: ['string', 'null'], maxLength: 2000 },
            location: { type: ['string', 'null'], maxLength: 160 },
            assignees: { type: 'array', maxItems: 30, items: { type: 'string' } },
            assigneeGroupIds: assigneeGroupIdsSchema,
            isAllDay: { type: 'boolean' },
            defaultStartTime: { type: ['string', 'null'], pattern: timePattern },
            defaultEndTime: { type: ['string', 'null'], pattern: timePattern },
            subEvents: { type: 'array' },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const {
        name,
        calendarId = null,
        title,
        description = null,
        location = null,
        assignees = [],
        assigneeGroupIds = [],
        isAllDay = false,
        defaultStartTime = '09:00',
        defaultEndTime = '11:00',
        subEvents = [],
      } = request.body;

      const cleanAssignees = assignees.map((a) => String(a).trim()).filter(Boolean);
      const cleanAssigneeGroupIds = sanitizeGroupIds(assigneeGroupIds);
      const missingGroupIds = await findMissingGroupIds(pool, cleanAssigneeGroupIds);
      if (missingGroupIds.length > 0) {
        return reply.code(400).send({ error: 'One or more assignee groups do not exist' });
      }
      const cleanSubEvents = sanitizeSubEventNodes(subEvents);

      const { rows } = await pool.query(
        `INSERT INTO event_templates (
           name, calendar_id, title, description, location, assignees, assignee_group_ids,
           is_all_day, default_start_time, default_end_time, sub_events
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7::uuid[], $8, $9, $10, $11::jsonb)
         RETURNING *`,
        [
          name.trim(),
          calendarId,
          title.trim(),
          description?.trim() || null,
          location?.trim() || null,
          cleanAssignees,
          cleanAssigneeGroupIds,
          isAllDay,
          defaultStartTime || '09:00',
          defaultEndTime || '11:00',
          JSON.stringify(cleanSubEvents),
        ],
      );

      const createdTemplate = rows[0];
      createdTemplate.assignee_groups = await loadAssigneeGroups(pool, cleanAssigneeGroupIds);
      return reply.code(201).send({ template: mapTemplateRow(createdTemplate) });
    },
  );

  app.patch(
    '/api/templates/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 120 },
            calendarId: { type: ['string', 'null'], pattern: uuidPattern },
            title: { type: 'string', minLength: 1, maxLength: 160 },
            description: { type: ['string', 'null'], maxLength: 2000 },
            location: { type: ['string', 'null'], maxLength: 160 },
            assignees: { type: 'array', maxItems: 30, items: { type: 'string' } },
            assigneeGroupIds: assigneeGroupIdsSchema,
            isAllDay: { type: 'boolean' },
            defaultStartTime: { type: ['string', 'null'], pattern: timePattern },
            defaultEndTime: { type: ['string', 'null'], pattern: timePattern },
            subEvents: { type: 'array' },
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
      const pushField = (column, value, cast = '') => {
        values.push(value);
        fields.push(`${column} = $${values.length}${cast}`);
      };

      if (request.body.name !== undefined) pushField('name', request.body.name.trim());
      if (request.body.calendarId !== undefined) pushField('calendar_id', request.body.calendarId);
      if (request.body.title !== undefined) pushField('title', request.body.title.trim());
      if (request.body.description !== undefined) {
        pushField('description', request.body.description?.trim() || null);
      }
      if (request.body.location !== undefined) {
        pushField('location', request.body.location?.trim() || null);
      }
      if (request.body.assignees !== undefined) {
        pushField(
          'assignees',
          request.body.assignees.map((a) => String(a).trim()).filter(Boolean),
        );
      }
      if (request.body.assigneeGroupIds !== undefined) {
        const cleanAssigneeGroupIds = sanitizeGroupIds(request.body.assigneeGroupIds);
        const missingGroupIds = await findMissingGroupIds(pool, cleanAssigneeGroupIds);
        if (missingGroupIds.length > 0) {
          return reply.code(400).send({ error: 'One or more assignee groups do not exist' });
        }
        pushField('assignee_group_ids', cleanAssigneeGroupIds, '::uuid[]');
      }
      if (request.body.isAllDay !== undefined) pushField('is_all_day', request.body.isAllDay);
      if (request.body.defaultStartTime !== undefined) {
        pushField('default_start_time', request.body.defaultStartTime || '09:00');
      }
      if (request.body.defaultEndTime !== undefined) {
        pushField('default_end_time', request.body.defaultEndTime || '11:00');
      }
      if (request.body.subEvents !== undefined) {
        pushField('sub_events', JSON.stringify(sanitizeSubEventNodes(request.body.subEvents)), '::jsonb');
      }

      values.push(id);
      const { rows } = await pool.query(
        `UPDATE event_templates SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *`,
        values,
      );
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Template not found' });
      }
      const updatedTemplate = rows[0];
      updatedTemplate.assignee_groups = await loadAssigneeGroups(
        pool,
        updatedTemplate.assignee_group_ids,
      );
      return { template: mapTemplateRow(updatedTemplate) };
    },
  );

  app.delete(
    '/api/templates/:id',
    {
      schema: { params: idParamSchema },
    },
    async (request, reply) => {
      const pool = getPool();
      const { rows } = await pool.query('DELETE FROM event_templates WHERE id = $1 RETURNING id', [
        request.params.id,
      ]);
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Template not found' });
      }
      return { deleted: true, id: request.params.id };
    },
  );

  // Instantiate a template on a target date (creates event + all nested sub-events in one transaction)
  app.post(
    '/api/templates/:id/apply',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          required: ['date'],
          properties: {
            date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
            calendarId: { type: ['string', 'null'], pattern: uuidPattern },
            startTime: { type: ['string', 'null'], pattern: timePattern },
            endTime: { type: ['string', 'null'], pattern: timePattern },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;
      const { date, calendarId, startTime, endTime } = request.body;

      const templateRes = await pool.query('SELECT * FROM event_templates WHERE id = $1', [id]);
      if (templateRes.rows.length === 0) {
        return reply.code(404).send({ error: 'Template not found' });
      }
      const tpl = templateRes.rows[0];

      let resolvedCalendarId = calendarId || tpl.calendar_id;
      if (!resolvedCalendarId) {
        const firstCal = await pool.query(
          'SELECT id FROM calendars WHERE is_active = TRUE ORDER BY sort_order ASC LIMIT 1',
        );
        if (firstCal.rows.length === 0) {
          return reply.code(400).send({ error: 'No active calendar available' });
        }
        resolvedCalendarId = firstCal.rows[0].id;
      }

      const resolvedStart = (startTime || String(tpl.default_start_time || '09:00')).slice(0, 5);
      const resolvedEnd = (endTime || String(tpl.default_end_time || '11:00')).slice(0, 5);
      const startAt = tpl.is_all_day
        ? new Date(`${date}T00:00:00`).toISOString()
        : new Date(`${date}T${resolvedStart}:00`).toISOString();
      const endAt = tpl.is_all_day
        ? new Date(`${date}T23:59:59`).toISOString()
        : new Date(`${date}T${resolvedEnd}:00`).toISOString();

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const eventRes = await client.query(
          `INSERT INTO events (
             calendar_id, title, description, location, assignees, assignee_group_ids,
             is_all_day, start_at, end_at
           )
           VALUES ($1, $2, $3, $4, $5, $6::uuid[], $7, $8, $9)
           RETURNING *`,
          [
            resolvedCalendarId,
            tpl.title,
            tpl.description,
            tpl.location,
            tpl.assignees || [],
            tpl.assignee_group_ids || [],
            tpl.is_all_day,
            startAt,
            endAt,
          ],
        );

        const createdEvent = eventRes.rows[0];
        createdEvent.assignee_groups = await loadAssigneeGroups(
          client,
          createdEvent.assignee_group_ids,
        );
        const subNodes = Array.isArray(tpl.sub_events) ? tpl.sub_events : [];
        if (subNodes.length > 0) {
          await insertSubEventNodes(client, createdEvent.id, null, subNodes);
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
}
