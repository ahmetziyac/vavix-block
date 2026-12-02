/* Vavix Block — Chrome Web Store yayın paketi üretici.
   dist/vavix-block/ klasörünü YALNIZ runtime dosyalarıyla kurar,
   manifest kural denetimi yapar (tüm referanslar + ruleset dosyaları var mı,
   açıklama 132 karakter limiti, sürüm formatı) ve ZIP paketler. */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = __dirname + '/..';
const dist = path.join(root, 'dist');
const out = path.join(dist, 'vavix-block');

/* ---------- 1) temiz klasör ---------- */
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const RUNTIME_FILES = [
  'manifest.json', 'background.js', 'content.js', 'inject.js',
  'popup.js', 'popup.html', 'neutered.js', 'blank.html', '1x1.png',
  'rules.json', 'README.md'
];
const RUNTIME_DIRS = ['icons', 'lists', 'web_accessible_resources', '_locales'];

for (const f of RUNTIME_FILES) {
  if (!fs.existsSync(path.join(root, f))) { console.log('HATA: eksik dosya ' + f); process.exit(1); }
  fs.copyFileSync(path.join(root, f), path.join(out, f));
}
for (const d of RUNTIME_DIRS) {
  fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });
}

/* ---------- 2) CWS kural denetimi ---------- */
let ok = true;
const fail = (m) => { console.log('HATA ' + m); ok = false; };
const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));

// ad / açıklama limitleri (CWS: ad 75, açıklama 132 karakter)
if (manifest.name.length > 75) fail('isim 75 karakteri aşıyor (' + manifest.name.length + ')');
if (manifest.description.length > 132) fail('açıklama 132 karakteri aşıyor (' + manifest.description.length + ')');
console.log('OK ad (' + manifest.name.length + '/75), açıklama (' + manifest.description.length + '/132)');

// sürüm formatı: 1-4 noktayla ayrılmış sayı
if (!/^\d+(\.\d+){0,3}$/.test(manifest.version)) fail('sürüm formatı: ' + manifest.version);
console.log('OK sürüm ' + manifest.version);

// i18n: 30 dil + manifest __MSG__ anahtarları çözülebilir olmalı
const i18nKeys = [...JSON.stringify(manifest).matchAll(/__MSG_([A-Za-z0-9_]+)__/g)].map((m) => m[1]);
if (manifest.default_locale) {
  const defaultMsgPath = path.join(out, '_locales', manifest.default_locale, 'messages.json');
  if (!fs.existsSync(defaultMsgPath)) { fail('default_locale yok: ' + manifest.default_locale); }
  else {
    const defaultMsgs = JSON.parse(fs.readFileSync(defaultMsgPath, 'utf8'));
    for (const k of i18nKeys) {
      if (!defaultMsgs[k]) fail('default_locale\'da __MSG_' + k + '__ mesajı yok');
    }
  }
  const localeDirs = fs.readdirSync(path.join(out, '_locales'));
  for (const loc of localeDirs) {
    const mp = path.join(out, '_locales', loc, 'messages.json');
    if (!fs.existsSync(mp)) { fail('_locales/' + loc + '/messages.json yok'); continue; }
    const msgs = JSON.parse(fs.readFileSync(mp, 'utf8'));
    for (const k of i18nKeys) {
      if (!msgs[k] || !msgs[k].message) { fail('_locales/' + loc + ' → ' + k + ' eksik'); }
    }
    if (msgs.extDescription && msgs.extDescription.message.length > 132) {
      fail('_locales/' + loc + ' açıklama 132 krk aşıyor');
    }
  }
  console.log('OK i18n: ' + localeDirs.length + ' dil, ' + i18nKeys.length + ' manifest anahtarı her dilde mevcut');
} else if (i18nKeys.length) {
  fail('manifest __MSG__ kullanıyor ama default_locale yok');
}

// tüm ruleset dosyaları pakette var mı + kural sayıları
let totalRules = 0;
for (const rs of manifest.declarative_net_request.rule_resources) {
  const p = path.join(out, rs.path);
  if (!fs.existsSync(p)) { fail('ruleset yok: ' + rs.path); continue; }
  const rules = JSON.parse(fs.readFileSync(p, 'utf8'));
  totalRules += rules.length;
  let regexCount = 0;
  const ids = new Set();
  for (const r of rules) {
    ids.add(r.id);
    if (r.condition && r.condition.regexFilter) regexCount++;
    if (r.action && r.action.redirect && r.action.redirect.extensionPath) {
      if (!fs.existsSync(path.join(out, r.action.redirect.extensionPath))) {
        fail(rs.path + ' kural ' + r.id + ' redirect hedefi yok: ' + r.action.redirect.extensionPath);
      }
    }
  }
  if (ids.size !== rules.length) fail(rs.path + ': id tekrarı');
  if (regexCount > 1000) fail(rs.path + ': regex limiti aşıldı');
}
console.log('OK ' + manifest.declarative_net_request.rule_resources.length + ' ruleset, ' + totalRules + ' kural (Chrome statik limit: 30.000)');

// manifest'in refere ettiği her dosya pakette mi?
const refs = [
  manifest.background.service_worker,
  ...manifest.content_scripts.flatMap((c) => c.js),
  ...Object.values(manifest.action.default_icon),
  ...Object.values(manifest.icons),
  ...manifest.web_accessible_resources[0].resources.filter((r) => !r.endsWith('/*'))
];
for (const r of refs) if (!fs.existsSync(path.join(out, r))) fail('referans pakette yok: ' + r);
console.log('OK manifest referansları paket içinde');

// JS sözdizimi
for (const f of ['inject.js', 'content.js', 'background.js', 'popup.js', 'neutered.js']) {
  try {
    execFileSync('node', ['--check', path.join(out, f)], { stdio: 'pipe' });
  } catch (e) { fail('sözdizimi ' + f + ': ' + e.stderr); }
}
console.log('OK JS sözdizimi');

// dev/test dosyaları sızmadı mı?
for (const banned of ['tools', 'list_src', 'logo_src.png', 'diag_', 'test_']) {
  const found = [];
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const fp = path.join(d, f.name);
      if (f.isDirectory()) walk(fp);
      else if (f.name.includes(banned) || d.includes(banned)) found.push(path.relative(out, fp));
    }
  };
  walk(out);
  if (found.length) fail('dev kalıntısı: ' + found.slice(0, 5).join(', '));
}
console.log('OK dev dosya sızıntısı yok');

if (!ok) { console.log('\nPAKET HATALI — yayınlama'); process.exit(1); }

/* ---------- 3) ZIP ---------- */
const zip = path.join(dist, 'vavix-block-v' + manifest.version + '.zip');
fs.rmSync(zip, { force: true });
// Compress-Archive: kökte manifest olacak şekilde içeriği paketle
execFileSync('powershell', [
  '-NoProfile', '-Command',
  `Compress-Archive -Path "${path.join(out, '*')}" -DestinationPath "${zip}" -CompressionLevel Optimal`
]);

/* ---------- 4) rapor ---------- */
const dirSize = (d) => {
  let s = 0;
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const fp = path.join(d, f.name);
    s += f.isDirectory() ? dirSize(fp) : fs.statSync(fp).size;
  }
  return s;
};
const fileCount = (() => {
  let n = 0;
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      if (f.isDirectory()) walk(path.join(d, f.name)); else n++;
    }
  };
  walk(out);
  return n;
})();
console.log('\nPAKET HAZIR');
console.log('  klasör : dist/vavix-block  (' + fileCount + ' dosya, ' + (dirSize(out) / 1048576).toFixed(2) + ' MB)');
console.log('  zip    : ' + path.relative(root, zip) + ' (' + (fs.statSync(zip).size / 1048576).toFixed(2) + ' MB)');
console.log('\nMAĞAZA KONTROL LİSTESİ (Chrome Web Store developer dashboard):');
console.log('  1. https://chrome.google.com/webstore/devconsole → "Yeni öğe" → zip yükle');
console.log('  2. Mağaza listing: ad, açıklama, kategori (Gizlilik ve Güvenlik), dil (Türkçe)');
console.log('  3. Görseller: 1280x800 ekran görüntüsü x1-5 + küçük tanıtım resmi 440x280');
console.log('  4. Gizlilik: "tek amaç" açıklaması — reklam/tespit engelleme, veri toplanmıyor');
console.log('     (izinler: <all_urls>, declarativeNetRequest, storage, scripting — uBOL ile aynı model)');
console.log('  5. Kaynak kodu istenirse: yerel, uzak kod yok (CSP default MV3) — README ekte');
