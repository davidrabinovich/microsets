function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function todayKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function addWeeks(date: Date, amount: number) {
  return addDays(date, amount * 7);
}

export function addMonths(date: Date, amount: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + amount);
  return next;
}

export function addYears(date: Date, amount: number) {
  const next = new Date(date);
  next.setFullYear(next.getFullYear() + amount);
  return next;
}

export function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function startOfWeek(date: Date) {
  const next = startOfDay(date);
  next.setDate(next.getDate() - next.getDay());
  return next;
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function startOfYear(date: Date) {
  return new Date(date.getFullYear(), 0, 1);
}

export function enumerateDays(start: Date, end: Date) {
  const keys: string[] = [];
  let cursor = startOfDay(start);
  const endDay = startOfDay(end);

  while (cursor <= endDay) {
    keys.push(todayKey(cursor));
    cursor = addDays(cursor, 1);
  }

  return keys;
}

export function enumerateWeeks(start: Date, end: Date) {
  const keys: string[] = [];
  let cursor = startOfWeek(start);
  const endWeek = startOfWeek(end);

  while (cursor <= endWeek) {
    keys.push(todayKey(cursor));
    cursor = addWeeks(cursor, 1);
  }

  return keys;
}

export function enumerateMonths(start: Date, end: Date) {
  const keys: string[] = [];
  let cursor = startOfMonth(start);
  const endMonth = startOfMonth(end);

  while (cursor <= endMonth) {
    keys.push(`${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}`);
    cursor = addMonths(cursor, 1);
  }

  return keys;
}

export function enumerateYears(start: Date, end: Date) {
  const keys: string[] = [];
  let cursor = startOfYear(start);
  const endYear = startOfYear(end);

  while (cursor <= endYear) {
    keys.push(String(cursor.getFullYear()));
    cursor = addYears(cursor, 1);
  }

  return keys;
}

export function keyForWeek(date: Date) {
  return todayKey(startOfWeek(date));
}

export function keyForMonth(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function keyForYear(date: Date) {
  return String(date.getFullYear());
}

export function formatTime(date: Date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function displayTime(value: string) {
  const [hourText, minuteText] = value.split(':');
  const date = new Date();

  date.setHours(Number(hourText) || 0, Number(minuteText) || 0, 0, 0);

  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatSessionStamp(timestamp: string) {
  const date = new Date(timestamp);

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function sortReminderTimes(times: string[]) {
  return [...times].sort((left, right) => left.localeCompare(right));
}

export function normalizeReminderTimes(times: string[], count: 3 | 4) {
  const defaults = ['09:00', '13:00', '18:30', '21:00'];
  const next = sortReminderTimes(times.length > 0 ? times : defaults.slice(0, count));

  while (next.length < count) {
    next.push(defaults[next.length]);
  }

  return sortReminderTimes(next.slice(0, count));
}

export function combineDateAndTime(date: Date, time: string) {
  const [hourText, minuteText] = time.split(':');
  const combined = new Date(date);

  combined.setHours(Number(hourText) || 0, Number(minuteText) || 0, 0, 0);
  return combined;
}
