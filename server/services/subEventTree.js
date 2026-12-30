export const MAX_SUB_EVENT_DEPTH = 10;

export function mapCalendarRow(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    color: row.color,
    description: row.description ?? null,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapEventRow(row) {
  return {
    id: row.id,
    calendarId: row.calendar_id,
    calendarName: row.calendar_name ?? undefined,
    calendarColor: row.calendar_color ?? undefined,
    title: row.title,
    description: row.description ?? null,
    location: row.location ?? null,
    assignees: Array.isArray(row.assignees) ? row.assignees : [],
    assigneeGroupIds: Array.isArray(row.assignee_group_ids) ? row.assignee_group_ids : [],
    assigneeGroups: Array.isArray(row.assignee_groups) ? row.assignee_groups : [],
    isAllDay: row.is_all_day,
    startAt: row.start_at,
    endAt: row.end_at,
    subEventCount: row.sub_event_count !== undefined ? Number(row.sub_event_count) : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapSubEventRow(row) {
  return {
    id: row.id,
    eventId: row.event_id,
    parentSubEventId: row.parent_sub_event_id ?? null,
    title: row.title,
    scheduledTime: row.scheduled_time ? String(row.scheduled_time).slice(0, 5) : null,
    minuteOffset: row.minute_offset ?? null,
    durationMinutes: row.duration_minutes ?? null,
    assignees: Array.isArray(row.assignees) ? row.assignees : [],
    comments: row.comments ?? null,
    sortOrder: row.sort_order,
    depth: row.depth !== undefined ? Number(row.depth) : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Assemble flat recursive CTE rows into a nested tree of sub-events.
 */
export function buildSubEventTree(rows) {
  const nodeMap = new Map();
  const roots = [];

  for (const row of rows) {
    nodeMap.set(row.id, {
      ...mapSubEventRow(row),
      children: [],
    });
  }

  for (const row of rows) {
    const node = nodeMap.get(row.id);
    if (row.parent_sub_event_id && nodeMap.has(row.parent_sub_event_id)) {
      nodeMap.get(row.parent_sub_event_id).children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortNodes = (nodes) => {
    nodes.sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      const timeA = a.scheduledTime ?? '';
      const timeB = b.scheduledTime ?? '';
      if (timeA !== timeB) return timeA.localeCompare(timeB);
      return String(a.createdAt).localeCompare(String(b.createdAt));
    });
    for (const node of nodes) {
      if (node.children.length > 0) {
        sortNodes(node.children);
      }
    }
  };

  sortNodes(roots);
  return roots;
}

export function slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'calendar';
}
