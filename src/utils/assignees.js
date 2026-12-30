export function getAssigneeGroupIds(item) {
  if (Array.isArray(item?.assigneeGroupIds)) return item.assigneeGroupIds;
  if (Array.isArray(item?.assigneeGroups)) return item.assigneeGroups.map((group) => group.id);
  return [];
}

export function getAssigneeDisplayList(item) {
  const names = Array.isArray(item?.assignees) ? item.assignees : [];
  const groupLabels = (Array.isArray(item?.assigneeGroups) ? item.assigneeGroups : []).map(
    (group) => `Grupo: ${group.name}`,
  );
  return [...names, ...groupLabels];
}
