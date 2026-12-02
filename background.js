/* Vavix Block — service worker
   - Badge counter and per-tab cleanup
   - Popup switches -> network rules (per-site "allow" + global ruleset toggle)
   - Stale-heal: reverts leftover hides from older versions in all open tabs
     on browser start / extension update (fixes long-lived SPAs like Gmail)
   - Cosmetic (element-hiding) engine: applies uBOL generic + specific CSS via
     chrome.scripting.insertCSS (USER origin: overrides site styles; bait
     element CSS is appended last so detection baits stay visible) */
const counts = new Map();
const ALLOW_BASE_ID = 900000;
const RULESET_IDS = ['aab_static', 'easylist', 'easyprivacy', 'annoyances_cookies',
  'annoyances_overlays', 'ublock_filters', 'tur', 'pgl', 'ublock_badware', 'urlhaus',
  'annoyances_social', 'annoyances_notifications', 'annoyances_others', 'annoyances_widgets',
  'adguard_spyware_url'];
const ALL_TYPES = ['main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font',
  'object', 'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'other'];

/* ================= Rozet sayacı ================= */

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'aab:count' && sender.tab && sender.tab.id != null) {
    const id = sender.tab.id;
    const n = (counts.get(id) || 0) + (msg.n | 0);
    counts.set(id, n);
    try {
      chrome.action.setBadgeBackgroundColor({ tabId: id, color: '#f5b83d' });
      chrome.action.setBadgeTextColor({ tabId: id, color: '#231a00' });
      chrome.action.setBadgeText({ tabId: id, text: n > 0 ? String(n) : '' });
    } catch (e) {}
  }
  if (msg && msg.type === 'aab:cosmetic' && sender.tab && sender.tab.id != null && sender.frameId === 0) {
    applyCosmetics(sender.tab.id, String(msg.host || '').toLowerCase());
  }
  if (msg && msg.type === 'aab:cosmetic-clear' && sender.tab && sender.tab.id != null && sender.frameId === 0) {
    clearTabCss(sender.tab.id);
  }
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') {
    counts.delete(tabId);
    tabCss.delete(tabId);
    try { chrome.action.setBadgeText({ tabId, text: '' }); } catch (e) {}
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  counts.delete(tabId);
  tabCss.delete(tabId);
});

/* ================= Ağ kuralı senkronizasyonu ================= */

async function syncNetworkRules(state) {
  try {
    // 1) Global anahtar: TÜM kural setlerini aç/kapat
    const globalOn = state.__global__ !== false;
    await chrome.declarativeNetRequest.updateEnabledRulesets(globalOn
      ? { enableRulesetIds: RULESET_IDS }
      : { disableRulesetIds: RULESET_IDS });

    // 2) Site bazlı kapatmalar: yüksek öncelikli "allow" kuralları
    const res = await chrome.declarativeNetRequest.getDynamicRules();
    const existing = Array.isArray(res) ? res : (res && res.rules) || [];
    const removeRuleIds = existing
      .map((r) => r.id)
      .filter((id) => id >= ALLOW_BASE_ID);

    const addRules = [];
    let n = 0;
    for (const [host, enabled] of Object.entries(state)) {
      if (host === '__global__') continue;
      if (enabled === false && globalOn && /^[a-z0-9.-]+$/i.test(host)) {
        addRules.push({
          id: ALLOW_BASE_ID + (++n),
          priority: 100,
          action: { type: 'allow' },
          condition: { initiatorDomains: [host], resourceTypes: ALL_TYPES }
        });
      }
    }
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
  } catch (e) {
    // Dinamik kural API'si başarısız olursa içerik/fetch katmanları çalışmaya devam eder
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.aab_state) {
    syncNetworkRules(changes.aab_state.newValue || {});
    if (changes.aab_state.newValue && changes.aab_state.newValue.__global__ === false) {
      for (const tabId of [...tabCss.keys()]) clearTabCss(tabId);
    }
  }
});

/* ================= Kalıntı iyileştirme (stale-heal) =================
   Uzun ömürlü SPA'lerde (Gmail vb.) ESKİ sürümün gizlediği elementler
   (data-aab-hidden) sayfa yenilenmedikçe DOM'da donabilir → mailler
   görünmez. Tarayıcı açılışında ve eklenti güncellemesinde TÜM sekmelerde
   bu kalıntılar otomatik geri açılır; gerekiyorsa yeni kod yeniden gizler. */
async function healStaleTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
    for (const t of tabs) {
      try {
        await chrome.scripting.executeScript({
          target: { tabId: t.id, allFrames: true },
          func: () => {
            try {
              for (const el of document.querySelectorAll('[data-aab-hidden]')) {
                el.removeAttribute('data-aab-hidden');
                el.style.removeProperty('display');
                el.style.removeProperty('visibility');
                el.style.removeProperty('opacity');
                if (el.style.length === 0) el.removeAttribute('style');
              }
              // bayat bait stil elementlerini de kaldır (yeni kod yenisiyle başlar)
              for (const s of document.querySelectorAll('style[data-aab-shield]')) s.remove();
            } catch (e) {}
          }
        });
      } catch (e) {}
    }
  } catch (e) {}
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['aab_state'], (r) => syncNetworkRules(r.aab_state || {}));
  healStaleTabs();
});

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get(['aab_state'], (r) => syncNetworkRules(r.aab_state || {}));
  healStaleTabs();
});

/* ================= Kozmetik motoru ================= */

const COSMETIC_IDS = ['dizipal', 'yt', 'social', 'easylist', 'easyprivacy', 'annoyances_cookies',
  'annoyances_overlays', 'ublock_filters', 'tur'];
let cosmetics = null;      // yüklü kozmetik verisi (SW yaşam döngüsü boyunca)
const tabCss = new Map();  // tabId -> son uygulanan CSS (removeCSS için)
const cssCache = new Map(); // hostname -> derlenmiş CSS (yeniden derleme olmasın)

// Kozmetiklere rağmen tespit yemleri 1px görünür kalmalı (kozmotik CSS'ten SONRA gelir)
const BAIT_CSS_BG = [
  '.adsbox,.adsbygoogle,.ad-placeholder,.textads,.banner-ads,.banner_ads,.ad-banner,',
  '.ad-badge,.ad-frame,.ad-slot,.ad-container,.ad-wrapper,.ad-unit,.adunit,.sponsored-ad,',
  '.doubleclick,.pub_300x250,.pub_300x250m,.pub_728x90,.text-ad,.textAd,.textAds,',
  '.ads-area,.ad-area,.ad-zone,.adzone,.ads-zone,.adv,.advert,.adbox,.adBox,',
  '#adsbox,#ad-banner,#ad-slot,#ads,#ad,.ad,.ads,',
  '[id^="div-gpt-ad"],[id^="google_ads_iframe"],[id^="aswift"]',
  '{display:block !important;height:1px !important;overflow:hidden !important;',
  'visibility:visible !important;opacity:1 !important;margin:0 !important;padding:0 !important;}',
  ':is(.ad,.ads,#ad,#ads,.adv,.advert,.adbox,.adBox,.ads-area,.ad-area,.ad-zone,.adzone,',
  '.ads-zone,.ad-banner,.ad-slot,.ad-container,.ad-wrapper,.ad-unit,.adunit,.adsbox,',
  '.adsbygoogle,.textads,.banner-ads,.banner_ads,.ad-badge,.ad-frame,.text-ad,.textAd,',
  '.textAds,.sponsored-ad,.doubleclick,.pub_300x250,.pub_300x250m,.pub_728x90,',
  '[id^="div-gpt-ad"],[id^="google_ads_iframe"],[id^="aswift"]):has(video,canvas,object,embed)',
  '{height:auto !important;overflow:visible !important;}'
].join('');

async function loadCosmetics() {
  // SW her uyandığında 2.8MB'lık 9 dosyayı yeniden okumamak için oturum
  // önbelleği kullanılır (storage.session — SW ölene kadar saklanır)
  if (cosmetics) return cosmetics;
  try {
    const cached = await chrome.storage.session.get('aab_cosmetics');
    if (cached && cached.aab_cosmetics) {
      cosmetics = JSON.parse(cached.aab_cosmetics);
      return cosmetics;
    }
  } catch (e) {}
  const out = {};
  for (const id of COSMETIC_IDS) {
    try {
      const res = await fetch(chrome.runtime.getURL('lists/cosmetic/' + id + '.json'));
      out[id] = await res.json();
    } catch (e) {}
  }
  cosmetics = out;
  try { await chrome.storage.session.set({ aab_cosmetics: JSON.stringify(out) }); } catch (e) {}
  return cosmetics;
}

// uBOL sıralaması: önce string uzunluğu, sonra alfabetik (build'e birebir uyum)
function cmpHostname(a, b) {
  const d = a.length - b.length;
  if (d !== 0) return d;
  return a < b ? -1 : a > b ? 1 : 0;
}

function bsearch(arr, needle) {
  let lo = 0;
  let hi = arr.length - 1;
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
  const parts = hostname.split('.');
  const out = [];
  for (let i = 0; i < parts.length - 1; i++) out.push(parts.slice(i).join('.'));
  out.push('*');
  return out;
}

function entitiesOf(hostname) {
  const parts = hostname.split('.');
  const out = [];
  for (let i = 0; i < parts.length - 1; i++) {
    let hn = parts.slice(i).join('.');
    for (;;) {
      const pos = hn.lastIndexOf('.');
      if (pos === -1) break;
      hn = hn.slice(0, pos);
      out.push(hn + '.*');
    }
  }
  return out;
}

function validSel(s) {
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

function specificSelectorsFor(hostname, spec) {
  const hide = [];
  const exceptions = new Set();
  const addList = (listStr) => {
    let ids;
    try { ids = JSON.parse('[' + listStr + ']'); } catch (e) { return; }
    for (const id of ids) {
      if (id >= 0) hide.push(spec.selectors[id]);
      else exceptions.add(spec.selectors[~id]);
    }
  };
  const needles = suffixesOf(hostname);
  if (spec.hasEntities) needles.push(...entitiesOf(hostname));
  for (const needle of needles) {
    const i = bsearch(spec.hostnames, needle);
    if (i >= 0) addList(spec.selectorLists[spec.selectorListRefs[i]]);
  }
  for (let i = 0; i + 2 < spec.regexes.length; i += 3) {
    if (!hostname.includes(spec.regexes[i])) continue;
    try {
      if (!new RegExp(spec.regexes[i + 1]).test(hostname)) continue;
    } catch (e) { continue; }
    addList(spec.selectorLists[spec.regexes[i + 2]]);
  }
  return { hide, exceptions };
}

function buildCssFor(hostname) {
  // Aynı hostname için yeniden derleme yapma (service worker yaşadığı sürece)
  if (cssCache.has(hostname)) return cssCache.get(hostname);
  const parts = [];
  for (const id of COSMETIC_IDS) {
    const rs = cosmetics && cosmetics[id];
    if (!rs) continue;
    // hostRegex'i olan setler (ör. dizipal) yalnız eşleşen host'larda uygulanır
    if (rs.hostRegex && !(new RegExp(rs.hostRegex, 'i')).test(hostname)) continue;
    if (rs.generic) {
      const suppressed = (rs.genericExceptHosts || []).some((h) => hostname === h || hostname.endsWith('.' + h));
      if (!suppressed) parts.push(rs.generic);
    }
    if (rs.specific && rs.specific.hostnames.length) {
      const { hide, exceptions } = specificSelectorsFor(hostname, rs.specific);
      const cssSel = [];
      const cssProc = [];
      for (const s of hide) {
        if (exceptions.has(s)) continue;
        if (s.startsWith('{')) {
          try {
            const o = JSON.parse(s);
            const act = o.action || [];
            if (!o.cssable || !o.selector) continue;
            if (act[0] === 'style') cssProc.push(o.selector + '{' + act[1] + '}');
            else if (act[0] === 'remove') cssSel.push(o.selector);
          } catch (e) {}
        } else if (validSel(s)) {
          cssSel.push(s);
        }
      }
      for (let i = 0; i < cssSel.length; i += 150) {
        parts.push(cssSel.slice(i, i + 150).join(',') + '{display:none !important;}');
      }
      if (cssProc.length) parts.push(cssProc.join('\n'));
    }
  }
  parts.push(BAIT_CSS_BG);
  const css = parts.join('\n');
  // LRU benzeri sınırlı tut (bellek şişmesin)
  cssCache.set(hostname, css);
  if (cssCache.size > 10) cssCache.delete(cssCache.keys().next().value);
  return css;
}

async function applyCosmetics(tabId, hostname) {
  try {
    if (!hostname) return;
    if (!cosmetics) await loadCosmetics();
    const css = buildCssFor(hostname);
    if (tabCss.get(tabId) === css) return;
    const prev = tabCss.get(tabId);
    if (prev) {
      // removeCSS origin'i insertCSS origin'iyle aynı olmalı; aksi halde
      // kaldırma sessizce başarısız olur ve CSS katman katman birikir
      try { await chrome.scripting.removeCSS({ target: { tabId }, css: prev, origin: 'USER' }); } catch (e) {}
    }
    await chrome.scripting.insertCSS({ target: { tabId }, css, origin: 'USER' });
    tabCss.set(tabId, css);
  } catch (e) {}
}

function clearTabCss(tabId) {
  const prev = tabCss.get(tabId);
  if (prev) {
    try { chrome.scripting.removeCSS({ target: { tabId }, css: prev, origin: 'USER' }); } catch (e) {}
  }
  tabCss.delete(tabId);
}
