import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { C } from '../theme';
import { TR_MONTHS, TR_DAYS_SHORT, iso, todayIso } from '../trips';

// AY TAKVİMİ (ek paket yok). Hem Takvim sekmesinde gezileri göstermek hem de gezi oluştururken tarih seçmek için kullanılır.
// marks: { 'YYYY-AA-GG': 'active' | 'trip' } · range: [başlangıç, bitiş] seçimi · selected: seçili gün · minDate: öncesi seçilemez
export default function MonthCalendar({ year, month, onPrev, onNext, marks = {}, range = null, selected = null, minDate = null, onDayPress }) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // pazartesi = 0
  const count = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(iso(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  const today = todayIso();
  const [rs, re] = range || [];

  return (
    <View style={{ gap: 4 }}>
      <View style={st.head}>
        <TouchableOpacity onPress={onPrev} style={st.nav} accessibilityLabel="Önceki ay"><ChevronLeft size={20} color={C.text} /></TouchableOpacity>
        <Text style={st.month}>{TR_MONTHS[month]} {year}</Text>
        <TouchableOpacity onPress={onNext} style={st.nav} accessibilityLabel="Sonraki ay"><ChevronRight size={20} color={C.text} /></TouchableOpacity>
      </View>
      <View style={st.row}>{TR_DAYS_SHORT.map((d) => <Text key={d} style={st.wd}>{d}</Text>)}</View>
      {rows.map((r, i) => (
        <View key={i} style={st.row}>
          {r.map((d, j) => {
            if (!d) return <View key={j} style={st.cell} />;
            const disabled = !!(minDate && d < minDate);
            const inRange = !!(rs && d >= rs && d <= (re || rs));
            const edge = !!(rs && (d === rs || d === (re || rs)));
            const mark = inRange ? null : marks[d];
            const strong = edge || mark === 'active';
            return (
              <TouchableOpacity key={j} disabled={disabled || !onDayPress} onPress={() => onDayPress(d)}
                accessibilityLabel={`${Number(d.slice(8))} ${TR_MONTHS[month]}`}
                style={[st.cell, inRange && st.inRange, mark === 'trip' && st.markTrip, strong && st.strong, selected === d && !strong && st.sel]}>
                <Text style={[st.num, disabled && { color: C.faint }, d === today && st.today, strong && st.numStrong]}>{Number(d.slice(8))}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  nav: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card2 },
  month: { color: C.text, fontSize: 17, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 4 },
  wd: { flex: 1, textAlign: 'center', color: C.muted, fontSize: 12, fontWeight: '700', paddingVertical: 4 },
  cell: { flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  inRange: { backgroundColor: 'rgba(182, 227, 90, 0.22)' },
  markTrip: { backgroundColor: 'rgba(182, 227, 90, 0.22)' },
  strong: { backgroundColor: C.lime },
  sel: { borderWidth: 1.5, borderColor: C.text },
  num: { color: C.text, fontSize: 15, fontWeight: '600' },
  numStrong: { color: C.onLime, fontWeight: '800' },
  today: { color: C.lime, fontWeight: '800', textDecorationLine: 'underline' },
});
