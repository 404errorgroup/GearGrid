// GOOGLE GİRİŞİ ve GOOGLE TAKVİM AYARLARI
// Kurulum adımları README.md içinde: "Google girişi ve Google Takvim kurulumu".
//
// 1) Google Cloud'da "Web uygulaması" türünde bir OAuth istemcisi oluştur.
//    İstemci kimliğini (…apps.googleusercontent.com ile biter) aşağıdaki tırnakların arasına yapıştır.
// 2) docs/oauth.html sayfasını GitHub Pages'te yayınla. Sayfanın adresi REDIRECT_PAGE ile aynı olmalı
//    ve Google Cloud'da "Yetkili yönlendirme URI'leri" listesine birebir eklenmeli.
//
// İstemci kimliği gizli bilgi değildir (her uygulamada açıkça görünür), GitHub'a yüklenebilir.
const CLIENT_ID = ''; // ← buraya yapıştır
const REDIRECT_PAGE = 'https://404errorgroup.github.io/GearGrid/oauth.html';

export const GOOGLE = {
  webClientId: CLIENT_ID || process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '',
  redirectPage: process.env.EXPO_PUBLIC_GOOGLE_REDIRECT_PAGE || REDIRECT_PAGE,
};
