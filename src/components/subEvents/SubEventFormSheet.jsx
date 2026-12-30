import { useEffect, useState } from 'react';
import AssigneePicker from '../ui/AssigneePicker.jsx';
import BottomSheet from '../ui/BottomSheet.jsx';
import TimePicker from '../ui/TimePicker.jsx';

export default function SubEventFormSheet({
  isOpen,
  people = [],
  users = [],
  timeFormat = '12h',
  initialSubEvent,
  parentSubEvent,
  onClose,
  onSubmit,
}) {
  const [title, setTitle] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [minuteOffset, setMinuteOffset] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [assignees, setAssignees] = useState([]);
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
      setAssignees(initialSubEvent.assignees || []);
      setComments(initialSubEvent.comments || '');
    } else {
      setTitle('');
      setScheduledTime('');
      setMinuteOffset('');
      setDurationMinutes('');
      setAssignees([]);
      setComments('');
    }
  }, [isOpen, initialSubEvent]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setErrorMessage('Ingresa el nombre del sub-evento.');
      return;
    }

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
          <label htmlFor="subevent-title" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Actividad / Sub-evento
          </label>
          <input
            id="subevent-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={160}
            className="field-input"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="subevent-time" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Hora exacta
            </label>
            <TimePicker
              id="subevent-time"
              value={scheduledTime}
              onChange={setScheduledTime}
              timeFormat={timeFormat}
              allowClear
              ariaLabel="Hora exacta"
            />
          </div>
          <div>
            <label htmlFor="subevent-minute" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Minuto
            </label>
            <input
              id="subevent-minute"
              type="number"
              min={0}
              max={10080}
              value={minuteOffset}
              onChange={(event) => setMinuteOffset(event.target.value)}
              className="field-input px-2.5"
            />
          </div>
          <div>
            <label htmlFor="subevent-duration" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Duración (m)
            </label>
            <input
              id="subevent-duration"
              type="number"
              min={1}
              max={1440}
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
              className="field-input px-2.5"
            />
          </div>
        </div>

        <div>
          <label htmlFor="subevent-assignees" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Persona a cargo
          </label>
          <AssigneePicker
            id="subevent-assignees"
            selectedNames={assignees}
            people={people}
            users={users}
            onChange={setAssignees}
          />
        </div>

        <div>
          <label htmlFor="subevent-comments" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Comentarios
          </label>
          <textarea
            id="subevent-comments"
            rows={3}
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            maxLength={2000}
            className="field-input py-2.5"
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
          {isSubmitting ? 'Guardando...' : initialSubEvent ? 'Guardar cambios' : 'Agregar sub-evento'}
        </button>
      </form>
    </BottomSheet>
  );
}
