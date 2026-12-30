import { useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';
import { EditIcon, PlusIcon, TrashIcon } from '../ui/Icons.jsx';

const COLOR_PRESETS = [
  '#2563EB',
  '#7C3AED',
  '#059669',
  '#D97706',
  '#DC2626',
  '#0891B2',
  '#DB2777',
  '#4F46E5',
];

export default function PersonRolesSection({
  roles,
  canWrite,
  canDelete,
  onCreateRole,
  onUpdateRole,
  onDeleteRole,
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  function openCreate() {
    setEditingRole(null);
    setName('');
    setColor(COLOR_PRESETS[0]);
    setFormError('');
    setIsFormOpen(true);
  }

  function openEdit(role) {
    setEditingRole(role);
    setName(role.name || '');
    setColor(role.color || COLOR_PRESETS[0]);
    setFormError('');
    setIsFormOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError('El nombre del rol es obligatorio.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    const payload = { name: name.trim(), color };

    try {
      if (editingRole) {
        await onUpdateRole(editingRole.id, payload);
      } else {
        await onCreateRole(payload);
      }
      setIsFormOpen(false);
    } catch (error) {
      if (error.status === 409) {
        setFormError('Ya existe un rol con ese nombre.');
      } else {
        setFormError(error.message || 'No se pudo guardar el rol.');
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Roles de personas ({roles.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Crea roles con color para asignarlos a personas y grupos.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={openCreate}
            className="bg-primary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white"
          >
            <PlusIcon className="h-4 w-4" />
            Nuevo rol
          </button>
        ) : null}
      </div>

      {roles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No hay roles de personas
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Crea roles como &ldquo;Músico&rdquo; o &ldquo;Anciano&rdquo; y asígnalos a personas y grupos.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {roles.map((role) => (
            <li
              key={role.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full"
                    style={{ backgroundColor: role.color || '#2563EB' }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                      {role.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {role.personCount ?? 0} {role.personCount === 1 ? 'persona' : 'personas'} ·{' '}
                      {role.groupCount ?? 0} {role.groupCount === 1 ? 'grupo' : 'grupos'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {canWrite ? (
                    <button
                      type="button"
                      onClick={() => openEdit(role)}
                      aria-label={`Editar rol ${role.name}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <EditIcon />
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      onClick={() => onDeleteRole(role)}
                      aria-label={`Eliminar rol ${role.name}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                    >
                      <TrashIcon />
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <BottomSheet
        isOpen={isFormOpen}
        title={editingRole ? 'Editar rol de persona' : 'Nuevo rol de persona'}
        onClose={() => setIsFormOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="person-role-name"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nombre del rol *
            </label>
            <input
              id="person-role-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Color del rol
            </span>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setColor(preset)}
                  aria-label={`Seleccionar color ${preset}`}
                  aria-pressed={color.toLowerCase() === preset.toLowerCase()}
                  className={`h-10 w-10 rounded-full transition ${
                    color.toLowerCase() === preset.toLowerCase()
                      ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white'
                      : ''
                  }`}
                  style={{ backgroundColor: preset }}
                />
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-700">
              <label
                htmlFor="person-role-custom-color"
                className="text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Color personalizado
              </label>
              <input
                id="person-role-custom-color"
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="h-9 w-12 cursor-pointer rounded-lg border-0 bg-transparent"
              />
            </div>
          </div>

          {formError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
              {formError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSaving}
            className="bg-primary w-full min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {isSaving ? 'Guardando...' : editingRole ? 'Guardar cambios' : 'Crear rol'}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
