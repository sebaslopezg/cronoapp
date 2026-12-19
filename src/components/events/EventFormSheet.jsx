import { useEffect, useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';
import { toDateKey, toLocalDateTimeInput } from '../../utils/dateFormat.js';

export default function EventFormSheet({
  isOpen,
  calendars,
  people = [],
  initialEvent,
  defaultDate,
  onClose,
  onSubmit,
}) {
  const [calendarId, setCalendarId] = useState('');
  const [title, setTitle] = useState('');
  const [assigneesText, setAssigneesText] = useState('');
  const [isAllDay, setIsAllDay] = useState(false);
  const [startValue, setStartValue] = useState('');
  const [endValue, setEndValue] = useState('');
  const [dateOnlyValue, setDateOnlyValue] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage('');

    if (initialEvent) {
      setCalendarId(initialEvent.calendarId);
      setTitle(initialEvent.title);
      setAssigneesText((initialEvent.assignees || []).join(', '));
      setIsAllDay(Boolean(initialEvent.isAllDay));
      setStartValue(toLocalDateTimeInput(initialEvent.startAt));
      setEndValue(toLocalDateTimeInput(initialEvent.endAt));
      setDateOnlyValue(toDateKey(initialEvent.startAt));
      setLocation(initialEvent.location || '');
      setDescription(initialEvent.description || '');
    } else {
      const baseDate = defaultDate ? new Date(defaultDate) : new Date();
      const dateStr = toDateKey(baseDate);
      setCalendarId(calendars[0]?.id || '');
      setTitle('');
      setAssigneesText('');
      setIsAllDay(false);
      setDateOnlyValue(dateStr);
      setStartValue(`${dateStr}T09:00`);
      setEndValue(`${dateStr}T11:00`);
      setLocation('');
      setDescription('');
    }
  }, [isOpen, initialEvent, defaultDate, calendars]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!calendarId) {
      setErrorMessage('Selecciona un calendario.');
      return;
    }
    if (!title.trim()) {
      setErrorMessage('Ingresa el título del evento.');
      return;
    }

    let startAt;
    let endAt;
    if (isAllDay) {
      if (!dateOnlyValue) {
        setErrorMessage('Selecciona una fecha válida.');
        return;
      }
      const startObj = new Date(`${dateOnlyValue}T00:00:00`);
      const endObj = new Date(`${dateOnlyValue}T23:59:59`);
      if (Number.isNaN(startObj.getTime()) || Number.isNaN(endObj.getTime())) {
        setErrorMessage('La fecha seleccionada no es válida.');
        return;
      }
      startAt = startObj.toISOString();
      endAt = endObj.toISOString();
    } else {
      if (!startValue || !endValue) {
        setErrorMessage('Selecciona la fecha y hora de inicio y finalización.');
        return;
      }
      const startObj = new Date(startValue);
      const endObj = new Date(endValue);
      if (Number.isNaN(startObj.getTime()) || Number.isNaN(endObj.getTime())) {
        setErrorMessage('Las fechas u horas ingresadas no son válidas.');
        return;
      }
      if (endObj < startObj) {
        setErrorMessage('La hora de finalización debe ser posterior a la hora de inicio.');
        return;
      }
      startAt = startObj.toISOString();
      endAt = endObj.toISOString();
    }

    const assignees = assigneesText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onSubmit({
        calendarId,
        title: title.trim(),
        assignees,
        isAllDay,
        startAt,
        endAt,
        location: location.trim() || null,
        description: description.trim() || null,
      });
      onClose();
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo guardar el evento.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      title={initialEvent ? 'Editar evento' : 'Nuevo evento'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="event-calendar" className="mb-1.5 block text-sm font-medium text-slate-700">
            Calendario
          </label>
          <select
            id="event-calendar"
            value={calendarId}
            onChange={(event) => setCalendarId(event.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            {calendars.map((calendar) => (
              <option key={calendar.id} value={calendar.id}>
                {calendar.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="event-title" className="mb-1.5 block text-sm font-medium text-slate-700">
            Título del evento
          </label>
          <input
            id="event-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ej. Culto de Adoración, Campamento Distrital"
            maxLength={160}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="event-assignees" className="mb-1.5 block text-sm font-medium text-slate-700">
            Encargado o encargados
          </label>
          <input
            id="event-assignees"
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

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5">
          <span className="text-sm font-medium text-slate-800">Todo el día</span>
          <input
            type="checkbox"
            checked={isAllDay}
            onChange={(event) => setIsAllDay(event.target.checked)}
            className="h-5 w-5 accent-slate-900"
          />
        </label>

        {isAllDay ? (
          <div>
            <label htmlFor="event-date" className="mb-1.5 block text-sm font-medium text-slate-700">
              Fecha
            </label>
            <input
              id="event-date"
              type="date"
              value={dateOnlyValue}
              onChange={(event) => setDateOnlyValue(event.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="event-start" className="mb-1.5 block text-sm font-medium text-slate-700">
                Inicio
              </label>
              <input
                id="event-start"
                type="datetime-local"
                value={startValue}
                onChange={(event) => setStartValue(event.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="event-end" className="mb-1.5 block text-sm font-medium text-slate-700">
                Finalización
              </label>
              <input
                id="event-end"
                type="datetime-local"
                value={endValue}
                onChange={(event) => setEndValue(event.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="event-location" className="mb-1.5 block text-sm font-medium text-slate-700">
            Lugar (opcional)
          </label>
          <input
            id="event-location"
            type="text"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Ej. Templo Principal, Salón de Jóvenes"
            maxLength={160}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="event-description" className="mb-1.5 block text-sm font-medium text-slate-700">
            Descripción (opcional)
          </label>
          <textarea
            id="event-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Notas generales sobre la actividad"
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
          {isSubmitting ? 'Guardando...' : initialEvent ? 'Guardar cambios' : 'Crear evento'}
        </button>
      </form>
    </BottomSheet>
  );
}
