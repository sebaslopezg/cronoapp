import { getPool } from '../config/database.js';
import { idParamSchema, uuidPattern } from '../schemas/common.js';
import { findMissingRoleIds, sanitizeRoleIds } from '../services/personRoles.js';

const uuidRegex = new RegExp(uuidPattern);

const roleIdsSchema = {
  type: 'array',
  maxItems: 50,
  uniqueItems: true,
  items: { type: 'string', pattern: uuidPattern },
};

function sanitizePersonIds(personIds) {
  if (!Array.isArray(personIds)) return [];
  return Array.from(
    new Set(
      personIds
        .map((id) => String(id).trim())
        .filter((id) => uuidRegex.test(id)),
    ),
  );
}

function mapGroupRow(row) {
  const members = Array.isArray(row.members) ? row.members : [];
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    members,
    memberCount: members.length,
    roles: Array.isArray(row.person_roles) ? row.person_roles : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadGroupById(queryable, id) {
  const { rows } = await queryable.query(
    `SELECT g.*,
            COALESCE((
              SELECT json_agg(json_build_object('id', p.id, 'fullName', p.full_name) ORDER BY p.full_name ASC)
              FROM person_group_members m
              JOIN people p ON p.id = m.person_id
              WHERE m.group_id = g.id
            ), '[]'::json) AS members,
            COALESCE((
              SELECT json_agg(json_build_object('id', r.id, 'name', r.name, 'color', r.color) ORDER BY r.name ASC)
              FROM person_group_roles gr
              JOIN person_roles r ON r.id = gr.role_id
              WHERE gr.group_id = g.id
            ), '[]'::json) AS person_roles
     FROM person_groups g
     WHERE g.id = $1`,
    [id],
  );
  return rows.length > 0 ? mapGroupRow(rows[0]) : null;
}

async function findMissingPersonIds(queryable, personIds) {
  if (personIds.length === 0) return [];
  const { rows } = await queryable.query(
    'SELECT id FROM people WHERE id = ANY($1::uuid[])',
    [personIds],
  );
  const found = new Set(rows.map((row) => row.id));
  return personIds.filter((id) => !found.has(id));
}

export async function personGroupRoutes(app) {
  app.get('/api/person-groups', async () => {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT g.*,
              COALESCE((
                SELECT json_agg(json_build_object('id', p.id, 'fullName', p.full_name) ORDER BY p.full_name ASC)
                FROM person_group_members m
                JOIN people p ON p.id = m.person_id
                WHERE m.group_id = g.id
              ), '[]'::json) AS members,
              COALESCE((
                SELECT json_agg(json_build_object('id', r.id, 'name', r.name, 'color', r.color) ORDER BY r.name ASC)
                FROM person_group_roles gr
                JOIN person_roles r ON r.id = gr.role_id
                WHERE gr.group_id = g.id
              ), '[]'::json) AS person_roles
       FROM person_groups g
       ORDER BY g.name ASC`,
    );
    return { groups: rows.map(mapGroupRow) };
  });

  app.post(
    '/api/person-groups',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 120 },
            description: { type: ['string', 'null'], maxLength: 1000 },
            personIds: {
              type: 'array',
              maxItems: 500,
              uniqueItems: true,
              items: { type: 'string', pattern: uuidPattern },
            },
            roleIds: roleIdsSchema,
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const name = request.body.name.trim();
      if (!name) {
        return reply.code(400).send({ error: 'Group name is required' });
      }
      const description = request.body.description?.trim() || null;
      const personIds = sanitizePersonIds(request.body.personIds || []);
      const roleIds = sanitizeRoleIds(request.body.roleIds || []);

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const missing = await findMissingPersonIds(client, personIds);
        if (missing.length > 0) {
          await client.query('ROLLBACK');
          return reply.code(400).send({ error: 'One or more selected people do not exist' });
        }
        const missingRoleIds = await findMissingRoleIds(client, roleIds);
        if (missingRoleIds.length > 0) {
          await client.query('ROLLBACK');
          return reply.code(400).send({ error: 'One or more selected roles do not exist' });
        }

        const { rows } = await client.query(
          `INSERT INTO person_groups (name, description)
           VALUES ($1, $2)
           RETURNING id`,
          [name, description],
        );
        const groupId = rows[0].id;

        if (personIds.length > 0) {
          await client.query(
            `INSERT INTO person_group_members (group_id, person_id)
             SELECT $1, unnest($2::uuid[])`,
            [groupId, personIds],
          );
        }
        if (roleIds.length > 0) {
          await client.query(
            `INSERT INTO person_group_roles (group_id, role_id)
             SELECT $1, unnest($2::uuid[])`,
            [groupId, roleIds],
          );
        }

        const group = await loadGroupById(client, groupId);
        await client.query('COMMIT');
        return reply.code(201).send({ group });
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') {
          return reply.code(409).send({ error: 'A group with that name already exists' });
        }
        throw error;
      } finally {
        client.release();
      }
    },
  );

  app.patch(
    '/api/person-groups/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 120 },
            description: { type: ['string', 'null'], maxLength: 1000 },
            personIds: {
              type: 'array',
              maxItems: 500,
              uniqueItems: true,
              items: { type: 'string', pattern: uuidPattern },
            },
            roleIds: roleIdsSchema,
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

      if (request.body.name !== undefined) {
        const trimmed = request.body.name.trim();
        if (!trimmed) return reply.code(400).send({ error: 'Group name is required' });
        pushField('name', trimmed);
      }
      if (request.body.description !== undefined) {
        pushField('description', request.body.description?.trim() || null);
      }

      const personIds =
        request.body.personIds !== undefined
          ? sanitizePersonIds(request.body.personIds)
          : undefined;
      const roleIds =
        request.body.roleIds !== undefined ? sanitizeRoleIds(request.body.roleIds) : undefined;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const existing = await client.query('SELECT id FROM person_groups WHERE id = $1', [id]);
        if (existing.rows.length === 0) {
          await client.query('ROLLBACK');
          return reply.code(404).send({ error: 'Group not found' });
        }

        if (personIds !== undefined) {
          const missing = await findMissingPersonIds(client, personIds);
          if (missing.length > 0) {
            await client.query('ROLLBACK');
            return reply.code(400).send({ error: 'One or more selected people do not exist' });
          }
        }
        if (roleIds !== undefined) {
          const missingRoleIds = await findMissingRoleIds(client, roleIds);
          if (missingRoleIds.length > 0) {
            await client.query('ROLLBACK');
            return reply.code(400).send({ error: 'One or more selected roles do not exist' });
          }
        }

        if (fields.length > 0) {
          values.push(id);
          await client.query(
            `UPDATE person_groups SET ${fields.join(', ')} WHERE id = $${values.length}`,
            values,
          );
        } else if (personIds !== undefined || roleIds !== undefined) {
          await client.query('UPDATE person_groups SET updated_at = NOW() WHERE id = $1', [id]);
        }

        if (personIds !== undefined) {
          await client.query('DELETE FROM person_group_members WHERE group_id = $1', [id]);
          if (personIds.length > 0) {
            await client.query(
              `INSERT INTO person_group_members (group_id, person_id)
               SELECT $1, unnest($2::uuid[])`,
              [id, personIds],
            );
          }
        }

        if (roleIds !== undefined) {
          await client.query('DELETE FROM person_group_roles WHERE group_id = $1', [id]);
          if (roleIds.length > 0) {
            await client.query(
              `INSERT INTO person_group_roles (group_id, role_id)
               SELECT $1, unnest($2::uuid[])`,
              [id, roleIds],
            );
          }
        }

        const group = await loadGroupById(client, id);
        await client.query('COMMIT');
        return { group };
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') {
          return reply.code(409).send({ error: 'A group with that name already exists' });
        }
        throw error;
      } finally {
        client.release();
      }
    },
  );

  app.delete(
    '/api/person-groups/:id',
    {
      schema: { params: idParamSchema },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const existing = await client.query('SELECT id FROM person_groups WHERE id = $1', [id]);
        if (existing.rows.length === 0) {
          await client.query('ROLLBACK');
          return reply.code(404).send({ error: 'Group not found' });
        }

        // Remove references from events and templates before deleting the group
        await client.query(
          `UPDATE events
           SET assignee_group_ids = array_remove(assignee_group_ids, $1)
           WHERE $1 = ANY(assignee_group_ids)`,
          [id],
        );
        await client.query(
          `UPDATE event_templates
           SET assignee_group_ids = array_remove(assignee_group_ids, $1)
           WHERE $1 = ANY(assignee_group_ids)`,
          [id],
        );
        await client.query('DELETE FROM person_groups WHERE id = $1', [id]);

        await client.query('COMMIT');
        return { deleted: true, id };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  );
}
