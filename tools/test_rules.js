/* AAB Shield - DNR desen testleri (regexFilter + urlFilter) */
const fs = require('fs');
const path = require('path');
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'rules.json'), 'utf8'));

function compile(rx) {
  if (!rx) return null;
  let flags = '';
  let src = rx;
  if (src.startsWith('(?i)')) { flags = 'i'; src = src.slice(4); }
  return new RegExp(src, flags);
}

function matchUrlFilter(f, u) {
  const lu = u.toLowerCase();
  const lf = f.toLowerCase();
  if (!lf.startsWith('||')) return lu.includes(lf);
  let host = lf.slice(2);
  let rest = '';
  const m = host.match(/[/^|?]/);
  if (m) { rest = host.slice(m.index); host = host.slice(0, m.index); }
  let from = 0;
  let idx = -1;
  for (;;) {
    idx = lu.indexOf(host, from);
    if (idx === -1) return false;
    const boundary = lu[idx - 1] === '.' || (idx >= 3 && lu.slice(idx - 3, idx) === '://');
    if (boundary) break;
    from = idx + 1;
  }
  let pos = idx + host.length;
  for (const ch of rest) {
    if (ch === '^') {
      const c = lu[pos] || '';
      if (c && /[a-z0-9._%-]/.test(c)) return false;
      pos++;
    } else {
      if (lu[pos] !== ch) return false;
      pos++;
    }
  }
  return true;
}

const compiled = rules.map((r) => ({
  id: r.id,
  re: compile(r.condition.regexFilter),
  uf: r.condition.urlFilter || null,
}));

function matches(url) {
  return compiled
    .filter((r) => (r.re && r.re.test(url)) || (r.uf && matchUrlFilter(r.uf, url)))
    .map((r) => r.id);
}

// [url, eşleşmeli mi]
const cases = [
  ['https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', true],
  ['https://securepubads.g.doubleclick.net/tag/js/gpt.js', true],
  ['https://www.media.net/js/loader.js', true],
  ['https://ads.pubmatic.com/AdServer/js/showad.js', true],
  ['https://mysite.com/ads.js', true],
  ['https://mysite.com/js/prebid6.10.0.js', true],
  ['https://googleads.g.doubleclick.net/pagead/id', true],
  ['https://media.netflix.com/player/manifest', false],
  ['https://xdoubleclick.net/x', false],
  ['https://mysite.com/tradition/watch', false],
  ['https://mysite.com/api/media.net/list', false],
  ['https://mysite.com/videoad.js', false],
  ['https://mcdn.site.com/video.mp4', false],
  ['https://player.site.com/embed/123', false],
  // --- YouTube ---
  ['https://www.youtube.com/api/stats/ads?x=1', true],
  ['https://www.youtube.com/ptracking?x=1', true],
  ['https://www.youtube.com/player_204', true],
  ['https://www.youtube.com/get_midroll_info?x', true],
  ['https://www.youtube.com/pagead/adinfo?x', true],
  ['https://r4---sn-abc.googlevideo.com/videoplayback?id=x&adformat=4&x=1', true],
  ['https://www.youtube.com/watch?v=abc', false],
  ['https://www.youtube.com/feed/subscriptions', false],
  ['https://r4---sn-abc.googlevideo.com/videoplayback?id=x&rate=201', false],
  // --- Ad-network dedektörleri (net11.cc tarzı) — nötr yönlendirme ---
  ['https://publishers.monetag.com/assets/favicon-16x16.png', true],
  ['https://a.magsrv.com/ad-provider.js', true],
  ['https://s.trafficstars.com/check.js', true],
  ['https://trafficjunky.net/adtoggle.js', true],
  ['https://monetagistic.com/x', false],
  ['https://mysite.com/monetag.com/fake', false],
  // --- Tab-under yönlendirme hedefleri (main_frame → blank.html) ---
  ['https://pradabet.short.gy/durdenflim', true],
  ['https://cutt.ly/abc123', true],
  ['https://linkvertise.com/123/x', true],
  ['https://exe.io/xyz', true],
  ['https://example.com/shortener-info', false],
  ['https://bitlyforks.com/x', false],
];

let ok = true;
for (const [url, expected] of cases) {
  const hits = matches(url);
  const matched = hits.length > 0;
  if (matched !== expected) {
    ok = false;
    console.log(`HATA: ${url} -> beklenen ${expected ? 'EŞLEŞME' : 'EŞLEŞMEZ'}, ${matched ? 'eşleşti (kural ' + hits.join(',') + ')' : 'eşleşmedi'}`);
  } else {
    console.log(`OK  ${expected ? '[+] ' : '[-] '}${url}${matched ? '  (kural ' + hits.join(',') + ')' : ''}`);
  }
}

console.log(ok ? '\nREGEX TESTLERI GECTI' : '\nREGEX TESTLERI BASARISIZ');
process.exit(ok ? 0 : 1);
