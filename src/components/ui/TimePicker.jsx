import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatTimeValue } from '../../utils/dateFormat.js';
import { ClockIcon } from './Icons.jsx';

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const HOURS_12 = ['12', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'];
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

export default function TimePicker({
  id,
  value,
  onChange,
  timeFormat = '12h',
  allowClear = false,
  ariaLabel = 'Seleccionar hora',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const [selectedHour24, selectedMinute] =
    value && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5).split(':') : ['09', '00'];

  const hourNum = Number(selectedHour24);
  const selectedPeriod = hourNum >= 12 ? 'PM' : 'AM';
  const selectedHour12 = String(hourNum % 12 === 0 ? 12 : hourNum % 12).padStart(2, '0');

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 264;
    const popoverHeight = allowClear && value ? 290 : 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < popoverHeight && rect.top > spaceBelow;

    const top = openUpward
      ? Math.max(8, rect.top - popoverHeight - 6)
      : Math.min(window.innerHeight - popoverHeight - 8, rect.bottom + 6);
    const left = Math.max(
      8,
      Math.min(rect.right - popoverWidth, window.innerWidth - popoverWidth - 8),
    );

    setCoords({ top, left });
  }, [allowClear, value]);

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

  function to24Hour(hour12Str, period) {
    const h = Number(hour12Str) % 12;
    const resolved = period === 'PM' ? h + 12 : h;
    return String(resolved).padStart(2, '0');
  }

  function handleSelectHour12(hour12Str) {
    onChange(`${to24Hour(hour12Str, selectedPeriod)}:${selectedMinute}`);
  }

  function handleSelectPeriod(period) {
    onChange(`${to24Hour(selectedHour12, period)}:${selectedMinute}`);
  }

  function handleSelectHour24(hour24Str) {
    onChange(`${hour24Str}:${selectedMinute}`);
  }

  function handleSelectMinute(minute) {
    onChange(`${selectedHour24}:${minute}`);
    setIsOpen(false);
  }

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
          {value ? formatTimeValue(value, timeFormat) : 'Sin hora'}
        </span>
        <ClockIcon className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {isOpen
        ? createPortal(
            <div
              ref={popoverRef}
              style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
              className="fixed z-[60] w-[264px] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            >
              {timeFormat === '12h' ? (
                <div className="mb-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {['AM', 'PM'].map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => handleSelectPeriod(period)}
                      className={`h-8 rounded-lg text-xs font-bold transition ${
                        selectedPeriod === period
                          ? 'bg-primary text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="mb-1.5 text-center text-[11px] font-semibold text-slate-400 uppercase">
                    Hora
                  </p>
                  <div className="grid max-h-40 grid-cols-3 gap-1 overflow-y-auto pr-1">
                    {(timeFormat === '12h' ? HOURS_12 : HOURS_24).map((hour) => {
                      const isActive =
                        value &&
                        (timeFormat === '12h' ? hour === selectedHour12 : hour === selectedHour24);
                      return (
                        <button
                          key={hour}
                          type="button"
                          onClick={() =>
                            timeFormat === '12h'
                              ? handleSelectHour12(hour)
                              : handleSelectHour24(hour)
                          }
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
                  <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto pr-1">
                    {MINUTES.map((minute) => {
                      const isActive = value && minute === selectedMinute;
                      return (
                        <button
                          key={minute}
                          type="button"
                          onClick={() => handleSelectMinute(minute)}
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
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
