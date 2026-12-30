export default function PersonRoleSelector({
  labelledBy,
  roles = [],
  selectedIds = [],
  onChange,
}) {
  if (roles.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 px-3.5 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
        Aún no hay roles de personas creados. Créalos en la pestaña &ldquo;Roles de personas&rdquo;.
      </p>
    );
  }

  function toggleRole(roleId) {
    if (selectedIds.includes(roleId)) {
      onChange(selectedIds.filter((id) => id !== roleId));
    } else {
      onChange([...selectedIds, roleId]);
    }
  }

  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className="max-h-56 space-y-0.5 overflow-y-auto rounded-xl border border-slate-200 p-1.5 dark:border-slate-700"
    >
      {roles.map((role) => {
        const isSelected = selectedIds.includes(role.id);
        return (
          <label
            key={role.id}
            className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition ${
              isSelected
                ? 'bg-primary-soft text-primary font-semibold'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => toggleRole(role.id)}
              className="h-5 w-5 shrink-0 accent-[var(--primary)]"
            />
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: role.color || '#2563EB' }}
            />
            <span className="min-w-0 flex-1 truncate">{role.name}</span>
          </label>
        );
      })}
    </div>
  );
}
