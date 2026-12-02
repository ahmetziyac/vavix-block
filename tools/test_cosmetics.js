/* AAB Shield - kozmetik motor simülasyon testi (background.js ile aynı mantık)
   Beklentiler:
   - dizipal.im -> tur specific kuralları eşleşmeli (.banner gizleme dahil)
   - www.google.com -> easylist specific kuralları eşleşmeli
   - example.com -> neredeyse hiçbir şey eşleşmemeli (yanlış pozitif yok) */
const fs = require('fs');
const path = require('path');
process.chdir(path.join(__dirname, '..'));

const COSMETIC_IDS = ['easylist', 'easyprivacy', 'annoyances_cookies', 'annoyances_overlays', 'ublock_filters', 'tur'];
const cosmetics = {};
for (const id of COSMETIC_IDS) cosmetics[id] = JSON.parse(fs.readFileSync('lists/cosmetic/' + id + '.json', 'utf8'));

function cmpHostname(a, b) {
  const d = a.length - b.length;
  if (d !== 0) return d;
  return a < b ? -1 : a > b ? 1 : 0;
}
function bsearch(arr, needle) {
  let lo = 0, hi = arr.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = cmpHostname(needle, arr[mid]);
    if (c === 0) return mid;
    if (c < 0) hi = mid - 1;
    else lo = mid + 1;
  }
  return -1;
}
function suffixesOf(hostname) {
  const p = hostname.split('.');
  const o = [];
  for (let i = 0; i < p.length - 1; i++) o.push(p.slice(i).join('.'));
  o.push('*');
  return o;
}
function entitiesOf(hostname) {
  const p = hostname.split('.');
  const o = [];
  for (let i = 0; i < p.length - 1; i++) {
    let hn = p.slice(i).join('.');
    for (;;) {
      const pos = hn.lastIndexOf('.');
      if (pos === -1) break;
      hn = hn.slice(0, pos);
      o.push(hn + '.*');
    }
  }
  return o;
}
function specificCount(hostname, spec) {
  const hide = new Set();
  const addList = (s) => {
    let ids;
    try { ids = JSON.parse('[' + s + ']'); } catch (e) { return; }
    for (const id of ids) if (id >= 0) hide.add(spec.selectors[id]);
  };
  const needles = suffixesOf(hostname).concat(entitiesOf(hostname));
  for (const n of needles) {
    const i = bsearch(spec.hostnames, n);
    if (i >= 0) addList(spec.selectorLists[spec.selectorListRefs[i]]);
  }
  for (let i = 0; i + 2 < spec.regexes.length; i += 3) {
    if (!hostname.includes(spec.regexes[i])) continue;
    try { if (!new RegExp(spec.regexes[i + 1]).test(hostname)) continue; } catch (e) { continue; }
    addList(spec.selectorLists[spec.regexes[i + 2]]);
  }
  return hide;
}

let ok = true;
function expect(hostname, minSelectors, label) {
  let total = 0;
  const samples = [];
  for (const id of COSMETIC_IDS) {
    const rs = cosmetics[id];
    if (!rs || !rs.specific) continue;
    const hide = specificCount(hostname, rs.specific);
    total += hide.size;
    if (hide.size && samples.length < 6) samples.push(...[...hide].slice(0, 6).map((s) => `[${id}] ${String(s).slice(0, 60)}`));
  }
  const pass = total >= minSelectors;
  if (!pass) ok = false;
  console.log(`${pass ? 'OK ' : 'HATA'} ${hostname.padEnd(24)} ${total} specific selector (min ${minSelectors}) ${label || ''}`);
  samples.forEach((s) => console.log('      ', s));
}

expect('www.dizipal.im', 1, '(dizipal: .banner gizleme beklenir)');
expect('dizipal2080.com', 1, '(dizipal yeni domain)');
expect('www.google.com', 1, '(google: specific kurallar)');
expect('www.youtube.com', 1, '(youtube)');
expect('example.com', 0, '(yanlış pozitif olmamalı)');
expect('sahibinden.com', 0, '(yanlış pozitif olmamalı)');

console.log(ok ? '\nKOZMETIK TESTLERI GECTI' : '\nKOZMETIK TESTLERI BASARISIZ');
process.exit(ok ? 0 : 1);
