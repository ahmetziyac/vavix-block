/* AAB Shield - dosya dogrulama (manifest, 7 ruleset, WAR hedefleri, JS sozdizimi) */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

let ok = true;
const fail = (m) => { console.log(`HATA ${m}`); ok = false; };

// 1) manifest.json
let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  console.log('OK manifest.json');
} catch (e) { fail(`manifest.json: ${e.message}`); }

// 2) Tum ruleset'ler
if (manifest) {
  let totalRules = 0;
  for (const rs of manifest.declarative_net_request.rule_resources) {
    try {
      const rules = JSON.parse(fs.readFileSync(path.join(root, rs.path), 'utf8'));
      const ids = new Set(rules.map((r) => r.id));
      totalRules += rules.length;
      if (ids.size !== rules.length) fail(`${rs.path}: id tekrari`);
      let regexCount = 0;
      for (const r of rules) {
        if (r.condition && r.condition.regexFilter) regexCount++;
        if (r.action && r.action.redirect && r.action.redirect.extensionPath) {
          if (!fs.existsSync(path.join(root, r.action.redirect.extensionPath))) {
            fail(`${rs.path}: kural ${r.id} redirect hedefi yok -> ${r.action.redirect.extensionPath}`);
          }
        }
      }
      if (regexCount > 1000) fail(`${rs.path}: regex kural ${regexCount} > 1000`);
      console.log(`OK ${rs.path.padEnd(34)} ${String(rules.length).padStart(6)} kural (regex: ${regexCount})`);
    } catch (e) { fail(`${rs.path}: ${e.message}`); }
  }
  console.log(`   TOPLAM: ${totalRules} kural | ruleset: ${manifest.declarative_net_request.rule_resources.length}`);
}

// 3) manifest referanslari mevcut mu?
if (manifest) {
  const refs = [
    manifest.background.service_worker,
    ...manifest.content_scripts.flatMap((c) => c.js),
    ...Object.values(manifest.action.default_icon),
    ...Object.values(manifest.icons),
    ...manifest.web_accessible_resources[0].resources.filter((r) => !r.endsWith('/*'))
  ];
  for (const r of refs) {
    if (!fs.existsSync(path.join(root, r))) fail(`manifest referansi eksik: ${r}`);
  }
  console.log('OK manifest dosya referanslari');
}

// 3.5) Kozmetik veri dosyalari
try {
  const cosDir = path.join(root, 'lists', 'cosmetic');
  let cosTotal = 0;
  for (const f of fs.readdirSync(cosDir)) {
    const j = JSON.parse(fs.readFileSync(path.join(cosDir, f), 'utf8'));
    if (typeof j.generic !== 'string') fail(`cosmetic ${f}: generic yok`);
    if (j.specific && j.specific.hostnames.length !== j.specific.selectorListRefs.length) {
      fail(`cosmetic ${f}: hostnames/refs uyumsuz`);
    }
    cosTotal += fs.statSync(path.join(cosDir, f)).size;
  }
  console.log(`OK lists/cosmetic (${Math.round(cosTotal / 1024)}KB, ${fs.readdirSync(cosDir).length} dosya)`);
} catch (e) { fail(`cosmetic klasoru: ${e.message}`); }

// 4) JS sozdizimi
const { execFileSync } = require('child_process');
for (const f of ['inject.js', 'content.js', 'background.js', 'popup.js', 'neutered.js']) {
  try {
    execFileSync('node', ['--check', path.join(root, f)], { stdio: 'pipe' });
    console.log(`OK syntax: ${f}`);
  } catch (e) { fail(`syntax ${f}: ${e.stderr}`); }
}

// 5) PNG imzalari
for (const f of ['icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png', '1x1.png']) {
  const b = fs.readFileSync(path.join(root, f));
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!b.subarray(0, 8).equals(sig)) fail(`gecersiz png: ${f}`);
}
console.log('OK png dosyalari');

console.log(ok ? '\nDOGRULAMA TAMAM' : '\nSORUNLAR VAR');
process.exit(ok ? 0 : 1);
