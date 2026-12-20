// GOOGLE TAKVİM'E AKTARMA (Google Calendar API).
// Geziler, kullanıcının Google hesabında uygulamanın oluşturduğu "GearGrid Geziler" takvimine tüm gün etkinliği olarak yazılır.
// Her etkinlikte gezinin kimliği saklanır: aynı gezi tekrar aktarılınca güncellenir (kopya oluşmaz),
// uygulamada silinen gezi bir sonraki toplu aktarmada takvimden de kaldırılır.
import { addDays } from './trips';

const API = 'https://www.googleapis.com/calendar/v3';
export const CAL_NAME = 'GearGrid Geziler';
export const CALENDAR_WEB = 'https://calendar.google.com/calendar/r';
const enc = encodeURIComponent;

async function req(token, method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 204) return null;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(r.status === 401 ? 'Google oturumunun süresi doldu.' : r.status === 403 ? 'Google Takvim izni yok ya da Google Calendar API etkin değil.'
      : `Google Takvim hatası (${r.status})${j.error && j.error.message ? `: ${j.error.message}` : ''}`);
    e.status = r.status; throw e;
  }
  return j;
}

// GearGrid takvimini bul ya da oluştur. knownId: daha önce kaydedilen takvim kimliği.
export async function ensureCalendar(token, knownId) {
  if (knownId) {
    try { await req(token, 'GET', `/calendars/${enc(knownId)}`); return knownId; } catch (e) { if (![403, 404, 410].includes(e.status)) throw e; }
  }
  try { // aynı hesapla başka telefondan oluşturulmuş olabilir
    const l = await req(token, 'GET', '/users/me/calendarList?minAccessRole=owner');
    const f = (l.items || []).find((c) => c.summary === CAL_NAME);
    if (f) return f.id;
  } catch (e) { if (e.status === 401) throw e; }
  const c = await req(token, 'POST', '/calendars', { summary: CAL_NAME, description: 'GearGrid uygulamasından aktarılan geziler.', timeZone: 'Europe/Istanbul' });
  return c.id;
}

export function eventFor(trip, description) {
  return {
    summary: trip.name,
    location: trip.label || trip.place,
    description,
    start: { date: trip.start },
    end: { date: addDays(trip.end || trip.start, 1) }, // tüm gün etkinliğinde bitiş günü hariçtir
    colorId: '10', // yeşil
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 5 * 60 }] }, // bir gün önce 19:00
    extendedProperties: { private: { geargridId: trip.id } },
  };
}

// trips: aktarılacak geziler. all: true ise takvimde olup uygulamada artık olmayan GearGrid etkinlikleri silinir.
// Dönen: { calendarId, ids: { geziId: etkinlikId }, created, updated, removed }
export async function syncTrips({ token, calendarId, trips, all = false, describe }) {
  const calId = await ensureCalendar(token, calendarId);
  const ids = {};
  let created = 0, updated = 0, removed = 0;
  for (const t of trips) {
    const body = eventFor(t, describe ? describe(t) : '');
    let ev = null;
    if (t.gcalEventId) {
      try { ev = await req(token, 'PUT', `/calendars/${enc(calId)}/events/${enc(t.gcalEventId)}`, body); updated += 1; }
      catch (e) { if (![404, 410].includes(e.status)) throw e; } // takvimden elle silinmiş: yeniden ekle
    }
    if (!ev) { ev = await req(token, 'POST', `/calendars/${enc(calId)}/events`, body); created += 1; }
    ids[t.id] = ev.id;
  }
  if (all) {
    const keep = new Set(trips.map((t) => t.id));
    let page = '';
    for (let n = 0; n < 10; n++) {
      const r = await req(token, 'GET', `/calendars/${enc(calId)}/events?maxResults=250${page ? `&pageToken=${enc(page)}` : ''}`);
      for (const ev of r.items || []) {
        const gid = ev.extendedProperties && ev.extendedProperties.private && ev.extendedProperties.private.geargridId;
        if (gid && !keep.has(gid)) { await req(token, 'DELETE', `/calendars/${enc(calId)}/events/${enc(ev.id)}`).catch(() => {}); removed += 1; }
      }
      page = r.nextPageToken;
      if (!page) break;
    }
  }
  return { calendarId: calId, ids, created, updated, removed };
}

// Tek etkinliği sil (gezi uygulamada silinince; oturum açıksa).
export const deleteEvent = (token, calendarId, eventId) =>
  req(token, 'DELETE', `/calendars/${enc(calendarId)}/events/${enc(eventId)}`).catch(() => {});
