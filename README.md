# GearGrid

Doğa sporları için gezi planlama uygulaması: kamp, ultra trail, yamaç paraşütü ve kaya tırmanışı. Seçtiğin spora, konumun hava durumuna ve sağlık profiline göre ekipman listesi çıkarır, gezini takvime aktarır, hava değişince haber verir.

**Canlı site:** https://geargrid-canli.vercel.app

<!-- GIF'ler hazır olunca bu bloğu açın: dosyaları docs/gifler/ klasörüne koyun.
## Uygulamadan görüntüler
| Ana ekran | Gezi planı | Çanta (sürükle-bırak) |
|---|---|---|
| ![Ana ekran](docs/gifler/ana-ekran.gif) | ![Gezi](docs/gifler/gezi.gif) | ![Çanta](docs/gifler/canta.gif) |
-->

## Özellikler
- **Hava durumuna göre ekipman:** Open-Meteo'dan canlı veri, 10 dakikada bir yenilenir; sıcaklık, yağış, rüzgar ve kara göre liste değişir.
- **Gezi planı:** konum, tarih ve spor seç; çantan ve geziler kaydedilir. Çantaya eşya sürükle-bırak ile eklenir.
- **Sağlık ve önlemler:** polen, hava kalitesi, UV ve bölgesel riskler (kene, şark çıbanı). Kan grubu ve hastalıklar yalnızca açık rıza ile saklanır.
- **Gezilecek yerler:** Wikipedia'dan yakın çevre önerileri.
- **Google ile giriş ve bulut eşitleme:** geziler ve profil hesabına bağlı; misafir modunda veriler yalnızca cihazda kalır.
- **Google Takvim'e aktarma:** yalnızca uygulamanın kendi "GearGrid Geziler" takvimine yazar.
- **Bildirimler (yalnız APK):** gezi öncesi hatırlatma ve uygulama kapalıyken hava değişimi bildirimi (sunucu 3 saatte bir kontrol eder, önümüzdeki 15 gündeki geziler için).
- **Yasal:** Profil > Yasal bölümünde KVKK aydınlatma metni, gizlilik notları ve **Unutulma hakkı** (hesabı sil: 7 gün içinde giriş yapılmazsa hesap ve veriler silinir).

## Teknoloji
Expo SDK 58, React Native 0.88, düz JavaScript (`App.js` + `src/`), Supabase (Auth, Postgres, Edge Function), Vercel (web), EAS (APK).

## Çalıştırma
```bash
git clone https://github.com/kemaltekcan/geargrid-canli.git
cd geargrid-canli
npm install
npx expo start --web     # http://localhost:8081
```
Supabase adresi ve herkese açık (publishable) anahtar `src/config.js` içinde yedek değer olarak durur; güvenliği satır bazlı yetki (RLS) sağlar. İstersen `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ile değiştirebilirsin.

Expo Go ile açıp arayüzü deneyebilirsin, ancak Google girişi ve uzaktan bildirim için web sürümü ya da APK gerekir.

## APK alma
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
İlk derleme 10-20 dakika sürer. Verilen linkten APK'yı telefona kur ("bilinmeyen kaynaklara izin ver" ya da Play Protect uyarısı normaldir, uygulama Play Store'da değil). Android paket adı `com.team404found.geargrid`, uygulama şeması `geargrid://`.

Uzaktan bildirim için `google-services.json` (Firebase, repoda) ve Expo'ya yüklenmiş FCM V1 servis hesabı anahtarı gerekir. **Servis hesabı anahtarını asla repoya koyma.** Yalnızca yazı ve ekran değişiklikleri APK'sız gönderilebilir: `eas update --channel preview --environment preview --message "..."`. Yerel kod (bildirim ayarı gibi) değişirse yeni APK gerekir.

## Proje yapısı
| Yol | Ne işe yarar |
|---|---|
| `App.js` | Oturum, eşitleme, bildirim ve ekran yönetimi |
| `src/screens/` | Ekranlar (ana, geziler, çanta, takvim, profil, yasal, karşılama) |
| `src/auth.js`, `src/supabase.js` | Google girişi ve Supabase istemcisi |
| `src/sync.js` | Yerel öncelikli bulut eşitleme |
| `src/weather.js`, `src/engine.js` | Hava verisi ve hava → ekipman kuralları |
| `src/health.js`, `src/precautions.js` | Sağlık eşleşmeleri ve bölgesel önlemler |
| `src/notify.js` | Yerel ve uzaktan bildirim |
| `src/kvkk.js` | KVKK aydınlatma metni (taslak) |
| `supabase/` | SQL dosyaları ve `hava-bildirimi` Edge Function |

## Supabase kurulumu
Tablolar (`profiles`, `trips`) ve temel politikalar için `001_init.sql` ve `002_profiles_insert_policy.sql` proje sahibinde durur; bu depoda yoktur. Sonrasında sırayla `supabase/003_hesap_silme.sql` ve `supabase/004_bildirim.sql` çalıştırılır.

Supabase yeni tablolara otomatik yetki vermez. Yeni ortamda şunlar da gerekir:
```sql
grant select, insert, update, delete on public.trips to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.device_tokens, public.trip_forecasts to service_role;
grant select on public.trips to service_role;
```
`hava-bildirimi` fonksiyonu: Edge Functions'a yapıştırılır, "Verify JWT" kapatılır, `CRON_KEY` adlı bir secret eklenir. `004_bildirim.sql` içindeki `BURAYA_SIFRE` aynı değerle değiştirilir. **Bu değeri ve hiçbir `service_role` anahtarını repoya koyma.**

Auth > URL Configuration: Site URL `https://geargrid-canli.vercel.app`; Redirect URLs `https://geargrid-canli.vercel.app`, `http://localhost:8081`, `geargrid://**`.

## Bilinen sınırlar
- İki cihazda silinen geziler, eski verisi olan cihazdan geri gelebilir.
- Uzaktan bildirim yalnızca Google ile giriş yapan APK kullanıcıları içindir; birkaç saat gecikebilir.
- Oturum şu an AsyncStorage'da (web'de localStorage); güvenli depolamaya geçilebilir.
- KVKK ve rıza metinleri taslaktır, yayından önce hukukçu incelemesi gerekir.

GearGrid bir öneri aracıdır, tıbbi tavsiye değildir.
