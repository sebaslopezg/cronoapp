import { useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';
import { PlusIcon, TrashIcon } from '../ui/Icons.jsx';

const PERMISSION_LABELS = {
  'calendars:read': 'Ver calendarios',
  'calendars:write': 'Crear y editar calendarios',
  'calendars:delete': 'Eliminar calendarios',
  'events:read': 'Ver eventos',
  'events:write': 'Crear y editar eventos',
  'events:delete': 'Eliminar eventos',
  'sub_events:write': 'Crear y editar sub-eventos',
  'sub_events:delete': 'Eliminar sub-eventos',
  'people:read': 'Ver personas',
  'people:write': 'Crear y editar personas',
  'people:delete': 'Eliminar personas',
  'users:manage': 'Administrar usuarios y roles',
};

export default function UsersRolesSection({
  users,
  roles,
  availablePermissions,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onCreateRole,
  onDeleteRole,
}) {
  const [subTab, setSubTab] = useState('users'); // 'users' | 'roles'

  // Create user modal state
  const [isUserFormOpen, setIsUserFormOpen] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState('');
  const [userError, setUserError] = useState('');
  const [isSavingUser, setIsSavingUser] = useState(false);

  // Create role modal state
  const [isRoleFormOpen, setIsRoleFormOpen] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState(['calendars:read', 'events:read']);
  const [roleError, setRoleError] = useState('');
  const [isSavingRole, setIsSavingRole] = useState(false);

  function togglePermission(perm) {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((item) => item !== perm) : [...prev, perm],
    );
  }

  async function handleCreateUser(event) {
    event.preventDefault();
    if (username.trim().length < 3 || password.length < 6 || !roleId) {
      setUserError('Completa usuario (mín. 3), contraseña (mín. 6) y rol.');
      return;
    }

    setIsSavingUser(true);
    setUserError('');
    try {
      await onCreateUser({ username: username.trim(), password, roleId });
      setUsername('');
      setPassword('');
      setIsUserFormOpen(false);
    } catch (error) {
      setUserError(error.message || 'No se pudo crear el usuario.');
    } finally {
      setIsSavingUser(false);
    }
  }

  async function handleCreateRole(event) {
    event.preventDefault();
    if (!roleName.trim()) {
      setRoleError('Ingresa un nombre para el rol.');
      return;
    }

    setIsSavingRole(true);
    setRoleError('');
    try {
      await onCreateRole({
        name: roleName.trim(),
        description: roleDescription.trim() || null,
        permissions: selectedPermissions,
      });
      setRoleName('');
      setRoleDescription('');
      setSelectedPermissions(['calendars:read', 'events:read']);
      setIsRoleFormOpen(false);
    } catch (error) {
      setRoleError(error.message || 'No se pudo crear el rol.');
    } finally {
      setIsSavingRole(false);
    }
  }

  return (
    <section aria-label="Usuarios y roles" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold ${
              subTab === 'users' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            Usuarios ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('roles')}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold ${
              subTab === 'roles' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            Roles ({roles.length})
          </button>
        </div>

        {subTab === 'users' ? (
          <button
            type="button"
            onClick={() => {
              setRoleId(roles[0]?.id || '');
              setUserError('');
              setIsUserFormOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <PlusIcon className="h-4 w-4" />
            Nuevo usuario
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setRoleError('');
              setIsRoleFormOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <PlusIcon className="h-4 w-4" />
            Nuevo rol
          </button>
        )}
      </div>

      {subTab === 'users' ? (
        users.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
            <p className="text-sm font-semibold text-slate-700">No hay usuarios creados</p>
            <p className="mt-1 text-xs text-slate-500">
              Crea usuarios aquí o convierte una persona desde la sección Personas.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {users.map((user) => (
              <li
                key={user.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900">@{user.username}</p>
                    {user.personName ? (
                      <p className="text-xs text-slate-500">
                        {user.personName}
                        {user.documentNumber ? ` · Doc: ${user.documentNumber}` : ''}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteUser(user)}
                    aria-label={`Eliminar usuario ${user.username}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50"
                  >
                    <TrashIcon />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                  <select
                    aria-label={`Rol de ${user.username}`}
                    value={user.roleId}
                    onChange={(event) => onUpdateUser(user.id, { roleId: event.target.value })}
                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
                  >
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => onUpdateUser(user.id, { isActive: !user.isActive })}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                      user.isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {user.isActive ? 'Activo' : 'Inactivo'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : (
        <ul className="space-y-2.5">
          {roles.map((role) => (
            <li key={role.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {role.name}{' '}
                    {role.isSystem ? (
                      <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                        Sistema
                      </span>
                    ) : null}
                  </p>
                  {role.description ? (
                    <p className="mt-0.5 text-xs text-slate-500">{role.description}</p>
                  ) : null}
                </div>
                {!role.isSystem ? (
                  <button
                    type="button"
                    onClick={() => onDeleteRole(role)}
                    aria-label={`Eliminar rol ${role.name}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50"
                  >
                    <TrashIcon />
                  </button>
                ) : null}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {role.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    {PERMISSION_LABELS[perm] || perm}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      <BottomSheet
        isOpen={isUserFormOpen}
        title="Nuevo usuario"
        onClose={() => setIsUserFormOpen(false)}
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label htmlFor="new-user-name" className="mb-1.5 block text-sm font-medium text-slate-700">
              Usuario *
            </label>
            <input
              id="new-user-name"
              type="text"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Ej. secretario"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="new-user-pass" className="mb-1.5 block text-sm font-medium text-slate-700">
              Contraseña *
            </label>
            <input
              id="new-user-pass"
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="new-user-role" className="mb-1.5 block text-sm font-medium text-slate-700">
              Rol *
            </label>
            <select
              id="new-user-role"
              value={roleId}
              onChange={(event) => setRoleId(event.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>

          {userError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{userError}</p>
          ) : null}

          <button
            type="submit"
            disabled={isSavingUser}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isSavingUser ? 'Creando...' : 'Crear usuario'}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet
        isOpen={isRoleFormOpen}
        title="Nuevo rol"
        onClose={() => setIsRoleFormOpen(false)}
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          <div>
            <label htmlFor="new-role-name" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nombre del rol *
            </label>
            <input
              id="new-role-name"
              type="text"
              required
              value={roleName}
              onChange={(event) => setRoleName(event.target.value)}
              placeholder="Ej. Líder de Ministerio"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="new-role-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
              Descripción (opcional)
            </label>
            <input
              id="new-role-desc"
              type="text"
              value={roleDescription}
              onChange={(event) => setRoleDescription(event.target.value)}
              placeholder="Qué puede hacer este rol"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
            />
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-slate-700">Permisos</span>
            <div className="space-y-2">
              {availablePermissions.map((perm) => (
                <label
                  key={perm}
                  className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3"
                >
                  <span className="text-xs font-medium text-slate-800">
                    {PERMISSION_LABELS[perm] || perm}
                  </span>
                  <input
                    type="checkbox"
                    checked={selectedPermissions.includes(perm)}
                    onChange={() => togglePermission(perm)}
                    className="h-4 w-4 accent-slate-900"
                  />
                </label>
              ))}
            </div>
          </div>

          {roleError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{roleError}</p>
          ) : null}

          <button
            type="submit"
            disabled={isSavingRole}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isSavingRole ? 'Guardando...' : 'Crear rol'}
          </button>
        </form>
      </BottomSheet>
    </section>
  );
}
