import { getJson } from './weather';
import { norm } from './health';

// ALERJİ VE ENDEMİK DURUMLARA KARŞI ÖNLEM
// 1) Canlı polen + hava kalitesi + UV: Open-Meteo Air Quality API (ücretsiz, anahtarsız). Polen yalnızca Avrupa'da ve polen
//    mevsiminde yayınlanır (CAMS Avrupa modeli). Docs: https://open-meteo.com/en/docs/air-quality-api
// 2) Endemik (bölgeye özgü) hastalıklar: il adı (admin1) ve gezi ayları ile eşleşen sabit tablo (ENDEMIC). Kaynaklar tablonun üstünde.
// Not: GearGrid bir öneri aracıdır, tıbbi tavsiye değildir.

const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

// Polen türü: [Türkçe ad, eşik grubu]. Eşikler Foreca polen ölçeğinden (aynı 6 CAMS türü için): https://developer.foreca.com/docs/pollen-forecasts
// düşük < 10 grain/m³; orta: ağaç (kızılağaç, huş, zeytin) < 100, çim ve ragweed < 30, pelin < 50; yüksek: ağaç ≤ 500, diğerleri ≤ 100.
const POLLEN = { alder: ['Kızılağaç', 'tree'], birch: ['Huş', 'tree'], olive: ['Zeytin', 'tree'], grass: ['Çim', 'herb'], ragweed: ['Ragweed', 'herb'], mugwort: ['Pelin otu', 'mug'] };
export const POLLEN_LEVEL = ['Yok', 'Düşük', 'Orta', 'Yüksek', 'Çok yüksek'];
function pollenLevel(group, v) {
  if (v == null) return null;
  if (v <= 0) return 0;
  if (v < 10) return 1;
  const [m, h] = group === 'tree' ? [100, 500] : group === 'mug' ? [50, 100] : [30, 100];
  return v < m ? 2 : v <= h ? 3 : 4;
}
// Avrupa hava kalitesi indeksi (European AQI) bantları: 0-20 iyi, 20-40 makul, 40-60 orta, 60-80 kötü, 80-100 çok kötü, 100+ aşırı kötü.
export const aqiText = (a) => (a == null ? '—' : a < 20 ? 'İyi' : a < 40 ? 'Makul' : a < 60 ? 'Orta' : a < 80 ? 'Kötü' : a < 100 ? 'Çok kötü' : 'Aşırı kötü');

export async function getAir(lat, lon) {
  if (lat == null || lon == null) return null;
  try {
    const keys = Object.keys(POLLEN).map((k) => `${k}_pollen`).join(',');
    const d = await getJson(`${AIR_URL}?latitude=${lat}&longitude=${lon}&current=european_aqi,uv_index,${keys}&timezone=auto`);
    const c = d.current || {};
    const pollen = Object.entries(POLLEN).map(([k, [name, group]]) => {
      const value = c[`${k}_pollen`] ?? null;
      return { key: k, name, value, level: pollenLevel(group, value) };
    });
    const known = pollen.filter((p) => p.level != null);
    const top = known.length ? known.reduce((a, b) => (b.level > a.level || (b.level === a.level && b.value > a.value) ? b : a)) : null;
    return { aqi: c.european_aqi != null ? Math.round(c.european_aqi) : null, uv: c.uv_index != null ? Math.round(c.uv_index * 10) / 10 : null,
      pollen, top, hasPollen: known.length > 0, time: c.time };
  } catch (e) { return null; }
}

export function airSummary(air) {
  if (!air) return 'Canlı polen ve hava kalitesi verisi alınamadı.';
  const p = air.hasPollen && air.top ? `Polen: ${air.top.level > 0 ? `${air.top.name} ${Math.round(air.top.value)}` : 'yok'} (${POLLEN_LEVEL[air.top.level].toLowerCase()})` : 'Polen verisi yok';
  return `${p} · Hava kalitesi: ${aqiText(air.aqi).toLowerCase()}${air.aqi != null ? ` (AQI ${air.aqi})` : ''}${air.uv != null ? ` · UV ${air.uv}` : ''}`;
}

// ENDEMİK HASTALIKLAR (il + mevsim)
// KKKA (Kırım-Kongo Kanamalı Ateşi, keneyle bulaşır): illerin listesi TTB KKKA Bilimsel Değerlendirme Raporu
//   (https://www.ttb.org.tr/kutuphane/kirim_kongo_rpr.pdf) ve basına yansıyan uzman açıklamalarından; Sağlık Bakanlığı
//   bilgilendirmesi: https://hsgm.saglik.gov.tr (Zoonotik ve Vektörel Hastalıklar). Kene dönemi ilkbahar-yaz (Nisan–Ekim).
// Şark çıbanı (kutanöz leishmaniasis, tatarcık sineği bulaştırır): vakaların %98'den fazlası bu 7 ilden bildiriliyor
//   (https://pmc.ncbi.nlm.nih.gov/articles/PMC4514268). Tatarcık sıcak aylarda (Mayıs–Ekim) akşam ve gece aktiftir.
export const ENDEMIC = [
  { key: 'kkka', label: 'Kene / KKKA', months: [4, 5, 6, 7, 8, 9, 10],
    provinces: ['Tokat', 'Sivas', 'Yozgat', 'Çorum', 'Gümüşhane', 'Erzurum', 'Erzincan', 'Bayburt', 'Amasya', 'Çankırı', 'Kastamonu', 'Karabük', 'Bolu', 'Giresun', 'Samsun', 'Kayseri'],
    msg: 'Bu il Kırım-Kongo Kanamalı Ateşi (KKKA) için endemik bölgede ve kene mevsimindesin. Açık renkli, uzun kollu giy; paçaları çorabın içine sok; 2-3 saatte bir vücudunu kene için kontrol et. Keneyi çıplak elle ezme, en yakın sağlık kuruluşuna başvur.',
    off: 'Bu il KKKA için endemik bölgede ama kene mevsimi (Nisan–Ekim) dışındasın. Çalılık ve otlu alanda yine de dikkatli ol.',
    item: { id: 'e-tick', name: 'Kene kovucu sprey', spec: 'Kıyafete ve açık cilde', w: 120 } },
  { key: 'leish', label: 'Tatarcık / şark çıbanı', months: [5, 6, 7, 8, 9, 10],
    provinces: ['Şanlıurfa', 'Diyarbakır', 'Adana', 'Osmaniye', 'Kahramanmaraş', 'Hatay', 'Mersin', 'İçel'],
    msg: 'Bu il şark çıbanı (kutanöz leishmaniasis) için endemik bölgede. Hastalığı akşam ve gece ısıran tatarcık sineği bulaştırır: sinek kovucu sür, uzun kollu giy, ince gözenekli cibinlikte uyu.',
    off: 'Bu il şark çıbanı için endemik bölgede ama tatarcık mevsimi (Mayıs–Ekim) dışındasın.',
    item: { id: 'e-sand', name: 'Sinek kovucu & ince cibinlik', spec: 'Tatarcığa karşı', w: 150 } },
];

// Tüm önlemleri tek listede toplar. condKeys: profildeki tanınan sağlık durumları (health.js anahtarları, örn. 'pollen', 'asthma').
// Dönüş: { notes: [{ key, label, level: 'd'|'w'|'i', msg }], items: [ekipman] } — items çantaya sağlık eşyası olarak eklenir.
export function precautionsFor({ admin1, months, condKeys = [], air }) {
  const notes = [], items = [];
  const a = norm(admin1 || '');
  ENDEMIC.forEach((e) => {
    if (!a || !e.provinces.some((p) => a.includes(norm(p)))) return;
    const inSeason = months.some((m) => e.months.includes(m));
    notes.push({ key: e.key, label: e.label, level: inSeason ? 'd' : 'i', msg: inSeason ? e.msg : e.off });
    if (inSeason) items.push({ ...e.item, why: `Bölge: ${e.label}` });
  });

  const allergic = condKeys.includes('pollen'), asthma = condKeys.includes('asthma');
  if (air) {
    if (air.hasPollen && air.top) {
      const L = air.top.level;
      const t = L > 0 ? `${air.top.name} poleni ${Math.round(air.top.value)} grain/m³ (${POLLEN_LEVEL[L].toLowerCase()})` : 'Havada polen yok';
      if (allergic || asthma) {
        if (L >= 3) {
          notes.push({ key: 'pollen', label: 'Polen', level: 'd', msg: `${t}. Antihistaminiğini yanında taşı, gözlük ve maske tak, rüzgarlı öğle saatlerinde ağır efor yapma.` });
          items.push({ id: 'e-mask', name: 'FFP2 maske', spec: 'Polen ve toza karşı', w: 10, why: 'Polen yüksek' });
        } else if (L === 2) notes.push({ key: 'pollen', label: 'Polen', level: 'w', msg: `${t}. Antihistaminiğini yanında taşı.` });
        else notes.push({ key: 'pollen', label: 'Polen', level: 'i', msg: `${t}. Şu an polen riski düşük.` });
      } else if (L >= 3) notes.push({ key: 'pollen', label: 'Polen', level: 'i', msg: `${t}. Polen alerjin varsa profiline ekle, önlem önerelim.` });
    } else if (allergic) {
      notes.push({ key: 'pollen', label: 'Polen', level: 'i', msg: 'Bu konum için polen verisi yok (polen tahmini Avrupa için ve polen mevsiminde yayınlanır).' });
    }
    if (air.aqi != null && (air.aqi >= 80 || (asthma && air.aqi >= 60))) {
      notes.push({ key: 'aqi', label: 'Hava kalitesi', level: asthma ? 'd' : 'w', msg: `Hava kalitesi ${aqiText(air.aqi).toLowerCase()} (AQI ${air.aqi}). Ağır eforu azalt${asthma ? ', inhalerini yanında tut' : ''}.` });
    }
    if (air.uv != null && air.uv >= 6) {
      notes.push({ key: 'uv', label: 'UV', level: air.uv >= 8 ? 'w' : 'i', msg: `UV indeksi ${air.uv}: güneş kremi, şapka ve güneş gözlüğü kullan.` });
    }
  } else if (allergic || asthma) {
    notes.push({ key: 'air', label: 'Polen ve hava kalitesi', level: 'i', msg: 'Canlı polen ve hava kalitesi verisi alınamadı (internet yok olabilir).' });
  }
  notes.push({ key: 'rabies', label: 'Kuduz', level: 'i', msg: 'Sahipsiz ya da yabani hayvanlara dokunma. Isırık veya tırmalamada yarayı bol sabunlu suyla yıka ve hemen sağlık kuruluşuna git.' });
  const order = { d: 0, w: 1, i: 2 };
  return { notes: notes.sort((x, y) => order[x.level] - order[y.level]), items };
}
