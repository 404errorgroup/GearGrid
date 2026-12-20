// BULUT EŞİTLEME (Supabase). Uygulama yerel-öncelikli çalışır: AsyncStorage önbellek, Supabase hesabın kalıcı kopyası.
// Uygulamadaki gezi kimliği (trip.id) veritabanında client_id sütunudur; veritabanının kendi uuid'si uygulamaya çıkmaz.
// Sağlık verisi (kan grubu, hastalıklar) yalnızca profile.consentAt (açık rıza) varsa buluta yazılır.
import { supabase } from './supabase';

const iso = (ms) => (ms ? new Date(ms).toISOString() : null);
const ms = (s) => (s ? Date.parse(s) : null);

export function tripToRow(t, uid) {
  return {
    user_id: uid, client_id: t.id, name: t.name, place: t.place, label: t.label ?? null,
    lat: t.lat ?? null, lon: t.lon ?? null, elev: t.elev ?? null, admin1: t.admin1 || null,
    sport_id: t.sportId || '', start_date: t.start, end_date: t.end || t.start,
    packed: t.packed || {}, extras: t.extras || [], sights: t.sights || [],
    gcal_event_id: t.gcalEventId || null, gcal_synced_at: iso(t.gcalAt),
  };
}
// Değişip değişmediğini anlamak için parmak izi (user_id hariç).
export const tripSig = (t) => { const { user_id, ...rest } = tripToRow(t, ''); return JSON.stringify(rest); };

export function tripFromRow(r) {
  return {
    id: r.client_id || r.id, name: r.name, place: r.place, label: r.label || r.place,
    lat: r.lat, lon: r.lon, elev: r.elev, admin1: r.admin1 || '', sportId: r.sport_id || null,
    start: r.start_date, end: r.end_date, packed: r.packed || {}, extras: r.extras || [], sights: r.sights || [],
    gcalEventId: r.gcal_event_id || undefined, gcalAt: ms(r.gcal_synced_at) || undefined,
    reminderId: null, createdAt: ms(r.created_at) || Date.now(),
  };
}

// Buluttan yerele: aynı kimlikli geziler bulutunkini alır (yerel hatırlatıcı kimliği korunur), yalnızca yerelde olanlar kalır.
export function mergeTrips(local, remoteRows) {
  const remote = remoteRows.map(tripFromRow);
  const byId = new Map(local.map((t) => [t.id, t]));
  const out = remote.map((r) => ({ ...r, reminderId: (byId.get(r.id) || {}).reminderId ?? null }));
  const rid = new Set(remote.map((r) => r.id));
  local.forEach((t) => { if (!rid.has(t.id)) out.push(t); });
  return out;
}

// Profil birleştirme (ad ve sağlık verisi).
export function mergeProfile(local, r, uid) {
  const out = { ...local, syncedUid: uid };
  if (!r) return out;
  const first = local.syncedUid !== uid;
  const localHealth = !!(local.blood || (local.conds || []).length || local.done);
  if (r.display_name && !(first && local.name)) out.name = r.display_name;
  // Yerel veri yalnızca "bu cihazda ilk eşitleme + yerelde veri + yerelde rıza" varsa kazanır; yoksa bulut kopyası kazanır (rızasız yerel veri bulutu ezemez).
  if (r.health_consent_at && !(first && localHealth && local.consentAt)) {
    out.blood = r.blood_type || null;
    out.bloodUpdatedAt = ms(r.blood_updated_at);
    out.conds = r.conditions || [];
    out.done = !!r.no_health_issues;
    out.consentAt = ms(r.health_consent_at);
  }
  return out;
}

export async function pullAll(uid) {
  const [p, t] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('trips').select('*').eq('user_id', uid).order('start_date'),
  ]);
  if (p.error) throw p.error;
  if (t.error) throw t.error;
  return { profile: p.data, trips: t.data || [] };
}

export async function pushTrips(uid, upserts, deleteIds) {
  if (upserts.length) {
    const { error } = await supabase.from('trips').upsert(upserts.map((t) => tripToRow(t, uid)), { onConflict: 'user_id,client_id' });
    if (error) throw error;
  }
  if (deleteIds.length) {
    const { error } = await supabase.from('trips').delete().eq('user_id', uid).in('client_id', deleteIds);
    if (error) throw error;
  }
}

// Rıza yoksa sağlık alanları boş gider (veritabanı da bunu zorunlu kılar); rıza geri çekilince bulutteki sağlık verisi silinir.
export async function pushProfile(uid, p) {
  const c = p.consentAt;
  const row = {
    id: uid,
    display_name: (p.name || '').trim() || null,
    blood_type: c ? p.blood || null : null,
    blood_updated_at: c ? iso(p.bloodUpdatedAt) : null,
    conditions: c ? (p.conds || []).slice(0, 30) : [],
    no_health_issues: c ? !!p.done : false,
    health_consent_at: c ? iso(c) : null,
  };
  const { error } = await supabase.from('profiles').upsert(row, { onConflict: 'id' });
  if (error) throw error;
}
