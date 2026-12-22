import { Platform } from 'react-native';

// ANLIK BİLDİRİM (yerel bildirim, expo-notifications). Expo Go'da yerel bildirimler çalışır; uzaktan (push) bildirim gerekmez.
// Web'de ya da modül yüklenemezse tüm fonksiyonlar sessizce hiçbir şey yapmaz, uygulama çökmez.
let N; // undefined = henüz denenmedi, null = kullanılamıyor
function mod() {
  if (N !== undefined) return N;
  if (Platform.OS === 'web') { N = null; return N; }
  try {
    N = require('expo-notifications');
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch (e) { N = null; }
  return N;
}

export const notifySupported = () => !!mod();

// İzin iste (Android 13+ ve iOS izin ister). true = bildirim gönderilebilir.
export async function ensurePermission() {
  const n = mod(); if (!n) return false;
  try {
    if (Platform.OS === 'android') {
      await n.setNotificationChannelAsync('default', { name: 'GearGrid', importance: n.AndroidImportance.HIGH });
    }
    const cur = await n.getPermissionsAsync();
    if (cur.granted) return true;
    const req = await n.requestPermissionsAsync();
    return !!req.granted;
  } catch (e) { return false; }
}

// Hemen göster (örn. hava değişti).
export async function notifyNow(title, body) {
  const n = mod(); if (!n) return false;
  try { await n.scheduleNotificationAsync({ content: { title, body }, trigger: null }); return true; } catch (e) { return false; }
}

// Gezi hatırlatıcısı: gezi başlamadan bir gün önce 19:00. Zaman geçmişse kurulmaz. Dönen kimlik iptal için saklanır.
export function reminderDate(trip) {
  const [y, m, d] = trip.start.split('-').map(Number);
  return new Date(y, m - 1, d - 1, 19, 0, 0);
}
export async function scheduleTripReminder(trip) {
  const n = mod(); if (!n) return null;
  const date = reminderDate(trip);
  if (date.getTime() <= Date.now() + 60 * 1000) return null;
  if (!(await ensurePermission())) return null;
  try {
    return await n.scheduleNotificationAsync({
      content: { title: `Yarın gezi var: ${trip.name}`, body: `${trip.label || trip.place} için çantanı kontrol et. Hava tahmini GearGrid'de.` },
      trigger: { type: n.SchedulableTriggerInputTypes.DATE, date },
    });
  } catch (e) { return null; }
}

export async function cancelReminder(id) {
  const n = mod(); if (!n || !id) return;
  try { await n.cancelScheduledNotificationAsync(id); } catch (e) { /* zaten silinmiş olabilir */ }
}

// UZAKTAN BİLDİRİM: telefonun push adresini Supabase'e kaydeder; sunucu hava değişince bu adrese bildirim yollar.
let TOKEN = null;
export async function registerPush(db, weather) {
  const n = mod(); if (!n) return;
  try {
    if (weather && !(await ensurePermission())) return;
    if (!(await n.getPermissionsAsync()).granted) return;
    if (!TOKEN) {
      let projectId;
      try { const C = require('expo-constants').default; projectId = C.expoConfig?.extra?.eas?.projectId ?? C.easConfig?.projectId; } catch (e) { /* proje kimliği kendiliğinden bulunur */ }
      TOKEN = (await n.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
    }
    await db.rpc('register_device', { p_token: TOKEN, p_weather: !!weather });
  } catch (e) { /* bildirim kaydı başarısızsa uygulama çalışmaya devam eder */ }
}
export async function unregisterPush(db) {
  if (!TOKEN) return;
  try { await db.rpc('unregister_device', { p_token: TOKEN }); } catch (e) { /* çıkışı engellemesin */ }
}
