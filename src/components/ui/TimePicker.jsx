import { useEffect, useRef, useState } from 'react';
import { ClockIcon } from './Icons.jsx';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

export default function TimePicker({
  id,
  value,
  onChange,
  allowClear = false,
  ariaLabel = 'Seleccionar hora',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const [selectedHour, selectedMinute] =
    value && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5).split(':') : ['09', '00'];

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    function handleKey(event) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  function selectHour(hour) {
    onChange(`${hour}:${selectedMinute}`);
  }

  function selectMinute(minute) {
    onChange(`${selectedHour}:${minute}`);
    setIsOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="field-input flex items-center justify-between gap-2 text-left"
      >
        <span className="truncate font-medium">{value ? value.slice(0, 5) : 'Sin hora'}</span>
        <ClockIcon className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {isOpen ? (
        <div className="absolute right-0 z-40 mt-1.5 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="mb-1.5 text-center text-[11px] font-semibold text-slate-400 uppercase">
                Hora
              </p>
              <div className="grid max-h-44 grid-cols-3 gap-1 overflow-y-auto pr-1">
                {HOURS.map((hour) => {
                  const isActive = value && hour === selectedHour;
                  return (
                    <button
                      key={hour}
                      type="button"
                      onClick={() => selectHour(hour)}
                      className={`h-8 rounded-lg text-xs font-semibold transition ${
                        isActive
                          ? 'bg-primary text-white'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {hour}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-center text-[11px] font-semibold text-slate-400 uppercase">
                Minuto
              </p>
              <div className="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto pr-1">
                {MINUTES.map((minute) => {
                  const isActive = value && minute === selectedMinute;
                  return (
                    <button
                      key={minute}
                      type="button"
                      onClick={() => selectMinute(minute)}
                      className={`h-8 rounded-lg text-xs font-semibold transition ${
                        isActive
                          ? 'bg-primary text-white'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      :{minute}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {allowClear && value ? (
            <div className="mt-2 flex justify-end border-t border-slate-100 pt-2 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setIsOpen(false);
                }}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                Quitar hora
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
