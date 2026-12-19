import { useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';
import { TrashIcon } from '../ui/Icons.jsx';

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
  onDeleteCalendar,
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(event) {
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

  return (
    <BottomSheet isOpen={isOpen} title="Gestionar calendarios" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="calendar-name" className="mb-1.5 block text-sm font-medium text-slate-700">
            Nuevo calendario
          </label>
          <input
            id="calendar-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Ministerio Juvenil, Damas, Conquistadores"
            maxLength={80}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Color</span>
          <div className="flex flex-wrap gap-2">
            {COLOR_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setColor(preset)}
                aria-label={`Seleccionar color ${preset}`}
                className={`h-10 w-10 rounded-full transition ${
                  color === preset ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                }`}
                style={{ backgroundColor: preset }}
              />
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="calendar-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
            Descripción (opcional)
          </label>
          <input
            id="calendar-desc"
            type="text"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Breve nota sobre este calendario"
            maxLength={200}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {errorMessage ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errorMessage}</p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isSubmitting ? 'Guardando...' : 'Agregar calendario'}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-4">
        <h3 className="mb-3 text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Calendarios activos ({calendars.length})
        </h3>
        <ul className="space-y-2">
          {calendars.map((calendar) => (
            <li
              key={calendar.id}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: calendar.color }}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{calendar.name}</p>
                  {calendar.description ? (
                    <p className="truncate text-xs text-slate-500">{calendar.description}</p>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteCalendar(calendar)}
                aria-label={`Eliminar calendario ${calendar.name}`}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </BottomSheet>
  );
}
