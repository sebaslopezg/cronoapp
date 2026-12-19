import { getPool } from '../config/database.js';
import { ALL_PERMISSIONS, hashPassword } from '../plugins/auth.js';
import { slugify } from '../services/subEventTree.js';
import { idParamSchema, uuidPattern } from '../schemas/common.js';

function mapRoleRow(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? null,
    permissions: Array.isArray(row.permissions) ? row.permissions : [],
    isSystem: row.is_system,
    createdAt: row.created_at,
  };
}

function mapUserRow(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email ?? null,
    roleId: row.role_id,
    roleName: row.role_name,
    roleSlug: row.role_slug,
    personId: row.person_id ?? null,
    personName: row.person_name ?? null,
    documentNumber: row.document_number ?? null,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

const allowedPermissionsSet = new Set(ALL_PERMISSIONS);

export async function usersRoutes(app) {
  app.get('/api/roles', async () => {
    const pool = getPool();
    const { rows } = await pool.query('SELECT * FROM roles ORDER BY is_system DESC, name ASC');
    return {
      roles: rows.map(mapRoleRow),
      availablePermissions: ALL_PERMISSIONS,
    };
  });

  app.post(
    '/api/roles',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name', 'permissions'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            description: { type: ['string', 'null'], maxLength: 300 },
            permissions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const name = request.body.name.trim();
      const permissions = request.body.permissions.filter((p) => allowedPermissionsSet.has(p));
      const slug = slugify(name);

      try {
        const { rows } = await pool.query(
          `INSERT INTO roles (name, slug, description, permissions, is_system)
           VALUES ($1, $2, $3, $4, FALSE)
           RETURNING *`,
          [name, slug, request.body.description?.trim() || null, permissions],
        );
        return reply.code(201).send({ role: mapRoleRow(rows[0]) });
      } catch (error) {
        if (error.code === '23505') {
          return reply.code(409).send({ error: 'A role with that name already exists' });
        }
        throw error;
      }
    },
  );

  app.patch(
    '/api/roles/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            description: { type: ['string', 'null'], maxLength: 300 },
            permissions: { type: 'array', items: { type: 'string' } },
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
      if (request.body.description !== undefined) {
        pushField('description', request.body.description?.trim() || null);
      }
      if (request.body.permissions !== undefined) {
        pushField(
          'permissions',
          request.body.permissions.filter((p) => allowedPermissionsSet.has(p)),
        );
      }

      values.push(id);
      const { rows } = await pool.query(
        `UPDATE roles SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *`,
        values,
      );
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Role not found' });
      }
      return { role: mapRoleRow(rows[0]) };
    },
  );

  app.delete(
    '/api/roles/:id',
    {
      schema: { params: idParamSchema },
    },
    async (request, reply) => {
      const pool = getPool();
      const roleCheck = await pool.query('SELECT is_system FROM roles WHERE id = $1', [
        request.params.id,
      ]);
      if (roleCheck.rows.length === 0) {
        return reply.code(404).send({ error: 'Role not found' });
      }
      if (roleCheck.rows[0].is_system) {
        return reply.code(400).send({ error: 'System roles cannot be deleted' });
      }

      try {
        await pool.query('DELETE FROM roles WHERE id = $1', [request.params.id]);
        return { deleted: true, id: request.params.id };
      } catch (error) {
        if (error.code === '23503') {
          return reply.code(409).send({ error: 'Role is assigned to existing users' });
        }
        throw error;
      }
    },
  );

  app.get('/api/users', async () => {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.email, u.role_id, u.person_id, u.is_active, u.created_at,
              r.name AS role_name, r.slug AS role_slug,
              p.full_name AS person_name, p.document_number
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN people p ON p.id = u.person_id
       ORDER BY u.created_at DESC`,
    );
    return { users: rows.map(mapUserRow) };
  });

  app.post(
    '/api/users',
    {
      schema: {
        body: {
          type: 'object',
          required: ['username', 'password', 'roleId'],
          properties: {
            username: { type: 'string', minLength: 3, maxLength: 60 },
            email: { type: ['string', 'null'], maxLength: 160 },
            password: { type: 'string', minLength: 6, maxLength: 200 },
            roleId: { type: 'string', pattern: uuidPattern },
            personId: { type: ['string', 'null'], pattern: uuidPattern },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const username = request.body.username.trim().toLowerCase();
      const email = request.body.email?.trim() || null;
      const { password, roleId, personId = null } = request.body;

      if (personId) {
        const personCheck = await pool.query(
          'SELECT id, document_number FROM people WHERE id = $1',
          [personId],
        );
        if (personCheck.rows.length === 0) {
          return reply.code(404).send({ error: 'Person not found' });
        }
        if (!personCheck.rows[0].document_number?.trim()) {
          return reply.code(400).send({
            error: 'Document number is required to convert a person into a system user',
          });
        }
      }

      const roleCheck = await pool.query('SELECT id, name, slug FROM roles WHERE id = $1', [
        roleId,
      ]);
      if (roleCheck.rows.length === 0) {
        return reply.code(404).send({ error: 'Role not found' });
      }

      const passwordHash = hashPassword(password);
      try {
        const { rows } = await pool.query(
          `INSERT INTO users (username, email, password_hash, role_id, person_id)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, username, email, role_id, person_id, is_active, created_at`,
          [username, email, passwordHash, roleId, personId],
        );
        return reply.code(201).send({
          user: {
            id: rows[0].id,
            username: rows[0].username,
            email: rows[0].email ?? null,
            roleId: rows[0].role_id,
            roleName: roleCheck.rows[0].name,
            roleSlug: roleCheck.rows[0].slug,
            personId: rows[0].person_id,
            isActive: rows[0].is_active,
            createdAt: rows[0].created_at,
          },
        });
      } catch (error) {
        if (error.code === '23505') {
          return reply.code(409).send({ error: 'Username or linked person already exists' });
        }
        throw error;
      }
    },
  );

  app.patch(
    '/api/users/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            roleId: { type: 'string', pattern: uuidPattern },
            isActive: { type: 'boolean' },
            password: { type: 'string', minLength: 6, maxLength: 200 },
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

      if (request.body.roleId !== undefined) pushField('role_id', request.body.roleId);
      if (request.body.isActive !== undefined) pushField('is_active', request.body.isActive);
      if (request.body.password !== undefined) {
        pushField('password_hash', hashPassword(request.body.password));
      }

      values.push(id);
      const { rows } = await pool.query(
        `UPDATE users SET ${fields.join(', ')} WHERE id = $${values.length}
         RETURNING id, username, role_id, person_id, is_active, created_at`,
        values,
      );
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'User not found' });
      }
      return { user: rows[0] };
    },
  );

  app.delete(
    '/api/users/:id',
    {
      schema: { params: idParamSchema },
    },
    async (request, reply) => {
      const pool = getPool();
      const { rows } = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [
        request.params.id,
      ]);
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'User not found' });
      }
      return { deleted: true, id: request.params.id };
    },
  );
}
