/* Vavix Block — ISOLATED world content script
   What it does:
   - Removes "AdBlock Detected" warning overlays from the DOM, clears the
     empty backdrops behind them and re-enables page scrolling.
   - Keeps detection bait elements visible (1px) so "the bait was hidden"
     checks are fooled.
   - Re-removes popups added later via a MutationObserver. */
(() => {
  'use strict';
  const AAB_FLAG = Symbol('aabContent');
  try {
    if (window[AAB_FLAG]) return;
    window[AAB_FLAG] = true;
  } catch (e) {}

  const HOST = location.hostname || '';
  let removedCount = 0;
  let enabled = false;
  let observer = null;
  let styleEl = null;
  let scanTimer = null;
  let scanQueued = false;
  let blankChecked = false;

  /* ---------- Ayar (popup anahtarları) ---------- */
  function applyState(state) {
    const on = state.__global__ !== false && state[HOST] !== false;
    try {
      window.postMessage({ __aab: true, type: 'config', enabled: on }, '*');
    } catch (e) {}
    if (on && !enabled) start();
    else if (!on && enabled) stop();
  }

  /* ---------- Yem (bait) element CSS'i ---------- */
  const BAIT_CSS = [
    '.adsbox,.adsbygoogle,.ad-placeholder,.textads,.banner-ads,.banner_ads,.ad-banner,',
    '.ad-badge,.ad-frame,.ad-slot,.ad-container,.ad-wrapper,.ad-unit,.adunit,.sponsored-ad,',
    '.doubleclick,.pub_300x250,.pub_300x250m,.pub_728x90,.text-ad,.textAd,.textAds,',
    '.ads-area,.ad-area,.ad-zone,.adzone,.ads-zone,.adv,.advert,.adbox,.adBox,',
    '#adsbox,#ad-banner,#ad-slot,#ads,#ad,.ad,.ads,',
    '[id^="div-gpt-ad"],[id^="google_ads_iframe"],[id^="aswift"] {',
    '  display: block !important;',
    '  height: 1px !important;',
    '  overflow: hidden !important;',
    '  visibility: visible !important;',
    '  opacity: 1 !important;',
    '  margin: 0 !important;',
    '  padding: 0 !important;',
    '}',
    '',
    '/* Medya oynatıcı barındıran kapsayıcılar yem sanılıp küçültülmesin */',
    ':is(.ad,.ads,#ad,#ads,.adv,.advert,.adbox,.adBox,.ads-area,.ad-area,.ad-zone,.adzone,',
    '.ads-zone,.ad-banner,.ad-slot,.ad-container,.ad-wrapper,.ad-unit,.adunit,.adsbox,',
    '.adsbygoogle,.textads,.banner-ads,.banner_ads,.ad-badge,.ad-frame,.text-ad,.textAd,',
    '.textAds,.sponsored-ad,.doubleclick,.pub_300x250,.pub_300x250m,.pub_728x90,',
    '[id^="div-gpt-ad"],[id^="google_ads_iframe"],[id^="aswift"]):has(video,canvas,object,embed) {',
    '  height: auto !important;',
    '  overflow: visible !important;',
    '}',
    '',
    '/* Çerez banner kütüphanelerinin özel kökleri (CMP-specific) */',
    '#CybotCookiebotDialog,#CybotCookiebotDialogBodyUnderlay,#onetrust-consent-sdk,',
    '#onetrust-banner-sdk,#onetrust-pc-sdk,.onetrust-banner-sdk,.onetrust-pc-sdk,',
    '#usercentrics-root,#borlabs-cookie,#BorlabsCookieBox,#cmplz-cookiebanner-container,',
    '.cmplz-cookiebanner,#cookie-law-info-bar,.cky-consent,.cky-overlay,',
    '.cky-consent-container,#moove_gdpr_cookie_info_bar,.osano-cm-window,',
    '#tarteaucitronRoot,.klaro,#qc-cmp2-container,#qc-cmp2-ui,',
    '[id^="sp_message_container"],#truste-consent-track,#cmpbox,',
    '.iubenda-cs-banner,#iubenda-cs-banner,#cookieinfo,.cookies-eu-banner,',
    '.cc-window,.cc-banner,',
    '#cookie-consent,#cookieConsent,#cookie-banner,#cookieBanner,#cookie-notice,',
    '#cookieNotice,#cookie-popup,#cookiePopup,#cookie-bar,#cookieBar,#cookies-banner,',
    '#cookie-alert,#cookie-box,.cookie-consent,.cookie-banner,.cookie-notice,',
    '.cookie-popup,.cookie-bar,.cookie-alert,.cookie-warning{display:none !important;}',
    '',
    '/* rel="sponsored" görselli linkler = reklam bannerları (evrensel işaretleme)',
    '   NOT: sarmalayıcı div gizleme (div:has(> a...)) KASTEN yoktur — kabın',
    '   uygulama kökü olduğu durumlarda tüm sayfayı gizler (siyah ekran).',
    '   Sarmalayıcıyı akıllı tırmanmayla removeDirectAds halleder. */',
    'a[rel~="sponsored"]:has(img){display:none !important;}',
    '',
    '/* Pageskin duvarı: siteler body class\'ına obfüke edip TAM SAYFA reklam',
    '   background\'u basar (dizipal tarzı). Sayfada ad anchor\'ı varken body',
    '   background-image\'ı temizlenir; temiz sitede dokunulmaz. */',
    'body:has(a[rel~="sponsored"]),body:has(a[href*="short.gy"]),',
    'body:has(a[href*="cutt.ly"]),body:has(a[href*="bit.ly"]),',
    'body:has(a[onclick*="short.gy"]),html:has(body a[rel~="sponsored"])',
    '{background-image:none !important;}'
  ].join('\n');

  function injectBaitCss() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.setAttribute('data-aab-shield', 'bait');
    styleEl.textContent = BAIT_CSS;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  /* ---------- Tespit metinleri (TR + EN + yaygın diller) ---------- */
  const PHRASES = [
    // EN
    'adblock detected', 'ad-block detected', 'adblocker detected', 'ad blocker detected',
    'ad-blocker detected', 'we detected adblock', 'adblock was detected', 'ads are blocked',
    "you're using an adblocker", 'you are using an adblocker', 'using an ad blocker',
    'using an adblock', 'using an ad-blocker', 'it looks like you\'re using an adblocker',
    'seems like you are using an adblocker', 'disable your adblock', 'disable your ad blocker',
    'disable your ad-blocker', 'disable your adblocker', 'disable adblock', 'deactivate your adblock',
    'please disable your ad', 'turn off your adblock', 'turn off your ad block',
    'turn off your ad-blocker', 'turn off your adblocker', 'switch off your adblock',
    'please disable it and refresh', 'dns-based ad blocker', 'dns based adblock',
    'dns blocking', 'disable to continue',
    'not allowed on youtube',
    'allow us to show ads', 'allow ads to be shown', 'please allow ads', 'whitelist us',
    'white-list us', 'add us to your whitelist', 'add our site to your whitelist', 'unblock ads',
    'pause your adblock', 'pause adblock', 'exclude us from your adblock',
    'support us by disabling', 'disable your ad blocking', 'adblock is enabled',
    'adblocker is enabled', 'adblock is active', 'adblocker active', 'you have an adblocker',
    'you have adblock enabled', 'ads blocked', 'blocker detected',
    // TR
    'reklam engelleyici', 'reklam engelleme', 'reklam engelleyicinizi', 'reklam engelleyicini',
    'reklam engelleyici tespit', 'engelleyici tespit edildi', 'reklam engelleme yazılım',
    'reklam filtreleyici', 'beyaz listeye ekleyin', 'reklamları beyaz liste', 'lütfen reklam engelleyicinizi',
    'reklam göstermek için', 'adblock kapat', 'reklam engelleyici algılandı', 'reklamlar engelleniyor',
    // DE / ES / FR / PT / IT / RU / AR
    'werbeblocker', 'adblocker erkannt', 'deaktivieren sie ihren adblocker', 'deaktiviere deinen adblocker',
    'bloqueador de anuncios', 'desactiva tu bloqueador', 'detectamos tu bloqueador',
    'bloqueur de publicité', 'bloqueur de pub', 'désactivez votre bloqueur', 'détecté un bloqueur',
    'bloqueador de anúncios', 'desative o bloqueador', 'detectamos um bloqueador',
    'disattiva adblock', 'rilevato un adblocker', 'blocco pubblicit',
    'блокировщик рекламы', 'обнаружен блокировщик', 'отключите блокировщик',
    'مانع الإعلانات'
  ];

  function norm(s) {
    return s.toLowerCase().replace(/[’‘‛`´ʼ]/g, "'").replace(/[\u200b-\u200f\ufeff]/g, '');
  }

  // İfade eşleştirme: tek birleşik regex (87 includes yerine tek test —
  // metin düğümü başına maliyeti ~10-20 kat düşürür)
  let PHRASE_RX = null;
  function phraseRx() {
    if (PHRASE_RX) return PHRASE_RX;
    const esc = PHRASES.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    PHRASE_RX = new RegExp(esc.join('|'), 'i');
    return PHRASE_RX;
  }

  function matchText(t) {
    if (!t || t.length > 1200) return false;
    return phraseRx().test(norm(t));
  }

  /* ---------- Tarama / temizleme ---------- */
  function overlayish(el) {
    try {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.position === 'absolute') return true;
      const z = parseInt(cs.zIndex, 10);
      if (!isNaN(z) && z >= 100) return true;
    } catch (e) {}
    const idc = norm(((el.id || '') + ' ' + (el.className && el.className.baseVal !== undefined
      ? el.className.baseVal : el.className || '')));
    return /modal|overlay|popup|dialog|notice|banner|warning|detect|adblock|screen|blocker/.test(idc);
  }

  // Bu etiketler "uyarı kutusu" olarak silinmeye uygun değil (yanlış pozitif koruması)
  const BAD_FINAL = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'A', 'LI', 'TD', 'TH',
    'STRONG', 'EM', 'B', 'I', 'TITLE', 'LABEL', 'BUTTON', 'OPTION', 'TEXTAREA', 'INPUT']);

  // Film oynatıcısı gibi gerçek medya barındıran kapsayıcılar ASLA silinmez/küçülmez.
  // Oynatıcılar çoğunlukla iframe/video olduğu için özellikle kontrol edilir.
  function hasBigMedia(el) {
    if (!el || !el.querySelectorAll) return false;
    const media = el.querySelectorAll('video,canvas,object,embed,audio,main,article,form,iframe');
    for (const m of media) {
      if (m.tagName !== 'IFRAME') return true;
      try {
        const r = m.getBoundingClientRect();
        if (r.width >= 200 && r.height >= 150) return true;
      } catch (e) {
        return true;
      }
    }
    return false;
  }

  // Silmek yerine GİZLE: React/Vue gibi framework'ler yönettiği node dışarıdan
  // silinirse çöker ("ChatGPT hit a snag" tam buydu). display:none çökme yaratmaz.
  function hideNode(el) {
    try {
      el.style.setProperty('display', 'none', 'important');
      el.setAttribute('data-aab-hidden', '1');
    } catch (e) {}
  }

  function scanOnce() {
    if (!enabled || !document.body) return;
    let removed = 0;
    let foundPopup = false;

    // Tek geçiş metin taraması: element başına textContent serileştirmesi
    // yerine yalnız metin düğümleri taranır (dev DOM'larda çok daha ucuz).
    const candidates = [];
    try {
      const rx = phraseRx();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const t = node.textContent;
          if (!t || t.length > 1200) return NodeFilter.FILTER_REJECT;
          if (!rx.test(norm(t))) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      const seen = new Set();
      let node;
      while ((node = walker.nextNode())) {
        const el = node.parentElement;
        if (!el || seen.has(el)) continue;
        seen.add(el);
        candidates.push(el);
        if (candidates.length >= 600) break; // eşleşme bütçesi
      }
    } catch (e) { return; }

    for (const el of candidates) {
      if (!el.isConnected) continue;
      if (inFullscreenTree(el)) continue; // tam ekran oynatıcıya dokunma
      if (el.hasAttribute('data-aab-hidden')) continue; // zaten gizli
      // Uyarı kutuları küçüktür — çocuk sayısı yüksekse atla (eski semantik)
      if (el.childElementCount > 30) continue;

      // Eşleşenin en dış (hâlâ eşleşen) atasına çık; ama oyuncu barındıran
      // kapsayıcıya tırmanma — onu gizlemek filmi bozar.
      let top = el;
      let p = el.parentElement;
      while (p && p !== document.body && p !== document.documentElement && p.isConnected) {
        if (hasBigMedia(p) || !matchText(p.textContent)) break;
        top = p;
        p = p.parentElement;
      }
      if (!top || !top.isConnected) continue;
      if (BAD_FINAL.has(top.tagName)) continue; // manşet/başlık yanlış pozitif koruması
      if (top === document.body || top === document.documentElement) continue;
      // Gerçek içerik barındıran kapsayıcılara dokunma
      if (hasBigMedia(top)) continue;
      // YALNIZ overlay/benzeri öğeler: statik metinlere (sohbet mesajları,
      // makaleler...) dokunmak ChatGPT gibi React uygulamalarını çökertir
      if (!overlayish(top)) continue;

      hideNode(top);
      removed++;
      foundPopup = true;
    }

    if (foundPopup) {
      sweepBackdrops();
      restorePage();
      removedCount += removed;
      try { chrome.runtime.sendMessage({ type: 'aab:count', n: removed }); } catch (e) {}
    } else if (removed > 0) {
      removedCount += removed;
    }
  }

  // Tam ekran yardımcıları: tam ekran sırasında DOM'a dokunmak video
  // oynatıcısını öldürür (fullscreen element fixed + tam ekran + boş metinli
  // görünür → sweepBackdrops onu "boş backdrop" sanıp gizliyordu → siyah ekran)
  function isFullscreen() {
    try { return !!(document.fullscreenElement || document.webkitFullscreenElement); } catch (e) { return false; }
  }
  function inFullscreenTree(el) {
    try {
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fs) return false;
      return fs === el || fs.contains(el) || el.contains(fs);
    } catch (e) { return false; }
  }

  // Boş, ekranı kaplayan fixed/absolute backdrop'ları kaldır (yalnız pop-up silindikten sonra)
  function sweepBackdrops() {
    if (isFullscreen()) return; // tam ekran modunda asla dokunma
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const els = document.querySelectorAll('div,section,iframe,aside');
    for (const el of els) {
      if (!el.isConnected) continue;
      if (inFullscreenTree(el)) continue;
      let cs;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
      const r = el.getBoundingClientRect();
      if (r.width < vw * 0.55 || r.height < vh * 0.55) continue;
      if ((el.textContent || '').trim().length > 40) continue;
      if (el.querySelector('video,canvas,input,button,a,form,iframe,object,embed,audio,main,article')) continue;
      if (el.hasAttribute('data-aab-hidden')) continue;
      // Sitenin sonradan dolduracağı içerik alanları (hero/billboard/oynatıcı):
      // erken yüklenmeden boş görünürler — gizlenirlerse ses çalıp görüntü
      // kaybolur (siyah ekran). Bunlara hiç dokunma.
      const hint = (el.id || '') + ' ' + (el.className && el.className.baseVal !== undefined ? el.className.baseVal : (el.className || ''));
      if (/hero|billboard|trailer|player|jwplayer|video-?player|player-?wrap|video-?container/i.test(hint)) continue;
      hideNode(el);
      // Güvenlik ağı: 4 sn sonra hâlâ boş değilse (site içerik koyduysa) gizlemeyi geri al
      setTimeout(() => {
        try {
          if (!el.isConnected || !el.hasAttribute('data-aab-hidden')) return;
          const filled = el.querySelector('video,canvas,iframe,object,embed,audio,img') ||
            (el.textContent || '').trim().length > 40;
          if (filled) {
            el.removeAttribute('data-aab-hidden');
            el.style.removeProperty('display');
            if (el.style.length === 0) el.removeAttribute('style');
          }
        } catch (e) {}
      }, 4000);
    }
  }

  /* ---------- Tam ekran video koruması ----------
     Tam ekran aktifken fullscreen elementin içinde bir video OYNIYORSA
     (currentTime ilerliyor = ses duyuluyor) ama GÖRÜNMÜYORSA, eklentinin
     (veya yanlışlıkla bizim dokunduğumuz) gizlemelerini geri açar.
     Hangi katman gizlerse gizlesin sayfa kendini onarır. */
  function fullscreenVideoGuard() {
    try {
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fs || !fs.querySelectorAll) return;
      for (const v of fs.querySelectorAll('video')) {
        let playing = false;
        try { playing = !v.paused && !v.ended && v.currentTime > 0; } catch (e) {}
        if (!playing) continue;
        const s = getComputedStyle(v);
        const r = v.getBoundingClientRect();
        const visible = s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity !== 0 &&
          r.width >= window.innerWidth * 0.3 && r.height >= window.innerHeight * 0.3;
        if (visible) continue;
        // video oynuyor ama görünmüyor → ata zincirindeki gizlemeleri kaldır
        let n = v;
        while (n && n !== document.documentElement) {
          let st;
          try { st = getComputedStyle(n); } catch (e) { break; }
          if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity === 0) {
            n.removeAttribute('data-aab-hidden');
            n.style.removeProperty('display');
            n.style.removeProperty('visibility');
            n.style.removeProperty('opacity');
            let st2;
            try { st2 = getComputedStyle(n); } catch (e) { st2 = null; }
            if (st2 && st2.display === 'none') {
              try { n.style.setProperty('display', 'block', 'important'); } catch (e) {}
            }
          }
          n = n.parentElement;
        }
      }
    } catch (e) {}
  }

  document.addEventListener('fullscreenchange', () => { setTimeout(fullscreenVideoGuard, 400); setTimeout(fullscreenVideoGuard, 1500); });
  document.addEventListener('webkitfullscreenchange', () => { setTimeout(fullscreenVideoGuard, 400); setTimeout(fullscreenVideoGuard, 1500); });

  /* ---------- Çerez banner'ları (CMP) ---------- */
  // Yalnız sabit/konumlanmış ve yeterince büyük overlay'ler hedeflenir; sayfa
  // içindeki statik "çerez politikası" metinleri asla gizlenmez.
  const CMP_RX = /(cookie|consent|gdpr|ccpa|kvkk|çerez|cerez|onetrust|usercentrics|borlabs|complianz|cmplz|cookieyes|cky-|tarteaucitron|iubenda|truste|trustarc|osano|didomi|axeptio|klaro|termly|quantcast|cookiebot|cookiescript|sp_message|sourcepoint|appconsent|sirdata|privacy-?(center|policy|banner|notice|popup|wall)|cmp[-_])/i;

  function cmpSweep() {
    if (!enabled || !document.body) return;
    if (isFullscreen()) return; // tam ekranda dokunma
    let acted = false;
    const els = document.querySelectorAll('div,section,aside,dialog,iframe,form,footer,header');
    for (const el of els) {
      if (!el.isConnected) continue;
      const cls = el.className && el.className.baseVal !== undefined ? el.className.baseVal : (el.className || '');
      const idc = (el.id || '') + ' ' + cls;
      if (!CMP_RX.test(idc)) continue;
      if (el.querySelector('video,canvas')) continue;
      if (el.childElementCount > 40) continue; // dev kapsayıcıları atla (performans)
      if (el.hasAttribute('data-aab-hidden')) continue;
      let cs;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      // Kendisi YA DA bir üst sabit/konumlanmış katman (banner'lar bazen sabit
      // bir kapsayıcı içinde statik durur)
      let overlayLike = false;
      for (let n = el, i = 0; n && i < 5; i++, n = n.parentElement) {
        let cs2;
        try { cs2 = getComputedStyle(n); } catch (e) { break; }
        if (cs2.position === 'fixed' || cs2.position === 'absolute') { overlayLike = true; break; }
      }
      if (!overlayLike) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 120 || r.height < 40) continue; // küçük buton/ikonlara dokunma

      el.style.setProperty('display', 'none', 'important');
      el.setAttribute('data-aab-hidden', '1');
      acted = true;
    }
    if (acted) {
      sweepBackdrops();
      restorePage(); // CMP'lerin sayfa kaydırmasını kilitlemesini geri al
      removedCount += 1;
      try { chrome.runtime.sendMessage({ type: 'aab:count', n: 1 }); } catch (e) {}
    }
  }

  // Sayfayı geri aç: overflow/display/visibility kilitlerini kaldır
  function restorePage() {
    try {
      const hs = document.documentElement;
      const bs = document.body;
      for (const node of [hs, bs]) {
        if (!node) continue;
        node.style.removeProperty('overflow');
        node.style.removeProperty('visibility');
        if (node === bs) {
          node.style.removeProperty('display');
          node.style.removeProperty('position');
          if (node.style.length === 0) node.removeAttribute('style');
          node.classList.remove('modal-open', 'overflow-hidden', 'no-scroll', 'adblock-active',
            'ads-blocked', 'adblock', 'block-scroll');
        }
      }
      if (bs && getComputedStyle(bs).position === 'fixed') {
        bs.style.setProperty('position', 'static', 'important');
      }
      if (bs && getComputedStyle(bs).display === 'none') {
        bs.style.setProperty('display', 'block', 'important');
      }
      if (getComputedStyle(hs).overflow === 'hidden') hs.style.overflow = '';
      if (bs && getComputedStyle(bs).overflow === 'hidden') bs.style.overflow = '';
    } catch (e) {}
  }

  /* ---------- Direkt banner reklamları (1. taraf) ---------- */
  // Filtre listeleri sitenin KENDİ alan adından gömülen banner'lara dokunamaz
  // (ör. bahis siteleri banner'ları). Bunlar genelde <a href="kısaltıcı/bahis">
  // <img banner.png> kalıbındadır; puanlama ile tespit edilip silinir.
  const SHORTENER_RX = /short\.gy|cutt\.ly|bit\.ly|tinyurl|shrtco|t\.ly|rebrand\.ly|is\.gd|goo\.gl|ow\.ly|shorturl|exe\.io|exey\.io|shrinkme|clk\.sh|clks\.pro|adf\.ly|adfoc|linkvertise|ouo\.io|fc-lc|shorte\.st/i;
  const GAMBLE_RX = /bahis|casino|poker|\bslot|bonus|promosyon|kayit|uyelik|giris|deneme-?bonus|kupon|cupon/i;
  const GOOUT_RX = /\/go\/|\/out\/|\/redirect|goto=|adclick|adservice|\/aff|[?&]ref=|aff\./i;
  const ADISH_IMG_RX = /banner|reklam|advert|\/ads?[._\-/]|promo|sponsor|300x|728x|970x|160x6|336x|468x/i;
  const CANON_AD = [[728, 90], [468, 60], [300, 250], [336, 280], [250, 250], [300, 600],
    [160, 600], [970, 250], [970, 90], [320, 50], [120, 600], [234, 60], [125, 125],
    [200, 200], [300, 100], [320, 100], [250, 360]];

  function bannerLike(w, h) {
    if (w < 100 || h < 30) return false;
    for (const [cw, ch] of CANON_AD) {
      if (Math.abs(w - cw) <= 28 && Math.abs(h - ch) <= 28) return true;
    }
    const ar = w / h;
    return (ar >= 2.8 && w >= 380 && h <= 210) || (h / w >= 2.4 && w <= 420 && h >= 240);
  }

  function scoreAdAnchor(a) {
    let href = '';
    try { href = a.href || ''; } catch (e) {}
    if (!/^https?:/i.test(href)) return { score: 0 };
    // rel="sponsored" → sitenin kendi itirafı: bu bir ücretli reklam linki
    const relSponsored = /\bsponsored\b/.test(a.rel || '');
    // Ucuz ön filtre: string regex'leri URL nesnesi kurmadan önce dene
    // (haber/forum sayfalarında 1000+ anchor var — new URL pahalıdır)
    if (!relSponsored &&
        !SHORTENER_RX.test(href) && !GAMBLE_RX.test(href) && !GOOUT_RX.test(href) &&
        !/reklam|\/ads?[._\-/]|\/go[/?]|\/out[/?]|redirect|adclick|adservice|\/banner|promosyon|\/aff[?/_]|[?&]ref=/i.test(href)) {
      return { score: 0 };
    }
    let u;
    try { u = new URL(href); } catch (e) { return { score: 0 }; }
    // Kendi domainimizdeki YÖNLENDİRME endpointleri de reklamdır:
    // /reklam.php?url=..., /go/pradabet, /ads/x ... (status çubuğuna asıl hedef yansır)
    if (u.hostname === location.hostname) {
      if (relSponsored) return { score: 3, sh: true };
      const p = u.pathname.toLowerCase();
      const q = u.search.toLowerCase();
      if (SHORTENER_RX.test(q) || GAMBLE_RX.test(q) ||
          /reklam|\/ads?[._\-/]|\/go[/?]|\/out[/?]|redirect|adservice|\/banner|promosyon|\/aff[?/_]/.test(p)) {
        return { score: 3, sh: true };
      }
      return { score: 0 };
    }
    const sh = SHORTENER_RX.test(href);
    let score = 0;
    if (sh) score += 3;
    if (relSponsored) score += 2;
    if (GAMBLE_RX.test(href)) score += 2;
    if (GOOUT_RX.test(href)) score += 1;
    const img = a.querySelector('img');
    if (!img && !sh) return { score: 0 };
    if (img) {
      const src = String(img.currentSrc || img.src || '');
      if (ADISH_IMG_RX.test(src)) score += 2;
      try {
        const r = img.getBoundingClientRect();
        if (bannerLike(Math.round(r.width), Math.round(r.height))) score += 2;
      } catch (e) {}
      if (a.target === '_blank') score += 1;
    }
    return { score, sh };
  }

  // Reklamın sarmalayıcısına tırman (yalnız bu reklamı saran kadar).
  // allowAnchor: banner silicide nihai hedef <a> olabilir (yan banner'lar
  // çoklu-anchor kapsayıcıda tek link olarak durur); manşet koruması yalnız
  // metin taraması için geçerli kalır.
  function climbToAdContainer(el, allowAnchor) {
    let top = el;
    let p = el.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      if (p.querySelectorAll('a[href],[onclick],[data-href],[data-url],[data-link],[data-redirect]').length > 1) break;
      if ((p.textContent || '').trim().length > 100) break;
      if (p.querySelector('video,iframe,canvas,form,article,main,button')) break;
      top = p;
      p = p.parentElement;
    }
    if (!top || top === document.body || top === document.documentElement) return null;
    if (!allowAnchor && BAD_FINAL.has(top.tagName)) return null;
    return top;
  }

  function removeDirectAds() {
    if (!enabled || !document.body) return;
    let removed = 0;
    const anchors = document.querySelectorAll('a[href]');
    for (const a of anchors) {
      if (!a.isConnected) continue;
      const { score, sh } = scoreAdAnchor(a);
      if (score < 3 || (!sh && score < 4)) continue;
      const top = climbToAdContainer(a, true);
      if (!top || !top.isConnected) continue;
      hideNode(top);
      removed++;
    }
    if (removed > 0) {
      removedCount += removed;
      // Pageskin temizliği: site body/html'e inline background basmışsa onu da sil
      try {
        document.body.style.backgroundImage = 'none';
        document.documentElement.style.backgroundImage = 'none';
      } catch (e) {}
      try { chrome.runtime.sendMessage({ type: 'aab:count', n: removed }); } catch (e) {}
    }
  }

  // data-href/data-url/data-link öznitelikli JS-tıklamalı reklamlar
  function removeDataAttrAds() {
    if (!enabled || !document.body) return;
    let removed = 0;
    const els = document.querySelectorAll('[data-href],[data-url],[data-link],[data-redirect],[data-ad-url]');
    for (const el of els) {
      if (!el.isConnected) continue;
      const v = (el.getAttribute('data-href') || el.getAttribute('data-url') ||
        el.getAttribute('data-link') || el.getAttribute('data-redirect') ||
        el.getAttribute('data-ad-url') || '');
      if (!SHORTENER_RX.test(v) && !GAMBLE_RX.test(v)) continue;
      const top = climbToAdContainer(el, true);
      if (!top || !top.isConnected) continue;
      hideNode(top);
      removed++;
    }
    if (removed > 0) {
      removedCount += removed;
      try { chrome.runtime.sendMessage({ type: 'aab:count', n: removed }); } catch (e) {}
    }
  }

  // onclick="window.open('https://...bet...')" tarzı JS yönlendirmeli reklamlar
  function removeOnclickAds() {
    if (!enabled || !document.body) return;
    let removed = 0;
    const els = document.querySelectorAll('[onclick]');
    for (const el of els) {
      if (!el.isConnected) continue;
      const oc = el.getAttribute('onclick') || '';
      if (!SHORTENER_RX.test(oc) && !GAMBLE_RX.test(oc)) continue;
      const top = climbToAdContainer(el, true);
      if (!top || !top.isConnected) continue;
      hideNode(top);
      removed++;
    }
    if (removed > 0) {
      removedCount += removed;
      try { chrome.runtime.sendMessage({ type: 'aab:count', n: removed }); } catch (e) {}
    }
  }

  // Tıklama koruması: kalan adish linklere/onclick'lere tıklanınca yönlendirme engellenir
  // (auxclick: orta tuş "yeni sekmede aç" da kapsanır)
  const clickGuard = (ev) => {
    if (!enabled) return;
    // Gmail / Google Accounts: doğrulama, giriş ve güvenlik tıklamaları
    // ASLA engellenmez — reklam analizi bu uygulamalarda hiç çalışmaz
    try { if (GOOGLE_APP_RX.test(location.hostname)) return; } catch (e) {}
    const t = ev.target;
    if (!t || !t.closest) return;
    const a = t.closest('a[href]');
    if (a) {
      const { score, sh } = scoreAdAnchor(a);
      if (score >= 3 && (sh || score >= 4)) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
    }
    // JS yönlendirmesi (onclick / data-href)
    let n = t;
    for (let i = 0; i < 6 && n; i++, n = n.parentElement) {
      if (!n.getAttribute) continue;
      const oc = n.getAttribute('onclick') || '';
      const dh = n.getAttribute('data-href') || n.getAttribute('data-url') || n.getAttribute('data-link') || '';
      if ((oc && (SHORTENER_RX.test(oc) || GAMBLE_RX.test(oc))) ||
          (dh && (SHORTENER_RX.test(dh) || GAMBLE_RX.test(dh)))) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
    }
  };
  document.addEventListener('click', clickGuard, true);
  document.addEventListener('auxclick', clickGuard, true);

  /* ---------- Pre-roll video reklam otomatik atlayıcı ---------- */
  // Dizipal tipi siteler oynatıcıda kendi video reklamlarını oynatır
  // ("Reklam (1/1)", "Reklamı Geç"). Gerçek skip butonunu otomatik tıklar;
  // sahte skip (reklama yönlendiren link) ise reklam videosunu sona sarar.
  const SKIP_AD_RX = /reklaml?ar[ıi]?\s*(ge[çc]|atla|skip)|reklam[ıi]\s*(ge[çc]|atla|kapat)|ge[çc]\s*»|skip\s*(this\s*)?ads?\b|ads?\s*skip/i;
  const AD_LABEL_RX = /reklam\s*\(\d+\s*\/\s*\d+\)|^reklam$|advertisement$|sponsored$/i;
  const skipClicks = new WeakMap();

  // YouTube'da verisi budanmış reklam kabukları boş SİYAH kutu olarak render
  // olabilir: ad slot içeren ya da tamamen boş görünen akış öğelerini kapat.
  // (Yer tutucular thumbnail elementiyle gelir — element yokluğu boşluk işaretidir.)
  // Kısıtlı: scroll/spa mutasyon selinde her 500ms'de bir koşmasın (CPU karıncalanması)
  let lastShellSweep = 0;
  function ytShellSweep() {
    const now = Date.now();
    if (now - lastShellSweep < 1500) return;
    lastShellSweep = now;
    document.querySelectorAll('ytd-rich-item-renderer').forEach((item) => {
      if (item.hasAttribute('data-aab-yt') || !item.isConnected) return;
      if (item.querySelector('ytd-ad-slot-renderer, ytd-promoted-sparkles-web-renderer, ytd-promoted-video-renderer, ytd-display-ad-renderer, ytd-in-feed-ad-layout-renderer')) {
        item.style.setProperty('display', 'none', 'important');
        item.setAttribute('data-aab-yt', '1');
        return;
      }
      if (item.querySelector('ytd-thumbnail, ytd-rich-grid-media, a#video-title-link, ytd-rich-shelf-renderer, ytd-video-renderer, img')) return; // dolu içerik (videoların her zaman thumbnail img'i vardır)
      let r;
      try { r = item.getBoundingClientRect(); } catch (e) { return; }
      if (r.width > 120 && r.height > 60 && r.bottom > 0 && r.top < innerHeight) {
        if ((item.textContent || '').trim().length < 20) {
          item.style.setProperty('display', 'none', 'important');
          item.setAttribute('data-aab-yt', '1');
        }
      }
    });
  }

  // YouTube: sınıf bazlı skip/overlay butonları + "ad-showing" iken videoyu bitir
  function youtubeSkip() {
    ytShellSweep();
    const btns = document.querySelectorAll('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-overlay-close-button');
    const now = Date.now();
    for (const b of btns) {
      if (!b.isConnected) continue;
      const last = skipClicks.get(b) || 0;
      if (now - last < 1200) continue;
      skipClicks.set(b, now);
      try { b.click(); removedCount++; } catch (e) {}
    }
    // Reklam oynarken player'a "ad-showing" sınıfı konur; video öğesi o an reklamı
    // oynatır → sona sarmak reklamı bitirir, içerik başlar (film koruması: <600sn)
    const player = document.querySelector('.html5-video-player.ad-showing');
    if (player) {
      const v = player.querySelector('video');
      if (v && isFinite(v.duration) && v.duration > 0 && v.duration < 600) {
        const last = skipClicks.get(v) || 0;
        if (now - last > 1200) {
          skipClicks.set(v, now);
          try {
            if (v.currentTime < v.duration - 0.1) {
              v.muted = true;
              v.currentTime = v.duration - 0.05;
            }
          } catch (e) {}
        }
      }
    }
  }

  function seekAdVideoEnd(videoEl) {
    try {
      if (!isFinite(videoEl.duration) || videoEl.duration <= 0) return false;
      if (videoEl.duration > 600) return false; // film değil, reklam videosu olsun
      if (videoEl.currentTime >= videoEl.duration - 0.2) return false;
      videoEl.muted = true;
      videoEl.currentTime = Math.max(0, videoEl.duration - 0.05);
      videoEl.dispatchEvent(new Event('ended'));
      return true;
    } catch (e) { return false; }
  }

  /* ---------- Pre-roll anında bitirici (VAST oynatıcılar) ----------
     streamcorecdn tarzı oynatıcılarda reklam aynı <video> üzerinden oynar:
     reklam sırasında duration kısadır (22sn), filmde uzundur (3699sn).
     - Reklam videosu yakalanır yakalanmaz sesi kapatılır ve sona sarılır
       (sayım "Reklamı Geç (5)" beklenmez — 0. saniyede biter).
     - Seek oynatıcı tarafından geri alınırsa 3. denemeden sonra 16x hız
       uygulanır; film başlar başlamaz (durationchange) hız/ses geri alınır. */
  const adVideoState = new WeakMap(); // video -> { muted0, tries, rateBoost }
  const AD_UI_RX = /vast[-_]?(skip|ad|countdown)|skip[-_]?btn|skip[-_]?button|ad[-_]?(info|countdown|container|label)|preroll|pre-roll|ads?[._-]?(skip|countdown)/i;

  function isAdVideo(v) {
    try {
      if (!isFinite(v.duration) || v.duration <= 0 || v.duration > 120) return false;
    } catch (e) { return false; }
    let n = v;
    for (let i = 0; i < 6 && n; i++, n = n.parentElement) {
      if (!n.getAttribute && n !== document.body) continue;
      const cls = n.className && n.className.baseVal !== undefined ? n.className.baseVal : (n.className || '');
      const idc = (n.id || '') + ' ' + cls;
      const txt = (n.textContent || '').slice(0, 300);
      if (AD_UI_RX.test(idc) || SKIP_AD_RX.test(txt) || AD_LABEL_RX.test(txt)) return true;
    }
    return false;
  }

  function armAdRestore(v, st) {
    if (v.__aabRestore) return;
    v.__aabRestore = true;
    v.addEventListener('durationchange', () => {
      try {
        if (isFinite(v.duration) && v.duration > 600) { // film başladı
          if (v.playbackRate > 8) v.playbackRate = 1;
          v.muted = st.muted0;
          adVideoState.delete(v);
        }
      } catch (e) {}
    });
  }

  function prerollSweep() {
    if (!enabled || !document.body) return;
    for (const v of document.querySelectorAll('video')) {
      if (!v.isConnected) continue;
      let dur = NaN;
      try { dur = v.duration; } catch (e) {}
      if (isFinite(dur) && dur > 600) continue; // ana içerik (film) — dokunma
      if (!isFinite(dur) || dur <= 0 || dur > 120) continue;
      if (!isAdVideo(v)) continue;
      let st = adVideoState.get(v);
      if (!st) {
        st = { muted0: false, tries: 0, rateBoost: false };
        try { st.muted0 = v.muted; } catch (e) {}
        adVideoState.set(v, st);
        armAdRestore(v, st);
      }
      try { v.muted = true; } catch (e) {}
      const seeked = seekAdVideoEnd(v);
      st.tries++;
      if (!seeked && st.tries >= 3 && !st.rateBoost) {
        st.rateBoost = true;
        try { v.playbackRate = 16; } catch (e) {}
      }
    }
  }

  // Sahte skip: buton bir reklam linkiyse içinde bulunduğu katmandaki videoyu bitir
  function skipAdVideoNear(el) {
    let layer = el;
    for (let i = 0; i < 10 && layer; i++) {
      layer = layer.parentElement;
      if (layer && layer.querySelector && layer.querySelector('video')) break;
    }
    if (!layer || !layer.querySelectorAll) return 0;
    let n = 0;
    for (const v of layer.querySelectorAll('video')) {
      if (seekAdVideoEnd(v)) n++;
    }
    return n;
  }

  function skipVideoAds() {
    if (!enabled || !document.body) return;
    prerollSweep();
    youtubeSkip();
    consentSweep();
    const now = Date.now();
    // Video olmayan sayfalarda pahalı vast/skip seçici taramasını hiç yapma
    if (!document.querySelector('video')) return;
    // Düz div etiketleri de taranır: "Reklam (1/1)" (vast-ad-info) gibi
    // rol atfedilmemiş DIV'ler kaçırılmasın; sınıf bazlı ad-UI seçicileri de var
    const els = document.querySelectorAll(
      'button, a, span, div[role="button"], [class*="vast-skip" i], [class*="vast-ad-info" i],' +
      '[class*="skip-btn" i], [class*="skip-button" i], [class*="ad-countdown" i], [class*="ad-info" i]'
    );
    for (const el of els) {
      if (!el.isConnected) continue;
      const text = (el.textContent || '').trim();
      if (!text || text.length > 40) continue;
      const isSkipBtn = SKIP_AD_RX.test(text);
      const isAdLabel = !isSkipBtn && AD_LABEL_RX.test(text);
      if (!isSkipBtn && !isAdLabel) continue;
      let cs;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 20 || r.height < 10) continue;

      if (isSkipBtn) {
        // Sahte skip kontrolü: buton bir reklam linkine mi gidiyor?
        let a = el;
        if (el.tagName !== 'A') a = el.closest('a[href]') || el;
        let href = '';
        try { href = a.href || ''; } catch (e) {}
        if (href && (SHORTENER_RX.test(href) || GAMBLE_RX.test(href))) {
          if (skipAdVideoNear(el)) removedCount++;
          continue;
        }
        const last = skipClicks.get(el) || 0;
        if (now - last < 1200) continue;
        skipClicks.set(el, now);
        try { el.click(); removedCount++; } catch (e) {}
      } else {
        // "Reklam (1/1)" etiketi: bulunduğu katmandaki reklam videosunu bitir
        const last = skipClicks.get(el) || 0;
        if (now - last < 1500) continue;
        skipClicks.set(el, now);
        if (skipAdVideoNear(el)) removedCount++;
      }
    }
  }

  /* ---------- Rıza duvarları (Google "Devam etmeden önce" vb.) ---------- */
  // Kabul ETMEDEN duvarı kaldırır: "Tümünü reddet" butonunu otomatik tıklar
  const CONSENT_HOST_RX = /(^|\.)consent\./i;
  const REJECT_RX = /^(reject all|tümünü reddet|alle ablehnen|tout refuser|rechazar todo|refuse all|rifiuta tutto|отклонить все)$/i;

  function consentSweep() {
    if (!enabled || !document.body) return;
    let host = '';
    try { host = location.hostname; } catch (e) { return; }
    const onConsentWall = CONSENT_HOST_RX.test(host) || /(^|\.)youtube\.com$/i.test(host) || /(^|\.)google\./i.test(host);
    if (!onConsentWall) return;
    const btns = document.querySelectorAll('button, [role="button"]');
    const now = Date.now();
    for (const b of btns) {
      const t = (b.textContent || '').trim();
      if (!t || t.length > 40 || !REJECT_RX.test(t)) continue;
      const last = skipClicks.get(b) || 0;
      if (now - last < 2000) continue;
      skipClicks.set(b, now);
      try { b.click(); removedCount++; } catch (e) {}
      break;
    }
  }

  /* ---------- Kozmetik CSS isteği (background uygular) ---------- */
  let cosmeticHost = '';
  function requestCosmetics() {
    const hn = location.hostname;
    if (hn === cosmeticHost) return;
    cosmeticHost = hn;
    try { chrome.runtime.sendMessage({ type: 'aab:cosmetic', host: hn }); } catch (e) {}
  }

  /* ---------- Sosyal medya akış reklamları ---------- */
  // Facebook/Instagram/X/Reddit/LinkedIn/TikTok feed'lerindeki promoted içerikler:
  // "Sponsored/Sponsorlu/Promoted/Reklam" işaretçisini bulup akış öğesini gizler.
  const SOCIAL_HOST_RX = /(^|\.)(facebook\.com|instagram\.com|reddit\.com|tiktok\.com|linkedin\.com|twitter\.com|x\.com)/i;
  const PROMOTED_RX = /^(sponsored|sponsorlu|promoted|promoted by|reklam|reklam edilmiş|tanıtım|tanıtılan|promocionado|anzeige|publicité|ad)$/i;
  const SOCIAL_ITEM_SEL = 'article,[role="article"],div[data-testid="cellInnerDiv"],shreddit-post,shreddit-ad-post,[data-pagelet^="FeedUnit_"],div[data-testid="post"]';
  const socialSwept = new WeakSet();

  function socialSweep() {
    if (!enabled || !document.body) return;
    let host = '';
    try { host = location.hostname; } catch (e) { return; }
    if (!SOCIAL_HOST_RX.test(host)) return;
    let hidden = 0;
    const hideItem = (marker) => {
      const item = marker.closest(SOCIAL_ITEM_SEL) || marker;
      if (!item || socialSwept.has(item) || !item.isConnected) return;
      let cs;
      try { cs = getComputedStyle(item); } catch (e) { return; }
      if (cs.display === 'none') return;
      item.style.setProperty('display', 'none', 'important');
      item.setAttribute('data-aab-hidden', '1');
      socialSwept.add(item);
      hidden++;
    };
    // 1) aria-label işaretçileri (Facebook: span aria-label="Sponsored"/"Sponsorlu")
    for (const m of document.querySelectorAll('[aria-label]')) {
      if (hidden > 25) break;
      if (!m.isConnected) continue;
      const al = (m.getAttribute('aria-label') || '').trim();
      if (!al || al.length > 30 || !PROMOTED_RX.test(al)) continue;
      hideItem(m);
    }
    // 2) metin işaretçileri (IG/X/LinkedIn: yaprak span'larda "Promoted" vb.)
    if (hidden <= 25) {
      let scanned = 0;
      for (const sp of document.querySelectorAll('span')) {
        if (++scanned > 4000 || hidden > 25) break;
        if (!sp.isConnected || sp.childElementCount > 0) continue;
        const t = (sp.textContent || '').trim();
        if (!t || t.length > 25) continue;
        if (!PROMOTED_RX.test(t)) continue;
        hideItem(sp);
      }
    }
    if (hidden > 0) {
      removedCount += hidden;
      try { chrome.runtime.sendMessage({ type: 'aab:count', n: hidden }); } catch (e) {}
    }
  }

  // Gmail / Google Accounts güvenlik kilidi: hiçbir kod yolu e-posta/doğrulama
  // içeriğini gizlemesin. Bir kalıntı görünürse anında geri açılır.
  function googleAppSafetyNet() {
    let app = false;
    try { app = GOOGLE_APP_RX.test(location.hostname); } catch (e) {}
    if (!app || !document.body) return;
    const hidden = document.querySelectorAll('[data-aab-hidden]');
    if (!hidden.length) return;
    for (const el of hidden) {
      el.removeAttribute('data-aab-hidden');
      el.style.removeProperty('display');
      el.style.removeProperty('visibility');
      el.style.removeProperty('opacity');
      if (el.style.length === 0) el.removeAttribute('style');
    }
  }

  /* ---------- Periyodik taramalar (performans dengeli) ---------- */  // YouTube gibi dev DOM'lu sitelerde ağır taramalar (scanOnce/cmpSweep/remover'lar)
  // sayfayı yavaşlatır — orada yalnız hafif tick çalışır (reklamlar kozmetik CSS ile
  // zaten gizlidir); diğer sitelerde tam tarama yapılır.
  const YT_HOST_RX = /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/i;
  const isYouTube = () => {
    try { return YT_HOST_RX.test(location.hostname); } catch (e) { return false; }
  };
  // Uygulama siteleri: reklamsız ve framework yönetimlidir (React/Vue) — ağır
  // DOM taramaları gerekmez ve node dokunuşları uygulamayı çökertebilir.
  // Google uygulamaları (Gmail/Drive/Calendar/Accounts) DAHİL: doğrulama e-postası
  // linkleri /redirect, ?ref= gibi kalıplar taşıyabilir; removeDirectAds bunları
  // reklam sanıp maili gizliyordu. Bu sitelerde yalnız kozmetik CSS + DNR çalışır.
  const APP_HOST_RX = /(^|\.)(chatgpt\.com|openai\.com|claude\.ai|gemini\.google\.com|notion\.so|docs\.google\.com|mail\.google\.com|accounts\.google\.com|calendar\.google\.com|drive\.google\.com|contacts\.google\.com|meet\.google\.com|photos\.google\.com)/i;
  const GOOGLE_APP_RX = /(^|\.)(mail\.google\.com|accounts\.google\.com)/i;
  const isLightHost = () => isYouTube() || (() => {
    try { return APP_HOST_RX.test(location.hostname); } catch (e) { return false; }
  })();

  /* ---------- YouTube anti-adblock popup süpürücü ----------
     YouTube "hafif site" yolundadır (ağır scanOnce çalışmaz) — ama kendi
     anti-adblock dialogunu ytd-popup-container içinde basar. Küçük ve
     hedefli tarama: yalnız dialog/backdrop elementlerine bakılır. */
  const YT_POPUP_SEL = 'ytd-popup-container tp-yt-paper-dialog, ytd-popup-container ytd-modal-dialog-renderer, ytd-popup-container ytd-confirm-dialog-renderer, tp-yt-paper-dialog, ytd-modal-dialog-renderer';

  function ytPopupSweep() {
    if (!enabled || !document.body) return;
    let acted = false;
    // 1) YouTube'un anti-adblock yaptırım mesajı: metinden bağımsız her hâlde gizle
    for (const em of document.querySelectorAll('ytd-enforcement-message-view-model')) {
      if (!em.isConnected) continue;
      const dlg = em.closest('tp-yt-paper-dialog, ytd-modal-dialog-renderer, [role="dialog"]') || em;
      if (dlg.hasAttribute('data-aab-hidden')) continue;
      hideNode(dlg);
      acted = true;
    }
    // 2) diğer dialoglar: metin ifadeyle eşleşirse gizle
    for (const el of document.querySelectorAll(YT_POPUP_SEL)) {
      if (!el.isConnected || el.hasAttribute('data-aab-hidden')) continue;
      const t = (el.textContent || '').trim();
      if (!t || t.length > 1500) continue;
      if (!matchText(t)) continue;
      hideNode(el);
      acted = true;
    }
    if (acted) {
      // karanlık tık kilidi backdrop'ı
      for (const b of document.querySelectorAll('tp-yt-iron-overlay-backdrop')) {
        if (!b.hasAttribute('data-aab-hidden')) hideNode(b);
      }
      removedCount += 1;
      try { chrome.runtime.sendMessage({ type: 'aab:count', n: 1 }); } catch (e) {}
    }
  }

  function lightTick() {
    youtubeSkip();
    ytPopupSweep();
    consentSweep();
    requestCosmetics();
  }

  function heavyTick() {
    scanOnce();
    cmpSweep();
    removeDirectAds();
    removeDataAttrAds();
    removeOnclickAds();
    socialSweep();
  }

  /* ---------- Başlatma / durdurma ---------- */
  // Sayfa açılışı sırasında (readyState 'loading') ağır tarama yapılmaz:
  // mutasyon seli sırasında heavyTick koşturmak sitenin açılışını yavaşlatır.
  function pageStillLoading() {
    try { return document.readyState === 'loading'; } catch (e) { return false; }
  }

  function debounceScan() {
    if (scanQueued) return;
    scanQueued = true;
    setTimeout(() => {
      scanQueued = false;
      if (!enabled) return;
      if (document.hidden && !isFullscreen()) return; // arka plan sekmesi CPU harcamasın
      if (isLightHost()) {
        lightTick();
        return;
      }
      if (pageStillLoading()) return; // açılış bitmeden ağır tarama yok
      heavyTick();
      skipVideoAds();
    }, 500);
  }

  function start() {
    if (enabled) return;
    enabled = true;
    injectBaitCss();

    if (document.body) {
      if (isLightHost()) lightTick();
      else if (!pageStillLoading()) { heavyTick(); skipVideoAds(); }
    }
    requestCosmetics();

    try {
      observer = new MutationObserver(debounceScan);
      observer.observe(document.documentElement || document, { childList: true, subtree: true });
    } catch (e) {}

    // Sürekli tarama (siteler reklam elementlerini rota değişiminde yeniden basar)
    // 2.5s aralık + YouTube'da yalnız hafif tick: hız sorununu önler
    scanTimer = setInterval(() => {
      if (!enabled) return;
      if (document.hidden && !isFullscreen()) return; // arka plan sekmesi CPU harcamasın
      googleAppSafetyNet(); // Gmail/Accounts: gizlenen hiçbir şey kalmasın
      if (isFullscreen()) { fullscreenVideoGuard(); lightTick(); return; }
      if (isLightHost()) {
        lightTick();
        return;
      }
      if (pageStillLoading()) return; // açılış bitmeden ağır tarama yok
      heavyTick();
      skipVideoAds();
      requestCosmetics();
    }, 2500);

    setTimeout(blankWatchdog, 5000);
  }

  function stop() {
    enabled = false;
    if (observer) { try { observer.disconnect(); } catch (e) {} observer = null; }
    if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
    if (styleEl) { try { styleEl.remove(); } catch (e) {} styleEl = null; }
    unhideAll();
    try { chrome.runtime.sendMessage({ type: 'aab:cosmetic-clear' }); } catch (e) {}
  }

  // Gizlediğimiz tüm elementleri geri aç
  function unhideAll() {
    try {
      for (const el of document.querySelectorAll('[data-aab-hidden]')) {
        el.removeAttribute('data-aab-hidden');
        el.style.removeProperty('display');
        if (el.style.length === 0) el.removeAttribute('style');
      }
    } catch (e) {}
  }

  /* ---------- Boş sayfa güvenlik kilidi (fail-safe) ----------
     Eklenti katmanlarının herhangi biri sayfayı görünmez bırakırsa
     (hiçbir nedenle olmasın), yükleme bitiminden kısa süre sonra
     tespit edilip tüm gizlemeler geri alınır; site her zaman açılır. */
  function visibleTextLength() {
    try {
      // Her elementin görünürlüğü yalnız BİR KEZ hesaplanır (memoized);
      // atası görünmeyen elementin tüm alt ağacı görünmez sayılır.
      const visCache = new Map();
      const elVisible = (el) => {
        const chain = [];
        let n = el;
        while (n && n !== document.documentElement) {
          const c = visCache.get(n);
          if (c !== undefined) {
            for (const cEl of chain) visCache.set(cEl, c);
            return c;
          }
          chain.push(n);
          const s = getComputedStyle(n);
          const v = s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity !== 0;
          if (!v) {
            for (const cEl of chain) visCache.set(cEl, false);
            return false;
          }
          n = n.parentElement;
        }
        for (const cEl of chain) visCache.set(cEl, true);
        return true;
      };
      let vis = 0;
      let node, i = 0;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while ((node = walker.nextNode()) && i < 2000) {
        i++;
        const t = (node.textContent || '').trim();
        if (t.length < 4) continue;
        if (!elVisible(node.parentElement)) continue;
        vis += t.length;
        if (vis > 150) break;
      }
      return vis;
    } catch (e) { return 999; }
  }

  function blankWatchdog() {
    if (blankChecked) return;
    if (!document.body || document.readyState !== 'complete') { setTimeout(blankWatchdog, 800); return; }
    blankChecked = true;
    try {
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
      // Hata sayfaları küçük DOM'ludur; gerçek içerikli sayfalara bakarız
      if (document.body.childElementCount < 8) return;
      if (visibleTextLength() >= 150) return; // sayfa görünüyor
      // Sayfa boş kaldı: eklentinin tüm gizleme katmanlarını geri al
      stop();
    } catch (e) {}
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (enabled) {
      if (isLightHost()) lightTick();
      else if (!pageStillLoading()) { heavyTick(); skipVideoAds(); }
    }
    setTimeout(blankWatchdog, 5000);
  });

  /* ---------- Bootstrap (tüm tanımlardan SONRA — TDZ güvencesi) ---------- */
  chrome.storage.local.get(['aab_state'], (res) => applyState(res.aab_state || {}));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.aab_state) applyState(changes.aab_state.newValue || {});
  });
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === 'aab:status') {
      sendResponse({ host: HOST, removed: removedCount, enabled });
    }
  });
})();
