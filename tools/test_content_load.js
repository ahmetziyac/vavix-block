/* AAB Shield - content.js / inject.js yükleme testi (stub DOM + stub chrome ile).
   Amaç: sayfada betik yüklenirken beklemedik bir hata fırlayıp tüm korumaları
   devre dışı bırakmadığını KANITLAMAK. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const noop = () => {};
function makeElement() {
  return {
    setAttribute: noop, getAttribute: () => null, hasAttribute: () => false,
    removeAttribute: noop, style: { setProperty: noop, removeProperty: noop, length: 0 },
    appendChild: noop, remove: noop, removeProperty: noop,
    classList: { remove: noop, add: noop, contains: () => false },
    querySelector: () => null, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ width: 0, height: 0, left: 0, top: 0 }),
    isConnected: false, tagName: 'DIV', contains: () => false,
  };
}
const chromeStub = {
  storage: {
    local: { get: (keys, cb) => { if (cb) cb({}); } },
    onChanged: { addListener: noop },
  },
  runtime: {
    onMessage: { addListener: noop },
    sendMessage: noop,
    getURL: (p) => 'chrome-extension://stub/' + p,
  },
};
function makeDocumentStub() {
  return {
    addEventListener: noop, removeEventListener: noop,
    createElement: () => makeElement(),
    head: makeElement(), documentElement: makeElement(), body: null,
  };
}
function makeSandbox() {
  const sandbox = {
    chrome: chromeStub,
    document: makeDocumentStub(),
    location: { hostname: 'test.example.com', href: 'https://test.example.com/', protocol: 'https:' },
    MutationObserver: function () { this.observe = noop; this.disconnect = noop; },
    getComputedStyle: () => ({ position: 'static', zIndex: 'auto', display: 'block', visibility: 'visible', opacity: '1' }),
    setTimeout: () => 0, setInterval: () => 0, clearInterval: noop, clearTimeout: noop,
    Event: Event,
    ProgressEvent: typeof ProgressEvent !== 'undefined' ? ProgressEvent
      : class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } },
    Blob, URL,
    WeakMap, Map, Set, Promise, Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp,
    console: { log: noop, warn: noop, error: noop },
  };
  sandbox.self = sandbox;
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.top = sandbox;
  sandbox.parent = sandbox;
  sandbox.addEventListener = noop;
  sandbox.removeEventListener = noop;
  sandbox.dispatchEvent = noop;
  sandbox.postMessage = noop;
  sandbox.XMLHttpRequest = function () {};
  sandbox.fetch = noop;
  return sandbox;
}

let ok = true;
for (const file of ['content.js', 'inject.js', 'popup.js', 'background.js']) {
  try {
    const code = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const sandbox = makeSandbox();
    if (file === 'background.js') {
      sandbox.chrome = {
        ...chromeStub,
        action: { setBadgeText: noop, setBadgeBackgroundColor: noop },
        tabs: { onUpdated: { addListener: noop }, onRemoved: { addListener: noop } },
        declarativeNetRequest: {
          updateEnabledRulesets: async () => {},
          getDynamicRules: async () => [],
          updateDynamicRules: async () => {},
        },
        runtime: { ...chromeStub.runtime, onInstalled: { addListener: noop }, onStartup: { addListener: noop } },
      };
    }
    if (file === 'popup.js') {
      sandbox.chrome = {
        ...chromeStub,
        tabs: { query: (q, cb) => cb([]), sendMessage: (id, m, o, cb) => cb && cb(null) },
        runtime: { ...chromeStub.runtime, getManifest: () => ({ version: 'test' }), lastError: null },
      };
      sandbox.document = {
        ...makeDocumentStub(),
        getElementById: () => ({ addEventListener: noop, textContent: '', classList: { add: noop, toggle: noop }, disabled: false, checked: false }),
      };
    }
    vm.runInNewContext(code, sandbox, { filename: file });
    console.log(`OK ${file} hatasız yüklendi (çalışma anında exception yok)`);
  } catch (e) {
    ok = false;
    console.log(`HATA ${file}: ${e.message}`);
    console.log(e.stack.split('\n').slice(0, 4).join('\n'));
  }
}

process.exit(ok ? 0 : 1);
