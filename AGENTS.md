Expo / React Native mobil uygulaması (düz JavaScript). Mobil öncelikli düşün, web çıktısı da aynı kodla çalışır.

## Bu proje hakkında
- Kod `App.js` + `src/` içindedir. **Expo Router ve TypeScript kullanılmaz**; `npx tsc` ya da `src/app/` yoktur.
- Backend Supabase'dir (Auth, Postgres, `supabase/functions/hava-bildirimi`). Web Vercel'de (GitHub'dan otomatik), APK EAS ile derlenir.
- Yapı ve kurulum için `README.md`'ye bak.

## Expo sürekli değişir, eğitim verine güvenme
1. `package.json`'daki `expo` sürümüne bak.
2. Eşleşen dokümanı oku: `https://docs.expo.dev/versions/v<major>.0.0/`
3. Diğer her şey için https://docs.expo.dev/llms.txt dizininden ilgili sayfaya git; hafızadan cevap verme.

## Komutlar
```bash
npx expo install <paket>   # npm install yerine HER ZAMAN bunu kullan (SDK uyumlu sürüm)
npx expo start --web       # yerel geliştirme: http://localhost:8081
npx expo-doctor            # bağımlılık ve ayar kontrolü
eas build -p android --profile preview
eas update --channel preview --environment preview --message "..."
```
`ios/` ve `android/` klasörleri yoktur, elle oluşturma. Yerel ayarlar `app.json` ve config plugin'lerle yapılır. Yerel kod (yeni paket, bildirim ayarı) değişirse yeni APK gerekir; yalnız JS ve metin değişikliği `eas update` ile gider.

## Kurallar
- **Sır asla koda, repoya ya da sohbete girmez:** `service_role`, Google Client secret, Firebase servis hesabı anahtarı, `CRON_KEY`. Herkese açık (publishable) anahtar `src/config.js`'te kalabilir.
- Yeni Supabase tablosu: RLS aç, yalnızca kendi satırına politika yaz ve `grant` ver (Supabase otomatik yetki vermez, aksi halde 42501 hatası).
- Sağlık verisi (kan grubu, hastalık) yalnızca `profile.consentAt` varsa buluta gider; veritabanı da bunu zorunlu kılar. Bu kuralı bozma.
- Eşitleme yerel önceliklidir (`src/sync.js`); gezinin id'si veritabanında `client_id`'dir.
- Hesap silme ve bildirim fonksiyonları SQL'de durur (`supabase/003`, `004`); değişirse dosyayı da güncelle.
- Yasal metinler (`src/kvkk.js`, `src/screens/LegalTab.js`) taslaktır; değiştirirsen hukukçuya sorulması gerektiğini belirt.
- Kullanıcıya Türkçe, adım adım ve sade anlat.
