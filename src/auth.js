// GOOGLE İLE GİRİŞ (Expo Go'da çalışır, ek yerel modül gerekmez).
// Akış: telefonun tarayıcısında Google giriş sayfası açılır → kullanıcı hesabını seçer → Google, GitHub Pages'teki
// docs/oauth.html sayfasına döner → o sayfa sonucu uygulamaya (exp://…/--/oauth) iletir → uygulama Google'dan
// ad, e-posta ve fotoğrafı alır. Şifre uygulamaya hiç gelmez; uygulama yalnızca 1 saatlik bir erişim anahtarı alır.
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { GOOGLE } from './config';

export const BASE_SCOPES = ['openid', 'email', 'profile'];
// Yalnızca uygulamanın kendi oluşturduğu "GearGrid Geziler" takvimine erişir; kullanıcının diğer etkinliklerini göremez.
export const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';

export class AuthCancelled extends Error {}
export class NotConfigured extends Error {}

export const googleConfigured = () => !!(GOOGLE.webClientId && GOOGLE.redirectPage);
export const hasCalendarAccess = (acc) => !!(acc && acc.token && acc.expiresAt > Date.now() + 60 * 1000 && (acc.scopes || []).includes(CAL_SCOPE));

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function b64url(str) { // yalnızca ASCII metin için (dönüş adresi ve rastgele kod)
  let out = '';
  for (let i = 0; i < str.length; i += 3) {
    const n = (str.charCodeAt(i) << 16) | ((str.charCodeAt(i + 1) || 0) << 8) | (str.charCodeAt(i + 2) || 0);
    const left = str.length - i;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (left > 1 ? B64[(n >> 6) & 63] : '') + (left > 2 ? B64[n & 63] : '');
  }
  return out;
}
const rand = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);

// Uygulamaya dönüş adresi: Expo Go'da exp://<bilgisayarın IP'si>:8081/--/oauth, web önizlemesinde sitenin kökü.
const returnUrl = () => (Platform.OS === 'web' ? `${window.location.origin}/` : Linking.createURL('oauth'));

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

async function getJson(url, token) {
  const r = await fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((j.error_description || (j.error && j.error.message) || j.error || `Google yanıt vermedi (${r.status})`) + ''); e.status = r.status; throw e; }
  return j;
}

// Google'dan izin ister. scopes: istenen yetkiler; loginHint: hesabı önceden seçmek için e-posta.
// Dönen: { sub, name, email, picture, token, scopes, expiresAt }
export async function googleAuthorize({ scopes = BASE_SCOPES, loginHint } = {}) {
  if (!googleConfigured()) throw new NotConfigured('Google girişi bu sürümde kurulmadı.');
  const ret = returnUrl();
  const state = b64url(JSON.stringify({ r: ret, s: rand() }));
  const q = {
    client_id: GOOGLE.webClientId,
    redirect_uri: GOOGLE.redirectPage,
    response_type: 'token',
    scope: scopes.join(' '),
    include_granted_scopes: 'true',
    state,
    ...(loginHint ? { login_hint: loginHint } : { prompt: 'select_account' }),
  };
  const url = `https://accounts.google.com/o/oauth2/v2/auth?${Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;

  // Android'de tarayıcı "kapandı" sonucu, uygulamaya dönüş bağlantısından önce gelebilir: dönüş bağlantısını ayrıca dinle.
  let caught = null;
  const sub = Platform.OS === 'web' ? null : Linking.addEventListener('url', (e) => { if (e && e.url && e.url.startsWith(ret)) caught = e.url; });
  let res;
  try {
    res = await WebBrowser.openAuthSessionAsync(url, ret);
    if ((!res || res.type !== 'success') && sub) {
      for (let i = 0; i < 20 && !caught; i++) await new Promise((r) => setTimeout(r, 100));
      if (caught) res = { type: 'success', url: caught };
    }
  } catch (e) {
    throw new Error('Tarayıcı açılamadı. Tekrar dene.');
  } finally {
    if (sub) sub.remove();
  }
  if (!res || res.type !== 'success' || !res.url) throw new AuthCancelled('Giriş iptal edildi.');
  const p = parseParams(res.url);
  if (p.error) throw new Error(p.error === 'access_denied' ? 'Google izni verilmedi.' : `Google hatası: ${p.error}`);
  if (p.state !== state) throw new Error('Güvenlik kontrolü tutmadı. Tekrar dene.');
  if (!p.access_token) throw new Error('Google yanıtında erişim anahtarı yok. Tekrar dene.');

  // Anahtarın gerçekten bu uygulamaya verildiğini Google'a sor (başka uygulamanın anahtarı kabul edilmez).
  const info = await getJson(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(p.access_token)}`);
  if (info.aud !== GOOGLE.webClientId && info.azp !== GOOGLE.webClientId) throw new Error('Google anahtarı bu uygulamaya ait değil.');
  const me = await getJson('https://www.googleapis.com/oauth2/v3/userinfo', p.access_token);
  const secs = Number(p.expires_in || info.expires_in) || 3600;
  return {
    sub: me.sub || info.sub,
    name: me.name || me.given_name || (me.email || '').split('@')[0] || 'Google kullanıcısı',
    email: me.email || info.email || '',
    picture: me.picture || null,
    token: p.access_token,
    scopes: (p.scope || info.scope || scopes.join(' ')).split(' ').filter(Boolean),
    expiresAt: Date.now() + secs * 1000,
  };
}

// Çıkışta anahtarı geçersiz kıl (internet yoksa sessizce geç).
export function revokeToken(token) {
  if (!token) return Promise.resolve();
  return fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }).catch(() => {});
}

// Web önizlemesinde giriş penceresi uygulamaya döndüğünde sonucu ana pencereye iletir (telefonda etkisi yok).
export const completeWebAuth = () => { try { WebBrowser.maybeCompleteAuthSession(); } catch (e) { /* önemsiz */ } };
