/* AAB Shield — nötr kaynak: reklam/tespit scriptleri buraya yönlendirilir.
   Yüklenmiş gibi görünür ama hiçbir reklam yüklemez, hiçbir tespit yapmaz.
   Site kodu bu kütüphanelerin varlığını varsayıp metot çağırabileceği için
   her çağrıya güvenle yanıt veren "evrensel sap" (stub) nesneleri kullanılır —
   eksik metot hatası (TypeError) site JS'ini öldürmez, oynatıcı çalışmaya
   devam eder. */
(function () {
  try { window.canRunAds = true; } catch (e) {}
  try {
    window.adblockDetected = false;
    window.adBlockDetected = false;
    window.adsblocked = false;
    window.isAdBlockActive = false;
    window.canShowAds = true;
  } catch (e) {}

  try {
    if (!window.adsbygoogle) window.adsbygoogle = [];
    window.adsbygoogle.loaded = true;
  } catch (e) {}

  // Evrensel sap: her özellik çağrılabilir bir sap döndürür, çağrılar zincirlenir,
  // cmd/que dizileri gerçek dizidir (push çalışır, fonksiyonlar çalıştırılmaz).
  function makeStub() {
    var props = Object.create(null);
    var resultStub = null;

    function makeResult() {
      if (!resultStub) resultStub = makeStub();
      return resultStub;
    }

    function fn() { return makeResult(); }

    var stub = new Proxy(fn, {
      get: function (t, prop) {
        if (prop === 'cmd' || prop === 'que' || prop === 'queue') {
          if (!t.__q) {
            try { Object.defineProperty(t, '__q', { value: [] }); }
            catch (e) { t.__q = []; }
          }
          return t.__q;
        }
        if (typeof prop === 'symbol') {
          if (prop === Symbol.toPrimitive) return function () { return 0; };
          return undefined;
        }
        if (prop in t) return t[prop];
        if (prop in props) return props[prop];
        var s = makeStub();
        props[prop] = s;
        return s;
      },
      set: function (t, prop, v) {
        if (typeof prop !== 'symbol') props[prop] = v;
        return true;
      },
      apply: function () { return makeResult(); },
      construct: function () { return makeStub(); }
    });
    return stub;
  }

  // googletag — eksik metot çağrıları artık hata fırlatmaz
  try {
    if (!window.googletag || !window.googletag.pubads) {
      var gt = makeStub();
      gt.cmd = (window.googletag && window.googletag.cmd) || gt.cmd;
      window.googletag = gt;
    }
  } catch (e) {}

  try {
    if (!window.pbjs) window.pbjs = makeStub();
  } catch (e) {}

  // apstag — fetchBids çağrıldığında boş teklif listesiyle geri aramayı çalıştır
  try {
    if (!window.apstag) {
      var aps = makeStub();
      aps.fetchBids = function (o, cb) {
        if (typeof cb === 'function') {
          try { cb([]); } catch (e) {}
        }
      };
      window.apstag = aps;
    }
  } catch (e) {}

  // PWT (PubMatic wrapper)
  try {
    if (!window.PWT) {
      var pwt = makeStub();
      pwt.jsLoaded = true;
      pwt.requestBids = function (o, cb) {
        if (typeof cb === 'function') {
          try { cb({}); } catch (e) {}
        }
      };
      window.PWT = pwt;
    }
  } catch (e) {}

  try {
    if (!window.Criteo) window.Criteo = makeStub();
  } catch (e) {}
})();
