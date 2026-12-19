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

const timeFormatter = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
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

export function formatTimeRange(startAt, endAt, isAllDay) {
  if (isAllDay) return 'Todo el día';
  const start = new Date(startAt);
  const end = new Date(endAt);
  return `${timeFormatter.format(start)} – ${timeFormatter.format(end)}`;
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

export function formatSubEventTiming(subEvent) {
  const parts = [];
  if (subEvent.scheduledTime) {
    parts.push(subEvent.scheduledTime);
  }
  if (subEvent.minuteOffset !== null && subEvent.minuteOffset !== undefined) {
    parts.push(`Min ${subEvent.minuteOffset}`);
  }
  if (subEvent.durationMinutes) {
    parts.push(`${subEvent.durationMinutes} min`);
  }
  return parts.join(' · ') || 'Sin hora';
}
