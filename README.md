# GearGrid Demo (404found)

Seçilen spora, konumun hava durumuna ve kullanıcının sağlık durumuna göre zorunlu ekipman listesi çıkaran Expo / React Native uygulaması.

## 1. Telefonda çalıştırma (Expo Go)
Depo tam bir Expo projesidir, ayrıca proje oluşturmaya gerek yok:
```
git clone https://github.com/404errorgroup/GearGrid.git
cd GearGrid
npm install
npx expo start
```
QR kodu Expo Go ile okut (aynı Wi-Fi; olmazsa `npx expo start --tunnel`).

## 2. APK alma (sunum için)
Android paket adı (`com.team404found.geargrid`) `app.json` içinde hazır.
```
npm install -g eas-cli
eas login            # ücretsiz Expo hesabı
eas build -p android --profile preview
```
Build bitince (yaklaşık 10-20 dk) verilen linkten APK'yı indir, telefona yükle (bilinmeyen kaynaklara izin ver).

## Notlar
- Arka plan fotoğrafları internetten gelir. İnternet yoksa çizilen sahneler gösterilir, uygulama çökmez. Sunumdan önce bir kez internetle açıp dene.
- Hava verisi canlıdır: Open-Meteo (ücretsiz, API anahtarı gerekmez), seçili konumun bugün 12:00 tahmini. İnternet yoksa simüle veriye düşer ve ekranda "simüle" uyarısı çıkar (`src/weather.js`).
- Fotoğraf eklemek: `src/photos.js`. Ekipman/ağırlık: `src/data.js`. Hava → ekipman kuralları: `src/engine.js`. Sağlık eşleşmesi: `src/health.js`.
- GearGrid bir öneri aracıdır, tıbbi tavsiye değildir.
