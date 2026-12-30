import { useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';
import { EditIcon, TrashIcon } from '../ui/Icons.jsx';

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

export default function CalendarManagerSheet({
  isOpen,
  calendars,
  onClose,
  onCreateCalendar,
  onUpdateCalendar,
  onDeleteCalendar,
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [editingCalendarId, setEditingCalendarId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(COLOR_PRESETS[0]);
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  function handleClose() {
    setEditingCalendarId(null);
    setEditError('');
    onClose();
  }

  function startEdit(calendar) {
    setEditingCalendarId(calendar.id);
    setEditName(calendar.name || '');
    setEditColor(calendar.color || COLOR_PRESETS[0]);
    setEditDescription(calendar.description || '');
    setEditError('');
  }

  function stopEdit() {
    setEditingCalendarId(null);
    setEditError('');
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    if (!name.trim()) {
      setErrorMessage('Ingresa un nombre para el calendario.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onCreateCalendar({
        name: name.trim(),
        color,
        description: description.trim() || null,
      });
      setName('');
      setDescription('');
      setColor(COLOR_PRESETS[0]);
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo crear el calendario.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdateSubmit(event, calendarId) {
    event.preventDefault();
    if (!editName.trim()) {
      setEditError('Ingresa un nombre para el calendario.');
      return;
    }

    setIsUpdating(true);
    setEditError('');
    try {
      await onUpdateCalendar(calendarId, {
        name: editName.trim(),
        color: editColor,
        description: editDescription.trim() || null,
      });
      setEditingCalendarId(null);
    } catch (error) {
      setEditError(error.message || 'No se pudo actualizar el calendario.');
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <BottomSheet isOpen={isOpen} title="Gestionar calendarios" onClose={handleClose}>
      <form onSubmit={handleCreateSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="calendar-name"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Nuevo calendario
          </label>
          <input
            id="calendar-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            className="field-input"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Color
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
              htmlFor="calendar-custom-color"
              className="text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Color personalizado
            </label>
            <input
              id="calendar-custom-color"
              type="color"
              value={color.toLowerCase()}
              onChange={(event) => setColor(event.target.value)}
              className="h-9 w-12 cursor-pointer rounded-lg border-0 bg-transparent"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="calendar-desc"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Descripción (opcional)
          </label>
          <input
            id="calendar-desc"
            type="text"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={200}
            className="field-input"
          />
        </div>

        {errorMessage ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
            {errorMessage}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="bg-primary w-full min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {isSubmitting ? 'Guardando...' : 'Agregar calendario'}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
        <h3 className="mb-3 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          Calendarios activos ({calendars.length})
        </h3>
        <ul className="space-y-2">
          {calendars.map((calendar) => {
            const isEditing = editingCalendarId === calendar.id;
            return (
              <li
                key={calendar.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700"
              >
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: calendar.color }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {calendar.name}
                      </p>
                      {calendar.description ? (
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {calendar.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => (isEditing ? stopEdit() : startEdit(calendar))}
                      aria-label={`Editar calendario ${calendar.name}`}
                      aria-expanded={isEditing}
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 ${
                        isEditing
                          ? 'bg-primary-soft text-primary'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <EditIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) stopEdit();
                        onDeleteCalendar(calendar);
                      }}
                      aria-label={`Eliminar calendario ${calendar.name}`}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(event) => handleUpdateSubmit(event, calendar.id)}
                    className="space-y-3 border-t border-slate-100 px-3.5 py-3 dark:border-slate-800"
                  >
                    <div>
                      <label
                        htmlFor={`edit-calendar-name-${calendar.id}`}
                        className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Nombre del calendario *
                      </label>
                      <input
                        id={`edit-calendar-name-${calendar.id}`}
                        type="text"
                        required
                        maxLength={80}
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        className="field-input"
                      />
                    </div>

                    <div>
                      <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Color
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setEditColor(preset)}
                            aria-label={`Seleccionar color ${preset}`}
                            aria-pressed={editColor.toLowerCase() === preset.toLowerCase()}
                            className={`h-9 w-9 rounded-full transition ${
                              editColor.toLowerCase() === preset.toLowerCase()
                                ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white'
                                : ''
                            }`}
                            style={{ backgroundColor: preset }}
                          />
                        ))}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2 dark:border-slate-700">
                        <label
                          htmlFor={`edit-calendar-color-${calendar.id}`}
                          className="text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Color personalizado
                        </label>
                        <input
                          id={`edit-calendar-color-${calendar.id}`}
                          type="color"
                          value={editColor.toLowerCase()}
                          onChange={(event) => setEditColor(event.target.value)}
                          className="h-8 w-11 cursor-pointer rounded-lg border-0 bg-transparent"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`edit-calendar-desc-${calendar.id}`}
                        className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Descripción (opcional)
                      </label>
                      <input
                        id={`edit-calendar-desc-${calendar.id}`}
                        type="text"
                        maxLength={200}
                        value={editDescription}
                        onChange={(event) => setEditDescription(event.target.value)}
                        className="field-input"
                      />
                    </div>

                    {editError ? (
                      <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
                        {editError}
                      </p>
                    ) : null}

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={isUpdating}
                        className="bg-primary min-h-[44px] flex-1 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {isUpdating ? 'Guardando...' : 'Guardar cambios'}
                      </button>
                      <button
                        type="button"
                        onClick={stopEdit}
                        className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </BottomSheet>
  );
}
