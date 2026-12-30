import { getPool } from '../config/database.js';
import { hashPassword } from '../plugins/auth.js';
import { idParamSchema, uuidPattern } from '../schemas/common.js';
import { findMissingRoleIds, sanitizeRoleIds } from '../services/personRoles.js';

const roleIdsSchema = {
  type: 'array',
  maxItems: 50,
  uniqueItems: true,
  items: { type: 'string', pattern: uuidPattern },
};

function mapPersonRow(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone ?? null,
    email: row.email ?? null,
    documentNumber: row.document_number ?? null,
    userId: row.user_id ?? null,
    username: row.username ?? null,
    roleName: row.role_name ?? null,
    roles: Array.isArray(row.person_roles) ? row.person_roles : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadPersonRoles(queryable, personId) {
  const { rows } = await queryable.query(
    `SELECT r.id, r.name, r.color
     FROM person_role_assignments a
     JOIN person_roles r ON r.id = a.role_id
     WHERE a.person_id = $1
     ORDER BY r.name ASC`,
    [personId],
  );
  return rows;
}

export async function peopleRoutes(app) {
  app.get('/api/people', async () => {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT p.*, u.id AS user_id, u.username, r.name AS role_name,
              (
                SELECT COALESCE(json_agg(json_build_object('id', pr.id, 'name', pr.name, 'color', pr.color) ORDER BY pr.name ASC), '[]'::json)
                FROM person_role_assignments pra
                JOIN person_roles pr ON pr.id = pra.role_id
                WHERE pra.person_id = p.id
              ) AS person_roles
       FROM people p
       LEFT JOIN users u ON u.person_id = p.id
       LEFT JOIN roles r ON r.id = u.role_id
       ORDER BY p.full_name ASC`,
    );
    return { people: rows.map(mapPersonRow) };
  });

  app.post(
    '/api/people',
    {
      schema: {
        body: {
          type: 'object',
          required: ['fullName'],
          properties: {
            fullName: { type: 'string', minLength: 1, maxLength: 120 },
            phone: { type: ['string', 'null'], maxLength: 40 },
            email: { type: ['string', 'null'], maxLength: 160 },
            documentNumber: { type: ['string', 'null'], maxLength: 60 },
            roleIds: roleIdsSchema,
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const fullName = request.body.fullName.trim();
      if (!fullName) {
        return reply.code(400).send({ error: 'Full name is required' });
      }
      const phone = request.body.phone?.trim() || null;
      const email = request.body.email?.trim() || null;
      const documentNumber = request.body.documentNumber?.trim() || null;
      const roleIds = sanitizeRoleIds(request.body.roleIds || []);

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const missingRoleIds = await findMissingRoleIds(client, roleIds);
        if (missingRoleIds.length > 0) {
          await client.query('ROLLBACK');
          return reply.code(400).send({ error: 'One or more selected roles do not exist' });
        }

        const { rows } = await client.query(
          `INSERT INTO people (full_name, phone, email, document_number)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [fullName, phone, email, documentNumber],
        );
        const createdPerson = rows[0];

        if (roleIds.length > 0) {
          await client.query(
            `INSERT INTO person_role_assignments (person_id, role_id)
             SELECT $1, unnest($2::uuid[])`,
            [createdPerson.id, roleIds],
          );
        }
        createdPerson.person_roles = await loadPersonRoles(client, createdPerson.id);

        await client.query('COMMIT');
        return reply.code(201).send({ person: mapPersonRow(createdPerson) });
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') {
          return reply.code(409).send({ error: 'A person with that document number already exists' });
        }
        throw error;
      } finally {
        client.release();
      }
    },
  );

  app.patch(
    '/api/people/:id',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            fullName: { type: 'string', minLength: 1, maxLength: 120 },
            phone: { type: ['string', 'null'], maxLength: 40 },
            email: { type: ['string', 'null'], maxLength: 160 },
            documentNumber: { type: ['string', 'null'], maxLength: 60 },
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

      if (request.body.fullName !== undefined) {
        const trimmed = request.body.fullName.trim();
        if (!trimmed) return reply.code(400).send({ error: 'Full name is required' });
        pushField('full_name', trimmed);
      }
      if (request.body.phone !== undefined) pushField('phone', request.body.phone?.trim() || null);
      if (request.body.email !== undefined) pushField('email', request.body.email?.trim() || null);
      if (request.body.documentNumber !== undefined) {
        pushField('document_number', request.body.documentNumber?.trim() || null);
      }

      const roleIds =
        request.body.roleIds !== undefined ? sanitizeRoleIds(request.body.roleIds) : undefined;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        if (roleIds !== undefined) {
          const missingRoleIds = await findMissingRoleIds(client, roleIds);
          if (missingRoleIds.length > 0) {
            await client.query('ROLLBACK');
            return reply.code(400).send({ error: 'One or more selected roles do not exist' });
          }
        }

        let rows;
        if (fields.length > 0) {
          values.push(id);
          const updateRes = await client.query(
            `UPDATE people SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *`,
            values,
          );
          rows = updateRes.rows;
        } else {
          const updateRes = await client.query(
            'UPDATE people SET updated_at = NOW() WHERE id = $1 RETURNING *',
            [id],
          );
          rows = updateRes.rows;
        }

        if (rows.length === 0) {
          await client.query('ROLLBACK');
          return reply.code(404).send({ error: 'Person not found' });
        }
        const updatedPerson = rows[0];

        if (roleIds !== undefined) {
          await client.query('DELETE FROM person_role_assignments WHERE person_id = $1', [id]);
          if (roleIds.length > 0) {
            await client.query(
              `INSERT INTO person_role_assignments (person_id, role_id)
               SELECT $1, unnest($2::uuid[])`,
              [id, roleIds],
            );
          }
        }
        updatedPerson.person_roles = await loadPersonRoles(client, id);

        await client.query('COMMIT');
        return { person: mapPersonRow(updatedPerson) };
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') {
          return reply.code(409).send({ error: 'A person with that document number already exists' });
        }
        throw error;
      } finally {
        client.release();
      }
    },
  );

  app.delete(
    '/api/people/:id',
    {
      schema: { params: idParamSchema },
    },
    async (request, reply) => {
      const pool = getPool();
      const { rows } = await pool.query('DELETE FROM people WHERE id = $1 RETURNING id', [
        request.params.id,
      ]);
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Person not found' });
      }
      return { deleted: true, id: request.params.id };
    },
  );

  // Convert a person into a system user (document_number is mandatory!)
  app.post(
    '/api/people/:id/convert-to-user',
    {
      schema: {
        params: idParamSchema,
        body: {
          type: 'object',
          required: ['username', 'password', 'roleId'],
          properties: {
            username: { type: 'string', minLength: 3, maxLength: 60 },
            password: { type: 'string', minLength: 6, maxLength: 200 },
            roleId: { type: 'string', pattern: uuidPattern },
            documentNumber: { type: ['string', 'null'], maxLength: 60 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const pool = getPool();
      const { id } = request.params;
      const username = request.body.username.trim().toLowerCase();
      const { password, roleId } = request.body;

      const personResult = await pool.query('SELECT * FROM people WHERE id = $1', [id]);
      if (personResult.rows.length === 0) {
        return reply.code(404).send({ error: 'Person not found' });
      }
      const person = personResult.rows[0];

      const effectiveDocument =
        request.body.documentNumber?.trim() || person.document_number?.trim() || '';
      if (!effectiveDocument) {
        return reply.code(400).send({
          error: 'Document number is required to convert a person into a system user',
        });
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        if (effectiveDocument !== person.document_number) {
          await client.query('UPDATE people SET document_number = $1 WHERE id = $2', [
            effectiveDocument,
            id,
          ]);
        }

        const roleCheck = await client.query('SELECT id, name, slug FROM roles WHERE id = $1', [
          roleId,
        ]);
        if (roleCheck.rows.length === 0) {
          await client.query('ROLLBACK');
          return reply.code(404).send({ error: 'Role not found' });
        }

        const passwordHash = hashPassword(password);
        const { rows } = await client.query(
          `INSERT INTO users (username, password_hash, role_id, person_id)
           VALUES ($1, $2, $3, $4)
           RETURNING id, username, role_id, person_id, is_active, created_at`,
          [username, passwordHash, roleId, id],
        );

        await client.query('COMMIT');
        return reply.code(201).send({
          user: {
            id: rows[0].id,
            username: rows[0].username,
            roleId: rows[0].role_id,
            roleName: roleCheck.rows[0].name,
            personId: rows[0].person_id,
            isActive: rows[0].is_active,
          },
        });
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') {
          return reply.code(409).send({
            error: 'Username, document number, or person user account already exists',
          });
        }
        throw error;
      } finally {
        client.release();
      }
    },
  );
}
