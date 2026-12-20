import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Bell, CalendarPlus, ChevronRight, CalendarCheck } from 'lucide-react-native';
import { C, ui, shortName } from '../theme';
import { SPORTS } from '../data';
import MonthCalendar from '../components/MonthCalendar';
import GoogleCalendarCard from '../components/GoogleCalendarCard';
import { todayIso, addDays, fmtRange, fmtLong, countdown, parseIso, TR_MONTHS_SHORT } from '../trips';

// TAKVİM: gezilerin ay görünümü + seçili günün gezileri + yaklaşan geziler + Google Takvim'e aktarma + bildirim kısayolu.
export default function CalendarScreen({ app }) {
  const { trips, activeId, openTrip, startNewTrip, settings, goProfile } = app;
  const today = todayIso();
  const [sel, setSel] = useState(today);
  const now = new Date();
  const [ym, setYm] = useState([now.getFullYear(), now.getMonth()]);
  const shift = (k) => setYm(([y, m]) => { const d = new Date(y, m + k, 1); return [d.getFullYear(), d.getMonth()]; });

  const marks = useMemo(() => {
    const m = {};
    trips.forEach((t) => {
      let d = t.start;
      for (let i = 0; i < 120 && d <= (t.end || t.start); i++) { if (m[d] !== 'active') m[d] = t.id === activeId ? 'active' : 'trip'; d = addDays(d, 1); }
    });
    return m;
  }, [trips, activeId]);
  const onDay = trips.filter((t) => sel >= t.start && sel <= (t.end || t.start));
  const upcoming = trips.filter((t) => (t.end || t.start) >= today).sort((a, b) => a.start.localeCompare(b.start));
  const card = (t) => {
    const sp = SPORTS.find((x) => x.id === t.sportId);
    return (
      <TouchableOpacity key={t.id} style={[st.trip, t.id === activeId && { borderColor: C.lime }]} onPress={() => openTrip(t.id)}>
        <View style={st.dateBox}>
          <Text style={st.dateDay}>{parseIso(t.start).getDate()}</Text>
          <Text style={st.dateMon}>{TR_MONTHS_SHORT[parseIso(t.start).getMonth()]}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.tripName} numberOfLines={1}>{t.name}</Text>
          <Text style={ui.hint} numberOfLines={1}>{t.label || t.place} · {shortName(sp)} · {fmtRange(t.start, t.end)}</Text>
          <Text style={[ui.hint, { color: C.lime }]}>{countdown(t.start, t.end)}</Text>
        </View>
        {t.gcalEventId ? <CalendarCheck size={16} color={C.soft} accessibilityLabel="Google Takvim'de" /> : null}
        <ChevronRight size={18} color={C.lime} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={ui.screen}>
      <Text style={ui.title}>Takvim</Text>
      <View style={ui.card}>
        <MonthCalendar year={ym[0]} month={ym[1]} onPrev={() => shift(-1)} onNext={() => shift(1)} marks={marks} selected={sel} onDayPress={setSel} />
        <View style={[ui.row, { gap: 14 }]}>
          <View style={ui.row}><View style={[st.legend, { backgroundColor: C.lime }]} /><Text style={ui.hint}>Aktif gezi</Text></View>
          <View style={ui.row}><View style={[st.legend, { backgroundColor: 'rgba(182, 227, 90, 0.22)' }]} /><Text style={ui.hint}>Diğer geziler</Text></View>
        </View>
      </View>

      <View style={ui.card}>
        <Text style={ui.cardTitle}>{fmtLong(sel)}</Text>
        {onDay.length ? onDay.map(card) : <Text style={ui.muted}>Bu güne planlanmış gezi yok.</Text>}
        {sel >= today && (
          <TouchableOpacity style={ui.ghostBtn} onPress={() => startNewTrip(sel)}>
            <CalendarPlus size={16} color={C.lime} /><Text style={[ui.ghostBtnText, { color: C.lime }]}>Bu tarihte gezi planla</Text>
          </TouchableOpacity>
        )}
      </View>

      {upcoming.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={ui.sectionTitle}>Yaklaşan geziler</Text>
          {upcoming.map(card)}
        </View>
      )}

      <GoogleCalendarCard app={app} />

      {/* Bildirim ayarları Profil › Ayarlar'a taşındı; burada durum ve kısayol */}
      <TouchableOpacity style={[ui.card, { flexDirection: 'row', alignItems: 'center' }]} onPress={() => goProfile('settings')} accessibilityLabel="Bildirim ayarları">
        <Bell size={18} color={C.lime} />
        <View style={{ flex: 1 }}>
          <Text style={ui.text}>Bildirimler</Text>
          <Text style={ui.hint}>Gezi hatırlatıcısı {settings.notifyTrips ? 'açık' : 'kapalı'} · Hava bildirimi {settings.notifyWeather ? 'açık' : 'kapalı'}</Text>
        </View>
        <Text style={ui.linkText}>Ayarlar</Text>
        <ChevronRight size={16} color={C.lime} />
      </TouchableOpacity>
    </View>
  );
}

const st = StyleSheet.create({
  legend: { width: 14, height: 14, borderRadius: 4 },
  trip: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 16, padding: 12, borderWidth: 1.5, borderColor: C.line },
  dateBox: { width: 48, height: 48, borderRadius: 12, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  dateDay: { color: C.text, fontSize: 18, fontWeight: '800', lineHeight: 20 },
  dateMon: { color: C.muted, fontSize: 11, fontWeight: '700' },
  tripName: { color: C.text, fontSize: 15, fontWeight: '800' },
});
