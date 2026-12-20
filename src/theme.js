import { StyleSheet } from 'react-native';

// RENK ŞABLONU (C · "Hazır mısın?"): koyu yeşil-siyah zemin, lime vurgu. Rengi değiştirmek için sadece burayı düzenle.
export const C = {
  bg: '#0F1512', card: 'rgba(24, 33, 28, 0.97)', card2: '#223029', line: '#2A3830', line2: '#3A4A41',
  text: '#E8EFE9', soft: '#C9D6CD', muted: '#9FB0A5', faint: '#6F8077',
  lime: '#B6E35A', onLime: '#0F1512', warn: '#F2B84B', bad: '#F08A7C', info: '#8EC5E6',
};
export const VC = { ok: C.lime, warn: C.warn, bad: C.bad };
export const VSHORT = { ok: 'Uygun', warn: 'Dikkat', bad: 'Önerilmez' };
export const LVL = { d: [C.bad, 'Tehlikeli'], w: [C.warn, 'Dikkat'], i: [C.info, 'Bilgi'], n: [C.lime, 'Tanındı'], u: [C.faint, 'Tanınmadı'] };
export const kg = (g) => (g / 1000).toFixed(2).replace('.', ',');
export const shortName = (sport) => (sport ? sport.name.split(' (')[0] : '');

// Ekranların ortak parçaları (kart, yazı, buton). Ekranlar kendi özel stillerini ayrıca tanımlar.
export const ui = StyleSheet.create({
  screen: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 14 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12 },
  cardTitle: { color: C.text, fontSize: 17, fontWeight: '800' },
  title: { color: C.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  sectionTitle: { color: C.soft, fontSize: 15, fontWeight: '700' },
  text: { color: C.text, fontSize: 15, lineHeight: 21 },
  muted: { color: C.muted, fontSize: 14, lineHeight: 20 },
  hint: { color: C.muted, fontSize: 12, lineHeight: 17 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  primaryBtn: { height: 52, borderRadius: 16, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  primaryBtnText: { color: C.onLime, fontSize: 16, fontWeight: '800' },
  ghostBtn: { minHeight: 44, borderRadius: 14, borderWidth: 1.5, borderColor: C.line2, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, paddingHorizontal: 14 },
  ghostBtnText: { color: C.soft, fontSize: 14, fontWeight: '700' },
  linkText: { color: C.lime, fontSize: 14, fontWeight: '700' },
  input: { height: 50, minWidth: 0, backgroundColor: C.bg, color: C.text, fontSize: 15, borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: C.line },
  chip: { paddingHorizontal: 14, height: 38, justifyContent: 'center', borderRadius: 19, backgroundColor: C.card2 },
  chipOn: { backgroundColor: C.lime },
  chipText: { color: C.soft, fontSize: 13, fontWeight: '700' },
  chipTextOn: { color: C.onLime },
  dot: { width: 8, height: 8, borderRadius: 4 },
  alertCard: { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.warn, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  alertTitle: { color: C.warn, fontSize: 14, fontWeight: '800', marginBottom: 4 },
  alertDesc: { color: C.soft, fontSize: 13, lineHeight: 19 },
});
