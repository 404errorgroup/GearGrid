import React, { useState } from 'react';
import { KVKK } from '../kvkk';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CloudSun, HeartPulse, CalendarSync, LogIn, UserRound } from 'lucide-react-native';
import { C, ui } from '../theme';

// GİRİŞ EKRANI: ilk açılışta (ve çıkış yapınca) görünür. Google ile giriş ya da misafir olarak devam.
export default function WelcomeScreen({ onGoogle, onGuest, busy, error }) {
  const insets = useSafeAreaInsets();
  const [kvkk, setKvkk] = useState(false);
  const feature = (Icon, text, tag) => (
    <View style={s.feature}>
      <View style={s.fIcon}><Icon size={18} color={C.lime} /></View>
      <Text style={s.fText}>{text}</Text>
      {tag ? <View style={s.tag}><Text style={s.tagText}>{tag}</Text></View> : null}
    </View>
  );
  return (
    <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 }]} bounces={false}>
      <View style={{ gap: 10 }}>
        <Image source={require('../../assets/logo.png')} style={s.logo} accessibilityLabel="GearGrid logosu" />
        <Text style={s.brand}>GearGrid</Text>
        <Text style={s.tagline}>Hava, sağlık ve gezine göre akıllı spor çantası.</Text>
      </View>

      <View style={{ gap: 12 }}>
        <View style={[ui.card, { gap: 10 }]}>
          {feature(CloudSun, 'Gezi günlerinin havasına göre çanta listesi')}
          {feature(HeartPulse, 'Alerji, sağlık ve bölge uyarıları')}
          {feature(CalendarSync, "Gezileri Google Takvim'e aktarma", 'Google hesabı')}
        </View>
        <TouchableOpacity style={[s.google, busy && { opacity: 0.7 }]} onPress={onGoogle} disabled={busy} accessibilityRole="button" accessibilityLabel="Google ile giriş yap">
          {busy ? <ActivityIndicator color="#1F1F1F" /> : <LogIn size={20} color="#1F1F1F" />}
          <Text style={s.googleText}>{busy ? "Google'a bağlanıyor…" : 'Google ile giriş yap'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[ui.ghostBtn, { minHeight: 52, borderColor: C.line2, backgroundColor: 'rgba(15, 21, 18, 0.6)' }]} onPress={onGuest} disabled={busy}
          accessibilityRole="button" accessibilityLabel="Misafir olarak devam et">
          <UserRound size={18} color={C.soft} /><Text style={[ui.ghostBtnText, { fontSize: 16 }]}>Misafir olarak devam et</Text>
        </TouchableOpacity>
        {!!error && <Text style={[ui.hint, { color: C.bad, textAlign: 'center' }]}>{error}</Text>}
        <Text style={[ui.hint, { textAlign: 'center', color: C.soft }]}>Misafir modunda verilerin yalnızca bu telefonda saklanır ve Google Takvim'e aktarma kullanılamaz.</Text>
        <TouchableOpacity onPress={() => setKvkk(!kvkk)} accessibilityRole="button">
          <Text style={[ui.hint, { textAlign: 'center', color: C.lime }]}>KVKK Aydınlatma Metni (taslak)</Text>
        </TouchableOpacity>
        {kvkk && KVKK.map(([title, body]) => <Text key={title} style={[ui.hint, { color: C.soft }]}>{title}: {body}</Text>)}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 24, gap: 28 },
  logo: { width: 112, height: 112, marginBottom: 6 },
  brand: { color: C.text, fontSize: 40, fontWeight: '800', letterSpacing: -1.2 },
  tagline: { color: C.soft, fontSize: 17, lineHeight: 24, maxWidth: 300 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(182, 227, 90, 0.14)', alignItems: 'center', justifyContent: 'center' },
  fText: { color: C.text, fontSize: 14, fontWeight: '600', flex: 1 },
  tag: { backgroundColor: C.card2, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { color: C.muted, fontSize: 11, fontWeight: '700' },
  google: { height: 54, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
  googleText: { color: '#1F1F1F', fontSize: 16, fontWeight: '800' },
});
