import React from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, StyleSheet, Dimensions } from 'react-native';
import { MapPin, Search, RefreshCw, Route, CalendarPlus, ChevronRight, X, ArrowLeft } from 'lucide-react-native';
import { C, ui, VC, VSHORT, shortName } from '../theme';
import { SPORTS } from '../data';
import { CITIES, wIcon, verdict } from '../weather';
import { fmtRange, countdown } from '../trips';

const { width } = Dimensions.get('window');
const METRIC = { feels: ['Hissedilen', (p) => `${p.feels}°C`], rain: ['Yağış', (p) => `%${p.rain}`], wind: ['Rüzgar', (p) => `${p.wind} km/s`],
  gust: ['Hamle', (p) => `${p.gust} km/s`], humidity: ['Nem', (p) => `%${p.humidity}`], mm: ['Miktar', (p) => `${p.mm} mm`] };
const STATS = ['feels', 'rain', 'wind', 'gust', 'humidity', 'mm'];
const RAIN_CODES = (c) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82);

// "Hava değişti" bandı: anlık yenilemede listeyi etkileyen bir fark bulununca görünür (Ana ve Çanta sekmesinde).
export function ChangeBanner({ change, onClose }) {
  if (!change) return null;
  return (
    <View style={[ui.alertCard, { borderColor: C.info }]}>
      <RefreshCw size={18} color={C.info} />
      <View style={{ flex: 1 }}>
        <Text style={[ui.alertTitle, { color: C.info }]}>Hava değişti · {change.time}</Text>
        <Text style={ui.alertDesc}>{change.text}</Text>
      </View>
      <TouchableOpacity onPress={onClose} style={st.close} accessibilityLabel="Kapat"><X size={16} color={C.muted} /></TouchableOpacity>
    </View>
  );
}

export default function HomeScreen({ app }) {
  const { weather, wLoading, wError, placeDraft, setPlaceDraft, submitPlace, pickPlace, place, sport, sportId, pickSport, resetSport,
    focus, sportVerdict, active, openTrip, exitTrip, startNewTrip, change, dismissChange, refreshWeather, goTab, tripIn } = app;
  const now = weather && weather.now;
  const nowIcon = now ? wIcon({ ...now, rain: now.mm > 0 || RAIN_CODES(now.code) ? 60 : 0 }) : weather ? wIcon(weather) : '';

  return (
    <View style={ui.screen}>
      {active ? (
        <TouchableOpacity style={st.tripCard} onPress={() => openTrip(active.id)}>
          <Route size={22} color={C.lime} />
          <View style={{ flex: 1 }}>
            <Text style={ui.hint}>Aktif gezi · {countdown(active.start, active.end)}</Text>
            <Text style={st.tripName} numberOfLines={1}>{active.name}</Text>
            <Text style={ui.muted} numberOfLines={1}>{active.label || active.place} · {fmtRange(active.start, active.end)}</Text>
          </View>
          <ChevronRight size={18} color={C.lime} />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={st.tripCard} onPress={() => startNewTrip()}>
          <CalendarPlus size={22} color={C.lime} />
          <View style={{ flex: 1 }}>
            <Text style={st.tripName}>Tarihli gezi planla</Text>
            <Text style={ui.muted}>Konum, tarih ve çantan birlikte kaydedilsin.</Text>
          </View>
          <ChevronRight size={18} color={C.lime} />
        </TouchableOpacity>
      )}

      <ChangeBanner change={change} onClose={dismissChange} />

      <View style={ui.card}>
        <View style={ui.row}>
          <MapPin size={18} color={C.lime} />
          <Text style={[ui.cardTitle, { flex: 1 }]} numberOfLines={1}>{weather ? weather.place : place}</Text>
          {weather && !weather.offline && (
            <View style={st.live}><View style={[ui.dot, { backgroundColor: C.lime }]} /><Text style={st.liveText}>Canlı · {weather.updated}</Text></View>
          )}
          <TouchableOpacity onPress={refreshWeather} style={st.close} accessibilityLabel="Havayı şimdi yenile"><RefreshCw size={16} color={C.soft} /></TouchableOpacity>
        </View>

        {active ? (
          <View style={[ui.row, { justifyContent: 'space-between' }]}>
            <Text style={[ui.hint, { flex: 1 }]}>Gezinin konumu. Başka bir yere bakmak için hızlı moda geç.</Text>
            <TouchableOpacity onPress={exitTrip} style={ui.ghostBtn}><Text style={ui.ghostBtnText}>Hızlı mod</Text></TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[ui.input, { flex: 1 }]} value={placeDraft} onChangeText={setPlaceDraft} onSubmitEditing={submitPlace}
                returnKeyType="search" placeholder="Konum ara: Uludağ, Kaş, Fethiye..." placeholderTextColor={C.faint} />
              <TouchableOpacity style={st.searchBtn} onPress={submitPlace} accessibilityLabel="Konumu ara"><Search size={20} color={C.onLime} /></TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
              {CITIES.map((c) => (
                <TouchableOpacity key={c} style={[ui.chip, place === c && ui.chipOn]} onPress={() => pickPlace(c)}>
                  <Text style={[ui.chipText, place === c && ui.chipTextOn]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {!!wError && <Text style={[ui.alertDesc, { color: C.warn }]}>{wError}</Text>}
        {!weather ? (
          <Text style={ui.muted}>{wLoading ? 'Hava durumu getiriliyor...' : 'Hava durumu alınamadı.'}</Text>
        ) : (
          <View style={{ gap: 12 }}>
            <View style={st.nowRow}>
              <Text style={st.nowTemp}>{(now || weather).temp}°</Text>
              <View style={{ flex: 1, paddingBottom: 8 }}>
                <Text style={st.nowIcon}>{nowIcon}</Text>
                <Text style={ui.muted}>{now ? `Şu an · hissedilen ${now.feels}° · rüzgar ${now.wind} km/s` : 'Bugün öğlen 12:00'}</Text>
              </View>
            </View>
            <Text style={ui.hint}>{tripIn ? 'Bugün 12:00 tahmini · çantan gezi günlerinin tahminine göre hazırlanır' : 'Bugün 12:00 tahmini · çantan buna göre hazırlanır'}</Text>
            <View style={st.statGrid}>
              {STATS.map((m) => (
                <View key={m} style={[st.statTile, focus.includes(m) && { borderColor: C.lime }]}>
                  <Text style={st.statLabel}>{METRIC[m][0]}</Text>
                  <Text style={st.statVal}>{METRIC[m][1](weather)}</Text>
                </View>
              ))}
            </View>
            {sportVerdict && (
              <View style={[st.verdict, { borderColor: VC[sportVerdict.level] }]}>
                <View style={[ui.dot, { backgroundColor: VC[sportVerdict.level] }]} />
                <Text style={[st.verdictText, { color: VC[sportVerdict.level] }]}>{shortName(sport)}{tripIn ? ' (gezi günleri)' : ''}: {sportVerdict.text}</Text>
              </View>
            )}
          </View>
        )}
        {weather && weather.offline ? (
          <Text style={[ui.alertDesc, { color: C.warn }]}>İnternet yok: değerler SİMÜLEDİR, gerçek hava durumu değildir.</Text>
        ) : (
          <Text style={ui.hint}>Hava 10 dakikada bir kendiliğinden yenilenir. Listeni değiştiren bir değişimde haber veririz.</Text>
        )}
      </View>

      <View style={[ui.row, { justifyContent: 'space-between', marginTop: 4 }]}>
        <Text style={ui.sectionTitle}>{active ? 'Gezinin sporu' : 'Bugün hangi spor?'}</Text>
        {sportId && !active && (
          <TouchableOpacity style={[ui.row, { gap: 4, minHeight: 44 }]} onPress={resetSport}>
            <ArrowLeft size={14} color={C.lime} /><Text style={ui.linkText}>Sıfırla</Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={st.sportsGrid}>
        {SPORTS.map((x) => {
          const sel = x.id === sportId;
          const v = weather ? verdict(x.id, weather) : null;
          return (
            <TouchableOpacity key={x.id} onPress={() => pickSport(x.id)} style={[st.sportCard, sel && { borderColor: C.lime }, sportId && !sel && { opacity: 0.45 }]}>
              <Text style={st.sportCategory}>{x.category}</Text>
              <Text style={st.sportName}>{shortName(x)}</Text>
              {v && (
                <View style={ui.row}>
                  <View style={[ui.dot, { backgroundColor: VC[v.level] }]} />
                  <Text style={[st.sportVerdict, { color: VC[v.level] }]}>{VSHORT[v.level]}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
      {sport ? (
        <TouchableOpacity style={ui.primaryBtn} onPress={() => goTab('bag')}><Text style={ui.primaryBtnText}>Çantamı hazırla</Text></TouchableOpacity>
      ) : (
        <Text style={[ui.muted, { textAlign: 'center' }]}>Konumu seç, sonra spora dokun: o yerin havasına göre ekipman listen hazırlanır.</Text>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  tripCard: { backgroundColor: C.card, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: C.line2 },
  tripName: { color: C.text, fontSize: 16, fontWeight: '800' },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card2 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(182, 227, 90, 0.14)', paddingHorizontal: 8, height: 26, borderRadius: 13 },
  liveText: { color: C.lime, fontSize: 12, fontWeight: '700' },
  searchBtn: { backgroundColor: C.lime, width: 50, height: 50, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  nowRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  nowIcon: { fontSize: 28, marginBottom: 2 },
  nowTemp: { color: C.text, fontSize: 76, lineHeight: 80, fontWeight: '800', letterSpacing: -3 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statTile: { width: (width - 40 - 32 - 16) / 3, backgroundColor: C.card2, borderRadius: 12, borderWidth: 1.5, borderColor: 'transparent', paddingVertical: 8, paddingHorizontal: 10 },
  statLabel: { color: C.muted, fontSize: 12 },
  statVal: { color: C.text, fontSize: 16, fontWeight: '800', marginTop: 2 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  verdictText: { fontSize: 14, fontWeight: '700', flex: 1 },
  sportsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  sportCard: { width: (width - 52) / 2, minHeight: 116, backgroundColor: C.card, borderWidth: 2, borderColor: 'transparent', padding: 16, borderRadius: 18, justifyContent: 'space-between', gap: 8 },
  sportCategory: { color: C.muted, fontSize: 12, fontWeight: '600' },
  sportName: { color: C.text, fontSize: 16, fontWeight: '700', lineHeight: 21 },
  sportVerdict: { fontSize: 13, fontWeight: '700' },
});
