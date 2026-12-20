import { getJson } from './weather';
import { norm } from './health';

// GEZİLECEK YER ÖNERİSİ: Türkçe Wikipedia'nın konum araması (ücretsiz, anahtarsız). Gezi konumunun 10 km çevresindeki maddeler.
// Docs: https://www.mediawiki.org/wiki/Extension:GeoData#list=geosearch
// Mahalle, okul, yol gibi gezilecek yer olmayan maddeler elenir; doğa ve tarih maddeleri öne alınır.
// İnternet yoksa bilinen birkaç yer için hazır liste gösterilir (OFFLINE).
const WIKI = 'https://tr.wikipedia.org/w/api.php';
const GOOD = /(dağ|göl|şelale|kanyon|vadi|mil+[iî] park|tabiat|antik|kale|cami|kilise|manastır|müze|plaj|koy\b|ada\b|mağara|yayla|zirve|tepe|köprü|kervansaray|anıt|tiyatro|ören|harabe|kaplıca|orman|kayak|unesco)/i;
const BAD = /(mahalle|köyü\b|bir köy|belde|ilçe|seçim|okul|lise|üniversite|hastane|kulüb|futbol|istasyon|havaliman|otoyol|karayolu|şirket|televizyon|radyo|gazete|listesi)/i;

const rad = (x) => (x * Math.PI) / 180;
export function distanceKm(a, b, c, d) {
  const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
export const mapsUrl = (x) => `https://www.google.com/maps/search/?api=1&query=${x.lat != null ? `${x.lat},${x.lon}` : encodeURIComponent(x.title)}`;

export async function getSights(trip) {
  if (trip && trip.lat != null) {
    try {
      const url = `${WIKI}?action=query&format=json&origin=*&generator=geosearch&ggscoord=${trip.lat}%7C${trip.lon}`
        + '&ggsradius=10000&ggslimit=40&prop=coordinates%7Cdescription&colimit=40';
      const data = await getJson(url);
      const pages = Object.values((data.query && data.query.pages) || {});
      const items = pages
        .map((p) => { const c = p.coordinates && p.coordinates[0]; return { id: `w${p.pageid}`, title: p.title, desc: p.description || '', lat: c ? c.lat : null, lon: c ? c.lon : null, url: `https://tr.wikipedia.org/?curid=${p.pageid}` }; })
        .filter((x) => x.lat != null && !BAD.test(`${x.title} ${x.desc}`))
        .map((x) => ({ ...x, dist: distanceKm(trip.lat, trip.lon, x.lat, x.lon), score: GOOD.test(`${x.title} ${x.desc}`) ? 1 : 0 }))
        .sort((a, b) => b.score - a.score || a.dist - b.dist)
        .slice(0, 8);
      if (items.length) return { items, source: 'wiki' };
    } catch (e) { /* internet yok: hazır listeye düş */ }
  }
  return { items: offline(trip), source: 'offline' };
}

// Hazır liste (internet yokken). Anahtar = norm() ile yazılmış yer adı.
const OFFLINE = {
  oludeniz: [['Kelebekler Vadisi', 'Denizden tekneyle ulaşılan vadi'], ['Ölüdeniz Lagünü', 'Tabiat parkı ve plaj'], ['Kayaköy', 'Terk edilmiş tarihi köy'], ['Likya Yolu', 'Uzun mesafe yürüyüş rotası']],
  fethiye: [['Saklıkent Kanyonu', 'Kanyon ve dere yürüyüşü'], ['Kayaköy', 'Terk edilmiş tarihi köy'], ['Amintas Kaya Mezarları', 'Antik kaya mezarları']],
  uludag: [['Uludağ Millî Parkı', 'Orman ve zirve yürüyüşleri'], ['Kirazlıyayla', 'Uludağ yolu üzerindeki yayla'], ['Cumalıkızık', 'Osmanlı köyü, UNESCO Dünya Mirası']],
  bursa: [['Cumalıkızık', 'Osmanlı köyü, UNESCO Dünya Mirası'], ['Bursa Ulu Camii', 'Tarihi cami'], ['Uludağ Millî Parkı', 'Orman ve zirve yürüyüşleri']],
  kas: [['Kaputaş Plajı', 'Kanyon ağzındaki plaj'], ['Kekova Batık Şehir', 'Tekneyle gezilen antik kalıntılar'], ['Antiphellos Antik Tiyatrosu', 'Kaş merkezde antik tiyatro']],
  kackar: [['Ayder Yaylası', 'Kaçkarların eteğinde yayla'], ['Zil Kale', 'Fırtına Vadisi\'nde ortaçağ kalesi'], ['Palovit Şelalesi', 'Orman içinde şelale']],
  erciyes: [['Erciyes Kayak Merkezi', 'Kış sporları alanı'], ['Sultan Sazlığı Millî Parkı', 'Kuş gözlem alanı'], ['Kayseri Kalesi', 'Şehir merkezinde tarihi kale']],
  bolu: [['Abant Gölü', 'Tabiat parkı ve göl çevresi yürüyüşü'], ['Yedigöller Millî Parkı', 'Göller ve orman'], ['Gölcük Tabiat Parkı', 'Göl çevresi yürüyüşü']],
  antalya: [['Düden Şelalesi', 'Şehir içinde şelale'], ['Kaleiçi', 'Tarihi şehir merkezi'], ['Geyikbayırı', 'Kaya tırmanış bölgesi']],
};
OFFLINE.babadag = OFFLINE.oludeniz; OFFLINE.geyikbayiri = OFFLINE.antalya; OFFLINE.kayseri = OFFLINE.erciyes;
function offline(trip) {
  const words = norm((trip && `${trip.place || ''} ${trip.label || ''}`) || '').split(/[^a-z]+/);
  const key = Object.keys(OFFLINE).find((k) => words.includes(k)); // tam kelime: "kas" Kastamonu'yu yakalamasın
  return key ? OFFLINE[key].map(([title, desc], i) => ({ id: `o-${key}-${i}`, title, desc, lat: null, lon: null, dist: null, url: null })) : [];
}
