import React, { useRef, useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, PanResponder, Animated, StyleSheet, Platform } from 'react-native';
import { GripVertical, Plus, X, Backpack, MapPin, ChevronRight, AlertTriangle, Check } from 'lucide-react-native';
import { C, ui, VC, kg, shortName } from '../theme';
import Ring from '../components/Ring';
import PrecautionCard from '../components/PrecautionCard';
import { ChangeBanner } from './HomeScreen';

// SÜRÜKLE-BIRAK yalnızca çantaya eşya eklerken kullanılır: satırın solundaki tutamaçtan tut, alttaki çantaya bırak.
// Ek paket yok: React Native'in PanResponder'ı. Sürükleme sırasında liste kaymasın diye ScrollView kilitlenir.
// Erişilebilirlik için her satırda + düğmesi de var (sürüklemeden ekler).
// Web önizlemesinde fareyle sürüklerken yazı seçilmesin (seçili yazı tarayıcının kendi sürüklemesini başlatıyor).
const NO_SELECT = Platform.OS === 'web' ? { userSelect: 'none' } : null;
const subOf = (i) => (i.extra ? i.spec : i.auto ? `Hava: ${i.why}` : i.health ? `${i.spec} · ${i.why}` : i.spec);
const subColor = (i) => (i.auto ? C.warn : i.health ? C.bad : C.muted);

function DragRow({ item, onStart, onMove, onEnd, onTap, dragging }) {
  const cb = useRef(null);
  cb.current = { onStart, onMove, onEnd, item };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false, // sürükleme başladıysa liste kaydırması devralmasın
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: (e, g) => cb.current.onStart(cb.current.item, g.x0, g.y0),
    onPanResponderMove: (e, g) => cb.current.onMove(g.moveX, g.moveY),
    onPanResponderRelease: (e, g) => cb.current.onEnd(cb.current.item, g.moveX, g.moveY),
    onPanResponderTerminate: () => cb.current.onEnd(cb.current.item, null, null),
  }), []);
  return (
    <View style={[st.row, dragging && { opacity: 0.35 }]}>
      <View {...pan.panHandlers} style={st.grip} accessibilityLabel={`${item.name}: tutup çantaya sürükle`}>
        <GripVertical size={22} color={C.soft} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={st.name}>{item.name}</Text>
        <Text style={[st.sub, { color: subColor(item) }]} numberOfLines={2}>{subOf(item)}</Text>
      </View>
      <Text style={st.w}>{item.w} g</Text>
      <TouchableOpacity onPress={onTap} style={st.iconBtn} accessibilityLabel={`${item.name}: çantaya ekle`}><Plus size={18} color={C.lime} /></TouchableOpacity>
    </View>
  );
}

export default function BagScreen({ app }) {
  const { sport, st: S, limit, toPack, inBag, extrasAvail, packItem, unpackItem, addExtra, weather, wLoading, active, tripWx, tripIn,
    sportVerdict, healthDone, dangers, autoAlerts, advice, allNotes, air, change, dismissChange, goTab, openProfile, markHealthy } = app;
  const rootRef = useRef(null), dropRef = useRef(null);
  const geo = useRef({ root: { x: 0, y: 0 }, drop: null });
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const hoverRef = useRef(false);
  const [drag, setDrag] = useState(null);
  const [hover, setHover] = useState(false);

  // Ekrandaki konumları ölç (parmak koordinatları pencereye göre gelir).
  const measure = () => {
    if (rootRef.current) rootRef.current.measureInWindow((x, y) => { geo.current.root = { x, y }; });
    if (dropRef.current) dropRef.current.measureInWindow((x, y, w, h) => { geo.current.drop = { x, y, w, h }; });
  };
  const inDrop = (px, py) => {
    const d = geo.current.drop;
    return !!d && px >= d.x - 20 && px <= d.x + d.w + 20 && py >= d.y - 30 && py <= d.y + d.h + 30;
  };
  const follow = (px, py) => pos.setValue({ x: px - geo.current.root.x - 28, y: py - geo.current.root.y - 30 });
  const onStart = (item, px, py) => { measure(); follow(px, py); setDrag(item); };
  const onMove = (px, py) => {
    follow(px, py);
    const h = inDrop(px, py);
    if (h !== hoverRef.current) { hoverRef.current = h; setHover(h); }
  };
  const onEnd = (item, px, py) => {
    const ok = px != null && (px !== 0 || py !== 0) && inDrop(px, py);
    hoverRef.current = false; setHover(false); setDrag(null);
    if (ok) (item.extra ? addExtra(item) : packItem(item));
  };

  if (!sport) {
    return (
      <View style={ui.screen}>
        <View style={[ui.card, { alignItems: 'center' }]}>
          <Backpack size={28} color={C.lime} />
          <Text style={ui.cardTitle}>Önce bir spor seç</Text>
          <Text style={[ui.muted, { textAlign: 'center' }]}>Ana sayfadan ya da bir gezi oluşturarak sporu seç; çanta listen o yerin havasına göre hazırlanır.</Text>
          <TouchableOpacity style={[ui.primaryBtn, { alignSelf: 'stretch' }]} onPress={() => goTab('home')}><Text style={ui.primaryBtnText}>Ana sayfaya dön</Text></TouchableOpacity>
        </View>
      </View>
    );
  }

  const strip = tripIn
    ? `${active.label || active.place} · gezi günleri: ${tripWx.worst.tmin}° / ${tripWx.worst.tmax}° · yağış %${tripWx.worst.rain} · rüzgar ${tripWx.worst.wind} km/s`
    : weather ? `${weather.place} · ${weather.temp}°C · yağış %${weather.rain} · ${weather.wind} km/s${weather.offline ? ' (simüle)' : ''}`
      : wLoading ? 'Hava durumu getiriliyor...' : '';

  return (
    <View ref={rootRef} onLayout={measure} style={[{ flex: 1 }, NO_SELECT]}>
      <ScrollView scrollEnabled={!drag} contentContainerStyle={ui.screen} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={st.strip} onPress={() => (active ? app.openTrip(active.id) : goTab('home'))}>
          <MapPin size={16} color={C.lime} />
          <View style={{ flex: 1 }}>
            <Text style={st.stripText} numberOfLines={1}>{strip}</Text>
            {sportVerdict && <Text style={[st.stripSub, { color: VC[sportVerdict.level] }]}>{sportVerdict.text}</Text>}
          </View>
          <Text style={ui.linkText}>{active ? 'Gezi' : 'Değiştir'}</Text>
          <ChevronRight size={16} color={C.lime} />
        </TouchableOpacity>

        <View style={st.ringCard}>
          <Ring value={S.packedCount} total={S.total} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={st.title}>{shortName(sport)}</Text>
            <Text style={ui.muted}>Çantada <Text style={{ color: S.overweight ? C.bad : C.text, fontWeight: '800' }}>{kg(S.weight)} kg</Text></Text>
            <Text style={ui.muted}>Önerilen sınır {(limit / 1000).toFixed(1).replace('.', ',')} kg</Text>
            <Text style={[st.status, { color: S.ready ? C.lime : C.warn }]}>{S.ready ? 'Hazırsın' : `${toPack.length} eşya eksik`}</Text>
          </View>
        </View>

        <ChangeBanner change={change} onClose={dismissChange} />
        {!healthDone && (
          <View style={[ui.card, { borderWidth: 1.5, borderColor: C.line2 }]}>
            <Text style={ui.cardTitle}>Sağlık durumunu doldurdun mu?</Text>
            <Text style={ui.alertDesc}>Astım, polen alerjisi, kalp gibi bir durumun varsa bu spora ve bölgeye göre uyarı ve ilaç önerisi çıkarırız.</Text>
            <View style={[ui.row, { flexWrap: 'wrap', gap: 8 }]}>
              <TouchableOpacity style={[ui.primaryBtn, { height: 44 }]} onPress={openProfile}><Text style={ui.primaryBtnText}>Profili doldur</Text></TouchableOpacity>
              <TouchableOpacity style={ui.ghostBtn} onPress={markHealthy}><Text style={ui.ghostBtnText}>Sağlık sorunum yok</Text></TouchableOpacity>
            </View>
          </View>
        )}
        {dangers.length > 0 && (
          <View style={[ui.alertCard, { borderColor: C.bad }]}>
            <AlertTriangle size={18} color={C.bad} />
            <View style={{ flex: 1 }}>
              <Text style={[ui.alertTitle, { color: C.bad }]}>Sağlık ve bölge uyarısı</Text>
              <Text style={ui.alertDesc}>{dangers.map((d) => d.label).join(', ')}: ayrıntı ve önlemler en altta.</Text>
            </View>
          </View>
        )}
        {autoAlerts.length > 0 && (
          <View style={ui.alertCard}>
            <AlertTriangle size={18} color={C.warn} />
            <View style={{ flex: 1 }}>
              <Text style={ui.alertTitle}>{tripIn ? 'Gezi tahminine göre eklendi' : 'Havaya göre eklendi'}{weather && weather.offline && !tripIn ? ' (simüle)' : ''}</Text>
              {autoAlerts.map((a, i) => <Text key={i} style={ui.alertDesc}>• {a}</Text>)}
            </View>
          </View>
        )}
        {advice && (
          <View style={[ui.alertCard, { borderColor: VC[advice.level] }]}>
            <AlertTriangle size={18} color={VC[advice.level]} />
            <View style={{ flex: 1 }}><Text style={[ui.alertTitle, { color: VC[advice.level] }]}>Ağırlık uyarısı</Text><Text style={ui.alertDesc}>{advice.text}</Text></View>
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Text style={ui.sectionTitle}>Çantaya eklenecekler ({toPack.length})</Text>
          <Text style={ui.hint}>Eşyayı soldaki tutamaçtan tutup aşağıdaki çantaya sürükle. İstersen + ile de ekleyebilirsin.</Text>
          {toPack.map((i) => (
            <DragRow key={i.id} item={i} onStart={onStart} onMove={onMove} onEnd={onEnd} onTap={() => packItem(i)} dragging={!!drag && drag.id === i.id} />
          ))}
          {toPack.length === 0 && <Text style={[ui.muted, { color: C.lime }]}>Gerekli eşyaların hepsi çantada.</Text>}
        </View>

        {extrasAvail.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={ui.sectionTitle}>Ekstra eşya ekle</Text>
            <Text style={ui.hint}>İsteğe bağlı eşyalar. Sürükleyip çantaya bırakınca listene eklenir. Gramajlar tahminidir.</Text>
            {extrasAvail.map((x) => (
              <DragRow key={x.id} item={x} onStart={onStart} onMove={onMove} onEnd={onEnd} onTap={() => addExtra(x)} dragging={!!drag && drag.id === x.id} />
            ))}
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Text style={ui.sectionTitle}>Çantada ({inBag.length})</Text>
          {inBag.map((i) => (
            <View key={i.id} style={[st.row, st.rowPacked]}>
              <View style={st.check}><Check size={16} color={C.onLime} strokeWidth={3} /></View>
              <View style={{ flex: 1 }}>
                <Text style={st.name}>{i.name}</Text>
                <Text style={st.sub} numberOfLines={1}>{i.extra ? 'Ekstra eşya' : subOf(i)}</Text>
              </View>
              <Text style={st.w}>{i.w} g</Text>
              <TouchableOpacity onPress={() => unpackItem(i)} style={st.iconBtn} accessibilityLabel={`${i.name}: çantadan çıkar`}><X size={18} color={C.muted} /></TouchableOpacity>
            </View>
          ))}
          {inBag.length === 0 && <Text style={ui.muted}>Çanta boş. Yukarıdan bir eşyayı tutup çantaya sürükle.</Text>}
        </View>

        <PrecautionCard notes={allNotes} air={air} />
      </ScrollView>

      {/* BIRAKMA ALANI: çanta */}
      <View ref={dropRef} onLayout={measure} style={[st.drop, drag && st.dropArmed, hover && st.dropHover]}>
        <Backpack size={28} color={hover ? C.onLime : C.lime} />
        <View style={{ flex: 1 }}>
          <Text style={[st.dropTitle, hover && { color: C.onLime }]}>{drag ? (hover ? 'Bırak, çantaya girsin' : 'Buraya sürükle') : 'Çantan'}</Text>
          <Text style={[st.dropSub, hover && { color: C.onLime }]}>{S.packedCount}/{S.total} eşya · {kg(S.weight)} kg · sınır {(limit / 1000).toFixed(1).replace('.', ',')} kg</Text>
        </View>
      </View>

      {drag && (
        <Animated.View pointerEvents="none" style={[st.ghost, { transform: pos.getTranslateTransform() }]}>
          <GripVertical size={20} color={C.onLime} />
          <Text style={st.ghostText} numberOfLines={1}>{drag.name}</Text>
          <Text style={st.ghostW}>{drag.w} g</Text>
        </Animated.View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 },
  stripText: { color: C.text, fontSize: 14, fontWeight: '600' },
  stripSub: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  ringCard: { backgroundColor: C.card, borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  title: { color: C.text, fontSize: 17, fontWeight: '800' },
  status: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  row: { backgroundColor: C.card, borderRadius: 16, paddingVertical: 8, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64 },
  rowPacked: { paddingLeft: 14, opacity: 0.8 },
  grip: { width: 44, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  name: { color: C.text, fontSize: 15, fontWeight: '700' },
  sub: { color: C.muted, fontSize: 12, marginTop: 3, lineHeight: 17 },
  w: { color: C.muted, fontSize: 13, fontWeight: '600' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  check: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  drop: { marginHorizontal: 20, marginBottom: 8, minHeight: 64, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: C.line2,
    backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16 },
  dropArmed: { borderColor: C.lime, minHeight: 80 },
  dropHover: { backgroundColor: C.lime, borderStyle: 'solid' },
  dropTitle: { color: C.text, fontSize: 15, fontWeight: '800' },
  dropSub: { color: C.muted, fontSize: 12, marginTop: 2 },
  ghost: { position: 'absolute', left: 0, top: 0, width: 280, height: 56, borderRadius: 16, backgroundColor: C.lime, flexDirection: 'row',
    alignItems: 'center', gap: 10, paddingHorizontal: 14, zIndex: 50, elevation: 12, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  ghostText: { flex: 1, color: C.onLime, fontSize: 15, fontWeight: '800' },
  ghostW: { color: C.onLime, fontSize: 13, fontWeight: '700' },
});
