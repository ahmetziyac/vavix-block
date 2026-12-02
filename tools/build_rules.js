/* AAB Shield - uBOL DNR listelerini lists/ klasorune dogrulayarak kopyalar.
   Kaynak: uBlockOrigin/uBOL-home (resmi MV3 derlemesi; EasyList/EasyPrivacy/Annoyances) */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(__dirname, 'list_src');
const out = path.join(root, 'lists');
fs.mkdirSync(out, { recursive: true });

// [kaynak dosya, cikti ruleset id]
const sets = [
  ['easylist', 'easylist'],
  ['easyprivacy', 'easyprivacy'],
  ['annoyances-cookies', 'annoyances_cookies'],
  ['annoyances-overlays', 'annoyances_overlays'],
  ['ublock-filters', 'ublock_filters'],
  ['tur-0', 'tur'],
  ['pgl', 'pgl'],
  ['ublock-badware', 'ublock_badware'],
  ['urlhaus-full', 'urlhaus'],
  ['annoyances-social', 'annoyances_social'],
  ['annoyances-notifications', 'annoyances_notifications'],
  ['annoyances-others', 'annoyances_others'],
  ['annoyances-widgets', 'annoyances_widgets'],
  ['adguard-spyware-url', 'adguard_spyware_url']
];

const validCondKeys = new Set([
  'urlFilter', 'regexFilter', 'requestDomains', 'excludedRequestDomains',
  'initiatorDomains', 'excludedInitiatorDomains', 'resourceTypes',
  'excludedResourceTypes', 'domainType', 'requestMethods', 'responseHeaders'
]);
const validActions = new Set(['block', 'allow', 'redirect', 'modifyHeaders', 'allowAllRequests']);
const redirectPaths = new Set();

let ok = true;
for (const [inName, outName] of sets) {
  const rules = JSON.parse(fs.readFileSync(path.join(src, inName + '.json'), 'utf8'));
  const ids = new Set();
  const clean = [];
  for (const r of rules) {
    if (typeof r.id !== 'number' || ids.has(r.id)) continue;
    ids.add(r.id);
    if (!r.action || !validActions.has(r.action.type)) continue;
    const c = r.condition || {};
    const hasMatcher = ['urlFilter', 'regexFilter', 'requestDomains', 'responseHeaders', 'domainType', 'initiatorDomains']
      .some((k) => c[k]);
    if (!hasMatcher) continue;
    if (c.urlFilter === '' && !c.regexFilter) continue;
    for (const k of Object.keys(c)) {
      if (!validCondKeys.has(k)) { console.log(`UYARI ${inName}: bilinmeyen condition "${k}"`); ok = false; }
    }
    if (r.action.redirect && r.action.redirect.extensionPath) {
      redirectPaths.add(r.action.redirect.extensionPath);
    }
    clean.push(r);
  }
  fs.writeFileSync(path.join(out, outName + '.json'), JSON.stringify(clean));
  console.log(`${outName.padEnd(22)} ${String(clean.length).padStart(6)} kural (kaynak ${rules.length})`);
}

// Yonlendirme hedeflerinin hepsi pakette mevcut mu?
for (const p of redirectPaths) {
  if (!fs.existsSync(path.join(root, p))) {
    console.log(`HATA: redirect hedefi pakette yok: ${p}`);
    ok = false;
  }
}
console.log(`\n${redirectPaths.size} benzersiz redirect hedefi - ${ok ? 'HEPSI PAKETTE' : 'EKSIK VAR'}`);
process.exit(ok ? 0 : 1);
