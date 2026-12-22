// Yaklaşan gezilerin hava tahminini kontrol eder, belirgin değişimde Expo push bildirimi gönderir.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const addDays = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

async function summarize(t: any, from: string, to: string) {
  const el = t.elev != null ? `&elevation=${t.elev}` : '';
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${t.lat}&longitude=${t.lon}${el}`
    + '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,snowfall_sum'
    + `&timezone=auto&start_date=${from}&end_date=${to}`);
  if (!r.ok) return null;
  const d = (await r.json()).daily; if (!d?.time?.length) return null;
  const n = (a: any[]) => a.map((x) => x ?? 0);
  return { tmin: Math.round(Math.min(...n(d.temperature_2m_min))), tmax: Math.round(Math.max(...n(d.temperature_2m_max))),
    rain: Math.round(Math.max(...n(d.precipitation_probability_max))), wind: Math.round(Math.max(...n(d.wind_speed_10m_max))),
    snow: n(d.snowfall_sum).some((x) => x > 0) };
}
function changes(a: any, b: any): string[] {
  const o: string[] = [];
  if (Math.abs(b.tmin - a.tmin) >= 3 || Math.abs(b.tmax - a.tmax) >= 3) o.push(`sıcaklık ${a.tmin}/${a.tmax}° → ${b.tmin}/${b.tmax}°`);
  if (Math.abs(b.rain - a.rain) >= 20) o.push(`yağış %${a.rain} → %${b.rain}`);
  if (Math.abs(b.wind - a.wind) >= 10) o.push(`rüzgar ${a.wind} → ${b.wind} km/s`);
  if (a.snow !== b.snow) o.push(b.snow ? 'kar bekleniyor' : 'kar beklentisi kalktı');
  return o;
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-key') !== Deno.env.get('CRON_KEY')) return new Response('yetkisiz', { status: 401 });
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const horizon = addDays(today, 15);
  const { data: tokens } = await db.from('device_tokens').select('token,user_id').eq('weather', true);
  const byUser = new Map<string, string[]>();
  (tokens || []).forEach((t) => byUser.set(t.user_id, [...(byUser.get(t.user_id) || []), t.token]));
  if (!byUser.size) return new Response('cihaz yok');
  const { data: trips } = await db.from('trips').select('user_id,client_id,name,label,place,lat,lon,elev,start_date,end_date')
    .gte('end_date', today).lte('start_date', horizon).not('lat', 'is', null).in('user_id', [...byUser.keys()]);
  const { data: states } = await db.from('trip_forecasts').select('*').in('user_id', [...byUser.keys()]);
  const stateOf = new Map((states || []).map((s) => [`${s.user_id}|${s.client_id}`, s]));
  const messages: any[] = [];
  for (const t of trips || []) {
    const from = t.start_date < today ? today : t.start_date;
    const to = t.end_date > horizon ? horizon : t.end_date;
    const now = await summarize(t, from, to).catch(() => null);
    if (!now) continue;
    const old = stateOf.get(`${t.user_id}|${t.client_id}`);
    const same = old && old.start_date === t.start_date && old.end_date === t.end_date;
    const diff = same ? changes(old.summary, now) : [];
    if (!same || diff.length) {
      await db.from('trip_forecasts').upsert({ user_id: t.user_id, client_id: t.client_id, start_date: t.start_date, end_date: t.end_date, summary: now });
    }
    if (diff.length) {
      for (const to2 of byUser.get(t.user_id) || []) {
        messages.push({ to: to2, title: `Hava değişti: ${t.name}`, body: `${t.label || t.place}: ${diff.join(', ')}`, sound: 'default', channelId: 'default' });
      }
    }
  }
  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const res = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(chunk) });
    const tickets = (await res.json()).data || [];
    for (let k = 0; k < tickets.length; k++) {
      if (tickets[k].status === 'ok') sent++;
      else if (tickets[k].details?.error === 'DeviceNotRegistered') await db.from('device_tokens').delete().eq('token', chunk[k].to);
    }
  }
  return new Response(`kontrol edilen gezi: ${(trips || []).length}, gönderilen: ${sent}`);
});
