/* Vavix Block — MAIN world (runs in the page's own context)
   What it does:
   - Serves fake successful responses for fetch()/XMLHttpRequest calls going to
     ad/detection URLs (detection "succeeds" even under a DNS-based blocker).
   - Locks common detection globals (canRunAds etc.) to "ads allowed" values.
   - Blocks ad windows/pop-unders opened via window.open, plus programmatic
     clicks on ad anchors (a.click()).

   Bot-detection compatibility: EVERY patch is wrapped in a Proxy — `fetch.name`,
   `fetch.toString()` ("function fetch() { [native code] }") and Function.prototype
   checks stay intact, so Cloudflare/DataDome/PerimeterX-style integrity checks
   don't flag the user as a bot. Nothing is written onto instances
   (WeakMap is used), global flags are Symbol-keyed. */
(() => {
  'use strict';
  const AAB_FLAG = Symbol('aabMain');
  try {
    if (window[AAB_FLAG]) return;
    window[AAB_FLAG] = true;
  } catch (e) {}

  // Tam alan adları — yalnızca host son eki olarak eşleşir (ör. "media.net"
  // "media.netflix.com" ile eşleşMEZ). Bu, film/video CDN'lerinin yanlışlıkla
  // engellenmesini önler.
  const AD_HOSTS = [
    'googlesyndication.com', 'doubleclick.net', 'googletagservices.com', '2mdn.net',
    'adservice.google.com', 'pubmatic.com', 'criteo.com', 'criteo.net', 'rubiconproject.com',
    'openx.net', 'adnxs.com', 'taboola.com', 'outbrain.com', 'amazon-adsystem.com', 'media.net',
    'teads.tv', 'smartadserver.com', 'adform.net', 'yieldmo.com', 'sharethrough.com',
    '33across.com', '3lift.com', 'casalemedia.com', 'indexww.com', 'contextweb.com',
    'bidswitch.net', 'gumgum.com', 'sovrn.com', 'lijit.com', 'triplelift.com', 'yieldlab.net',
    'adscale.de', 'adition.com', 'popads.net', 'popcash.net', 'propellerads.com',
    'propelleradsystem.com', 'propu.sh', 'monetag.com', 'admaven.com', 'ad-delivery.net',
    'hilltopads.net', 'hilltopads.com', 'clickadu.com', 'onclickads.com', 'exoclick.com',
    'exosrv.com', 'juicyads.com', 'mgid.com', 'revcontent.com', 'adskeeper.co.uk',
    'adskeeper.com', 'coinzilla.com', 'a-ads.com', 'adfox.ru', 'adriver.ru', 'zedo.com',
    'adsafeprotected.com', 'doubleverify.com', 'moatads.com', 'adsco.re', 'serving-sys.com',
    'adbutler.com', 'adzerk.net', 'admatic.com.tr', 'reklamstore.com', 'bannerflow.com',
    'brightcom.com'
  ];
  // Yol kalıpları — yalnızca pathname üzerinde aranır (sorgu parametreleri değil)
  const AD_PATHS = [
    '/ads.js', '/ad.js', '/ads2.js', '/ads.min.js', '/advertisement.js', '/adbanner',
    '/banner.js', '/banner-ads', '/adframe', '/adserver', '/showads', '/popunder',
    '/adplayer', '/adspace', '/pagead/', '/adsbygoogle', '/fuckadblock', '/blockadblock',
    '/detectadblock', '/adblockdetect', '/adblock-detector', '/ads-detector', '/ad-detector',
    '/adblocktest', '/prebid', '/gpt.js', '/gpt.min.js', '/reklam', '/ads.php', '/ad.php'
  ];

  function isAdUrl(u) {
    if (typeof u !== 'string' || u.length === 0) return false;
    let host = '';
    let path = '';
    try {
      const parsed = new URL(u, location.href);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      host = parsed.hostname.toLowerCase();
      path = parsed.pathname.toLowerCase();
    } catch (e) {
      return false;
    }
    for (let i = 0; i < AD_HOSTS.length; i++) {
      const d = AD_HOSTS[i];
      if (host === d || host.endsWith('.' + d)) return true;
    }
    for (let i = 0; i < AD_PATHS.length; i++) {
      if (path.includes(AD_PATHS[i])) return true;
    }
    return false;
  }

  const FAKE_JS = '/*AAB*/window.canRunAds=true;window.adblockDetected=false;';

  // window.open bloğu DAR kalıptır: bilinen reklam kısaltıcıları + pop ağları +
  // bahis/casino. "?ref=", "aff.", "/out/" gibi geniş kalıplar KASTEN yoktur —
  // temiz sitelerin meşru pencerelerini (OAuth, paylaş, ödeme) sahteleştirmemek için.
  const ADISH_OPEN_RX = /short\.gy|cutt\.ly|bit\.ly|tinyurl|shrtco|rebrand\.ly|adf\.ly|adfoc|linkvertise|ouo\.io|exe\.io|shrinkme|clk\.sh|shorte\.st|shorturl|bahis|casino|poker|\bslots?\b|adclick|adservice|pagead|popads|popcash|popunder|propellerads|monetag|admaven|hilltopads|clickadu|exoclick|adskeeper|onclickads/i;

  let enabled = true;
  let installed = false;
  let origFetch = null;
  let origOpen = null;
  let origSend = null;
  let origWindowOpen = null;
  let origAnchorClick = null;
  const xhrUrlMap = new WeakMap();

  function fakeWindow() {
    return {
      closed: true,
      close() {},
      focus() {},
      blur() {},
      print() {},
      postMessage() {},
      location: { href: '', assign() {}, replace() {} },
      document: { write() {}, writeln() {}, close() {} },
      opener: null
    };
  }

  function install() {
    if (installed) return;
    installed = true;

    // Tespit global değişkenleri — site okurken hep "reklamlar serbest" görür
    const lock = (name, value) => {
      try {
        Object.defineProperty(window, name, {
          get() { return value; },
          set() {},
          configurable: true
        });
      } catch (e) {}
    };
    lock('canRunAds', true);
    lock('adblockDetected', false);
    lock('adBlockDetected', false);
    lock('adsblocked', false);
    lock('isAdBlockActive', false);
    lock('canShowAds', true);

    try {
      if (!window.adsbygoogle) window.adsbygoogle = [];
      window.adsbygoogle.loaded = true;
    } catch (e) {}

    // window.open — Proxy sarmalama (native kimlik korunur)
    try {
      if (typeof window.open === 'function' && !origWindowOpen) {
        origWindowOpen = window.open;
        window.open = new Proxy(origWindowOpen, {
          apply(target, thisArg, args) {
            try {
              const u = String(args[0] || '');
              if (enabled && u && ADISH_OPEN_RX.test(u)) return fakeWindow();
            } catch (e) {}
            return Reflect.apply(target, thisArg, args);
          }
        });
      }
    } catch (e) {}

    // Reklam linklerinin PROGRAMATİK tıklamaları (a.click() / dispatchEvent):
    // siteler görünmez anchor yaratıp JS ile tıklayarak yeni sekmede reklam açar.
    // Native .click() Proxy ile sarılır; reklam deseni taşıyan href sessizce düşer.
    try {
      const proto = HTMLAnchorElement.prototype;
      if (proto.click && !origAnchorClick) {
        origAnchorClick = proto.click;
        proto.click = new Proxy(origAnchorClick, {
          apply(target, thisArg, args) {
            try {
              const href = String(thisArg.href || '');
              if (enabled && href && ADISH_OPEN_RX.test(href)) return undefined;
            } catch (e) {}
            return Reflect.apply(target, thisArg, args);
          }
        });
      }
    } catch (e) {}

    // fetch — Proxy sarmalama
    try {
      if (typeof window.fetch === 'function' && !origFetch) {
        origFetch = window.fetch;
        window.fetch = new Proxy(origFetch, {
          apply(target, thisArg, args) {
            let url = '';
            try {
              const input = args[0];
              if (typeof input === 'string') url = input;
              else if (input && typeof input.url === 'string') url = input.url;
            } catch (e) {}
            if (enabled && isAdUrl(url)) {
              const js = /\.js(\?|#|$)/.test(url);
              return Promise.resolve(new Response(js ? FAKE_JS : '', {
                status: 200,
                statusText: 'OK',
                headers: { 'Content-Type': js ? 'text/javascript' : 'text/plain' }
              }));
            }
            return Reflect.apply(target, thisArg, args);
          }
        });
      }
    } catch (e) {}

    // XMLHttpRequest — prototype metodları Proxy ile sarmala; URL'leri instance
    // üstüne yazmak yerine WeakMap'te tut (parmak izi vektörü kapatılır)
    try {
      if (!origOpen) {
        origOpen = XMLHttpRequest.prototype.open;
        origSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = new Proxy(origOpen, {
          apply(target, thisArg, args) {
            try { xhrUrlMap.set(thisArg, String(args[1] || '')); } catch (e) {}
            return Reflect.apply(target, thisArg, args);
          }
        });
        XMLHttpRequest.prototype.send = new Proxy(origSend, {
          apply(target, thisArg, args) {
            const url = xhrUrlMap.get(thisArg) || '';
            if (enabled && isAdUrl(url)) {
              const xhr = thisArg;
              const js = /\.js(\?|#|$)/.test(url);
              const text = js ? FAKE_JS : '';
              const defs = [
                ['readyState', { value: 4, configurable: true }],
                ['status', { value: 200, configurable: true }],
                ['statusText', { value: 'OK', configurable: true }],
                ['responseText', { value: text, configurable: true }],
                ['responseURL', { value: url, configurable: true }],
                ['response', {
                  get() {
                    const rt = xhr.responseType;
                    if (rt === 'json') return {};
                    if (rt === 'arraybuffer') return new ArrayBuffer(0);
                    if (rt === 'blob') return new Blob([text]);
                    return text;
                  },
                  configurable: true
                }]
              ];
              for (const [k, d] of defs) {
                try { Object.defineProperty(xhr, k, d); } catch (e) {}
              }
              setTimeout(() => {
                try {
                  if (typeof xhr.onreadystatechange === 'function') {
                    xhr.onreadystatechange(new Event('readystatechange'));
                  }
                  xhr.dispatchEvent(new Event('readystatechange'));
                  const load = new ProgressEvent('load');
                  if (typeof xhr.onload === 'function') xhr.onload(load);
                  xhr.dispatchEvent(load);
                  const end = new ProgressEvent('loadend');
                  if (typeof xhr.onloadend === 'function') xhr.onloadend(end);
                  xhr.dispatchEvent(end);
                } catch (e) {}
              }, 0);
              return;
            }
            return Reflect.apply(target, thisArg, args);
          }
        });
      }
    } catch (e) {}
  }

  function uninstall() {
    if (!installed) return;
    installed = false;
    try { if (origFetch) window.fetch = origFetch; } catch (e) {}
    try { if (origWindowOpen) window.open = origWindowOpen; } catch (e) {}
    try {
      if (origAnchorClick) HTMLAnchorElement.prototype.click = origAnchorClick;
      if (origOpen) XMLHttpRequest.prototype.open = origOpen;
      if (origSend) XMLHttpRequest.prototype.send = origSend;
    } catch (e) {}
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window) return;
    const d = ev.data;
    if (!d || d.__aab !== true || d.type !== 'config') return;
    enabled = d.enabled !== false;
    if (enabled) install();
    else uninstall();
  });

  // YouTube scriptlet'leri — JSON.parse Proxy ile sarılır (native kimlik korunur)
  const YT_RX = /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/i;

  function pruneYtData(data) {
    if (!data || typeof data !== 'object') return;
    try {
      for (const k of ['adPlacements', 'adSlots', 'playerAds']) {
        if (k in data) delete data[k];
      }
    } catch (e) {}
  }
  function pruneYtDeep(data) {
    try {
      pruneYtData(data);
      if (data && typeof data === 'object') {
        if (data.response) pruneYtData(data.response);
        if (data.playerResponse) pruneYtData(data.playerResponse);
        if (data.playerOverlays) pruneYtData(data.playerOverlays);
      }
    } catch (e) {}
  }
  function installYouTube() {
    let isYT = false;
    try { isYT = YT_RX.test(location.hostname); } catch (e) {}
    if (!isYT) return;
    // ytInitialPlayerResponse ataması yakalanır ve budanır
    try {
      let ytIPR;
      Object.defineProperty(window, 'ytInitialPlayerResponse', {
        get() { return ytIPR; },
        set(v) {
          ytIPR = v;
          if (enabled) { try { pruneYtDeep(v); } catch (e) {} }
        },
        configurable: true
      });
    } catch (e) {}
    // SPA gezinmelerinde fetch edilen player verileri için JSON.parse Proxy'si.
    // pruneYtDeep yüzeyseldir (birkaç property kontrolü) ve ucuzdur; her parse'ta
    // çalışır ama nesne player değilse anında döner. Kapı (indexOf) büyük metinlerde
    // daha pahalı olduğu için kullanılmaz — ölçümle doğrulandı.
    try {
      const origParse = JSON.parse;
      JSON.parse = new Proxy(origParse, {
        apply(target, thisArg, args) {
          const data = Reflect.apply(target, thisArg, args);
          if (enabled && data && typeof data === 'object' &&
              ('playerResponse' in data || 'adPlacements' in data || 'response' in data || 'adSlots' in data)) {
            try { pruneYtDeep(data); } catch (e) {}
          }
          return data;
        }
      });
    } catch (e) {}
  }
  installYouTube();

  // ISOLATED betik yapılandırma gönderemezse: varsayılan olarak etkinleştir
  setTimeout(() => {
    if (enabled && !installed) install();
  }, 200);
})();
