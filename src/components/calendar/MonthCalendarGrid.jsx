import { useMemo } from 'react';
import { formatMonthYear, toDateKey } from '../../utils/dateFormat.js';
import { ChevronLeftIcon, ChevronRightIcon } from '../ui/Icons.jsx';

const WEEKDAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function MonthCalendarGrid({
  selectedDate,
  events,
  onSelectDate,
  onShiftMonth,
  onGoToday,
  onToggleCompact,
}) {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();

  const eventsByDay = useMemo(() => {
    const map = new Map();
    for (const ev of events) {
      const key = toDateKey(ev.startAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    }
    return map;
  }, [events]);

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < firstDay; i += 1) list.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push(new Date(year, month, day));
    }
    return list;
  }, [year, month]);

  const selectedKey = toDateKey(selectedDate);
  const todayKey = toDateKey(new Date());

  return (
    <section
      aria-label="Calendario mensual completo"
      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {formatMonthYear(selectedDate)}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleCompact}
            className="text-primary bg-primary-soft min-h-[36px] rounded-lg px-2.5 text-xs font-semibold"
          >
            Vista semana
          </button>
          <button
            type="button"
            onClick={onGoToday}
            className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => onShiftMonth(-1)}
            aria-label="Mes anterior"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onShiftMonth(1)}
            aria-label="Mes siguiente"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="py-1">
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          if (!day) {
            return <div key={`empty-${index}`} className="min-h-[58px]" />;
          }

          const key = toDateKey(day);
          const isSelected = key === selectedKey;
          const isToday = key === todayKey;
          const dayEvents = eventsByDay.get(key) || [];

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(day)}
              aria-pressed={isSelected}
              className={`flex min-h-[58px] flex-col items-center rounded-xl border p-1 transition ${
                isSelected
                  ? 'border-primary bg-primary text-white shadow-xs'
                  : isToday
                    ? 'border-primary/40 bg-primary-soft text-primary'
                    : 'border-slate-100 bg-slate-50/60 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span className="text-xs font-bold">{day.getDate()}</span>
              {dayEvents.length > 0 ? (
                <div className="mt-1 flex flex-wrap justify-center gap-0.5">
                  {dayEvents.slice(0, 3).map((ev) => (
                    <span
                      key={ev.id}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: isSelected ? '#ffffff' : ev.calendarColor || '#2563EB',
                      }}
                    />
                  ))}
                  {dayEvents.length > 3 ? (
                    <span className="text-[9px] leading-none font-bold opacity-80">
                      +{dayEvents.length - 3}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
