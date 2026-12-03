/* AAB Shield - uBOL kozmetik (element gizleme) verilerini derler.
   Girdi : tools/list_src/gen_*.js + spec_*.json
   Çıktı : lists/cosmetic/{id}.json  ->  { generic, genericExceptHosts, specific }
   Generic: lowly + highly (istisna/hostname hariç) -> tek CSS metni
   Specific: uBOL derleme formatı aynen taşınır (hostnames <-> selectorListRefs) */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const src = path.join(__dirname, 'list_src');
const outDir = path.join(root, 'lists', 'cosmetic');
fs.mkdirSync(outDir, { recursive: true });

const SETS = ['easylist', 'easyprivacy', 'annoyances-cookies', 'annoyances-overlays', 'ublock-filters', 'tur-0'];
const OUT_IDS = { 'easylist': 'easylist', 'easyprivacy': 'easyprivacy', 'annoyances-cookies': 'annoyances_cookies', 'annoyances-overlays': 'annoyances_overlays', 'ublock-filters': 'ublock_filters', 'tur-0': 'tur' };

// Basit CSS selector güvenlik kontrolü (bozuk selector bir grubun tamamını öldürür)
function validSelector(s) {
  if (typeof s !== 'string' || s.length === 0 || s.length > 400) return false;
  if (/[{}<>@]/.test(s)) return false;
  if (/javascript:|url\(/i.test(s)) return false;
  let q = null, depth = 0;
  for (const ch of s) {
    if (q) { if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") q = ch;
    else if (ch === '[' || ch === '(') depth++;
    else if (ch === ']' || ch === ')') { if (--depth < 0) return false; }
  }
  return q === null && depth === 0;
}

function splitSelectors(big) {
  return big.split(',\n').map((s) => s.trim()).filter(Boolean);
}

function buildGeneric(file) {
  const code = fs.readFileSync(file, 'utf8');
  const self = {};
  vm.runInNewContext(code, { self });
  const details = (self.genericDetails || [])[0];
  if (!details) return { css: '', exceptHosts: [] };
  const sels = new Set();
  const lowly = (self.genericSelectorMaps || [])[0];
  if (lowly) for (const [, val] of lowly) splitSelectors(val).forEach((s) => sels.add(s));
  const highly = splitSelectors(details.highlyGeneric || '');
  const exceptions = new Set(details.exceptions || []);
  for (const s of highly) if (!exceptions.has(s)) sels.add(s);
  const clean = [...sels].filter(validSelector);
  // 200 selector'lık gruplar halinde kurallara böl (tek bozuk selector tümünü öldürmesin)
  const chunks = [];
  for (let i = 0; i < clean.length; i += 200) {
    chunks.push(clean.slice(i, i + 200).join(',') + '{display:none !important;}');
  }
  return { css: chunks.join('\n'), exceptHosts: details.hostnames || [] };
}

let ok = true;
let totalGeneric = 0;
// Ağır çerez/overlay generic setleri bu uygulama sitelerinde alakasızdır
// (üçüncü taraf çerez banner'ı yok) — enjekte edilmez, boşuna CSS eşleştirme olmaz.
// 'google.com' tüm Google alt alan adlarını (mail/drive/calendar/youtube) kapsar.
const APP_EXCEPT = ['youtube.com', 'youtube-nocookie.com', 'google.com', 'chatgpt.com', 'openai.com', 'claude.ai', 'notion.so'];
const HEAVY_SETS = new Set(['annoyances_cookies', 'annoyances_overlays']);
for (const set of SETS) {
  const outId = OUT_IDS[set];
  const genFile = path.join(src, `gen_${set}.js`);
  const specFile = path.join(src, `spec_${set}.json`);
  const entry = { generic: '', genericExceptHosts: [], specific: null };

  if (fs.existsSync(genFile)) {
    try {
      const g = buildGeneric(genFile);
      entry.generic = g.css;
      entry.genericExceptHosts = g.exceptHosts;
      if (HEAVY_SETS.has(outId)) {
        const set2 = new Set(entry.genericExceptHosts);
        for (const h of APP_EXCEPT) set2.add(h);
        entry.genericExceptHosts = [...set2];
      }
      totalGeneric += g.css.length;
    } catch (e) { console.log(`HATA generic ${set}: ${e.message}`); ok = false; }
  }
  if (fs.existsSync(specFile)) {
    try {
      const j = JSON.parse(fs.readFileSync(specFile, 'utf8'));
      entry.specific = {
        hostnames: j.hostnames || [],
        selectorListRefs: j.selectorListRefs || [],
        selectorLists: j.selectorLists || [],
        selectors: j.selectors || [],
        regexes: j.regexes || [],
        hasEntities: !!j.hasEntities
      };
      if (entry.specific.hostnames.length !== entry.specific.selectorListRefs.length) {
        console.log(`HATA ${set}: hostnames/refs uzunluk uyumsuz`);
        ok = false;
      }
    } catch (e) { console.log(`HATA specific ${set}: ${e.message}`); ok = false; }
  }
  const out = path.join(outDir, `${outId}.json`);
  fs.writeFileSync(out, JSON.stringify(entry));
  console.log(`${outId.padEnd(20)} generic:${Math.round(entry.generic.length / 1024)}KB ${entry.genericExceptHosts.length} istisna-host  specific:${entry.specific ? entry.specific.hostnames.length + ' host' : 'yok'}`);
}
// ---- Dizipal ailesi hasatı: uBOL tur listesindeki tüm dizipal* kurallarını
// birleştir; 'dizipal' içeren HER domain'e (dizipal.bid, dizipal9999.com…) uygula.
// Domain'ler sürekli değiştiği için tam isim eşlemesi yetmez, desen eşlemesi şart.
{
  const raw = JSON.parse(fs.readFileSync(path.join(src, 'spec_tur.json'), 'utf8'));
  const hide = new Set();
  const proc = new Set();
  for (let i = 0; i < raw.hostnames.length; i++) {
    if (!/dizipal/i.test(String(raw.hostnames[i]))) continue;
    let ids;
    try { ids = JSON.parse('[' + raw.selectorLists[raw.selectorListRefs[i]] + ']'); } catch (e) { continue; }
    for (const id of ids) {
      const s = String(raw.selectors[Math.abs(id)]);
      if (id >= 0) {
        if (s.startsWith('{')) proc.add(s);
        else hide.add(s);
      }
    }
  }
  const parts = [];
  const plain = [...hide].filter(validSelector);
  // rel=sponsored banner'ları da dizipal ailesine ekle (klonlar yeni desene geçti)
  // Yan panel banner'ları IMG'SIZ'dir (CSS background ile çizilir) — bu yüzden
  // :has(img) varyantı yetmez; koşulsuz sponsored + kısaltıcı href kuralları şart.
  plain.push('a[rel~="sponsored"]');
  plain.push('a[rel~="sponsored"]:has(img)');
  plain.push('a[href*="short.gy"]');
  plain.push('a[href*="cutt.ly"]');
  plain.push('a[href*="bit.ly"]');
  plain.push('img[src*="/storage/site/"]');
  plain.push('a[href*="/storage/site/"]');
  // NOT: "div:has(> a[rel~=sponsored] > img)" gibi ANA GİZLEME kuralları KASTEN YOKTUR.
  // Reklam kabı uygulama kökünün direkt çocuğuysa (dizipalorjinal25.com'daki gibi:
  // div.min-h-screen > div.md\:hidden > a.sponsored > img) kural tüm sayfayı
  // display:none yapar → siyah ekran. Sarmalayıcı gizlemeyi content.js'in
  // removeDirectAds'i yapar; orası >1 anchor/uzun metin/medya görünce tırmanmayı keser.
  for (let i = 0; i < plain.length; i += 200) {
    parts.push(plain.slice(i, i + 200).join(',') + '{display:none !important;}');
  }
  // Pageskin: body background-image duvarını temizle (:has ile ad-anchor şartlı)
  parts.push('body:has(a[rel~="sponsored"]),body:has(a[href*="short.gy"]),body:has(a[href*="cutt.ly"]),body:has(a[href*="bit.ly"]){background-image:none !important;}');
  for (const p of proc) {
    try {
      const o = JSON.parse(p);
      if (o.cssable && o.selector && o.action && o.action[0] === 'style') {
        parts.push(o.selector + '{' + o.action[1] + '}');
      }
    } catch (e) {}
  }
  fs.writeFileSync(
    path.join(outDir, 'dizipal.json'),
    JSON.stringify({ generic: parts.join('\n'), genericExceptHosts: [], specific: null, hostRegex: 'dizipal' })
  );
  console.log(`dizipal.json          ${plain.length} gizleme + ${proc.size} style kuralı (hostRegex: dizipal)`);
}

console.log(`\ntoplam generic CSS: ${Math.round(totalGeneric / 1024)}KB`);
process.exit(ok ? 0 : 1);
