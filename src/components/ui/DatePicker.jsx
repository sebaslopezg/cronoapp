import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatMonthYear, toDateKey } from '../../utils/dateFormat.js';
import { AgendaIcon, ChevronLeftIcon, ChevronRightIcon } from './Icons.jsx';

const WEEKDAY_LABELS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

function parseDateKey(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return new Date();
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const displayFormatter = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export default function DatePicker({ id, value, onChange, ariaLabel = 'Seleccionar fecha' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const selectedDate = useMemo(() => parseDateKey(value), [value]);
  const [viewMonth, setViewMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 288;
    const popoverHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < popoverHeight && rect.top > spaceBelow;

    const top = openUpward
      ? Math.max(8, rect.top - popoverHeight - 6)
      : Math.min(window.innerHeight - popoverHeight - 8, rect.bottom + 6);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - popoverWidth - 8));

    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (isOpen) {
      setViewMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }
  }, [isOpen, selectedDate]);

  useEffect(() => {
    if (!isOpen) return undefined;
    updatePosition();

    function handleOutside(event) {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(event.target) &&
        popoverRef.current &&
        !popoverRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }
    function handleKey(event) {
      if (event.key === 'Escape') setIsOpen(false);
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(new Date(year, month, d));
    }
    return cells;
  }, [viewMonth]);

  const todayKey = toDateKey(new Date());
  const selectedKey = value || toDateKey(selectedDate);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="field-input flex items-center justify-between gap-2 text-left"
      >
        <span className="truncate font-medium">
          {value ? displayFormatter.format(selectedDate) : 'Seleccionar fecha'}
        </span>
        <AgendaIcon className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {isOpen
        ? createPortal(
            <div
              ref={popoverRef}
              style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
              className="fixed z-[60] w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="mb-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                  }
                  aria-label="Mes anterior"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ChevronLeftIcon className="h-4 w-4" />
                </button>
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {formatMonthYear(viewMonth)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                  }
                  aria-label="Mes siguiente"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400">
                {WEEKDAY_LABELS.map((label) => (
                  <span key={label} className="py-1">
                    {label}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {calendarCells.map((day, idx) => {
                  if (!day) return <span key={`empty-${idx}`} />;
                  const key = toDateKey(day);
                  const isSelected = key === selectedKey;
                  const isToday = key === todayKey;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onChange(key);
                        setIsOpen(false);
                      }}
                      className={`flex h-9 w-full items-center justify-center rounded-lg text-xs font-semibold transition ${
                        isSelected
                          ? 'bg-primary text-white shadow-xs'
                          : isToday
                            ? 'bg-primary-soft text-primary'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {day.getDate()}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 flex justify-end border-t border-slate-100 pt-2 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    onChange(todayKey);
                    setIsOpen(false);
                  }}
                  className="text-primary rounded-lg px-2.5 py-1 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Hoy
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
