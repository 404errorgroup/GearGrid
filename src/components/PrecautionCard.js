import React from 'react';
import { View, Text } from 'react-native';
import { C, ui, LVL } from '../theme';
import { airSummary } from '../precautions';

// Sağlık durumu + bölge (endemik) + canlı polen/hava kalitesi önlemleri tek kartta.
export default function PrecautionCard({ notes, air, title = 'Sağlık ve bölge önlemleri' }) {
  return (
    <View style={ui.card}>
      <Text style={ui.cardTitle}>{title}</Text>
      <Text style={ui.hint}>Canlı: {airSummary(air)}</Text>
      {notes.map((n) => (
        <View key={n.key} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <View style={[ui.dot, { backgroundColor: LVL[n.level][0], marginTop: 6 }]} />
          <Text style={[ui.alertDesc, { flex: 1 }]}>
            <Text style={{ fontWeight: '800', color: LVL[n.level][0] }}>{n.label} · {LVL[n.level][1]}: </Text>{n.msg}
          </Text>
        </View>
      ))}
      <Text style={[ui.hint, { color: C.faint }]}>Öneri amaçlıdır, tıbbi tavsiye değildir. Polen ve hava kalitesi: Open-Meteo (CAMS).</Text>
    </View>
  );
}
