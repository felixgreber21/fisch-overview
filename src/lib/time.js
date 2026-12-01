// Zeit-Hilfen. Alle Zeitpunkte intern als Millisekunden (UTC). Anzeige in Europe/Vienna.
export const TZ = 'Europe/Vienna';

const dateFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hourFmt = new Intl.DateTimeFormat('de-AT', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' });
const timeFmt = new Intl.DateTimeFormat('de-AT', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dtFmt = new Intl.DateTimeFormat('de-AT', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dFmt = new Intl.DateTimeFormat('de-AT', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
const wdFmt = new Intl.DateTimeFormat('de-AT', { timeZone: TZ, weekday: 'short', day: '2-digit', month: '2-digit' });

/** 'YYYY-MM-DD' des Kalendertags in Wien. */
export const localDate = (ms) => dateFmt.format(new Date(ms));
/** Stunde 0..23 in Wien. */
export const localHour = (ms) => Number(hourFmt.formatToParts(new Date(ms)).find((p) => p.type === 'hour').value);
/** Monat 1..12 in Wien. */
export const localMonth = (ms) => Number(localDate(ms).slice(5, 7));
export const fmtTime = (ms) => (ms == null ? '–' : timeFmt.format(new Date(ms)));
export const fmtDateTime = (ms) => (ms == null ? '–' : dtFmt.format(new Date(ms)));
export const fmtDate = (ms) => (ms == null ? '–' : dFmt.format(new Date(ms)));
export const fmtWeekday = (ms) => wdFmt.format(new Date(ms));

/**
 * Wandelt eine lokale Zeitangabe in fester MEZ (UTC+1, wie bei VoWIS "[MEZ]") in ms um.
 * d: 'DD.MM.YYYY' oder 'DD.MM.YY', t: 'HH:MM'
 */
export function mezToMs(d, t = '00:00') {
  const m = /^(\d{2})\.(\d{2})\.(\d{2}|\d{4})$/.exec(d.trim());
  const tm = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m || !tm) return null;
  let y = Number(m[3]);
  if (y < 100) y += 2000;
  return Date.UTC(y, Number(m[2]) - 1, Number(m[1]), Number(tm[1]) - 1, Number(tm[2]));
}

/** Mittag (12:00 Wien, ungefähr) eines 'YYYY-MM-DD' als ms – für Sonnenberechnungen. */
export const noonOf = (ymd) => Date.parse(ymd + 'T11:00:00Z');

/** Alter in Stunden. */
export const ageHours = (ms, now = Date.now()) => (ms == null ? Infinity : (now - ms) / 3600000);
