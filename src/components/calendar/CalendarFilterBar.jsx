import { useCallback, useEffect, useRef, useState } from 'react';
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
  const scrollRef = useRef(null);
  const [fade, setFade] = useState({ left: false, right: false });

  const updateFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const hasLeft = el.scrollLeft > 4;
    const hasRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setFade({ left: hasLeft, right: hasRight });
  }, []);

  useEffect(() => {
    updateFade();
    window.addEventListener('resize', updateFade);
    return () => window.removeEventListener('resize', updateFade);
  }, [calendars, canEdit, updateFade]);

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        onScroll={updateFade}
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
      >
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

      {fade.left ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-slate-50 to-transparent dark:from-slate-950"
        />
      ) : null}

      {fade.right ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-slate-50 to-transparent dark:from-slate-950"
        />
      ) : null}
    </div>
  );
}
