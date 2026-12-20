import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Switch, Image, StyleSheet } from 'react-native';
import { X, Plus, HeartPulse, UserCog, Settings, Droplet, Pencil, ShieldCheck, Lock, LogIn, LogOut, UserRound, Bell, Backpack, Info } from 'lucide-react-native';
import { C, ui, LVL, shortName } from '../theme';
import { SUGGEST, INTERACTIONS } from '../health';
import { fmtStamp } from '../trips';
import GoogleCalendarCard from '../components/GoogleCalendarCard';

const BLOODS = ['A Rh+', 'A Rh-', 'B Rh+', 'B Rh-', 'AB Rh+', 'AB Rh-', '0 Rh+', '0 Rh-'];
const SUBTABS = [['health', 'Sağlık', HeartPulse], ['account', 'Hesap', UserCog], ['settings', 'Ayarlar', Settings]];
const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toLocaleUpperCase('tr-TR');

// PROFİL SEKMESİ: üstte hesap kartı, altında Sağlık / Hesap / Ayarlar alt sekmeleri.
export default function ProfileScreen({ app }) {
  const { account, profile, profileTab, setProfileTab, healthDone } = app;
  const google = !!(account && account.type === 'google');
  return (
    <View style={ui.screen}>
      <Text style={ui.title}>Profil</Text>

      <View style={[ui.card, { flexDirection: 'row', alignItems: 'center' }]}>
        <Avatar account={account} name={profile.name} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={st.name} numberOfLines={1}>{profile.name || (google ? account.name : 'Misafir')}</Text>
          <Text style={ui.hint} numberOfLines={1}>{google ? account.email : 'Misafir hesabı'}</Text>
        </View>
        <View style={[st.pill, google ? { backgroundColor: 'rgba(182, 227, 90, 0.16)' } : { backgroundColor: 'rgba(242, 184, 75, 0.16)' }]}>
          {google ? <ShieldCheck size={13} color={C.lime} /> : <UserRound size={13} color={C.warn} />}
          <Text style={[st.pillText, { color: google ? C.lime : C.warn }]}>{google ? 'Google' : 'Misafir'}</Text>
        </View>
      </View>

      <View style={st.seg} accessibilityRole="tablist">
        {SUBTABS.map(([id, label, Icon]) => {
          const on = profileTab === id;
          return (
            <TouchableOpacity key={id} style={[st.segItem, on && st.segOn]} onPress={() => setProfileTab(id)}
              accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}>
              <Icon size={16} color={on ? C.onLime : C.muted} />
              <Text style={[st.segText, on && { color: C.onLime }]}>{label}</Text>
              {id === 'health' && !healthDone && !on && <View style={st.segDot} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {profileTab === 'health' && <HealthTab app={app} />}
      {profileTab === 'account' && <AccountTab app={app} />}
      {profileTab === 'settings' && <SettingsTab app={app} />}
    </View>
  );
}

export function Avatar({ account, name, size = 44 }) {
  const [broken, setBroken] = useState(false);
  const google = !!(account && account.type === 'google');
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (google && account.picture && !broken) {
    return <Image source={{ uri: account.picture }} style={[box, { backgroundColor: C.card2 }]} onError={() => setBroken(true)} accessibilityLabel="Profil fotoğrafı" />;
  }
  if (!google) return <View style={[box, st.avatar, { backgroundColor: C.card2 }]}><UserRound size={size * 0.46} color={C.soft} /></View>;
  return <View style={[box, st.avatar]}><Text style={[st.avatarText, { fontSize: size * 0.36 }]}>{initials(name || account.name)}</Text></View>;
}

// ---------- SAĞLIK ----------
function HealthTab({ app }) {
  const { profile, setProfile, matches, newCond, setNewCond, addCond, sport, healthNotes } = app;
  return (
    <View style={{ gap: 14 }}>
      <View style={ui.card}>
        <Text style={st.label}>Kullanıcı adı</Text>
        <TextInput style={[ui.input, { fontSize: 17, fontWeight: '700' }]} value={profile.name} onChangeText={(v) => setProfile((p) => ({ ...p, name: v }))}
          placeholder="Adın" placeholderTextColor={C.faint} accessibilityLabel="Kullanıcı adı" />
      </View>

      <ConsentCard app={app} />

      <BloodCard blood={profile.blood} updatedAt={profile.bloodUpdatedAt}
        onSave={(b) => setProfile((p) => ({ ...p, blood: b, bloodUpdatedAt: Date.now() }))} />

      <View style={ui.card}>
        <Text style={ui.cardTitle}>Özel durum / hastalık / alerji</Text>
        <View style={st.chips}>
          {matches.length === 0 && <Text style={ui.hint}>Henüz eklenmedi</Text>}
          {matches.map((m) => (
            <TouchableOpacity key={m.text} style={[st.chip, { borderColor: LVL[m.level][0] }]} accessibilityLabel={`${m.text}: kaldır`}
              onPress={() => setProfile((p) => ({ ...p, conds: p.conds.filter((c) => c !== m.text) }))}>
              <Text style={st.chipText}>{m.text}{m.cond && m.cond.label.toLowerCase() !== m.text.toLowerCase() ? ` (${m.cond.label})` : ''}</Text>
              <X size={12} color={C.muted} style={{ flexShrink: 0 }} />
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput style={[ui.input, { flex: 1, height: 46 }]} value={newCond} onChangeText={setNewCond} onSubmitEditing={() => addCond()}
            placeholder="Örn. astım, bel fıtığı" placeholderTextColor={C.faint} accessibilityLabel="Yeni durum" />
          <TouchableOpacity style={st.add} onPress={() => addCond()} accessibilityLabel="Ekle"><Plus size={18} color={C.onLime} /></TouchableOpacity>
        </View>
        <Text style={st.label}>Hızlı ekle</Text>
        <View style={st.chips}>
          {[...SUGGEST, 'Polen alerjisi'].filter((x) => !profile.conds.includes(x)).map((x) => (
            <TouchableOpacity key={x} style={st.suggest} onPress={() => addCond(x)}><Text style={st.chipText}>+ {x}</Text></TouchableOpacity>
          ))}
        </View>
        {profile.conds.length === 0 && (
          <TouchableOpacity style={[ui.ghostBtn, { alignSelf: 'flex-start' }]} onPress={() => setProfile((p) => ({ ...p, done: !p.done }))}>
            <Text style={ui.ghostBtnText}>{profile.done ? '✓ Sağlık sorunum yok (geri al)' : 'Sağlık sorunum yok'}</Text>
          </TouchableOpacity>
        )}
        <Text style={ui.hint}>Çerçeve rengi seçili spora göre riski gösterir: mercan tehlikeli, sarı dikkat, mavi bilgi, gri tanınmadı. Polen alerjisi ve astım eklersen canlı polen ve hava kalitesine göre de uyarırız.</Text>
      </View>

      {sport && healthNotes.length > 0 && (
        <View style={ui.card}>
          <Text style={ui.cardTitle}>{shortName(sport)} için uyarılar</Text>
          {healthNotes.map((n) => (
            <View key={n.key} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <View style={[ui.dot, { backgroundColor: LVL[n.level][0], marginTop: 6 }]} />
              <Text style={[ui.alertDesc, { flex: 1 }]}><Text style={{ fontWeight: '800', color: LVL[n.level][0] }}>{n.label}: </Text>{n.msg}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={ui.hint}>{INTERACTIONS} spor-sağlık eşleşmesi tanımlı. GearGrid bir öneri aracıdır, tıbbi tavsiye değildir. Doktoruna danış.</Text>
    </View>
  );
}

// SAĞLIK VERİSİ RIZASI: kan grubu ve hastalıklar sağlık verisidir. Rıza yoksa yalnızca bu telefonda kalır; rıza varsa hesaba (buluta) kaydedilir.
// Rıza geri çekilince bulutteki sağlık verisi silinir, telefondaki kalır.
function ConsentCard({ app }) {
  const { account, profile, setProfile } = app;
  if (!(account && account.type === 'google')) return null;
  const given = !!profile.consentAt;
  return (
    <View style={[ui.card, { borderWidth: 1.5, borderColor: given ? 'rgba(182, 227, 90, 0.4)' : 'rgba(242, 184, 75, 0.45)' }]}>
      <View style={ui.row}>
        {given ? <ShieldCheck size={18} color={C.lime} /> : <Lock size={18} color={C.warn} />}
        <Text style={ui.cardTitle}>{given ? 'Sağlık verilerin hesabında saklanıyor' : 'Sağlık verilerin şu an yalnızca bu telefonda'}</Text>
      </View>
      {given ? (
        <>
          <Text style={ui.muted}>Kan grubun ve hastalık/alerji bilgilerin hesabına kaydediliyor{profile.consentAt ? ` (rıza: ${fmtStamp(profile.consentAt)})` : ''}. Telefonunu değiştirsen de geri gelir. Rızanı geri çekersen hesabındaki sağlık verilerin silinir, telefondakiler kalır.</Text>
          <TouchableOpacity style={[ui.ghostBtn, { alignSelf: 'flex-start' }]} onPress={() => setProfile((p) => ({ ...p, consentAt: null }))} accessibilityLabel="Sağlık verisi rızasını geri çek">
            <Text style={ui.ghostBtnText}>Rızamı geri çek</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Text style={ui.muted}>Kan grubun ve hastalık/alerji bilgilerin sağlık verisidir. İstersen bunları hesabına kaydedelim; telefonunu değiştirsen de korunur. Bunun için açık rızan gerekir. Rızanı istediğin zaman geri çekebilirsin; bu durumda hesabındaki sağlık verilerin silinir. Rıza vermezsen uygulama aynen çalışır, veriler yalnızca bu telefonda kalır.</Text>
          <TouchableOpacity style={[ui.primaryBtn, { height: 46 }]} onPress={() => setProfile((p) => ({ ...p, consentAt: Date.now() }))} accessibilityLabel="Sağlık verilerimin hesabıma kaydedilmesine açık rıza veriyorum">
            <Text style={[ui.primaryBtnText, { fontSize: 15 }]}>Açık rıza veriyorum, hesabıma kaydet</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

// KAN GRUBU: tek dokunuşla değişmez. "Değiştir" → yeni grubu seç → onay kutusunda "Onayla ve güncelle".
function BloodCard({ blood, updatedAt, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(blood);
  const [saved, setSaved] = useState(false);
  const start = () => { setDraft(blood); setSaved(false); setEditing(true); };
  const cancel = () => { setDraft(blood); setEditing(false); };
  const confirm = () => { onSave(draft); setEditing(false); setSaved(true); };
  return (
    <View style={ui.card}>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <View style={{ gap: 2, flex: 1 }}>
          <View style={[ui.row, { gap: 8 }]}><Droplet size={16} color={C.bad} /><Text style={st.label}>Kan grubu</Text></View>
          <Text style={[st.blood, !blood && { color: C.muted, fontSize: 20 }]} accessibilityLabel={`Kan grubu ${blood || 'belirtilmedi'}`}>{blood || 'Belirtilmedi'}</Text>
          <Text style={ui.hint}>{updatedAt ? `Son güncelleme: ${fmtStamp(updatedAt)}` : 'Acil bir durumda kullanılabilecek bilgi.'}</Text>
        </View>
        {!editing && (
          <TouchableOpacity style={ui.ghostBtn} onPress={start} accessibilityLabel="Kan grubunu değiştir">
            <Pencil size={15} color={C.soft} /><Text style={ui.ghostBtnText}>Değiştir</Text>
          </TouchableOpacity>
        )}
      </View>
      {saved && !editing && <Text style={[ui.hint, { color: C.lime }]}>✓ Kan grubu güncellendi.</Text>}
      {editing && (
        <View style={{ gap: 12 }}>
          <Text style={ui.hint}>Yeni kan grubunu seç. Onaylayana kadar hiçbir şey kaydedilmez.</Text>
          <View style={st.bloodGrid}>
            {BLOODS.map((b) => {
              const on = draft === b, cur = blood === b;
              return (
                <TouchableOpacity key={b} style={[st.bloodChip, cur && { borderColor: C.line2 }, on && { backgroundColor: C.lime, borderColor: C.lime }]}
                  onPress={() => setDraft(b)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`Kan grubu seç: ${b}`}>
                  <Text style={[st.bloodChipText, on && { color: C.onLime }]}>{b}</Text>
                  {cur && <Text style={[st.cur, on && { color: C.onLime }]}>şu an</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
          {draft !== blood ? (
            <View style={st.confirm}>
              <Text style={ui.text}>{blood ? <>Kan grubun <Text style={{ fontWeight: '800' }}>{blood}</Text> yerine </> : 'Kan grubun '}<Text style={{ fontWeight: '800', color: C.lime }}>{draft}</Text> olarak kaydedilecek.</Text>
              <Text style={ui.hint}>Bu bilgi acil bir durumda kullanılabilir; doğru olduğundan emin ol.</Text>
              <View style={[ui.row, { gap: 8 }]}>
                <TouchableOpacity style={[ui.ghostBtn, { flex: 1 }]} onPress={cancel}><Text style={ui.ghostBtnText}>Vazgeç</Text></TouchableOpacity>
                <TouchableOpacity style={[ui.primaryBtn, { flex: 1.6, height: 44 }]} onPress={confirm} accessibilityLabel="Onayla ve güncelle">
                  <Text style={[ui.primaryBtnText, { fontSize: 15 }]}>Onayla ve güncelle</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={ui.ghostBtn} onPress={cancel}><Text style={ui.ghostBtnText}>Vazgeç</Text></TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

// ---------- HESAP ----------
function AccountTab({ app }) {
  const { account, signInGoogle, authBusy, authError, askSignOut } = app;
  const google = !!(account && account.type === 'google');
  if (!google) {
    return (
      <View style={{ gap: 14 }}>
        <View style={[ui.card, { borderWidth: 1.5, borderColor: 'rgba(242, 184, 75, 0.45)' }]}>
          <View style={ui.row}><Lock size={18} color={C.warn} /><Text style={ui.cardTitle}>Misafir hesabı</Text></View>
          <Text style={ui.text}>Misafir modunda <Text style={{ fontWeight: '800', color: C.warn }}>Google Takvim'e aktarma kullanılamaz.</Text> Gezilerin ve çantan yalnızca bu telefonda saklanır.</Text>
          <TouchableOpacity style={[st.google, authBusy && { opacity: 0.7 }]} onPress={signInGoogle} disabled={authBusy} accessibilityLabel="Google ile giriş yap">
            <LogIn size={18} color="#1F1F1F" /><Text style={st.googleText}>{authBusy ? "Google'a bağlanıyor…" : 'Google ile giriş yap'}</Text>
          </TouchableOpacity>
          {!!authError && <Text style={[ui.hint, { color: C.bad }]}>{authError}</Text>}
          <Text style={ui.hint}>Giriş yapınca bu telefondaki gezilerin, çantan ve sağlık bilgilerin korunur.</Text>
        </View>
        <TouchableOpacity style={ui.ghostBtn} onPress={askSignOut}>
          <LogOut size={16} color={C.soft} /><Text style={ui.ghostBtnText}>Giriş ekranına dön</Text>
        </TouchableOpacity>
      </View>
    );
  }
  return (
    <View style={{ gap: 14 }}>
      <View style={ui.card}>
        <View style={ui.row}><ShieldCheck size={18} color={C.lime} /><Text style={ui.cardTitle}>Google hesabı</Text></View>
        <Text style={ui.muted}>Google ile giriş yapıldı{account.since ? ` · ${fmtStamp(account.since)}` : ''}. Şifren GearGrid'e hiç gelmez; uygulama yalnızca adını, e-postanı ve profil fotoğrafını görür.</Text>
      </View>
      <GoogleCalendarCard app={app} />
      <TouchableOpacity style={ui.ghostBtn} onPress={askSignOut} accessibilityLabel="Çıkış yap">
        <LogOut size={16} color={C.bad} /><Text style={[ui.ghostBtnText, { color: C.bad }]}>Çıkış yap</Text>
      </TouchableOpacity>
    </View>
  );
}

// ---------- AYARLAR ----------
function SettingsTab({ app }) {
  const { settings, setSetting, notifOk, notifMsg, testNotify, resetBag, account, sport } = app;
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const sw = (k) => <Switch value={!!settings[k]} onValueChange={(v) => setSetting(k, v)} trackColor={{ true: C.lime, false: C.line2 }} thumbColor={C.text} />;
  return (
    <View style={{ gap: 14 }}>
      <View style={ui.card}>
        <View style={ui.row}><Bell size={18} color={C.lime} /><Text style={ui.cardTitle}>Bildirimler</Text></View>
        <View style={st.setRow}>
          <View style={{ flex: 1 }}>
            <Text style={ui.text}>Gezi hatırlatıcısı</Text>
            <Text style={ui.hint}>Gidişten bir gün önce 19:00'da çantanı kontrol etmeni hatırlatır.</Text>
          </View>
          {sw('notifyTrips')}
        </View>
        <View style={st.setRow}>
          <View style={{ flex: 1 }}>
            <Text style={ui.text}>Hava değişince bildir</Text>
            <Text style={ui.hint}>Uygulama açıkken hava 10 dakikada bir kontrol edilir; sıcaklık, yağış, rüzgar ya da kar belirgin değişince haber verir.</Text>
          </View>
          {sw('notifyWeather')}
        </View>
        <TouchableOpacity style={ui.ghostBtn} onPress={testNotify}><Text style={ui.ghostBtnText}>Bildirimi dene</Text></TouchableOpacity>
        {!notifOk && <Text style={ui.hint}>Bildirimler telefonda (Expo Go) çalışır; web önizlemesinde gönderilmez.</Text>}
        {!!notifMsg && <Text style={[ui.hint, { color: C.warn }]}>{notifMsg}</Text>}
      </View>

      <View style={ui.card}>
        <View style={ui.row}><Backpack size={18} color={C.lime} /><Text style={ui.cardTitle}>Çanta</Text></View>
        {confirmReset ? (
          <View style={{ gap: 10 }}>
            <Text style={ui.text}>Açık olan çantadaki tüm eşyalar "eklenecekler" listesine döner. Emin misin?</Text>
            <View style={[ui.row, { gap: 8 }]}>
              <TouchableOpacity style={[ui.ghostBtn, { flex: 1 }]} onPress={() => setConfirmReset(false)}><Text style={ui.ghostBtnText}>Vazgeç</Text></TouchableOpacity>
              <TouchableOpacity style={[ui.primaryBtn, { flex: 1, height: 44, backgroundColor: C.bad }]} onPress={() => { resetBag(); setConfirmReset(false); setResetDone(true); }}>
                <Text style={[ui.primaryBtnText, { fontSize: 15 }]}>Evet, sıfırla</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity style={[ui.ghostBtn, { alignSelf: 'flex-start' }]} onPress={() => { setResetDone(false); setConfirmReset(true); }} disabled={!sport}>
            <Text style={[ui.ghostBtnText, !sport && { color: C.faint }]}>Bu çantayı sıfırla</Text>
          </TouchableOpacity>
        )}
        {resetDone && <Text style={[ui.hint, { color: C.lime }]}>✓ Çanta sıfırlandı.</Text>}
        {!sport && <Text style={ui.hint}>Önce Ana sayfada bir spor seç.</Text>}
      </View>

      <View style={ui.card}>
        <View style={ui.row}><Info size={18} color={C.lime} /><Text style={ui.cardTitle}>Uygulama</Text></View>
        <Text style={st.detail}>Versiyon: 8.0 Demo</Text>
        <Text style={st.detail}>Hesap: {account && account.type === 'google' ? `Google (${account.email})` : 'Misafir'}</Text>
        <Text style={st.detail}>Motor: GearGrid Smart Inventory Manager</Text>
        <Text style={st.detail}>Veri: Open-Meteo (hava, polen, hava kalitesi) · Wikipedia (gezilecek yerler) · Google Takvim (aktarma)</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  name: { color: C.text, fontSize: 18, fontWeight: '800' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 },
  pillText: { fontSize: 12, fontWeight: '800' },
  avatar: { backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.onLime, fontWeight: '800' },
  seg: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 16, padding: 4, gap: 4 },
  segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: 12 },
  segOn: { backgroundColor: C.lime },
  segText: { color: C.muted, fontSize: 14, fontWeight: '800' },
  segDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.bad },
  label: { color: C.muted, fontSize: 12, fontWeight: '700' },
  blood: { color: C.bad, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  bloodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bloodChip: { width: '23%', flexGrow: 1, height: 52, borderRadius: 12, backgroundColor: C.card2, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  bloodChipText: { color: C.text, fontSize: 15, fontWeight: '800' },
  cur: { color: C.muted, fontSize: 10, fontWeight: '700' },
  confirm: { gap: 10, borderWidth: 1.5, borderColor: C.lime, borderRadius: 16, padding: 14, backgroundColor: 'rgba(182, 227, 90, 0.06)' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', backgroundColor: C.card2, borderWidth: 2, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  chipText: { color: C.text, fontSize: 13, flexShrink: 1 },
  suggest: { backgroundColor: C.card2, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  add: { backgroundColor: C.lime, width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  google: { height: 50, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
  googleText: { color: '#1F1F1F', fontSize: 15, fontWeight: '800' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detail: { color: C.soft, fontSize: 14, lineHeight: 20 },
});
