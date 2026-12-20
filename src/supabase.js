// SUPABASE İSTEMCİSİ. Oturum AsyncStorage'da (web'de localStorage) saklanır, PKCE akışı kullanılır.
import 'react-native-url-polyfill/auto';
import { Platform, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE } from './config';

export const supabase = createClient(SUPABASE.url, SUPABASE.key, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web', // web'de Google'dan dönüşteki ?code=… otomatik işlenir
    flowType: 'pkce',
  },
});

// Telefonda uygulama arka plana geçince token yenilemeyi durdur, dönünce sürdür (Supabase önerisi).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
