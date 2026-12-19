import { CalendarSettingsIcon } from '../ui/Icons.jsx';

export default function CalendarFilterBar({
  calendars,
  selectedCalendarIds,
  canEdit = true,
  onToggleCalendar,
  onSelectAll,
  onOpenManager,
}) {
  const isAllSelected = selectedCalendarIds.length === 0;

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      <button
        type="button"
        onClick={onSelectAll}
        className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full px-4 text-sm font-semibold transition ${
          isAllSelected
            ? 'bg-primary text-white shadow-xs'
            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
        }`}
      >
        Todos
      </button>

      {calendars.map((calendar) => {
        const isSelected = selectedCalendarIds.includes(calendar.id);
        return (
          <button
            key={calendar.id}
            type="button"
            onClick={() => onToggleCalendar(calendar.id)}
            aria-pressed={isSelected}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition ${
              isSelected
                ? 'border-primary bg-primary-soft text-primary font-semibold'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: calendar.color }}
            />
            {calendar.name}
          </button>
        );
      })}

      {canEdit ? (
        <button
          type="button"
          onClick={onOpenManager}
          aria-label="Gestionar calendarios"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-dashed border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          <CalendarSettingsIcon className="h-4 w-4" />
          Gestionar
        </button>
      ) : null}
    </div>
  );
}
