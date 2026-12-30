import { getPool } from '../config/database.js';
import { hexColorPattern, idParamSchema } from '../schemas/common.js';

function mapRoleRow(row) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    personCount: Number(row.person_count ?? 0),
    groupCount: Number(row.group_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const roleSelect = `SELECT r.*,
  (SELECT COUNT(*)::int FROM person_role_assignments a WHERE a.role_id = r.id) AS person_count,
  (SELECT COUNT(*)::int FROM person_group_roles g WHERE g.role_id = r.id) AS group_count
  FROM person_roles r`;

export async function personRoleRoutes(app) {
  app.get('/api/person-roles', async () => {
    const pool = getPool();
    const { rows } = await pool.query(`${roleSelect} ORDER BY r.name ASC`);
    return { roles: rows.map(mapRoleRow) };
  });

  app.post(
    '/api/person-roles',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 80 },
            color: { type: 'string', pattern: hexColorPattern },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const name = request.body.name.trim();
      if (!name) {
        return reply.code(400).send({ error: 'Role name is required' });
      }
      const color = request.body.color || '#2563EB';

      try {
        const { rows } = await pool.query(
          `INSERT INTO person_roles (name, color)
           VALUES ($1, $2)
           RETURNING *`,
          [name, color],
        );
        return reply.code(201).send({
          role: mapRoleRow({ ...rows[0], person_count: 0, group_count: 0 }),
        });
      } catch (error) {
        if (error.code === '23505') {
          return reply.code(409).send({ error: 'A role with that name already exists' });
        }
        throw error;
      }
    },
  );

  app.patch(
    '/api/person-roles/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 80 },
            color: { type: 'string', pattern: hexColorPattern },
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
        if (!trimmed) return reply.code(400).send({ error: 'Role name is required' });
        pushField('name', trimmed);
      }
      if (request.body.color !== undefined) pushField('color', request.body.color);

      values.push(id);
      try {
        const { rows } = await pool.query(
          `UPDATE person_roles SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING id`,
          values,
        );
        if (rows.length === 0) {
          return reply.code(404).send({ error: 'Role not found' });
        }
        const roleRes = await pool.query(`${roleSelect} WHERE r.id = $1`, [id]);
        return { role: mapRoleRow(roleRes.rows[0]) };
      } catch (error) {
        if (error.code === '23505') {
          return reply.code(409).send({ error: 'A role with that name already exists' });
        }
        throw error;
      }
    },
  );

  app.delete(
    '/api/person-roles/:id',
    {
      schema: { params: idParamSchema },
    },
    async (request, reply) => {
      const pool = getPool();
      const { rows } = await pool.query('DELETE FROM person_roles WHERE id = $1 RETURNING id', [
        request.params.id,
      ]);
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Role not found' });
      }
      return { deleted: true, id: request.params.id };
    },
  );
}
