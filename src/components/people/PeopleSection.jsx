import { useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';
import { EditIcon, PlusIcon, TrashIcon } from '../ui/Icons.jsx';

export default function PeopleSection({
  people,
  roles,
  canWrite,
  canDelete,
  canManageUsers,
  onCreatePerson,
  onUpdatePerson,
  onDeletePerson,
  onConvertToUser,
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Convert person to user sheet state
  const [convertingPerson, setConvertingPerson] = useState(null);
  const [convertDoc, setConvertDoc] = useState('');
  const [convertUsername, setConvertUsername] = useState('');
  const [convertPassword, setConvertPassword] = useState('');
  const [convertRoleId, setConvertRoleId] = useState('');
  const [convertError, setConvertError] = useState('');
  const [isConverting, setIsConverting] = useState(false);

  function openCreate() {
    setEditingPerson(null);
    setFullName('');
    setPhone('');
    setEmail('');
    setDocumentNumber('');
    setFormError('');
    setIsFormOpen(true);
  }

  function openEdit(person) {
    setEditingPerson(person);
    setFullName(person.fullName || '');
    setPhone(person.phone || '');
    setEmail(person.email || '');
    setDocumentNumber(person.documentNumber || '');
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
    <section aria-label="Directorio de personas" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">Personas (Encargados)</h2>
          <p className="text-xs text-slate-500">
            Registra encargados de actividades y conviértelos en usuarios si lo necesitas.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <PlusIcon className="h-4 w-4" />
            Nueva persona
          </button>
        ) : null}
      </div>

      {people.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
          <p className="text-sm font-semibold text-slate-700">No hay personas registradas</p>
          <p className="mt-1 text-xs text-slate-500">
            Crea personas para asignarlas rápidamente como encargados en eventos y sub-eventos.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {people.map((person) => (
            <li
              key={person.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{person.fullName}</p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                    {person.documentNumber ? <span>Doc: {person.documentNumber}</span> : null}
                    {person.phone ? <span>Tel: {person.phone}</span> : null}
                    {person.email ? <span>{person.email}</span> : null}
                  </div>
                  {person.username ? (
                    <span className="mt-2 inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      Usuario: @{person.username} ({person.roleName})
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
                  {canWrite ? (
                    <button
                      type="button"
                      onClick={() => openEdit(person)}
                      aria-label={`Editar ${person.fullName}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                    >
                      <EditIcon />
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      onClick={() => onDeletePerson(person)}
                      aria-label={`Eliminar ${person.fullName}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50"
                    >
                      <TrashIcon />
                    </button>
                  ) : null}
                </div>
              </div>

              {canManageUsers && !person.userId ? (
                <div className="mt-3 border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => openConvert(person)}
                    className="min-h-[36px] rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-200"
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
            <label htmlFor="person-name" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nombre completo *
            </label>
            <input
              id="person-name"
              type="text"
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Ej. Hna. Marta Gómez"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="person-doc" className="mb-1.5 block text-sm font-medium text-slate-700">
              Número de documento (opcional)
            </label>
            <input
              id="person-doc"
              type="text"
              value={documentNumber}
              onChange={(event) => setDocumentNumber(event.target.value)}
              placeholder="Obligatorio si luego se convierte en usuario"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="person-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
              Teléfono (opcional)
            </label>
            <input
              id="person-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Ej. +57 300 123 4567"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="person-email" className="mb-1.5 block text-sm font-medium text-slate-700">
              Correo electrónico (opcional)
            </label>
            <input
              id="person-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {formError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>
          ) : null}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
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
            <label htmlFor="convert-doc" className="mb-1.5 block text-sm font-medium text-slate-700">
              Número de documento *
            </label>
            <input
              id="convert-doc"
              type="text"
              required
              value={convertDoc}
              onChange={(event) => setConvertDoc(event.target.value)}
              placeholder="Requerido para crear usuario"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="convert-username" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nombre de usuario *
            </label>
            <input
              id="convert-username"
              type="text"
              required
              value={convertUsername}
              onChange={(event) => setConvertUsername(event.target.value)}
              placeholder="Ej. marta.gomez"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="convert-password" className="mb-1.5 block text-sm font-medium text-slate-700">
              Contraseña *
            </label>
            <input
              id="convert-password"
              type="password"
              required
              value={convertPassword}
              onChange={(event) => setConvertPassword(event.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="convert-role" className="mb-1.5 block text-sm font-medium text-slate-700">
              Rol *
            </label>
            <select
              id="convert-role"
              value={convertRoleId}
              onChange={(event) => setConvertRoleId(event.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>

          {convertError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{convertError}</p>
          ) : null}

          <button
            type="submit"
            disabled={isConverting}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isConverting ? 'Creando usuario...' : 'Crear usuario y asignar rol'}
          </button>
        </form>
      </BottomSheet>
    </section>
  );
}
