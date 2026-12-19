const dayHeaderFormatter = new Intl.DateTimeFormat('es', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const monthYearFormatter = new Intl.DateTimeFormat('es', {
  month: 'long',
  year: 'numeric',
});

const shortWeekdayFormatter = new Intl.DateTimeFormat('es', {
  weekday: 'short',
});

const timeFormatter24 = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const timeFormatter12 = new Intl.DateTimeFormat('es', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export function capitalize(text) {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatDayHeading(date) {
  return capitalize(dayHeaderFormatter.format(date));
}

export function formatMonthYear(date) {
  return capitalize(monthYearFormatter.format(date));
}

export function formatShortWeekday(date) {
  return capitalize(shortWeekdayFormatter.format(date).replace('.', ''));
}

export function formatTimeValue(time24, timeFormat = '12h') {
  if (!time24 || !/^\d{2}:\d{2}/.test(time24)) return '';
  const [hStr, mStr] = time24.slice(0, 5).split(':');
  const h = Number(hStr);
  if (timeFormat === '24h') return `${hStr}:${mStr}`;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${period}`;
}

export function formatTimeRange(startAt, endAt, isAllDay, timeFormat = '12h') {
  if (isAllDay) return 'Todo el día';
  const start = new Date(startAt);
  const end = new Date(endAt);
  const fmt = timeFormat === '24h' ? timeFormatter24 : timeFormatter12;
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function toDateKey(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toLocalDateTimeInput(isoString) {
  const d = new Date(isoString);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function getWeekDays(anchorDate) {
  const date = new Date(anchorDate);
  date.setHours(0, 0, 0, 0);
  const dayOfWeek = date.getDay(); // 0 = Sunday
  const start = new Date(date);
  start.setDate(date.getDate() - dayOfWeek);

  return Array.from({ length: 7 }, (_, index) => {
    const current = new Date(start);
    current.setDate(start.getDate() + index);
    return current;
  });
}

export function getMonthRange(anchorDate) {
  const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1, 0, 0, 0);
  const end = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0, 23, 59, 59);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function formatSubEventTiming(subEvent, timeFormat = '12h') {
  const parts = [];
  if (subEvent.scheduledTime) {
    parts.push(formatTimeValue(subEvent.scheduledTime, timeFormat));
  }
  if (subEvent.minuteOffset !== null && subEvent.minuteOffset !== undefined) {
    parts.push(`Min ${subEvent.minuteOffset}`);
  }
  if (subEvent.durationMinutes) {
    parts.push(`${subEvent.durationMinutes} min`);
  }
  return parts.join(' · ') || 'Sin hora';
}
