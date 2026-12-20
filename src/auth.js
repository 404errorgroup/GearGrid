// GOOGLE İLE GİRİŞ (Supabase Auth üzerinden, PKCE).
// Web: sayfa Google'a yönlenir, geri dönünce supabase-js oturumu kendisi kurar (detectSessionInUrl).
// Telefon: tarayıcı oturumu açılır, dönen ?code= değeri oturuma çevrilir.
// Şifre uygulamaya hiç gelmez. Google Takvim için ayrı bir izin istenir; o izne ait token yalnızca bellekte tutulur.
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase } from './supabase';
import { SUPABASE } from './config';

export const BASE_SCOPES = ['openid', 'email', 'profile'];
// Yalnızca uygulamanın kendi oluşturduğu "GearGrid Geziler" takvimine erişir; kullanıcının diğer etkinliklerini göremez.
export const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';

export class AuthCancelled extends Error {}
export class NotConfigured extends Error {}

export const googleConfigured = () => !!(SUPABASE.url && SUPABASE.key);
export const hasCalendarAccess = (acc) => !!(acc && acc.token && acc.expiresAt > Date.now() + 60 * 1000 && (acc.scopes || []).includes(CAL_SCOPE));

// Google'dan dönülecek adres. Supabase > Authentication > URL Configuration > Redirect URLs listesinde olmalı.
const returnUrl = () => (Platform.OS === 'web' ? window.location.origin : Linking.createURL('auth-callback'));

export function parseParams(url) {
  const out = {};
  const rest = url.split(/[?#]/).slice(1).join('&');
  rest.split('&').forEach((kv) => {
    if (!kv) return;
    const i = kv.indexOf('=');
    const dec = (x) => { try { return decodeURIComponent(x.replace(/\+/g, ' ')); } catch (e) { return x; } };
    out[dec(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : dec(kv.slice(i + 1));
  });
  return out;
}

// Supabase kullanıcısından uygulamanın hesap nesnesi (token ayrıca eklenir).
export function accountFromUser(user) {
  const m = (user && user.user_metadata) || {};
  const email = (user && user.email) || m.email || '';
  return {
    type: 'google',
    uid: user.id, // Supabase kullanıcı kimliği (veritabanında user_id)
    sub: m.provider_id || m.sub || user.id,
    name: m.full_name || m.name || email.split('@')[0] || 'Google kullanıcısı',
    email,
    picture: m.avatar_url || m.picture || null,
  };
}

// Google erişim anahtarının hangi izinlere sahip olduğunu ve ne zaman biteceğini sorar. Başarısızsa null (anahtar geçersiz/süresi dolmuş).
export async function inspectToken(token) {
  try {
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
    if (!r.ok) return null;
    const j = await r.json();
    return { scopes: (j.scope || '').split(' ').filter(Boolean), expiresAt: Date.now() + (Number(j.expires_in) || 0) * 1000 };
  } catch (e) { return null; }
}

// Google'a yönlendir. calendar: true ise Takvim izni de istenir.
// Web: sayfa Google'a gider, { redirecting: true } döner (sayfa zaten değişiyor).
// Telefon: tarayıcı kapanınca { session } döner.
export async function startGoogle({ calendar = false, loginHint } = {}) {
  if (!googleConfigured()) throw new NotConfigured('Supabase ayarları eksik.');
  const redirectTo = returnUrl();
  const web = Platform.OS === 'web';
  const options = { redirectTo, skipBrowserRedirect: !web };
  if (calendar) {
    options.scopes = CAL_SCOPE;
    options.queryParams = { include_granted_scopes: 'true', ...(loginHint ? { login_hint: loginHint } : {}) };
  } else {
    options.queryParams = { prompt: 'select_account' };
  }
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options });
  if (error) throw new Error(error.message || 'Google girişi başlatılamadı.');
  if (web) return { redirecting: true };

  let res;
  try { res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo); } catch (e) { throw new Error('Tarayıcı açılamadı. Tekrar dene.'); }
  if (!res || res.type !== 'success' || !res.url) throw new AuthCancelled('Giriş iptal edildi.');
  const p = parseParams(res.url);
  if (p.error) throw new Error(p.error === 'access_denied' ? 'Google izni verilmedi.' : `Google hatası: ${p.error_description || p.error}`);
  if (!p.code) throw new Error('Google yanıtı alınamadı. Tekrar dene.');
  const ex = await supabase.auth.exchangeCodeForSession(p.code);
  if (ex.error) throw new Error(ex.error.message || 'Oturum açılamadı.');
  return { session: ex.data.session };
}

export const signOutSupabase = () => supabase.auth.signOut().catch(() => {});

// Çıkışta Google erişim anahtarını geçersiz kıl (internet yoksa sessizce geç).
export function revokeToken(token) {
  if (!token) return Promise.resolve();
  return fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }).catch(() => {});
}

// Eski web önizleme penceresi akışından kalan çağrı; zararsızdır.
export const completeWebAuth = () => { try { WebBrowser.maybeCompleteAuthSession(); } catch (e) { /* önemsiz */ } };
