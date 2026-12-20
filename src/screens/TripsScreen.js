import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, StyleSheet, Linking, Switch, Platform } from 'react-native';
import { Plus, ChevronLeft, ChevronRight, MapPin, Search, Bell, Trash2, Check, Navigation, Route, CalendarCheck, CalendarSync, Lock } from 'lucide-react-native';
import { C, ui, VC, VSHORT, shortName } from '../theme';
import { SPORTS } from '../data';
import { CITIES, wIcon, verdict } from '../weather';
import { fmtRange, fmtDay, fmtLong, weekdayShort, countdown, parseIso, todayIso, daysBetween, iso, fmtStamp } from '../trips';
import { mapsUrl } from '../sights';
import { reminderDate } from '../notify';
import MonthCalendar from '../components/MonthCalendar';
import PrecautionCard from '../components/PrecautionCard';

// GEZİLER: liste -> yeni gezi (konum + spor + tarih) -> gezi detayı (tahmin, gezilecek yerler, önlemler, hatırlatıcı)
export default function TripsScreen({ app }) {
  const { tripView, trips } = app;
  if (tripView.mode === 'new') return <NewTrip app={app} />;
  if (tripView.mode === 'detail') {
    const t = trips.find((x) => x.id === tripView.id);
    if (t) return <TripDetail app={app} trip={t} />;
  }
  return <TripList app={app} />;
}

function TripList({ app }) {
  const { trips, activeId, openTrip, startNewTrip, exitTrip } = app;
  const sorted = [...trips].sort((a, b) => a.start.localeCompare(b.start));
  return (
    <View style={ui.screen}>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <Text style={ui.title}>Gezilerim</Text>
        <TouchableOpacity style={[ui.primaryBtn, { height: 44 }]} onPress={() => startNewTrip()}>
          <Plus size={18} color={C.onLime} /><Text style={ui.primaryBtnText}>Yeni gezi</Text>
        </TouchableOpacity>
      </View>
      {sorted.length === 0 && (
        <View style={ui.card}>
          <Text style={ui.cardTitle}>Henüz gezi yok</Text>
          <Text style={ui.muted}>Gezi oluşturunca konum, tarih ve spor birlikte kaydedilir. Çanta listen gezi günlerinin hava tahminine göre hazırlanır, çevredeki gezilecek yerleri önerir ve gezi öncesi hatırlatırız.</Text>
        </View>
      )}
      {sorted.map((t) => {
        const sp = SPORTS.find((x) => x.id === t.sportId);
        const n = Object.values(t.packed || {}).filter(Boolean).length;
        const on = t.id === activeId;
        return (
          <TouchableOpacity key={t.id} style={[st.tripCard, on && { borderColor: C.lime }]} onPress={() => openTrip(t.id)}>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={ui.row}>
                <Text style={st.tripName} numberOfLines={1}>{t.name}</Text>
                {on && <View style={st.badge}><Text style={st.badgeText}>Aktif</Text></View>}
              </View>
              <Text style={ui.muted} numberOfLines={1}>{t.label || t.place} · {shortName(sp)}</Text>
              <Text style={ui.hint}>{fmtRange(t.start, t.end)} · {countdown(t.start, t.end)} · {n} eşya çantada{(t.sights || []).length ? ` · planında ${(t.sights || []).length} yer` : ''}</Text>
            </View>
            <ChevronRight size={18} color={C.lime} />
          </TouchableOpacity>
        );
      })}
      {activeId && (
        <TouchableOpacity style={ui.ghostBtn} onPress={exitTrip}><Text style={ui.ghostBtnText}>Geziden çık, hızlı moda dön</Text></TouchableOpacity>
      )}
    </View>
  );
}

function NewTrip({ app }) {
  const init = app.tripView.start || null;
  const today = todayIso();
  const base = init ? parseIso(init) : new Date();
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null);
  const [finding, setFinding] = useState(false);
  const [err, setErr] = useState('');
  const [sportId, setSportId] = useState(app.sportId || null);
  const [start, setStart] = useState(init && init >= today ? init : null);
  const [end, setEnd] = useState(init && init >= today ? init : null);
  const [picking, setPicking] = useState(init ? 'end' : 'start');
  const [ym, setYm] = useState([base.getFullYear(), base.getMonth()]);
  const [remind, setRemind] = useState(true);

  const find = async (text) => {
    const v = (text ?? q).trim(); if (!v) return;
    setQ(v); setFinding(true); setErr(''); setFound(null);
    try { setFound(await app.geocodeSafe(v)); } catch (e) { setErr(e.message || 'Konum bulunamadı.'); } finally { setFinding(false); }
  };
  const tapDay = (d) => {
    if (picking === 'start' || !start || d < start) { setStart(d); setEnd(d); setPicking('end'); } else { setEnd(d); setPicking('start'); }
  };
  const shift = (k) => setYm(([y, m]) => { const d = new Date(y, m + k, 1); return [d.getFullYear(), d.getMonth()]; });
  const ok = !!(found && sportId && start);
  const nDays = start ? daysBetween(start, end || start) + 1 : 0;

  return (
    <View style={ui.screen}>
      <TouchableOpacity style={st.back} onPress={() => app.setTripView({ mode: 'list' })}>
        <ChevronLeft size={18} color={C.lime} /><Text style={ui.linkText}>Geziler</Text>
      </TouchableOpacity>
      <Text style={ui.title}>Yeni gezi</Text>

      <View style={ui.card}>
        <Text style={st.label}>1 · Nereye?</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput style={[ui.input, { flex: 1 }]} value={q} onChangeText={(v) => { setQ(v); setFound(null); }} onSubmitEditing={() => find()}
            returnKeyType="search" placeholder="Dağ, yayla, ilçe: Ayder, Uludağ..." placeholderTextColor={C.faint} />
          <TouchableOpacity style={st.searchBtn} onPress={() => find()} accessibilityLabel="Konumu bul"><Search size={20} color={C.onLime} /></TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
          {CITIES.map((c) => (
            <TouchableOpacity key={c} style={[ui.chip, found && found.name === c && ui.chipOn]} onPress={() => find(c)}>
              <Text style={[ui.chipText, found && found.name === c && ui.chipTextOn]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {finding && <Text style={ui.muted}>Konum aranıyor...</Text>}
        {!!err && <Text style={[ui.alertDesc, { color: C.warn }]}>{err}</Text>}
        {found && (
          <View style={ui.row}>
            <MapPin size={16} color={C.lime} />
            <Text style={[ui.text, { flex: 1 }]}>{found.label || found.name}</Text>
            {found.offline ? <Text style={[ui.hint, { color: C.warn }]}>doğrulanamadı</Text> : <Check size={18} color={C.lime} />}
          </View>
        )}
      </View>

      <View style={ui.card}>
        <Text style={st.label}>2 · Hangi spor?</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SPORTS.map((x) => (
            <TouchableOpacity key={x.id} style={[ui.chip, sportId === x.id && ui.chipOn]} onPress={() => setSportId(x.id)}>
              <Text style={[ui.chipText, sportId === x.id && ui.chipTextOn]}>{shortName(x)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={ui.card}>
        <Text style={st.label}>3 · Ne zaman?</Text>
        <Text style={ui.hint}>{picking === 'end' && start ? 'Şimdi dönüş gününe dokun (tek günse aynı güne).' : 'Gidiş gününe dokun.'}</Text>
        <MonthCalendar year={ym[0]} month={ym[1]} onPrev={() => shift(-1)} onNext={() => shift(1)} range={start ? [start, end] : null} minDate={today} onDayPress={tapDay} />
        {start && <Text style={ui.text}>{fmtLong(start)}{end && end !== start ? ` → ${fmtLong(end)}` : ''} · {nDays} gün</Text>}
      </View>

      <View style={[ui.card, { flexDirection: 'row', alignItems: 'center' }]}>
        <Bell size={18} color={C.lime} />
        <View style={{ flex: 1 }}>
          <Text style={ui.text}>Gezi öncesi hatırlat</Text>
          <Text style={ui.hint}>Gidişten bir gün önce 19:00'da bildirim{Platform.OS === 'web' ? ' (telefonda çalışır)' : ''}.</Text>
        </View>
        <Switch value={remind} onValueChange={setRemind} trackColor={{ true: C.lime, false: C.line2 }} thumbColor={C.text} />
      </View>

      <View style={ui.card}>
        <Text style={st.label}>Gezi adı (isteğe bağlı)</Text>
        <TextInput style={ui.input} value={name} onChangeText={setName} placeholder={found ? `${found.name} gezisi` : 'Örn. Uludağ hafta sonu'} placeholderTextColor={C.faint} />
      </View>

      <TouchableOpacity disabled={!ok} style={[ui.primaryBtn, !ok && { opacity: 0.4 }]}
        onPress={() => app.createTrip({ name: name.trim(), found, sportId, start, end: end || start, remind })}>
        <Text style={ui.primaryBtnText}>Geziyi oluştur</Text>
      </TouchableOpacity>
      {!ok && <Text style={[ui.hint, { textAlign: 'center' }]}>Konum, spor ve tarih seçince oluşturabilirsin.</Text>}
    </View>
  );
}

function TripDetail({ app, trip }) {
  const { tripWx, loadSights, sights, toggleSight, deleteTrip, goTab, allNotes, air, setReminder, notifOk, st: S, activeId,
    account, exportTrips, gcalBusy, gcalMsg, openGuestCal } = app;
  const google = !!(account && account.type === 'google');
  const sport = SPORTS.find((x) => x.id === trip.sportId);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { loadSights(trip); }, [trip.id, trip.lat]);
  const wx = activeId === trip.id && tripWx && tripWx.id === trip.id ? tripWx : null;
  const sg = sights[trip.id];
  const saved = trip.sights || [];
  const savedIds = saved.map((x) => x.id);
  const list = sg && sg.items ? [...sg.items].sort((a, b) => savedIds.includes(b.id) - savedIds.includes(a.id)) : [];
  const rd = reminderDate(trip);

  return (
    <View style={ui.screen}>
      <TouchableOpacity style={st.back} onPress={() => app.setTripView({ mode: 'list' })}>
        <ChevronLeft size={18} color={C.lime} /><Text style={ui.linkText}>Geziler</Text>
      </TouchableOpacity>
      <View style={{ gap: 4 }}>
        <Text style={ui.title}>{trip.name}</Text>
        <Text style={ui.muted}>{trip.label || trip.place} · {shortName(sport)}</Text>
        <Text style={[ui.text, { color: C.lime, fontWeight: '700' }]}>{fmtRange(trip.start, trip.end)} · {countdown(trip.start, trip.end)}</Text>
      </View>
      <TouchableOpacity style={ui.primaryBtn} onPress={() => goTab('bag')}>
        <Text style={ui.primaryBtnText}>Çantayı hazırla · {S.packedCount}/{S.total}</Text>
      </TouchableOpacity>

      <View style={ui.card}>
        <Text style={ui.cardTitle}>Gezi günlerinin havası</Text>
        {!wx || (wx.loading && !(wx.days && wx.days.length)) ? <Text style={ui.muted}>Tahmin getiriliyor...</Text>
          : !wx.inRange ? (
            <Text style={ui.muted}>{wx.offline ? 'İnternet yok: gezi tahmini alınamadı. Şimdilik bugünün havasına göre liste hazırlandı.'
              : wx.past ? 'Bu gezinin tarihi geçti.'
                : 'Tahmin, gezinin başlamasına 16 gün kala çıkar. Şimdilik bugünün havasına göre liste hazırlandı.'}</Text>
          ) : (
            <View style={{ gap: 6 }}>
              {wx.days.map((d) => {
                const v = verdict(trip.sportId, d);
                return (
                  <View key={d.date} style={st.dayRow}>
                    <Text style={st.dayName}>{weekdayShort(d.date)} {fmtDay(d.date)}</Text>
                    <Text style={st.dayIcon}>{wIcon(d)}</Text>
                    <Text style={st.dayTemp}>{d.tmin}° / {d.tmax}°</Text>
                    <Text style={st.dayMeta} numberOfLines={1}>%{d.rain} · {d.wind} km/s</Text>
                    <View style={[ui.dot, { backgroundColor: VC[v.level] }]} accessibilityLabel={VSHORT[v.level]} />
                  </View>
                );
              })}
              {wx.partial && <Text style={ui.hint}>Gezinin bir kısmı 16 günlük tahmin aralığının dışında; kalan günler yaklaşınca eklenir.</Text>}
              <Text style={ui.hint}>Çanta listesi bu günlerin en soğuk, en yağışlı ve en rüzgarlı değerlerine göre hazırlanır. Tahmin her 10 dakikada yenilenir.</Text>
            </View>
          )}
      </View>

      <View style={ui.card}>
        <View style={[ui.row, { justifyContent: 'space-between' }]}>
          <Text style={ui.cardTitle}>Gezilecek yerler</Text>
          {saved.length > 0 && <Text style={ui.linkText}>Planında {saved.length}</Text>}
        </View>
        <Text style={ui.hint}>{sg && sg.source === 'offline' ? 'Çevrimdışı hazır liste.' : `${trip.label || trip.place} çevresi (10 km) · kaynak: Wikipedia`}</Text>
        {(!sg || sg.loading) && <Text style={ui.muted}>Öneriler getiriliyor...</Text>}
        {sg && !sg.loading && list.length === 0 && <Text style={ui.muted}>Bu konumun çevresinde öneri bulunamadı.</Text>}
        {list.map((x) => {
          const on = savedIds.includes(x.id);
          return (
            <View key={x.id} style={[st.sight, on && { borderColor: C.lime }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={st.sightTitle}>{x.title}</Text>
                {!!x.desc && <Text style={ui.hint} numberOfLines={2}>{x.desc}</Text>}
                {x.dist != null && <Text style={[ui.hint, { color: C.soft }]}>{x.dist.toFixed(1).replace('.', ',')} km</Text>}
              </View>
              <View style={{ gap: 6 }}>
                <TouchableOpacity style={[st.smallBtn, on && { backgroundColor: C.lime, borderColor: C.lime }]} onPress={() => toggleSight(trip, x)}>
                  {on ? <Check size={14} color={C.onLime} /> : <Plus size={14} color={C.lime} />}
                  <Text style={[st.smallBtnText, on && { color: C.onLime }]}>{on ? 'Planda' : 'Plana ekle'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={st.smallBtn} onPress={() => Linking.openURL(mapsUrl(x)).catch(() => {})}>
                  <Navigation size={14} color={C.soft} /><Text style={[st.smallBtnText, { color: C.soft }]}>Harita</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>

      <PrecautionCard notes={allNotes} air={air} title="Alerji ve bölge önlemleri" />

      <View style={[ui.card, { flexDirection: 'row', alignItems: 'center' }]}>
        <Bell size={18} color={C.lime} />
        <View style={{ flex: 1 }}>
          <Text style={ui.text}>Hatırlatıcı</Text>
          <Text style={ui.hint}>{trip.reminderId ? `Kurulu: ${fmtLong(iso(rd))} 19:00` : rd.getTime() < Date.now() ? 'Gezi çok yakın, hatırlatıcı zamanı geçti.' : notifOk ? 'Gidişten bir gün önce 19:00.' : 'Bildirimler telefonda (Expo Go) çalışır.'}</Text>
        </View>
        <Switch value={!!trip.reminderId} onValueChange={(v) => setReminder(trip, v)} disabled={!notifOk || rd.getTime() < Date.now()}
          trackColor={{ true: C.lime, false: C.line2 }} thumbColor={C.text} />
      </View>

      <View style={[ui.card, { gap: 8 }]}>
        <View style={[ui.row, { alignItems: 'center' }]}>
          {google ? <CalendarCheck size={18} color={C.lime} /> : <Lock size={18} color={C.warn} />}
          <View style={{ flex: 1 }}>
            <Text style={ui.text}>Google Takvim</Text>
            <Text style={[ui.hint, !google && { color: C.warn }]}>
              {!google ? 'Misafir modunda kullanılamaz.' : trip.gcalEventId ? `Takvimde · son aktarma ${fmtStamp(trip.gcalAt || Date.now())}` : "Bu geziyi Google Takvim'e ekle."}
            </Text>
          </View>
          <TouchableOpacity style={[st.smallBtn, google ? { borderColor: C.lime } : { borderColor: C.line2 }, gcalBusy && { opacity: 0.6 }]} disabled={gcalBusy}
            onPress={() => (google ? exportTrips([trip.id]) : openGuestCal())}
            accessibilityLabel={google ? (trip.gcalEventId ? "Google Takvim'de güncelle" : "Google Takvim'e ekle") : "Google Takvim (misafirde kilitli)"}>
            {google ? <CalendarSync size={14} color={C.lime} /> : <Lock size={13} color={C.soft} />}
            <Text style={[st.smallBtnText, !google && { color: C.soft }]}>{gcalBusy ? 'Aktarılıyor…' : google && trip.gcalEventId ? 'Güncelle' : 'Ekle'}</Text>
          </TouchableOpacity>
        </View>
        {gcalMsg && gcalMsg.tripId === trip.id ? <Text style={[ui.hint, { color: gcalMsg.ok ? C.lime : C.warn }]}>{gcalMsg.text}</Text> : null}
      </View>

      {confirm ? (
        <View style={[ui.card, { borderWidth: 1.5, borderColor: C.bad }]}>
          <Text style={ui.text}>"{trip.name}" silinsin mi? Çanta listesi ve planladığın yerler de silinir.</Text>
          <View style={[ui.row, { gap: 8 }]}>
            <TouchableOpacity style={[ui.primaryBtn, { flex: 1, height: 44, backgroundColor: C.bad }]} onPress={() => deleteTrip(trip.id)}><Text style={ui.primaryBtnText}>Evet, sil</Text></TouchableOpacity>
            <TouchableOpacity style={[ui.ghostBtn, { flex: 1 }]} onPress={() => setConfirm(false)}><Text style={ui.ghostBtnText}>Vazgeç</Text></TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity style={ui.ghostBtn} onPress={() => setConfirm(true)}>
          <Trash2 size={16} color={C.bad} /><Text style={[ui.ghostBtnText, { color: C.bad }]}>Geziyi sil</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start' },
  label: { color: C.soft, fontSize: 14, fontWeight: '800' },
  searchBtn: { backgroundColor: C.lime, width: 50, height: 50, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  tripCard: { backgroundColor: C.card, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: 'transparent' },
  tripName: { color: C.text, fontSize: 17, fontWeight: '800', flexShrink: 1 },
  badge: { backgroundColor: C.lime, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: C.onLime, fontSize: 11, fontWeight: '800' },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card2, borderRadius: 12, paddingHorizontal: 12, minHeight: 44 },
  dayName: { color: C.text, fontSize: 14, fontWeight: '700', width: 78 },
  dayIcon: { fontSize: 18, width: 24 },
  dayTemp: { color: C.text, fontSize: 14, fontWeight: '800', width: 64 },
  dayMeta: { color: C.muted, fontSize: 12, flex: 1 },
  sight: { flexDirection: 'row', gap: 10, backgroundColor: C.card2, borderRadius: 14, padding: 12, borderWidth: 1.5, borderColor: 'transparent' },
  sightTitle: { color: C.text, fontSize: 15, fontWeight: '700' },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1.5, borderColor: C.line2 },
  smallBtnText: { color: C.lime, fontSize: 12, fontWeight: '800' },
});
