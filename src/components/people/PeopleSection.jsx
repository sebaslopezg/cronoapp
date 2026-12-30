import { useMemo, useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';
import { EditIcon, PlusIcon, TrashIcon } from '../ui/Icons.jsx';
import Select from '../ui/Select.jsx';
import PersonGroupsSection from './PersonGroupsSection.jsx';
import PersonRoleSelector from './PersonRoleSelector.jsx';
import PersonRolesSection from './PersonRolesSection.jsx';

export default function PeopleSection({
  people,
  groups = [],
  personRoles = [],
  roles,
  canWrite,
  canDelete,
  canManageUsers,
  onCreatePerson,
  onUpdatePerson,
  onDeletePerson,
  onConvertToUser,
  onCreateGroup,
  onUpdateGroup,
  onDeleteGroup,
  onCreatePersonRole,
  onUpdatePersonRole,
  onDeletePersonRole,
}) {
  const [subTab, setSubTab] = useState('directory'); // 'directory' | 'groups' | 'roles'
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [personRoleIds, setPersonRoleIds] = useState([]);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [convertingPerson, setConvertingPerson] = useState(null);
  const [convertDoc, setConvertDoc] = useState('');
  const [convertUsername, setConvertUsername] = useState('');
  const [convertPassword, setConvertPassword] = useState('');
  const [convertRoleId, setConvertRoleId] = useState('');
  const [convertError, setConvertError] = useState('');
  const [isConverting, setIsConverting] = useState(false);

  const filteredPeople = useMemo(() => {
    const q = directoryQuery.trim().toLowerCase();
    if (!q) return people;
    return people.filter((person) => {
      const haystack = [
        person.fullName || '',
        person.documentNumber || '',
        person.phone || '',
        person.email || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [people, directoryQuery]);

  function openCreate() {
    setEditingPerson(null);
    setFullName('');
    setPhone('');
    setEmail('');
    setDocumentNumber('');
    setPersonRoleIds([]);
    setFormError('');
    setIsFormOpen(true);
  }

  function openEdit(person) {
    setEditingPerson(person);
    setFullName(person.fullName || '');
    setPhone(person.phone || '');
    setEmail(person.email || '');
    setDocumentNumber(person.documentNumber || '');
    setPersonRoleIds((person.roles || []).map((role) => role.id));
    setFormError('');
    setIsFormOpen(true);
  }

  function openConvert(person) {
    setConvertingPerson(person);
    setConvertDoc(person.documentNumber || '');
    setConvertUsername('');
    setConvertPassword('');
    setConvertRoleId(roles[0]?.id || '');
    setConvertError('');
  }

  async function handleSavePerson(event) {
    event.preventDefault();
    if (!fullName.trim()) {
      setFormError('El nombre completo es obligatorio.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    const payload = {
      fullName: fullName.trim(),
      phone: phone.trim() || null,
      email: email.trim() || null,
      documentNumber: documentNumber.trim() || null,
      roleIds: personRoleIds,
    };

    try {
      if (editingPerson) {
        await onUpdatePerson(editingPerson.id, payload);
      } else {
        await onCreatePerson(payload);
      }
      setIsFormOpen(false);
    } catch (error) {
      setFormError(error.message || 'No se pudo guardar la persona.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConvertSubmit(event) {
    event.preventDefault();
    if (!convertDoc.trim()) {
      setConvertError('El número de documento es obligatorio para convertir en usuario.');
      return;
    }
    if (convertUsername.trim().length < 3) {
      setConvertError('El usuario debe tener al menos 3 caracteres.');
      return;
    }
    if (convertPassword.length < 6) {
      setConvertError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (!convertRoleId) {
      setConvertError('Selecciona un rol.');
      return;
    }

    setIsConverting(true);
    setConvertError('');
    try {
      await onConvertToUser(convertingPerson.id, {
        documentNumber: convertDoc.trim(),
        username: convertUsername.trim(),
        password: convertPassword,
        roleId: convertRoleId,
      });
      setConvertingPerson(null);
    } catch (error) {
      setConvertError(error.message || 'No se pudo convertir en usuario.');
    } finally {
      setIsConverting(false);
    }
  }

  return (
    <section aria-label="Personas" className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Personas</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Registra encargados de actividades y conviértelos en usuarios si lo necesitas.
        </p>
      </div>

      <div
        role="group"
        aria-label="Secciones de personas"
        className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800"
      >
        <button
          type="button"
          aria-pressed={subTab === 'directory'}
          onClick={() => setSubTab('directory')}
          className={`min-h-[44px] rounded-lg px-1.5 text-center text-[11px] leading-tight font-semibold transition ${
            subTab === 'directory'
              ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Directorio
        </button>
        <button
          type="button"
          aria-pressed={subTab === 'groups'}
          onClick={() => setSubTab('groups')}
          className={`min-h-[44px] rounded-lg px-1.5 text-center text-[11px] leading-tight font-semibold transition ${
            subTab === 'groups'
              ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Grupos de personas
        </button>
        <button
          type="button"
          aria-pressed={subTab === 'roles'}
          onClick={() => setSubTab('roles')}
          className={`min-h-[44px] rounded-lg px-1.5 text-center text-[11px] leading-tight font-semibold transition ${
            subTab === 'roles'
              ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Roles de personas
        </button>
      </div>

      {subTab === 'groups' ? (
        <PersonGroupsSection
          groups={groups}
          people={people}
          personRoles={personRoles}
          canWrite={canWrite}
          canDelete={canDelete}
          onCreateGroup={onCreateGroup}
          onUpdateGroup={onUpdateGroup}
          onDeleteGroup={onDeleteGroup}
        />
      ) : subTab === 'roles' ? (
        <PersonRolesSection
          roles={personRoles}
          canWrite={canWrite}
          canDelete={canDelete}
          onCreateRole={onCreatePersonRole}
          onUpdateRole={onUpdatePersonRole}
          onDeleteRole={onDeletePersonRole}
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Directorio de personas ({people.length})
            </h3>
            {canWrite ? (
              <button
                type="button"
                onClick={openCreate}
                className="bg-primary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white"
              >
                <PlusIcon className="h-4 w-4" />
                Nueva persona
              </button>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="people-directory-search"
              className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Buscar persona
            </label>
            <input
              id="people-directory-search"
              type="text"
              value={directoryQuery}
              onChange={(event) => setDirectoryQuery(event.target.value)}
              className="field-input min-h-[40px] py-1.5 text-sm"
            />
          </div>

          {people.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No hay personas registradas
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Crea personas para asignarlas rápidamente como encargados en eventos y sub-eventos.
              </p>
            </div>
          ) : filteredPeople.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No se encontraron personas
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Prueba con otro nombre, documento, teléfono o correo.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {filteredPeople.map((person) => (
            <li
              key={person.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                    {person.fullName}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    {person.documentNumber ? <span>Doc: {person.documentNumber}</span> : null}
                    {person.phone ? <span>Tel: {person.phone}</span> : null}
                    {person.email ? <span>{person.email}</span> : null}
                  </div>
                  {person.username ? (
                    <span className="mt-2 inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Usuario: @{person.username} ({person.roleName})
                    </span>
                  ) : null}
                  {Array.isArray(person.roles) && person.roles.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {person.roles.map((role) => (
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
                </div>

                <div className="flex items-center gap-1">
                  {canWrite ? (
                    <button
                      type="button"
                      onClick={() => openEdit(person)}
                      aria-label={`Editar ${person.fullName}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <EditIcon />
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      onClick={() => onDeletePerson(person)}
                      aria-label={`Eliminar ${person.fullName}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                    >
                      <TrashIcon />
                    </button>
                  ) : null}
                </div>
              </div>

              {canManageUsers && !person.userId ? (
                <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openConvert(person)}
                    className="bg-primary-soft text-primary min-h-[36px] rounded-lg px-3 text-xs font-semibold"
                  >
                    Convertir en usuario del sistema
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <BottomSheet
        isOpen={isFormOpen}
        title={editingPerson ? 'Editar persona' : 'Nueva persona'}
        onClose={() => setIsFormOpen(false)}
      >
        <form onSubmit={handleSavePerson} className="space-y-4">
          <div>
            <label
              htmlFor="person-name"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nombre completo *
            </label>
            <input
              id="person-name"
              type="text"
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="person-doc"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Número de documento (opcional)
            </label>
            <input
              id="person-doc"
              type="text"
              value={documentNumber}
              onChange={(event) => setDocumentNumber(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="person-phone"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Teléfono (opcional)
            </label>
            <input
              id="person-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="person-email"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Correo electrónico (opcional)
            </label>
            <input
              id="person-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <p
              id="person-roles-label"
              className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Roles de la persona ({personRoleIds.length} seleccionados)
            </p>
            <PersonRoleSelector
              labelledBy="person-roles-label"
              roles={personRoles}
              selectedIds={personRoleIds}
              onChange={setPersonRoleIds}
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
            {isSaving ? 'Guardando...' : editingPerson ? 'Guardar cambios' : 'Crear persona'}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet
        isOpen={Boolean(convertingPerson)}
        title={`Convertir a ${convertingPerson?.fullName || ''} en usuario`}
        onClose={() => setConvertingPerson(null)}
      >
        <form onSubmit={handleConvertSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="convert-doc"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Número de documento *
            </label>
            <input
              id="convert-doc"
              type="text"
              required
              value={convertDoc}
              onChange={(event) => setConvertDoc(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="convert-username"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nombre de usuario *
            </label>
            <input
              id="convert-username"
              type="text"
              required
              value={convertUsername}
              onChange={(event) => setConvertUsername(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="convert-password"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Contraseña *
            </label>
            <input
              id="convert-password"
              type="password"
              required
              value={convertPassword}
              onChange={(event) => setConvertPassword(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="convert-role"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Rol *
            </label>
            <Select
              id="convert-role"
              value={convertRoleId}
              onChange={setConvertRoleId}
              ariaLabel="Rol"
              options={roles.map((role) => ({ value: role.id, label: role.name }))}
            />
          </div>

          {convertError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
              {convertError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isConverting}
            className="bg-primary w-full min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {isConverting ? 'Creando usuario...' : 'Crear usuario y asignar rol'}
          </button>
        </form>
      </BottomSheet>
        </>
      )}
    </section>
  );
}
