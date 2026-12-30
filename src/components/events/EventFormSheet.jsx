import { useEffect, useState } from 'react';
import AssigneePicker from '../ui/AssigneePicker.jsx';
import BottomSheet from '../ui/BottomSheet.jsx';
import DatePicker from '../ui/DatePicker.jsx';
import LocationPicker from '../ui/LocationPicker.jsx';
import Select from '../ui/Select.jsx';
import TimePicker from '../ui/TimePicker.jsx';
import { getAssigneeGroupIds } from '../../utils/assignees.js';
import { toDateKey } from '../../utils/dateFormat.js';

function toTimeString(isoString) {
  const d = new Date(isoString);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export default function EventFormSheet({
  isOpen,
  calendars,
  templates = [],
  people = [],
  users = [],
  groups = [],
  locations = [],
  timeFormat = '12h',
  initialEvent,
  defaultDate,
  onClose,
  onSubmit,
  onCreateLocation,
}) {
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [templateSubEvents, setTemplateSubEvents] = useState([]);
  const [calendarId, setCalendarId] = useState('');
  const [title, setTitle] = useState('');
  const [assignees, setAssignees] = useState([]);
  const [assigneeGroupIds, setAssigneeGroupIds] = useState([]);
  const [isAllDay, setIsAllDay] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('11:00');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage('');

    if (initialEvent) {
      setSelectedTemplateId('');
      setTemplateSubEvents([]);
      setCalendarId(initialEvent.calendarId);
      setTitle(initialEvent.title);
      setAssignees(initialEvent.assignees || []);
      setAssigneeGroupIds(getAssigneeGroupIds(initialEvent));
      setIsAllDay(Boolean(initialEvent.isAllDay));
      setStartDate(toDateKey(initialEvent.startAt));
      setStartTime(toTimeString(initialEvent.startAt));
      setEndDate(toDateKey(initialEvent.endAt));
      setEndTime(toTimeString(initialEvent.endAt));
      setLocation(initialEvent.location || '');
      setDescription(initialEvent.description || '');
    } else {
      const baseDate = defaultDate ? new Date(defaultDate) : new Date();
      const dateStr = toDateKey(baseDate);
      setSelectedTemplateId('');
      setTemplateSubEvents([]);
      setCalendarId(calendars[0]?.id || '');
      setTitle('');
      setAssignees([]);
      setAssigneeGroupIds([]);
      setIsAllDay(false);
      setStartDate(dateStr);
      setStartTime('09:00');
      setEndDate(dateStr);
      setEndTime('11:00');
      setLocation('');
      setDescription('');
    }
  }, [isOpen, initialEvent, defaultDate, calendars]);

  function handleSelectTemplate(templateId) {
    setSelectedTemplateId(templateId);
    if (!templateId) {
      setTemplateSubEvents([]);
      return;
    }
    const tpl = templates.find((item) => item.id === templateId);
    if (!tpl) return;
    if (tpl.calendarId) setCalendarId(tpl.calendarId);
    setTitle(tpl.title || '');
    setAssignees(tpl.assignees || []);
    setAssigneeGroupIds(getAssigneeGroupIds(tpl));
    setIsAllDay(Boolean(tpl.isAllDay));
    setStartTime(tpl.defaultStartTime || '09:00');
    setEndTime(tpl.defaultEndTime || '11:00');
    setLocation(tpl.location || '');
    setDescription(tpl.description || '');
    setTemplateSubEvents(Array.isArray(tpl.subEvents) ? tpl.subEvents : []);
  }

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
    if (!startDate) {
      setErrorMessage('Selecciona una fecha válida.');
      return;
    }

    let startAt;
    let endAt;
    if (isAllDay) {
      const startObj = new Date(`${startDate}T00:00:00`);
      const endObj = new Date(`${startDate}T23:59:59`);
      startAt = startObj.toISOString();
      endAt = endObj.toISOString();
    } else {
      const resolvedEndDate = endDate || startDate;
      const startObj = new Date(`${startDate}T${startTime || '09:00'}:00`);
      const endObj = new Date(`${resolvedEndDate}T${endTime || '11:00'}:00`);
      if (Number.isNaN(startObj.getTime()) || Number.isNaN(endObj.getTime())) {
        setErrorMessage('Las fechas u horas seleccionadas no son válidas.');
        return;
      }
      if (endObj < startObj) {
        setErrorMessage('La hora de finalización debe ser posterior a la hora de inicio.');
        return;
      }
      startAt = startObj.toISOString();
      endAt = endObj.toISOString();
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onSubmit({
        calendarId,
        title: title.trim(),
        assignees,
        assigneeGroupIds,
        isAllDay,
        startAt,
        endAt,
        location: location.trim() || null,
        description: description.trim() || null,
        ...(!initialEvent && templateSubEvents.length > 0 ? { subEvents: templateSubEvents } : {}),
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
        {!initialEvent && templates.length > 0 ? (
          <div>
            <label
              htmlFor="event-template"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Usar plantilla (opcional)
            </label>
            <Select
              id="event-template"
              value={selectedTemplateId}
              onChange={handleSelectTemplate}
              ariaLabel="Usar plantilla"
              options={[
                { value: '', label: 'Sin plantilla (evento en blanco)' },
                ...templates.map((tpl) => ({
                  value: tpl.id,
                  label: tpl.name,
                  color: tpl.calendarColor || undefined,
                })),
              ]}
            />
          </div>
        ) : null}

        <div>
          <label
            htmlFor="event-calendar"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Calendario
          </label>
          <Select
            id="event-calendar"
            value={calendarId}
            onChange={setCalendarId}
            ariaLabel="Calendario"
            options={calendars.map((calendar) => ({
              value: calendar.id,
              label: calendar.name,
              color: calendar.color,
            }))}
          />
        </div>

        <div>
          <label
            htmlFor="event-title"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Título del evento
          </label>
          <input
            id="event-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={160}
            className="field-input"
          />
        </div>

        <div>
          <label
            htmlFor="event-assignees"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Encargado o encargados
          </label>
          <AssigneePicker
            id="event-assignees"
            selectedNames={assignees}
            selectedGroupIds={assigneeGroupIds}
            people={people}
            users={users}
            groups={groups}
            onChange={setAssignees}
            onChangeGroups={setAssigneeGroupIds}
          />
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-800/60">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">Todo el día</span>
          <input
            type="checkbox"
            checked={isAllDay}
            onChange={(event) => setIsAllDay(event.target.checked)}
            className="h-5 w-5 accent-[var(--primary)]"
          />
        </label>

        {isAllDay ? (
          <div>
            <label
              htmlFor="event-date"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Fecha
            </label>
            <DatePicker
              id="event-date"
              value={startDate}
              onChange={(nextDate) => {
                setStartDate(nextDate);
                setEndDate(nextDate);
              }}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="event-start-date"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Fecha de inicio
                </label>
                <DatePicker
                  id="event-start-date"
                  value={startDate}
                  onChange={(nextDate) => {
                    setStartDate(nextDate);
                    if (!endDate || endDate < nextDate) setEndDate(nextDate);
                  }}
                />
              </div>
              <div>
                <label
                  htmlFor="event-start-time"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Hora de inicio
                </label>
                <TimePicker
                  id="event-start-time"
                  value={startTime}
                  onChange={setStartTime}
                  timeFormat={timeFormat}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="event-end-date"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Fecha de finalización
                </label>
                <DatePicker id="event-end-date" value={endDate} onChange={setEndDate} />
              </div>
              <div>
                <label
                  htmlFor="event-end-time"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Hora de finalización
                </label>
                <TimePicker
                  id="event-end-time"
                  value={endTime}
                  onChange={setEndTime}
                  timeFormat={timeFormat}
                />
              </div>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="event-location"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Lugar (opcional)
          </label>
          <LocationPicker
            id="event-location"
            value={location}
            locations={locations}
            onChange={setLocation}
            onCreateLocation={onCreateLocation}
          />
        </div>

        <div>
          <label
            htmlFor="event-description"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Descripción (opcional)
          </label>
          <textarea
            id="event-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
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
          {isSubmitting ? 'Guardando...' : initialEvent ? 'Guardar cambios' : 'Crear evento'}
        </button>
      </form>
    </BottomSheet>
  );
}
