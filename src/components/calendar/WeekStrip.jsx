import {
  formatMonthYear,
  formatShortWeekday,
  getWeekDays,
  toDateKey,
} from '../../utils/dateFormat.js';
import { ChevronLeftIcon, ChevronRightIcon } from '../ui/Icons.jsx';

export default function WeekStrip({
  selectedDate,
  eventDateKeys,
  onSelectDate,
  onShiftWeek,
  onGoToday,
  onExpandFullCalendar,
}) {
  const weekDays = getWeekDays(selectedDate);
  const selectedKey = toDateKey(selectedDate);
  const todayKey = toDateKey(new Date());

  return (
    <section
      aria-label="Selector de semana"
      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {formatMonthYear(selectedDate)}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onExpandFullCalendar}
            className="text-primary bg-primary-soft min-h-[36px] rounded-lg px-2.5 text-xs font-semibold"
          >
            Calendario completo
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
            onClick={() => onShiftWeek(-7)}
            aria-label="Semana anterior"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onShiftWeek(7)}
            aria-label="Semana siguiente"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekDays.map((day) => {
          const key = toDateKey(day);
          const isSelected = key === selectedKey;
          const isToday = key === todayKey;
          const hasEvents = eventDateKeys.has(key);

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(day)}
              aria-pressed={isSelected}
              className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl transition ${
                isSelected
                  ? 'bg-primary text-white shadow-xs'
                  : isToday
                    ? 'bg-primary-soft text-primary'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span className="text-[11px] font-medium opacity-75">{formatShortWeekday(day)}</span>
              <span className="mt-0.5 text-sm font-bold">{day.getDate()}</span>
              <span
                className={`mt-1 h-1.5 w-1.5 rounded-full ${
                  hasEvents
                    ? isSelected
                      ? 'bg-white'
                      : 'bg-primary'
                    : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
