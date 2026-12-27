// Ekipman kurallarının testleri. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./resolve.mjs', import.meta.url);
const { buildList, status, weightAdvice } = await import('../src/engine.js');

const sakin = { temp: 18, rain: 0, wind: 5, snow: false };
const eklenenler = (spor, hava) => buildList(spor, { ...sakin, ...hava }).mandatory.filter((i) => i.auto).map((i) => i.id);

test('sakin havada ek eşya ya da uyarı yok', () => {
  assert.deepEqual(eklenenler('camping', {}), []);
  assert.deepEqual(buildList('camping', sakin).warnings, []);
});

test('yağış %40 ve üstünde yağmurluk eklenir', () => {
  assert.ok(!eklenenler('camping', { rain: 39 }).includes('a-rain'));
  assert.ok(eklenenler('camping', { rain: 40 }).includes('a-rain'));
});

test('soğukta termal içlik eklenir, gezi tahmininde en düşük sıcaklığa bakılır', () => {
  assert.ok(eklenenler('camping', { temp: 4 }).includes('a-thermal'));
  assert.ok(eklenenler('camping', { temp: 15, tmin: 3 }).includes('a-thermal'));
});

test('sıcakta güneş koruması ve su eklenir, yamaç paraşütüne ek su eklenmez', () => {
  assert.deepEqual(eklenenler('camping', { temp: 30 }), ['a-sun', 'a-water']);
  assert.deepEqual(eklenenler('paragliding', { temp: 30 }), ['a-sun']);
});

test('kuvvetli rüzgarda yamaç paraşütü için uyarı çıkar', () => {
  assert.match(buildList('paragliding', { ...sakin, wind: 30 }).warnings[0], /uçuş önerilmez/);
});

test('çanta durumu eksik eşyayı ve ağırlığı hesaplar', () => {
  const esyalar = [{ id: 'a', w: 600 }, { id: 'b', w: 500 }];
  const s = status(esyalar, { a: true }, 500);
  assert.equal(s.weight, 600);
  assert.equal(s.overweight, true);
  assert.equal(s.ready, false);
  assert.equal(status(esyalar, { a: true, b: true }, 2000).ready, true);
});

test('ağırlık sınırı aşılınca uyarı seviyesi artar', () => {
  const spor = { limit: 5000, hard: 8000, note: '' };
  assert.equal(weightAdvice(spor, 4000), null);
  assert.equal(weightAdvice(spor, 6000).level, 'warn');
  assert.equal(weightAdvice(spor, 9000).level, 'bad');
});
