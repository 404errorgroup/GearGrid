import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Image, StatusBar, Animated, LogBox, AppState, Keyboard, Platform } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { House, Route, Backpack, CalendarDays, CircleUserRound, Info, Lock, LogIn, LogOut, TriangleAlert } from 'lucide-react-native';
import { SPORTS } from './src/data';
import { PHOTOS } from './src/photos';
import { LOCAL_PHOTOS } from './src/sportPhotos';
import { buildList, status, weightAdvice } from './src/engine';
import { getWeather, getTripForecast, tripVerdict, verdict, diffWeather, geocode, NotFound } from './src/weather';
import { matchConditions, healthFor } from './src/health';
import { precautionsFor, getAir } from './src/precautions';
import { getSights } from './src/sights';
import { notifyNow, scheduleTripReminder, cancelReminder, ensurePermission, notifySupported, registerPush, unregisterPush } from './src/notify';
import { EXTRAS, newId, monthsBetween, fmtRange } from './src/trips';
import { startGoogle, signOutSupabase, accountFromUser, inspectToken, googleConfigured, hasCalendarAccess, revokeToken, completeWebAuth, AuthCancelled, NotConfigured, CAL_SCOPE, parseParams } from './src/auth';
import { supabase } from './src/supabase';
import { pullAll, pushTrips, pushProfile, mergeTrips, mergeProfile, tripFromRow, tripSig } from './src/sync';
import { syncTrips, deleteEvent } from './src/gcal';
import { C, ui } from './src/theme';
import Scene from './src/scene';
import HomeScreen from './src/screens/HomeScreen';
import TripsScreen from './src/screens/TripsScreen';
import BagScreen from './src/screens/BagScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';
import Sheet, { Bullet } from './src/components/Sheet';

LogBox.ignoreAllLogs(true); // geliştirme uyarı çubukları sunumda görünmesin (APK'da zaten yok)
completeWebAuth(); // yalnızca web önizlemesi: Google giriş penceresi sonucu ana pencereye iletir
const KEY = 'geargrid:v6', OLD_KEY = 'geargrid:v5'; // v5 = gezilerden önceki kayıt, ilk açılışta taşınır
const DIMS = { home: 0.55, trips: 0.78, bag: 0.72, calendar: 0.78, profile: 0.82, welcome: 0.5 }; // fotoğrafın üstündeki karartma (0 = foto olduğu gibi)
const DEFAULT_NAME = 'Kaan Yılmaz'; // eski demo varsayılanı; artık kullanılmaz, eski kayıtlarda boşa çevrilir
const PENDING_KEY = 'geargrid:pendingExport'; // web'de Google'a gidip dönerken yarım kalan takvim aktarması
const EMPTY_PROFILE = { name: '', blood: null, conds: [], done: false, consentAt: null };
// Eski kayıtlardaki uydurma varsayılanları temizle: kullanıcı hiç seçmediyse kan grubu 'A Rh+' DEĞİLDİR (belirtilmedi).
const cleanProfile = (p) => ({
  ...EMPTY_PROFILE, ...p,
  name: p.name === DEFAULT_NAME ? '' : (p.name || ''),
  blood: !p.bloodUpdatedAt && p.blood === 'A Rh+' ? null : (p.blood ?? null),
  conds: p.conds || [],
});
const DEFAULT_WEATHER = { temp: 15, rain: 0, wind: 0, snow: false };
const REFRESH_MS = 10 * 60 * 1000; // anlık hava: uygulama açıkken 10 dakikada bir yenile
const FOCUS = { camping: ['feels', 'rain'], 'ultra-trail': ['feels', 'humidity'], paragliding: ['wind', 'gust'], 'rock-climbing': ['rain', 'feels'] };
// MENÜ ÇUBUĞU (altta): [kimlik, yazı, simge]
const TABS = [['home', 'Ana', House], ['trips', 'Geziler', Route], ['bag', 'Çanta', Backpack], ['calendar', 'Takvim', CalendarDays], ['profile', 'Profil', CircleUserRound]];
// Web önizlemesinde Google giriş penceresi uygulamaya döndüğünde: o pencere yalnızca sonucu iletir, uygulamayı çizmez.
const IS_AUTH_POPUP = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.opener && /[?&#](access_token|error)=/.test(window.location.href);
// Web: Google'dan iptal/hata ile dönüldüyse adreste ?error=… olur; mesajı açılışta bir kez okuruz.
const RETURN_ERROR = (() => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return '';
  const p = parseParams(window.location.href);
  if (!p.error) return '';
  window.history.replaceState(null, '', window.location.pathname);
  return p.error === 'access_denied' ? 'Giriş iptal edildi.' : 'Google ile giriş yapılamadı. Tekrar dene.';
})();

// Arka plan YALNIZCA seçilen sporun fotoğraflarından gelir (src/photos.js + varsa yerel dosya). Açılmayan adreste sıradaki denenir.
const randomBg = (sportId) => {
  const list = sportId
    ? [...(LOCAL_PHOTOS[sportId] || []), ...(PHOTOS[sportId] || []).map((uri) => ({ uri }))]
    : Object.values(PHOTOS).flat().map((uri) => ({ uri }));
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return { key: Date.now(), seed: (Math.random() * 1e9) | 0, srcs: list.slice(0, 4) };
};

// GENEL KATMANLAR (her sayfada, en arkada). assets/ klasörüne resim koyup ekleyebilirsin. İlk eleman en arkada.
const LAYERS = [
  // { source: require('./assets/images.png'), style: { position: 'absolute', bottom: 0, width: '100%', height: 300 } },
];
function BackgroundLayers() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {LAYERS.map((l, i) => <Image key={i} source={l.source} style={l.style} resizeMode={l.resizeMode || 'cover'} />)}
    </View>
  );
}

// Fotoğraf tüm sayfayı kaplar. Yüklenince yumuşakça belirir; adres açılmazsa sıradaki denenir; hepsi başarısızsa çizilen sahne gösterilir.
function Backdrop({ bg, sportId }) {
  const fadeIn = useRef(new Animated.Value(0)).current;
  const [i, setI] = useState(0);
  const src = bg.srcs[i];
  const show = () => Animated.timing(fadeIn, { toValue: 1, duration: 450, useNativeDriver: true }).start();
  useEffect(() => { if (!src) show(); }, [src]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fadeIn }]} pointerEvents="none">
      {src
        ? <Image key={`p${i}`} source={src} style={StyleSheet.absoluteFill} resizeMode="cover" onLoad={show} onError={() => setI((n) => (n === i ? n + 1 : n))} />
        : <Scene sportId={sportId || 'camping'} seed={bg.seed} />}
    </Animated.View>
  );
}

export default function App() {
  if (IS_AUTH_POPUP) return null;
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}

function Main() {
  const insets = useSafeAreaInsets();
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('home');
  // PLAN: aktif gezi varsa onun bilgileri, yoksa "hızlı mod" (quick). Çanta, spor ve konum hep plandan okunur.
  const [quick, setQuick] = useState({ sportId: null, place: 'Babadağ', packed: {}, extras: [] });
  const [trips, setTrips] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  // HESAP: null = henüz seçilmedi (giriş ekranı) · { type: 'guest' } · { type: 'google', uid, sub, name, email, picture, token, scopes, expiresAt }
  const [account, setAccount] = useState(null);
  const [authReady, setAuthReady] = useState(false); // Supabase oturumu okunana kadar giriş ekranı gösterilmez
  const [syncReady, setSyncReady] = useState(false); // buluttan ilk çekme bitti, değişiklikler artık buluta yazılır
  const [syncMsg, setSyncMsg] = useState('');
  const syncRef = useRef({ sigs: new Map(), known: new Set() }); // buluta yazılmış gezilerin parmak izi ve bilinen kimlikler
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState(RETURN_ERROR);
  const [sheet, setSheet] = useState(null); // 'guest' | 'guestCal' | 'notConfigured' | 'signout'
  const [profileTab, setProfileTab] = useState('health');
  const [gcal, setGcal] = useState({ calendarId: null, lastSync: null, count: 0 }); // Google Takvim aktarma bilgisi
  const [gcalBusy, setGcalBusy] = useState(false);
  const [gcalMsg, setGcalMsg] = useState(null);
  const [settings, setSettings] = useState({ notifyTrips: true, notifyWeather: true });
  const [notifMsg, setNotifMsg] = useState('');
  const [tripView, setTripView] = useState({ mode: 'list' }); // Geziler sekmesi: list | new | detail
  const [bg, setBg] = useState(() => randomBg(null));
  const [placeDraft, setPlaceDraft] = useState('Babadağ');
  const [weather, setWeather] = useState(null);
  const [wTick, setWTick] = useState(0);
  const [wLoading, setWLoading] = useState(false);
  const [wError, setWError] = useState('');
  const [tripWx, setTripWx] = useState(null);
  const [air, setAir] = useState(null);
  const [change, setChange] = useState(null); // son anlık hava değişimi { text, time }
  const [sights, setSights] = useState({}); // gezi id -> { loading, items, source }
  const [newCond, setNewCond] = useState('');
  const dim = useRef(new Animated.Value(DIMS.home)).current;
  const timer = useRef(null);

  const active = trips.find((t) => t.id === activeId) || null;
  const plan = active || quick;
  const sportId = plan.sportId || null;
  const place = plan.place || 'Babadağ';
  const packed = plan.packed || {};
  const extras = plan.extras || [];
  const updatePlan = (patch) => {
    const apply = (p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) });
    if (active) setTrips((ts) => ts.map((t) => (t.id === active.id ? apply(t) : t)));
    else setQuick(apply);
  };

  // KAYIT: telefonda saklanır (AsyncStorage). Eski sürümün (v5) kaydı ilk açılışta hızlı moda taşınır.
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const d = JSON.parse(raw);
          if (d.quick) setQuick((q) => ({ ...q, ...d.quick }));
          setTrips(d.trips || []); setActiveId(d.activeId || null);
          if (d.profile) setProfile(cleanProfile(d.profile));
          if (d.settings) setSettings((x) => ({ ...x, ...d.settings }));
          if (d.account && d.account.type === 'guest') setAccount(d.account); // Google hesabı Supabase oturumundan gelir
          if (d.gcal) setGcal((x) => ({ ...x, ...d.gcal }));
          const p = (d.trips || []).find((t) => t.id === d.activeId) || d.quick;
          if (p) { setPlaceDraft(p.place || 'Babadağ'); if (p.sportId) setBg(randomBg(p.sportId)); }
        } else {
          const old = await AsyncStorage.getItem(OLD_KEY);
          if (old) {
            const d = JSON.parse(old); const pl = d.place || d.to || 'Babadağ';
            setQuick({ sportId: d.sportId ?? null, place: pl, packed: d.packed || {}, extras: [] }); setPlaceDraft(pl);
            if (d.profile) setProfile(cleanProfile(d.profile));
            if (d.sportId) setBg(randomBg(d.sportId));
          }
        }
      } catch (e) { /* bozuk kayıt: varsayılanlarla devam */ } finally { setLoaded(true); }
    })();
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const acc = account && account.type === 'guest' ? account : null; // Google hesabı telefona yazılmaz; oturum Supabase'de
    AsyncStorage.setItem(KEY, JSON.stringify({ quick, trips, activeId, profile, settings, account: acc, gcal })).catch(() => {});
  }, [loaded, quick, trips, activeId, profile, settings, account, gcal]);

  // SUPABASE OTURUMU: giriş/çıkış/sayfa yenileme. Google erişim anahtarı (takvim için) yalnızca bellekte tutulur.
  useEffect(() => {
    let alive = true;
    const apply = (event, session) => {
      if (!session) {
        if (event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') setAccount((a) => (a && a.type === 'google' ? null : a));
        if (event === 'INITIAL_SESSION') setAuthReady(true);
        return;
      }
      const base = accountFromUser(session.user);
      setAccount((prev) => {
        const same = prev && prev.type === 'google' && prev.uid === base.uid;
        return { ...(same ? prev : {}), ...base, since: (same && prev.since) || Date.now() };
      });
      if (session.provider_token) {
        const tok = session.provider_token;
        inspectToken(tok).then((info) => {
          if (!alive) return;
          setAccount((prev) => (prev && prev.uid === base.uid ? { ...prev, token: info ? tok : null, ...(info || { scopes: [], expiresAt: 0 }) } : prev));
        });
      }
      if (event === 'INITIAL_SESSION') setAuthReady(true);
    };
    // Supabase belgesi: bu geri çağrının içinde başka Supabase çağrısı beklenmez; setTimeout ile dışarı alıyoruz.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;
      setTimeout(() => { if (alive) apply(event, session); }, 0);
    });
    const fallback = setTimeout(() => { if (alive) setAuthReady(true); }, 4000);
    return () => { alive = false; clearTimeout(fallback); data.subscription.unsubscribe(); };
  }, []);

  // BULUTTAN ÇEKME: Google ile giriş yapılınca (ve uygulama açılınca) gezi ve profil buluttan gelir; yalnızca telefonda olan veriler bulut kopyasına eklenir.
  const uid = account && account.type === 'google' ? account.uid : null;
  useEffect(() => {
    setSyncReady(false);
    if (!loaded || !uid) return undefined;
    let dead = false;
    (async () => {
      try {
        const c = await supabase.rpc('cancel_account_deletion'); // yeniden giriş: bekleyen silme iptal
        if (c.data === true && !dead) setSheet('restored');
        const r = await pullAll(uid);
        if (dead) return;
        const sigs = new Map(), known = new Set();
        r.trips.forEach((row) => { const t = tripFromRow(row); sigs.set(t.id, tripSig(t)); known.add(t.id); });
        syncRef.current = { sigs, known };
        setTrips((local) => mergeTrips(local, r.trips));
        setProfile((p) => { const m = mergeProfile(p, r.profile, uid); return m.name ? m : { ...m, name: account.name }; });
        setSyncMsg(''); setSyncReady(true);
      } catch (e) { if (!dead) setSyncMsg('Bulut eşitlemesi yapılamadı. İnternetini kontrol et; verilerin telefonda güvende.'); }
    })();
    return () => { dead = true; };
  }, [loaded, uid]);

  // UZAKTAN BİLDİRİM: giriş yapılınca (ve hava bildirimi ayarı değişince) telefonun adresi sunucuya kaydedilir.
  useEffect(() => { if (syncReady && uid) registerPush(supabase, settings.notifyWeather); }, [syncReady, uid, settings.notifyWeather]);

  // BULUTA YAZMA: değişiklikten 1,2 sn sonra yalnızca değişen geziler yazılır, silinenler bulutta da silinir.
  useEffect(() => {
    if (!syncReady || !uid) return undefined;
    const h = setTimeout(async () => {
      const { sigs, known } = syncRef.current;
      const ups = trips.filter((t) => sigs.get(t.id) !== tripSig(t));
      const cur = new Set(trips.map((t) => t.id));
      const del = [...known].filter((id) => !cur.has(id));
      if (!ups.length && !del.length) return;
      try {
        await pushTrips(uid, ups, del);
        ups.forEach((t) => { sigs.set(t.id, tripSig(t)); known.add(t.id); });
        del.forEach((id) => { sigs.delete(id); known.delete(id); });
        setSyncMsg('');
      } catch (e) { setSyncMsg('Gezilerin buluta kaydedilemedi. Bir sonraki değişiklikte tekrar denenecek.'); }
    }, 1200);
    return () => clearTimeout(h);
  }, [trips, syncReady, uid]);
  useEffect(() => {
    if (!syncReady || !uid) return undefined;
    const h = setTimeout(() => {
      pushProfile(uid, profile).then(() => setSyncMsg('')).catch(() => setSyncMsg('Profilin buluta kaydedilemedi. Bir sonraki değişiklikte tekrar denenecek.'));
    }, 1200);
    return () => clearTimeout(h);
  }, [profile, syncReady, uid]);

  // ANLIK HAVA (Open-Meteo). Konum değişince ve 10 dakikada bir yeniden çeker. Aynı konumda belirgin bir değişim olursa
  // "Hava değişti" bandı çıkar ve (açıksa) bildirim gönderilir.
  const wRef = useRef(null); wRef.current = weather;
  const sportRef = useRef(null); sportRef.current = sportId;
  const settingsRef = useRef(settings); settingsRef.current = settings;
  const lastPlace = useRef(null);
  useEffect(() => {
    let live = true; setWLoading(true); setWError('');
    const samePlace = lastPlace.current === place; lastPlace.current = place;
    if (!samePlace) setChange(null); // başka konuma geçildi: eski konumun değişim bandı kalmasın
    getWeather(place).then((w) => {
      if (!live || !w) return;
      const prev = wRef.current;
      if (samePlace && prev && prev.place === w.place) {
        const changes = diffWeather(prev, w);
        const autos = (x) => (sportRef.current ? buildList(sportRef.current, x).mandatory.filter((i) => i.auto).map((i) => i.name) : []);
        const added = autos(w).filter((n) => !autos(prev).includes(n));
        if (changes.length || added.length) {
          const text = `${w.place}: ${changes.join(', ') || 'koşullar değişti'}${added.length ? `. Listene eklendi: ${added.join(', ')}` : ''}.`;
          setChange({ text, time: w.updated });
          if (settingsRef.current.notifyWeather) notifyNow('Hava değişti', text);
        }
      }
      setWeather(w);
    }).catch((e) => {
      if (live) setWError((e.message || 'Hava durumu alınamadı.') + (wRef.current ? ` Şimdilik ${wRef.current.place} havası gösteriliyor.` : ''));
    }).finally(() => { if (live) setWLoading(false); });
    return () => { live = false; };
  }, [place, wTick]);
  useEffect(() => {
    const id = setInterval(() => { if (AppState.currentState === 'active') setWTick((n) => n + 1); }, REFRESH_MS);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && wRef.current && wRef.current.fetchedAt && Date.now() - wRef.current.fetchedAt > REFRESH_MS) setWTick((n) => n + 1);
    });
    return () => { clearInterval(id); sub.remove(); };
  }, []);

  // GEZİ TAHMİNİ: aktif gezinin günleri için (16 gün içindeyse).
  useEffect(() => {
    if (!active) { setTripWx(null); return undefined; }
    let live = true;
    setTripWx((x) => (x && x.id === active.id ? { ...x, loading: true } : { id: active.id, loading: true }));
    getTripForecast(active)
      .then((f) => { if (live) setTripWx({ ...f, id: active.id, loading: false }); })
      .catch(() => { if (live) setTripWx({ id: active.id, inRange: false, days: [], offline: true, loading: false }); });
    return () => { live = false; };
  }, [activeId, active && active.place, active && active.start, active && active.end, active && active.lat, wTick]);

  // CANLI POLEN + HAVA KALİTESİ + UV: gezinin ya da hızlı moddaki konumun koordinatı için.
  const coords = active && active.lat != null ? active : weather && weather.lat != null ? weather : null;
  const coordKey = coords ? `${coords.lat.toFixed(2)},${coords.lon.toFixed(2)}` : '';
  useEffect(() => {
    if (!coords) { setAir(null); return undefined; }
    let live = true;
    getAir(coords.lat, coords.lon).then((a) => { if (live) setAir(a); });
    return () => { live = false; };
  }, [coordKey, wTick]);

  // LİSTE: spor + hava (gezide gezi günlerinin en zorlayıcı değerleri) + sağlık + bölge/alerji önlemleri + ekstralar
  const sport = SPORTS.find((x) => x.id === sportId);
  const limit = sport ? sport.limit : 0;
  const tripIn = !!(active && tripWx && tripWx.id === active.id && tripWx.inRange && tripWx.worst);
  const worst = tripIn ? tripWx.worst : (weather || DEFAULT_WEATHER);
  const months = active ? monthsBetween(active.start, active.end) : [new Date().getMonth() + 1];
  const admin1 = active && active.lat != null ? active.admin1 : weather ? weather.admin1 : '';
  const healthDone = profile.done || profile.conds.length > 0;
  const matches = useMemo(() => matchConditions(profile.conds, sport ? sportId : null), [profile.conds, sportId]);
  const condKeys = matches.filter((m) => m.cond).map((m) => m.cond.key);
  const health = useMemo(() => (sport ? healthFor(sportId, profile.conds) : { notes: [], items: [] }), [sportId, profile.conds]);
  const prec = useMemo(() => precautionsFor({ admin1, months, condKeys, air }), [admin1, months.join(','), condKeys.join(','), air]);
  const { mandatory, meds, warnings } = useMemo(
    () => (sport ? buildList(sportId, worst, [...health.items, ...prec.items]) : { mandatory: [], meds: [], warnings: [] }),
    [sportId, worst, health, prec],
  );
  const extrasAdded = EXTRAS.filter((x) => extras.includes(x.id)).map((x) => ({ ...x, extra: true }));
  const items = [...mandatory, ...meds, ...extrasAdded];
  const st = status(items, packed, limit);
  const toPack = [...mandatory, ...meds].filter((i) => !packed[i.id]);
  const inBag = items.filter((i) => packed[i.id]);
  const extrasAvail = EXTRAS.filter((x) => !extras.includes(x.id)).map((x) => ({ ...x, extra: true }));
  const autoAlerts = [...mandatory.filter((i) => i.auto).map((i) => `${i.why}: ${i.name} listeye eklendi.`), ...warnings];
  const allNotes = [...health.notes.map((n) => ({ ...n, key: `h-${n.key}` })), ...prec.notes.map((n) => ({ ...n, key: `p-${n.key}` }))];
  const dangers = allNotes.filter((n) => n.level === 'd');
  const advice = sport ? weightAdvice(sport, st.weight) : null;
  const sportVerdict = sport ? (tripIn ? tripVerdict(sportId, tripWx.days) : weather ? verdict(sportId, weather) : null) : null;

  // EYLEMLER
  const fade = (v) => Animated.timing(dim, { toValue: v, duration: 300, useNativeDriver: true }).start();
  const goTab = (id) => { clearTimeout(timer.current); fade(DIMS[id]); setTab(id); };
  const pickSport = (id) => {
    clearTimeout(timer.current); updatePlan({ sportId: id }); setBg(randomBg(id)); fade(0.3);
    timer.current = setTimeout(() => { setTab('bag'); fade(DIMS.bag); }, 1000); // spora dokununca ~1 sn sonra Çanta
  };
  const resetSport = () => { clearTimeout(timer.current); updatePlan({ sportId: null }); };
  const submitPlace = () => { Keyboard.dismiss(); const v = placeDraft.trim(); if (!v) return; if (v === place) setWTick((n) => n + 1); else updatePlan({ place: v }); };
  const pickPlace = (c) => { setPlaceDraft(c); if (c === place) setWTick((n) => n + 1); else updatePlan({ place: c }); };
  const packItem = (i) => updatePlan((p) => ({ packed: { ...(p.packed || {}), [i.id]: true } }));
  const addExtra = (x) => updatePlan((p) => ({ extras: [...new Set([...(p.extras || []), x.id])], packed: { ...(p.packed || {}), [x.id]: true } }));
  const unpackItem = (i) => updatePlan((p) => (i.extra
    ? { extras: (p.extras || []).filter((e) => e !== i.id), packed: { ...(p.packed || {}), [i.id]: false } }
    : { packed: { ...(p.packed || {}), [i.id]: false } }));
  const addCond = (t) => {
    const v = (t ?? newCond).trim(); if (!v || profile.conds.includes(v)) return;
    setProfile((p) => ({ ...p, conds: [...p.conds, v] })); setNewCond('');
  };

  // Konum doğrulama: bulunamazsa hata; internet yoksa doğrulanmamış konumla devam (tahmin ve öneriler internet gelince çıkar).
  const geocodeSafe = async (name) => {
    try { return await geocode(name); } catch (e) {
      if (e instanceof NotFound) throw e;
      return { name, label: name, admin1: '', lat: null, lon: null, elev: null, offline: true };
    }
  };
  const createTrip = async ({ name, found, sportId: sp, start, end, remind }) => {
    const t = { id: newId(), name: name || `${found.name} gezisi`, place: found.name, label: found.label || found.name, lat: found.lat, lon: found.lon,
      elev: found.elev ?? null, admin1: found.admin1 || '', sportId: sp, start, end: end || start, packed: {}, extras: [], sights: [], reminderId: null, createdAt: Date.now() };
    setTrips((ts) => [...ts, t]); setActiveId(t.id); setPlaceDraft(t.place); setBg(randomBg(sp));
    setTripView({ mode: 'detail', id: t.id }); goTab('trips');
    if (remind && settings.notifyTrips) {
      const id = await scheduleTripReminder(t);
      if (id) setTrips((ts) => ts.map((x) => (x.id === t.id ? { ...x, reminderId: id } : x)));
    }
  };
  const openTrip = (id) => {
    const t = trips.find((x) => x.id === id); if (!t) return;
    setActiveId(id); setPlaceDraft(t.place); if (t.sportId) setBg(randomBg(t.sportId));
    setTripView({ mode: 'detail', id }); goTab('trips');
  };
  const exitTrip = () => { setActiveId(null); setPlaceDraft(quick.place); setTripView({ mode: 'list' }); };
  const deleteTrip = (id) => {
    const t = trips.find((x) => x.id === id); if (t && t.reminderId) cancelReminder(t.reminderId);
    // Google Takvim'deki etkinliği de kaldır (oturum açıksa; değilse bir sonraki toplu aktarmada kaldırılır)
    if (t && t.gcalEventId && gcal.calendarId && account && account.type === 'google' && account.token && account.expiresAt > Date.now()) {
      deleteEvent(account.token, gcal.calendarId, t.gcalEventId);
    }
    setTrips((ts) => ts.filter((x) => x.id !== id));
    if (activeId === id) { setActiveId(null); setPlaceDraft(quick.place); }
    setTripView({ mode: 'list' });
  };
  const startNewTrip = (start) => { setTripView({ mode: 'new', start: start || null }); goTab('trips'); };
  const loadSights = (trip) => {
    const key = `${trip.lat},${trip.lon}`, cur = sights[trip.id];
    if (cur && cur.key === key && (cur.loading || cur.source === 'wiki')) return;
    setSights((x) => ({ ...x, [trip.id]: { loading: true, items: [], key } }));
    getSights(trip).then((r) => setSights((x) => ({ ...x, [trip.id]: { ...r, loading: false, key } })));
  };
  const toggleSight = (trip, sight) => setTrips((ts) => ts.map((x) => {
    if (x.id !== trip.id) return x;
    const has = (x.sights || []).some((y) => y.id === sight.id);
    return { ...x, sights: has ? x.sights.filter((y) => y.id !== sight.id) : [...(x.sights || []), { id: sight.id, title: sight.title, lat: sight.lat, lon: sight.lon }] };
  }));

  // BİLDİRİMLER
  const notifOk = notifySupported();
  const denied = 'Bildirim izni verilmedi. Telefon ayarlarından Expo Go için bildirimlere izin ver.';
  const setReminder = async (trip, on) => {
    if (on) {
      if (!(await ensurePermission())) { setNotifMsg(denied); return; }
      const id = await scheduleTripReminder(trip);
      setTrips((ts) => ts.map((x) => (x.id === trip.id ? { ...x, reminderId: id } : x)));
      setNotifMsg(id ? '' : 'Hatırlatıcı kurulamadı (gezi çok yakın olabilir).');
    } else {
      await cancelReminder(trip.reminderId);
      setTrips((ts) => ts.map((x) => (x.id === trip.id ? { ...x, reminderId: null } : x)));
    }
  };
  const setSetting = async (k, v) => {
    if (v && !(await ensurePermission())) { setNotifMsg(notifOk ? denied : 'Bildirimler telefonda (Expo Go) çalışır.'); return; }
    setNotifMsg('');
    setSettings((x) => ({ ...x, [k]: v }));
    if (k === 'notifyTrips') { // kapatınca kurulu hatırlatıcıları iptal et, açınca gelecekteki geziler için kur
      for (const t of trips) {
        if (!v && t.reminderId) { await cancelReminder(t.reminderId); setTrips((ts) => ts.map((x) => (x.id === t.id ? { ...x, reminderId: null } : x))); }
        if (v && !t.reminderId) { const id = await scheduleTripReminder(t); if (id) setTrips((ts) => ts.map((x) => (x.id === t.id ? { ...x, reminderId: id } : x))); }
      }
    }
  };
  const testNotify = async () => {
    if (!(await ensurePermission())) { setNotifMsg(notifOk ? denied : 'Bildirimler telefonda (Expo Go) çalışır.'); return; }
    await notifyNow('GearGrid bildirim testi', 'Bildirimler çalışıyor: hava değişince ve gezi öncesi haber vereceğiz.');
    setNotifMsg('Test bildirimi gönderildi.');
  };

  // HESAP: Google ile giriş / misafir / çıkış
  const signInGoogle = async () => {
    if (!googleConfigured()) { setSheet('notConfigured'); return; }
    setAuthBusy(true); setAuthError('');
    try {
      const r = await startGoogle({});
      if (r.redirecting) return; // web: sayfa Google'a gidiyor, dönünce oturum kendiliğinden kurulur
      if (sheet === 'guestCal') setGcalMsg({ ok: true, text: "Google ile giriş yapıldı. Şimdi \"Google Takvim'e aktar\" düğmesine dokunabilirsin." });
      setSheet(null); // telefon: hesap onAuthStateChange ile gelir
    } catch (e) {
      if (e instanceof NotConfigured) setSheet('notConfigured');
      else setAuthError(e.message || 'Google ile giriş yapılamadı.'); // iptalde de mesaj görünür
    } finally { setAuthBusy(false); }
  };
  const continueAsGuest = () => { setAuthError(''); setAccount({ type: 'guest', since: Date.now() }); setSheet('guest'); };
  // UNUTULMA HAKKI: silme isteğini kaydet, sonra çıkış yap ve bu cihazdaki verileri temizle.
  const forgetMe = async () => {
    const { error } = await supabase.rpc('request_account_deletion');
    if (error) { setSheet('forgetError'); return; }
    signOut(true);
  };
  const signOut = (forget) => {
    if (account && account.token) revokeToken(account.token);
    const wipe = !!(account && account.type === 'google' && (syncReady || forget === true)); // bulut kopyası güvendeyse ortak telefonda veri kalmasın
    if (account && account.type === 'google') unregisterPush(supabase).finally(() => signOutSupabase());
    syncRef.current = { sigs: new Map(), known: new Set() };
    setSyncReady(false); setSyncMsg('');
    if (wipe) {
      trips.forEach((t) => { if (t.reminderId) cancelReminder(t.reminderId); });
      setTrips([]); setActiveId(null); setProfile(EMPTY_PROFILE);
      setQuick({ sportId: null, place: 'Babadağ', packed: {}, extras: [] }); setGcal({ calendarId: null, lastSync: null, count: 0 });
    }
    setSheet(null); setAccount(null); setGcalMsg(null); setAuthError(''); setProfileTab('health'); goTab('home'); fade(DIMS.welcome);
  };

  // GOOGLE TAKVİM'E AKTAR: ids = null → tüm geziler (eşitleme), [id] → tek gezi
  const describeTrip = (t) => {
    const sp = SPORTS.find((x) => x.id === t.sportId);
    const packedN = Object.values(t.packed || {}).filter(Boolean).length;
    const lines = [`Spor: ${sp ? sp.name : '-'}`, `Konum: ${t.label || t.place}`];
    if ((t.sights || []).length) lines.push(`Gezilecek yerler: ${t.sights.map((x) => x.title).join(', ')}`);
    lines.push(`Çantada: ${packedN} eşya`, '', 'GearGrid ile planlandı.');
    return lines.join('\n');
  };
  const exportTrips = async (ids) => {
    if (!account || account.type !== 'google') { setSheet('guestCal'); return; }
    const one = ids && ids.length === 1 ? ids[0] : null;
    const list = ids ? trips.filter((t) => ids.includes(t.id)) : trips;
    if (!list.length) { setGcalMsg({ ok: false, text: 'Aktarılacak gezi yok. Önce Geziler sekmesinden bir gezi planla.' }); return; }
    setGcalBusy(true); setGcalMsg(null);
    try {
      let acc = account;
      if (!hasCalendarAccess(acc)) { // takvim izni ya da süresi dolmuş anahtar: Google'dan yeniden iste
        if (Platform.OS === 'web') { // sayfa Google'a gidip döner; dönünce aktarma kaldığı yerden otomatik sürer
          await AsyncStorage.setItem(PENDING_KEY, JSON.stringify({ ids: ids || null, t: Date.now() })).catch(() => {});
          setGcalMsg({ ok: true, text: "Google Takvim izni için Google'a yönlendiriliyorsun…" });
          await startGoogle({ calendar: true, loginHint: acc.email });
          return;
        }
        const g = await startGoogle({ calendar: true, loginHint: acc.email });
        if (g.session && g.session.user.id !== acc.uid) throw new Error(`Takvim için GearGrid'e giriş yaptığın hesabı (${acc.email}) seçmelisin.`);
        const tok = g.session && g.session.provider_token;
        const info = tok ? await inspectToken(tok) : null;
        if (!info || !info.scopes.includes(CAL_SCOPE)) throw new Error('Google Takvim izni verilmedi. Tekrar deneyip izin kutusunu işaretle.');
        acc = { ...acc, token: tok, ...info }; setAccount(acc);
      }
      const r = await syncTrips({ token: acc.token, calendarId: gcal.calendarId, trips: list, all: !ids, describe: describeTrip });
      const now = Date.now();
      setTrips((ts) => ts.map((t) => (r.ids[t.id] ? { ...t, gcalEventId: r.ids[t.id], gcalAt: now } : t)));
      setGcal({ calendarId: r.calendarId, lastSync: now, count: trips.filter((t) => r.ids[t.id] || (ids && t.gcalEventId)).length });
      const t1 = one && list[0];
      setGcalMsg({ ok: true, tripId: one,
        text: t1 ? `"${t1.name}" Google Takvim'e ${r.updated ? 'güncellendi' : 'eklendi'}.`
          : `${list.length} gezi Google Takvim'e aktarıldı${r.removed ? `, silinen ${r.removed} gezi takvimden kaldırıldı` : ''}.` });
    } catch (e) {
      if (e && e.status === 401) setAccount((a) => (a ? { ...a, token: null, expiresAt: 0 } : a));
      if (e instanceof NotConfigured) setSheet('notConfigured');
      else if (!(e instanceof AuthCancelled)) setGcalMsg({ ok: false, tripId: one, text: e.status === 401 ? 'Google oturumunun süresi doldu. Tekrar dokun.' : e.message || 'Aktarılamadı.' });
    } finally { setGcalBusy(false); }
  };
  const goProfile = (sub) => { if (sub) setProfileTab(sub); goTab('profile'); };
  // Web: takvim izni için Google'a gidip döndükten sonra yarım kalan aktarmayı sürdür.
  const exportRef = useRef(null); exportRef.current = exportTrips;
  useEffect(() => {
    if (!syncReady || !hasCalendarAccess(account)) return;
    (async () => {
      const raw = await AsyncStorage.getItem(PENDING_KEY).catch(() => null);
      if (!raw) return;
      await AsyncStorage.removeItem(PENDING_KEY).catch(() => {});
      let p = null; try { p = JSON.parse(raw); } catch (e) { return; }
      if (!p || Date.now() - p.t > 10 * 60 * 1000) return;
      goTab('calendar');
      exportRef.current(p.ids);
    })();
  }, [syncReady, account && account.token]);

  const app = {
    weather, wLoading, wError, placeDraft, setPlaceDraft, submitPlace, pickPlace, place, sport, sportId, pickSport, resetSport,
    focus: FOCUS[sportId] || [], sportVerdict, active, activeId, trips, openTrip, exitTrip, startNewTrip, change,
    dismissChange: () => setChange(null), refreshWeather: () => setWTick((n) => n + 1), goTab, tripIn, tripWx,
    st, limit, toPack, inBag, extrasAvail, packItem, unpackItem, addExtra, healthDone, dangers, autoAlerts, advice, allNotes, air,
    openProfile: () => goProfile('health'), markHealthy: () => setProfile((p) => ({ ...p, done: true })),
    tripView, setTripView, geocodeSafe, createTrip, deleteTrip, loadSights, sights, toggleSight, setReminder,
    settings, setSetting, notifOk, notifMsg, testNotify,
    // profil + hesap
    profile, setProfile, matches, newCond, setNewCond, addCond, healthNotes: health.notes, profileTab, setProfileTab, goProfile,
    account, signInGoogle, authBusy, authError, askSignOut: () => setSheet('signout'), askForget: () => setSheet('forget'),
    resetBag: () => updatePlan({ packed: {}, extras: [] }),
    exportTrips, gcal, gcalBusy, gcalMsg, openGuestCal: () => setSheet('guestCal'),
  };
  const isGoogle = !!(account && account.type === 'google');

  // Kayıt okunana kadar boş zemin (giriş ekranı bir anlık yanıp sönmesin)
  if (!loaded || !authReady) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const sheets = (
    <>
      <Sheet visible={sheet === 'guest'} onClose={() => setSheet(null)} icon={<Info size={26} color={C.warn} />} tone={C.warn}
        title="Misafir olarak devam ediyorsun"
        actions={[{ label: 'Anladım', onPress: () => setSheet(null) }]}>
        <Bullet>Gezilerin, çantan ve sağlık bilgilerin yalnızca bu telefonda saklanır.</Bullet>
        <Bullet color={C.warn}><Text style={{ fontWeight: '800', color: C.warn }}>Google Takvim'e aktarma misafir modunda kullanılamaz.</Text></Bullet>
        <Bullet>İstediğin zaman Profil › Hesap'tan Google ile giriş yapabilirsin; verilerin korunur.</Bullet>
      </Sheet>
      <Sheet visible={sheet === 'guestCal'} onClose={() => setSheet(null)} icon={<Lock size={24} color={C.warn} />} tone={C.warn}
        title="Google Takvim misafir modunda kullanılamaz"
        actions={[
          { label: 'Google ile giriş yap', kind: 'google', icon: <LogIn size={18} color="#1F1F1F" />, busy: authBusy, onPress: signInGoogle },
          { label: 'Şimdi değil', kind: 'ghost', onPress: () => setSheet(null) },
        ]}>
        <Text style={[ui.text, { color: C.soft }]}>Gezilerini Google Takvim'e aktarmak için Google hesabınla giriş yapmalısın. Giriş yapınca bu telefondaki gezilerin ve çantan korunur.</Text>
        {!!authError && <Text style={[ui.hint, { color: C.bad }]}>{authError}</Text>}
      </Sheet>
      <Sheet visible={sheet === 'notConfigured'} onClose={() => setSheet(null)} icon={<TriangleAlert size={24} color={C.warn} />} tone={C.warn}
        title="Google girişi henüz kurulmadı"
        actions={account ? [{ label: 'Tamam', onPress: () => setSheet(null) }]
          : [{ label: 'Misafir olarak devam et', onPress: continueAsGuest }, { label: 'Kapat', kind: 'ghost', onPress: () => setSheet(null) }]}>
        <Text style={[ui.text, { color: C.soft }]}>Bu sürümde Supabase ayarları eksik (src/config.js). Takım yöneticisine haber ver.</Text>
      </Sheet>
      <Sheet visible={sheet === 'forget'} onClose={() => setSheet(null)} icon={<LogOut size={24} color={C.bad} />} tone={C.bad}
        title="Hesabın silinsin mi?"
        actions={[{ label: 'Evet, hesabımı sil', kind: 'danger', onPress: forgetMe }, { label: 'Vazgeç', kind: 'ghost', onPress: () => setSheet(null) }]}>
        <Text style={[ui.text, { color: C.soft }]}>Şimdi çıkış yapılacak ve bu cihazdaki veriler temizlenecek. 7 gün içinde tekrar giriş yaparsan silme iptal olur. Yapmazsan hesabın ve buluttaki verilerin silinir. Google Takvim'ine aktarılan etkinlikler takviminde kalır.</Text>
      </Sheet>
      <Sheet visible={sheet === 'forgetError'} onClose={() => setSheet(null)} icon={<TriangleAlert size={24} color={C.warn} />} tone={C.warn}
        title="Silme isteği gönderilemedi" actions={[{ label: 'Tamam', onPress: () => setSheet(null) }]}>
        <Text style={[ui.text, { color: C.soft }]}>Hesabında hiçbir şey değişmedi. İnternetini kontrol edip tekrar dene.</Text>
      </Sheet>
      <Sheet visible={sheet === 'restored'} onClose={() => setSheet(null)} icon={<Info size={26} color={C.warn} />} tone={C.warn}
        title="Tekrar hoş geldin" actions={[{ label: 'Tamam', onPress: () => setSheet(null) }]}>
        <Text style={[ui.text, { color: C.soft }]}>Giriş yaptığın için hesap silme isteğin iptal edildi.</Text>
      </Sheet>
      <Sheet visible={sheet === 'signout'} onClose={() => setSheet(null)} icon={<LogOut size={24} color={C.bad} />} tone={C.bad}
        title={isGoogle ? 'Çıkış yapılsın mı?' : 'Giriş ekranına dönülsün mü?'}
        actions={[{ label: isGoogle ? 'Çıkış yap' : 'Giriş ekranına dön', kind: 'danger', onPress: () => signOut() }, { label: 'Vazgeç', kind: 'ghost', onPress: () => setSheet(null) }]}>
        <Text style={[ui.text, { color: C.soft }]}>{isGoogle ? (syncReady ? "Gezilerin ve profilin hesabında saklı kalır, bu telefondan silinir. Tekrar giriş yapınca geri gelir. Google Takvim'e aktardığın geziler takviminde kalır." : "Bulutla eşitlenmemiş değişiklikler bu telefonda kalır. Google Takvim'e aktardığın geziler takviminde kalır.") : 'Gezilerin, çantan ve sağlık bilgilerin bu telefonda kalır.'}</Text>
      </Sheet>
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <BackgroundLayers />
      <Backdrop key={bg.key} bg={bg} sportId={sportId} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, opacity: dim }]} />
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      {!account ? (
        <WelcomeScreen onGoogle={signInGoogle} onGuest={continueAsGuest} busy={authBusy} error={authError} />
      ) : (
      <View style={{ flex: 1, paddingTop: insets.top }}>
        {/* ÜST ÇUBUK */}
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.brand}>GearGrid</Text>
            <Text style={s.sub} numberOfLines={1}>{active ? `${active.name} · ${fmtRange(active.start, active.end)}` : 'Hızlı mod'}</Text>
            {!!syncMsg && <Text style={[s.sub, { color: C.warn }]} numberOfLines={2}>{syncMsg}</Text>}
          </View>
        </View>

        {/* SAYFA */}
        <View style={{ flex: 1 }}>
          {tab === 'bag' ? <BagScreen app={app} /> : (
            <ScrollView key={`${tab}-${tripView.mode}-${tripView.id || ''}-${tab === 'profile' ? profileTab : ''}`} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {tab === 'home' && <HomeScreen app={app} />}
              {tab === 'trips' && <TripsScreen app={app} />}
              {tab === 'calendar' && <CalendarScreen app={app} />}
              {tab === 'profile' && <ProfileScreen app={app} />}
            </ScrollView>
          )}
        </View>

        {/* MENÜ ÇUBUĞU */}
        <View style={[s.menubar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
          {TABS.map(([id, label, Icon]) => {
            const on = tab === id;
            const badge = id === 'bag' && sport ? toPack.length : 0;
            const dot = id === 'profile' && !healthDone;
            return (
              <TouchableOpacity key={id} style={s.tabItem} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}
                onPress={() => { if (id === 'trips' && tab === 'trips') setTripView({ mode: 'list' }); goTab(id); }}>
                <View style={[s.tabIcon, on && s.tabIconOn]}>
                  <Icon size={22} color={on ? C.onLime : C.muted} />
                  {badge > 0 && <View style={s.badge}><Text style={s.badgeText}>{badge}</Text></View>}
                  {dot && <View style={s.dot} />}
                </View>
                <Text style={[s.tabLabel, on && s.tabLabelOn]} numberOfLines={1}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      )}
      {sheets}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 10, minHeight: 64 },
  brand: { color: C.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  sub: { color: C.muted, fontSize: 12, fontWeight: '600', marginTop: 1 },
  dot: { position: 'absolute', top: 2, right: 12, width: 10, height: 10, borderRadius: 5, backgroundColor: C.bad, borderWidth: 2, borderColor: '#141C18' },
  menubar: { flexDirection: 'row', backgroundColor: '#141C18', borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, paddingHorizontal: 4 },
  tabItem: { flex: 1, alignItems: 'center', gap: 4, minHeight: 52 },
  tabIcon: { width: 54, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tabIconOn: { backgroundColor: C.lime },
  tabLabel: { color: C.muted, fontSize: 12, fontWeight: '600' },
  tabLabelOn: { color: C.text, fontWeight: '800' },
  badge: { position: 'absolute', top: -4, right: 6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.warn, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: C.onLime, fontSize: 11, fontWeight: '800' },
});
