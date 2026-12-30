const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function sanitizeGroupIds(groupIds) {
  if (!Array.isArray(groupIds)) return [];
  const unique = new Set(
    groupIds.map((id) => String(id).trim()).filter((id) => uuidRegex.test(id)),
  );
  return Array.from(unique);
}

export async function findMissingGroupIds(queryable, groupIds) {
  if (groupIds.length === 0) return [];
  const { rows } = await queryable.query(
    'SELECT id FROM person_groups WHERE id = ANY($1::uuid[])',
    [groupIds],
  );
  const found = new Set(rows.map((row) => row.id));
  return groupIds.filter((id) => !found.has(id));
}

export async function loadAssigneeGroups(queryable, groupIds) {
  const ids = sanitizeGroupIds(groupIds);
  if (ids.length === 0) return [];
  const { rows } = await queryable.query(
    'SELECT id, name FROM person_groups WHERE id = ANY($1::uuid[]) ORDER BY name ASC',
    [ids],
  );
  return rows.map((row) => ({ id: row.id, name: row.name }));
}
