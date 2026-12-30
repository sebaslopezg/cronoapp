import { uuidPattern } from '../schemas/common.js';

const uuidRegex = new RegExp(uuidPattern);

export function sanitizeRoleIds(roleIds) {
  if (!Array.isArray(roleIds)) return [];
  return Array.from(
    new Set(
      roleIds
        .map((id) => String(id).trim())
        .filter((id) => uuidRegex.test(id)),
    ),
  );
}

export async function findMissingRoleIds(queryable, roleIds) {
  if (roleIds.length === 0) return [];
  const { rows } = await queryable.query(
    'SELECT id FROM person_roles WHERE id = ANY($1::uuid[])',
    [roleIds],
  );
  const found = new Set(rows.map((row) => row.id));
  return roleIds.filter((id) => !found.has(id));
}
