import { useEffect, useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';

export default function SubEventFormSheet({
  isOpen,
  people = [],
  initialSubEvent,
  parentSubEvent,
  onClose,
  onSubmit,
}) {
  const [title, setTitle] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [minuteOffset, setMinuteOffset] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [assigneesText, setAssigneesText] = useState('');
  const [comments, setComments] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage('');

    if (initialSubEvent) {
      setTitle(initialSubEvent.title || '');
      setScheduledTime(initialSubEvent.scheduledTime || '');
      setMinuteOffset(
        initialSubEvent.minuteOffset !== null && initialSubEvent.minuteOffset !== undefined
          ? String(initialSubEvent.minuteOffset)
          : '',
      );
      setDurationMinutes(
        initialSubEvent.durationMinutes !== null && initialSubEvent.durationMinutes !== undefined
          ? String(initialSubEvent.durationMinutes)
          : '',
      );
      setAssigneesText((initialSubEvent.assignees || []).join(', '));
      setComments(initialSubEvent.comments || '');
    } else {
      setTitle('');
      setScheduledTime('');
      setMinuteOffset('');
      setDurationMinutes('');
      setAssigneesText('');
      setComments('');
    }
  }, [isOpen, initialSubEvent]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setErrorMessage('Ingresa el nombre del sub-evento.');
      return;
    }

    const assignees = assigneesText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const payload = {
      title: title.trim(),
      scheduledTime: scheduledTime || null,
      minuteOffset: minuteOffset !== '' ? Number(minuteOffset) : null,
      durationMinutes: durationMinutes !== '' ? Number(durationMinutes) : null,
      assignees,
      comments: comments.trim() || null,
    };

    if (!initialSubEvent) {
      payload.parentSubEventId = parentSubEvent ? parentSubEvent.id : null;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo guardar el sub-evento.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const sheetTitle = initialSubEvent
    ? 'Editar sub-evento'
    : parentSubEvent
      ? `Sub-evento dentro de "${parentSubEvent.title}"`
      : 'Agregar sub-evento';

  return (
    <BottomSheet isOpen={isOpen} title={sheetTitle} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="subevent-title" className="mb-1.5 block text-sm font-medium text-slate-700">
            Actividad / Sub-evento
          </label>
          <input
            id="subevent-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ej. Himno inicial, Oración, Alabanza especial"
            maxLength={160}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="subevent-time" className="mb-1.5 block text-xs font-medium text-slate-700">
              Hora exacta
            </label>
            <input
              id="subevent-time"
              type="time"
              value={scheduledTime}
              onChange={(event) => setScheduledTime(event.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="subevent-minute" className="mb-1.5 block text-xs font-medium text-slate-700">
              Minuto
            </label>
            <input
              id="subevent-minute"
              type="number"
              min={0}
              max={10080}
              value={minuteOffset}
              onChange={(event) => setMinuteOffset(event.target.value)}
              placeholder="Ej. 15"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="subevent-duration" className="mb-1.5 block text-xs font-medium text-slate-700">
              Duración (m)
            </label>
            <input
              id="subevent-duration"
              type="number"
              min={1}
              max={1440}
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
              placeholder="Ej. 10"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="subevent-assignees" className="mb-1.5 block text-sm font-medium text-slate-700">
            Persona a cargo
          </label>
          <input
            id="subevent-assignees"
            type="text"
            value={assigneesText}
            onChange={(event) => setAssigneesText(event.target.value)}
            placeholder="Separados por coma o selecciona abajo"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
          {people.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {people.map((person) => {
                const currentList = assigneesText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                const isSelected = currentList.includes(person.fullName);
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => {
                      const next = isSelected
                        ? currentList.filter((name) => name !== person.fullName)
                        : [...currentList, person.fullName];
                      setAssigneesText(next.join(', '));
                    }}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      isSelected
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {isSelected ? '✓ ' : '+ '}
                    {person.fullName}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div>
          <label htmlFor="subevent-comments" className="mb-1.5 block text-sm font-medium text-slate-700">
            Comentarios
          </label>
          <textarea
            id="subevent-comments"
            rows={3}
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            placeholder="Indicaciones de sonido, proyección, materiales..."
            maxLength={2000}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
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
          {isSubmitting ? 'Guardando...' : initialSubEvent ? 'Guardar cambios' : 'Agregar sub-evento'}
        </button>
      </form>
    </BottomSheet>
  );
}
