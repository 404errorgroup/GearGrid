// GEZİ YARDIMCILARI: tarih işlemleri (yerel saatle, 'YYYY-AA-GG' metni) ve isteğe bağlı ekstra eşyalar.
// Gezi kaydı: { id, name, place, label, lat, lon, elev, admin1, sportId, start, end, packed, extras, sights, reminderId, createdAt }

export const TR_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const TR_MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export const TR_DAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']; // haftanın ilk günü pazartesi

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayIso = () => iso(new Date());
export const addDays = (s, n) => { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 864e5);
export const weekdayShort = (s) => TR_DAYS_SHORT[(parseIso(s).getDay() + 6) % 7];
export const fmtDay = (s) => { const d = parseIso(s); return `${d.getDate()} ${TR_MONTHS_SHORT[d.getMonth()]}`; };
export const fmtLong = (s) => { const d = parseIso(s); return `${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${weekdayShort(s)}`; };
export function fmtRange(a, b) {
  if (!b || a === b) return fmtDay(a);
  const da = parseIso(a), db = parseIso(b);
  return da.getMonth() === db.getMonth() && da.getFullYear() === db.getFullYear()
    ? `${da.getDate()}–${db.getDate()} ${TR_MONTHS_SHORT[db.getMonth()]}` : `${fmtDay(a)} – ${fmtDay(b)}`;
}
export function countdown(start, end) {
  const t = todayIso(), n = daysBetween(t, start);
  if (n > 1) return `${n} gün kaldı`;
  if (n === 1) return 'Yarın';
  if (t <= (end || start)) return 'Bugün';
  return 'Geçti';
}
// Gezinin kapsadığı aylar (1-12): bölgesel riskler mevsime göre değişir.
export function monthsBetween(start, end) {
  const out = new Set(); let d = start;
  for (let i = 0; i < 400 && d <= (end || start); i++) { out.add(parseIso(d).getMonth() + 1); d = addDays(d, 1); }
  return [...out];
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Zaman damgası: "17 Ara 21:30"
export const fmtStamp = (ms) => { const d = new Date(ms); return `${d.getDate()} ${TR_MONTHS_SHORT[d.getMonth()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// İSTEĞE BAĞLI EKSTRA EŞYALAR: Çanta sekmesinde sürükleyip çantaya bırakılır. Gramajlar tahminidir.
export const EXTRAS = [
  { id: 'x-power', name: 'Powerbank (10.000 mAh)', spec: 'Telefon ve lamba şarjı', w: 200 },
  { id: 'x-glasses', name: 'Güneş gözlüğü', spec: 'UV korumalı', w: 30 },
  { id: 'x-snack', name: 'Atıştırmalık', spec: 'Kuruyemiş, enerji barı', w: 250 },
  { id: 'x-socks', name: 'Yedek çorap', spec: 'Ayak ıslanırsa', w: 60 },
  { id: 'x-knife', name: 'Çakı', spec: 'Çok amaçlı', w: 90 },
  { id: 'x-camera', name: 'Fotoğraf makinesi', spec: 'Manzara için', w: 450 },
];
