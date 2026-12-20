// SUPABASE AYARLARI
// URL ve publishable key gizli bilgi değildir (her uygulamada açıkça görünür, güvenliği RLS sağlar).
// İstersen Vercel'de EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ile geçersiz kılabilirsin.
// ASLA service_role / secret anahtarını buraya ya da repoya koyma.
export const SUPABASE = {
  url: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://jdevfpwpgbkkjuzpfbws.supabase.co',
  key: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_XS80CGrIxGPWKPnGbDqldA_kVKPONqd',
};
