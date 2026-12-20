import React from 'react';
import { View, Text, TouchableOpacity, Linking } from 'react-native';
import { CalendarSync, CalendarCheck, Lock, ExternalLink } from 'lucide-react-native';
import { C, ui } from '../theme';
import { fmtStamp } from '../trips';
import { CALENDAR_WEB, CAL_NAME } from '../gcal';

// GOOGLE TAKVİM KARTI (Takvim sekmesinde ve Profil › Hesap'ta). Misafirde düğme kilitlidir; dokununca neden kullanılamadığı anlatılır.
export default function GoogleCalendarCard({ app }) {
  const { account, exportTrips, gcal, gcalBusy, gcalMsg, openGuestCal } = app;
  const google = !!(account && account.type === 'google');
  return (
    <View style={[ui.card, !google && { borderWidth: 1.5, borderColor: 'rgba(242, 184, 75, 0.45)' }]}>
      <View style={ui.row}>
        {google ? <CalendarCheck size={18} color={C.lime} /> : <Lock size={18} color={C.warn} />}
        <Text style={ui.cardTitle}>Google Takvim</Text>
        {google && <Text style={[ui.hint, { flex: 1, textAlign: 'right' }]} numberOfLines={1}>{account.email}</Text>}
      </View>
      {google ? (
        <Text style={ui.muted}>Gezilerin Google hesabındaki "{CAL_NAME}" takvimine tüm gün etkinliği olarak aktarılır. Tekrar aktarınca güncellenir, kopya oluşmaz.</Text>
      ) : (
        <Text style={[ui.muted, { color: C.warn }]}>Misafir modunda kullanılamaz. Google ile giriş yapınca gezilerini tek dokunuşla Google Takvim'e aktarabilirsin.</Text>
      )}
      {google && gcal.lastSync ? <Text style={ui.hint}>Son aktarma: {fmtStamp(gcal.lastSync)} · {gcal.count} gezi</Text> : null}
      <TouchableOpacity
        style={[google ? ui.primaryBtn : [ui.primaryBtn, { backgroundColor: C.card2 }], gcalBusy && { opacity: 0.6 }]}
        disabled={gcalBusy} onPress={() => (google ? exportTrips(null) : openGuestCal())}
        accessibilityRole="button" accessibilityLabel={google ? "Gezileri Google Takvim'e aktar" : "Google Takvim'e aktar (misafirde kilitli)"}>
        {google ? <CalendarSync size={18} color={C.onLime} /> : <Lock size={16} color={C.soft} />}
        <Text style={google ? ui.primaryBtnText : [ui.primaryBtnText, { color: C.soft }]}>{gcalBusy ? 'Aktarılıyor…' : "Google Takvim'e aktar"}</Text>
      </TouchableOpacity>
      {gcalMsg ? <Text style={[ui.hint, { color: gcalMsg.ok ? C.lime : C.warn }]}>{gcalMsg.text}</Text> : null}
      {google && gcal.lastSync ? (
        <TouchableOpacity style={[ui.row, { gap: 6, alignSelf: 'flex-start', minHeight: 36 }]} onPress={() => Linking.openURL(CALENDAR_WEB).catch(() => {})}>
          <ExternalLink size={14} color={C.lime} /><Text style={ui.linkText}>Google Takvim'i aç</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
