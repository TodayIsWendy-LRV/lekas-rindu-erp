import type { Booking } from '../types';

function toCompactDateTime(dateStr: string, timeStr: string): string {
  const datePart = (dateStr || '').replace(/-/g, '');
  const cleanTime = (timeStr || '08:00').replace(/:/g, '');
  const hhmm = cleanTime.padEnd(4, '0').slice(0, 4);
  return `${datePart}T${hhmm}00`;
}

function escapeICS(str: string): string {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildBookingCalendarDescription(b: Booking, extraText = ''): string {
  const lines: string[] = [];
  if (b.packageName) lines.push(`Paket: ${b.packageName}`);
  if (b.whatsapp) lines.push(`WA Client: ${b.whatsapp}`);
  if (b.moodboardLink) lines.push(`Moodboard: ${b.moodboardLink}`);
  if (b.notes) lines.push(`Catatan: ${b.notes}`);
  if (b.rundownItems && b.rundownItems.length > 0) {
    lines.push('');
    lines.push('Rundown Hari-H:');
    b.rundownItems.forEach((r) => lines.push(`- ${r.time}: ${r.activity}`));
  }
  if (b.familyShotList && b.familyShotList.length > 0) {
    lines.push('');
    lines.push('Shot List Wajib:');
    b.familyShotList.forEach((s) => lines.push(`- ${s.groupName}`));
  }
  if (extraText) {
    lines.push('');
    lines.push(extraText);
  }
  return lines.join('\n');
}

export function buildGoogleCalendarTemplateUrl(
  b: Booking,
  studioName: string,
  extraText = ''
): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  const start = toCompactDateTime(b.date, b.startTime || '08:00');
  const end = toCompactDateTime(b.date, b.endTime || '17:00');
  const title = `[${studioName || 'LEKAS RINDU'}] ${b.category} — ${b.clientName}`;
  const details = buildBookingCalendarDescription(b, extraText);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    ctz: tz,
    location: b.location || '',
    details,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadBookingsICS(
  bookings: Booking[],
  studioName: string,
  filename = 'jadwal-lekas-rindu.ics'
) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const events = bookings.map((b) => {
    const start = toCompactDateTime(b.date, b.startTime || '08:00');
    const end = toCompactDateTime(b.date, b.endTime || '17:00');
    const summary = escapeICS(`[${studioName || 'LEKAS RINDU'}] ${b.category} — ${b.clientName}`);
    const description = escapeICS(buildBookingCalendarDescription(b));
    const location = escapeICS(b.location || '');

    return [
      'BEGIN:VEVENT',
      `UID:${b.id}@lekasrindu.id`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;TZID=${tz}:${start}`,
      `DTEND;TZID=${tz}:${end}`,
      `SUMMARY:${summary}`,
      `LOCATION:${location}`,
      `DESCRIPTION:${description}`,
      'END:VEVENT',
    ].join('\r\n');
  });

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LEKAS RINDU//Studio Management//ID',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
