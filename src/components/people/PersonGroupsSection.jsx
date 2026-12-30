import { useMemo, useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';
import { EditIcon, PlusIcon, TrashIcon } from '../ui/Icons.jsx';
import PersonRoleSelector from './PersonRoleSelector.jsx';

export default function PersonGroupsSection({
  groups,
  people,
  personRoles = [],
  canWrite,
  canDelete,
  onCreateGroup,
  onUpdateGroup,
  onDeleteGroup,
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPersonIds, setSelectedPersonIds] = useState([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState([]);
  const [personQuery, setPersonQuery] = useState('');
  const [groupQuery, setGroupQuery] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const filteredPeople = useMemo(() => {
    const q = personQuery.trim().toLowerCase();
    if (!q) return people;
    return people.filter((person) => person.fullName.toLowerCase().includes(q));
  }, [people, personQuery]);

  const filteredGroups = useMemo(() => {
    const q = groupQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((group) => {
      const haystack = [
        group.name || '',
        group.description || '',
        ...(group.roles || []).map((role) => role.name || ''),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [groups, groupQuery]);

  function openCreate() {
    setEditingGroup(null);
    setName('');
    setDescription('');
    setSelectedPersonIds([]);
    setSelectedRoleIds([]);
    setPersonQuery('');
    setFormError('');
    setIsFormOpen(true);
  }

  function openEdit(group) {
    setEditingGroup(group);
    setName(group.name || '');
    setDescription(group.description || '');
    setSelectedPersonIds((group.members || []).map((member) => member.id));
    setSelectedRoleIds((group.roles || []).map((role) => role.id));
    setPersonQuery('');
    setFormError('');
    setIsFormOpen(true);
  }

  function togglePerson(personId) {
    setSelectedPersonIds((prev) =>
      prev.includes(personId) ? prev.filter((id) => id !== personId) : [...prev, personId],
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError('El nombre del grupo es obligatorio.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      personIds: selectedPersonIds,
      roleIds: selectedRoleIds,
    };

    try {
      if (editingGroup) {
        await onUpdateGroup(editingGroup.id, payload);
      } else {
        await onCreateGroup(payload);
      }
      setIsFormOpen(false);
    } catch (error) {
      if (error.status === 409) {
        setFormError('Ya existe un grupo con ese nombre.');
      } else {
        setFormError(error.message || 'No se pudo guardar el grupo.');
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
            Grupos de personas ({groups.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Reúne personas para asignar el grupo completo como encargado.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={openCreate}
            className="bg-primary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white"
          >
            <PlusIcon className="h-4 w-4" />
            Nuevo grupo
          </button>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="groups-search"
          className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
        >
          Buscar grupo
        </label>
        <input
          id="groups-search"
          type="text"
          value={groupQuery}
          onChange={(event) => setGroupQuery(event.target.value)}
          className="field-input min-h-[40px] py-1.5 text-sm"
        />
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No hay grupos de personas
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Crea un grupo y agrega integrantes para usarlo como encargado en eventos y plantillas.
          </p>
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No se encontraron grupos
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Prueba con otro nombre o descripción.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filteredGroups.map((group) => {
            const members = Array.isArray(group.members) ? group.members : [];
            return (
              <li
                key={group.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {group.name}
                      </p>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        {members.length} {members.length === 1 ? 'integrante' : 'integrantes'}
                      </span>
                    </div>
                    {group.description ? (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {group.description}
                      </p>
                    ) : null}
                    {Array.isArray(group.roles) && group.roles.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {group.roles.map((role) => (
                          <span
                            key={role.id}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: `${role.color || '#2563EB'}1A`,
                              color: role.color || '#2563EB',
                            }}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: role.color || '#2563EB' }}
                            />
                            {role.name}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {members.length > 0
                        ? members.map((member) => member.fullName).join(', ')
                        : 'Sin integrantes'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    {canWrite ? (
                      <button
                        type="button"
                        onClick={() => openEdit(group)}
                        aria-label={`Editar grupo ${group.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <EditIcon />
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => onDeleteGroup(group)}
                        aria-label={`Eliminar grupo ${group.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                      >
                        <TrashIcon />
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <BottomSheet
        isOpen={isFormOpen}
        title={editingGroup ? 'Editar grupo' : 'Nuevo grupo'}
        onClose={() => setIsFormOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="group-name"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nombre del grupo *
            </label>
            <input
              id="group-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="group-description"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Descripción (opcional)
            </label>
            <textarea
              id="group-description"
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="field-input py-2"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Integrantes ({selectedPersonIds.length} seleccionados)
              </span>
            </div>

            <div>
              <label
                htmlFor="group-member-search"
                className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Buscar persona
              </label>
              <input
                id="group-member-search"
                type="text"
                value={personQuery}
                onChange={(event) => setPersonQuery(event.target.value)}
                className="field-input min-h-[40px] py-1.5 text-sm"
              />
            </div>

            {people.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 px-3.5 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Registra personas en el directorio para agregarlas a un grupo.
              </p>
            ) : filteredPeople.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 px-3.5 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No se encontraron personas con esa búsqueda.
              </p>
            ) : (
              <ul className="max-h-56 space-y-0.5 overflow-y-auto rounded-xl border border-slate-200 p-1.5 dark:border-slate-700">
                {filteredPeople.map((person) => {
                  const isSelected = selectedPersonIds.includes(person.id);
                  return (
                    <li key={person.id}>
                      <label
                        className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition ${
                          isSelected
                            ? 'bg-primary-soft text-primary font-semibold'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => togglePerson(person.id)}
                          className="h-5 w-5 shrink-0 accent-[var(--primary)]"
                        />
                        <span className="min-w-0 flex-1 truncate">{person.fullName}</span>
                        {person.username ? (
                          <span className="shrink-0 text-[11px] opacity-70">
                            @{person.username}
                          </span>
                        ) : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <p
              id="group-roles-label"
              className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Roles del grupo ({selectedRoleIds.length} seleccionados)
            </p>
            <PersonRoleSelector
              labelledBy="group-roles-label"
              roles={personRoles}
              selectedIds={selectedRoleIds}
              onChange={setSelectedRoleIds}
            />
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
            {isSaving ? 'Guardando...' : editingGroup ? 'Guardar cambios' : 'Crear grupo'}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
