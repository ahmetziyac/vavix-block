/* Vavix Block — popup logic v2
   Logo medallion, per-tab counter, site switch, allowed-sites management.
   30 languages via chrome.i18n (fallbacks: the English strings in popup.html).
   Protocol: same as background/content (aab_state + aab:status). */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  let host = '';
  let tabId = null;

  /* ---------- i18n ---------- */
  // chrome.i18n yoksa (test kılıfı) HTML'deki varsayılan metin kalır
  function msg(key) {
    try {
      const m = chrome.i18n.getMessage(key);
      return m || '';
    } catch (e) { return ''; }
  }
  function applyI18n() {
    const map = {
      'removedLabel': 'removedThis',
      'allSitesLabel': 'allSites',
      'allSitesNoteLabel': 'allSitesNote',
      'reloadLabel': 'reload',
      'allowedLabel': 'allowedSites',
      'hintLine': 'hint',
      'nocsTitleLabel': 'nocsTitle',
      'nocsDescLabel': 'nocsDesc'
    };
    for (const [id, key] of Object.entries(map)) {
      const m = msg(key);
      if (m) $(id).textContent = m;
    }
    // RTL dilleri (arapça, farsça, ibranice): arayüzü sağdan sola çevir
    try {
      const ui = String(chrome.i18n.getUILanguage() || 'en').split('-')[0];
      if (ui === 'ar' || ui === 'fa' || ui === 'he') document.documentElement.dir = 'rtl';
    } catch (e) {}
  }

  function statusText(on) {
    const t = on ? msg('statusOn') : msg('statusOff');
    return t || (on ? 'Protection on' : 'Protection off');
  }

  try {
    $('ver').textContent = 'v' + chrome.runtime.getManifest().version;
  } catch (e) {}

  applyI18n();

  /* ---------- yardımcılar ---------- */
  function setSw(el, on) {
    el.classList.toggle('on', on);
    el.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  function save(mut, cb) {
    chrome.storage.local.get(['aab_state'], (r) => {
      const s = r.aab_state || {};
      mut(s);
      chrome.storage.local.set({ aab_state: s }, () => {
        if (typeof cb === 'function') cb(s);
      });
    });
  }

  function renderManaged(state) {
    const hosts = Object.keys(state).filter((k) => k !== '__global__' && state[k] === false);
    const sec = $('managedSec');
    if (!hosts.length) { sec.hidden = true; return; }
    sec.hidden = false;
    $('managedCount').textContent = String(hosts.length);
    const wrap = $('managedList');
    wrap.textContent = '';
    const reenableText = msg('reenable') || 'Re-enable';
    for (const h of hosts) {
      const row = document.createElement('div');
      row.className = 'mrow';
      const name = document.createElement('span');
      name.className = 'mname';
      name.textContent = h;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mre';
      btn.textContent = reenableText;
      btn.setAttribute('aria-label', h + ' — ' + reenableText);
      btn.addEventListener('click', () => { save((s) => { delete s[h]; }); });
      row.appendChild(name);
      row.appendChild(btn);
      wrap.appendChild(row);
    }
  }

  function paint(state) {
    const g = state.__global__ !== false;
    document.body.classList.toggle('on', g);
    setSw($('global'), g);
    $('statusWord').textContent = statusText(g);
    const siteOn = g && !!host && state[host] !== false;
    setSw($('site'), siteOn);
    $('siteRow').classList.toggle('row-off', !siteOn);
    renderManaged(state);
  }

  /* ---------- anahtar olayları ---------- */
  $('global').addEventListener('click', () => {
    const on = !$('global').classList.contains('on');
    save((s) => { s.__global__ = on; }, paint);
    document.body.classList.toggle('on', on);
    setSw($('global'), on);
    $('statusWord').textContent = statusText(on);
  });

  $('site').addEventListener('click', () => {
    if (!host) return;
    const on = !$('site').classList.contains('on');
    save((s) => { if (on) delete s[host]; else s[host] = false; }, paint);
    setSw($('site'), on);
    $('siteRow').classList.toggle('row-off', !on);
  });

  $('reload').addEventListener('click', () => {
    try {
      if (tabId != null && chrome.tabs && chrome.tabs.reload) chrome.tabs.reload(tabId);
    } catch (e) {}
    window.close();
  });

  /* ---------- durum sinkronizasyonu ---------- */
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.aab_state) paint(changes.aab_state.newValue || {});
  });

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab) {
      const nt = msg('noTab');
      if (nt) $('removedLabel').textContent = nt;
      $('countNum').textContent = '';
      return;
    }
    tabId = tab.id;
    chrome.tabs.sendMessage(tab.id, { type: 'aab:status' }, { frameId: 0 }, (res) => {
      if (chrome.runtime.lastError || !res) {
        document.body.classList.add('nocs');
        $('siteRow').classList.add('row-off');
        $('statusWord').textContent = msg('setupNeeded') || 'Setup required';
        return;
      }
      host = res.host || '';
      $('hostLabel').textContent = host || (msg('thisSite') || 'This site');
      $('countNum').textContent = String(res.removed || 0);
      document.body.classList.toggle('nocs', false);
      chrome.storage.local.get(['aab_state'], (r) => paint(r.aab_state || {}));
    });
  });
})();
