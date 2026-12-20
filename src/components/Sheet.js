import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, ui } from '../theme';

// Alttan açılan bilgi / onay penceresi.
// actions: [{ label, onPress, kind: 'primary' | 'google' | 'danger' | 'ghost', icon, busy }]
export default function Sheet({ visible, onClose, icon, tone = C.lime, title, children, actions = [] }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Pencereyi kapat" />
        <View style={[s.sheet, { paddingBottom: 20 + insets.bottom }]} accessibilityViewIsModal>
          <View style={s.grab} />
          {icon ? <View style={[s.icon, { backgroundColor: `${tone}22` }]}>{icon}</View> : null}
          <Text style={s.title} accessibilityRole="header">{title}</Text>
          {children ? <View style={{ gap: 10 }}>{children}</View> : null}
          <View style={{ gap: 10, marginTop: 8 }}>
            {actions.map((a) => <SheetButton key={a.label} {...a} />)}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function SheetButton({ label, onPress, kind = 'primary', icon, busy, disabled }) {
  const box = kind === 'google' ? s.google : kind === 'danger' ? [ui.primaryBtn, { backgroundColor: C.bad }] : kind === 'ghost' ? ui.ghostBtn : ui.primaryBtn;
  const txt = kind === 'google' ? s.googleText : kind === 'ghost' ? ui.ghostBtnText : ui.primaryBtnText;
  return (
    <TouchableOpacity style={[box, kind === 'ghost' && { minHeight: 50 }, (busy || disabled) && { opacity: 0.6 }]} onPress={onPress} disabled={busy || disabled}
      accessibilityRole="button" accessibilityLabel={label}>
      {busy ? <ActivityIndicator color={kind === 'ghost' ? C.soft : '#1F1F1F'} /> : icon}
      <Text style={txt}>{label}</Text>
    </TouchableOpacity>
  );
}

// Bir paragraf satırı: solda nokta, sağda metin (sheet içinde madde listesi için).
export function Bullet({ children, color = C.lime }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={[ui.dot, { backgroundColor: color, marginTop: 7 }]} />
      <Text style={[ui.text, { flex: 1, color: C.soft }]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(8, 12, 10, 0.78)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#18211C', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: C.line, paddingHorizontal: 20, paddingTop: 10, gap: 12 },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.line2, marginBottom: 6 },
  icon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  google: { height: 52, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  googleText: { color: '#1F1F1F', fontSize: 16, fontWeight: '800' },
});
