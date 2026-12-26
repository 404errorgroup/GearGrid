import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase } from './supabase';
import { SUPABASE } from './config';

export const BASE_SCOPES = ['openid', 'email', 'profile'];
export const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';

export class AuthCancelled extends Error {}
export class NotConfigured extends Error {}

export const googleConfigured = () => !!(SUPABASE.url && SUPABASE.key);
export const hasCalendarAccess = (acc) => !!(acc && acc.token && acc.expiresAt > Date.now() + 60 * 1000 && (acc.scopes || []).includes(CAL_SCOPE));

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

export function accountFromUser(user) {
  const m = (user && user.user_metadata) || {};
  const email = (user && user.email) || m.email || '';
  return {
    type: 'google',
    uid: user.id,
    sub: m.provider_id || m.sub || user.id,
    name: m.full_name || m.name || email.split('@')[0] || 'Google kullanıcısı',
    email,
    picture: m.avatar_url || m.picture || null,
  };
}

export async function inspectToken(token) {
  try {
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
    if (!r.ok) return null;
    const j = await r.json();
    return { scopes: (j.scope || '').split(' ').filter(Boolean), expiresAt: Date.now() + (Number(j.expires_in) || 0) * 1000 };
  } catch (e) { return null; }
}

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

export function revokeToken(token) {
  if (!token) return Promise.resolve();
  return fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }).catch(() => {});
}

export const completeWebAuth = () => { try { WebBrowser.maybeCompleteAuthSession(); } catch (e) {} };
