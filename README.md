# Vavix Block — Anti Anti-AdBlock + Kapsamlı Reklam/Çerez Engelleyici

İki görevi birden yapan Manifest V3 Chrome eklentisi:

1. **Kapsamlı engelleme** — EasyList + EasyPrivacy + uBlock Filters + Türkçe siteler + Peter Lowe + Badware/URLhaus + Annoyances (çerez, sosyal, bildirim, widget) + AdGuard Spyware-URL ile **26.283 ağ kuralı**: her türlü reklam, takipçi, pop-under, sosyal medya widget'ı, push bildirim istemi ve çerez onay penceresi (CMP) engellenir; AdGuard kuralları URL'lerden takip parametrelerini söker.
2. **Anti anti-adblock** — sitelerin "engelleyiciyi tespit et → duvar göster" mekanizmalarını nötralize eder; "AdBlock Detected" / "Reklam Engelleyici Tespit Edildi" duvarlarını kaldırır. DNS tabanlı engelleyiciyle birlikte de sorunsuz çalışır.

## Kurulum (Chrome / Edge / Brave)

1. Chrome'da adres çubuğuna `chrome://extensions` yazıp Enter'a bas.
2. Sağ üstteki **Geliştirici modu** (Developer mode) anahtarını aç.
3. **Paketlenmemiş öğe yükle** (Load unpacked) butonuna tıkla.
4. Bu klasörü (`adblocker`) seç — içinde `manifest.json` olan klasör.
5. Eklenti listesinde **Vavix Block** görünecek; araç çubuğuna sabitlemek için yapıştırma simgesine tıklayabilirsin.

> Gerekli Chrome sürümü: 118+. Not: Siteye girdiğinde sayfa zaten "Refresh Page" istemişse, eklentiyi kurduktan sonra sayfayı bir kez yenile.

## Nasıl çalışıyor? (9 katman)

| Katman | Dosya | Ne yapar |
|---|---|---|
| 1. Kapsamlı liste engelleme | `lists/*.json` | uBlock Origin Lite'ın resmi MV3 derlemeleri: **easylist** + **easyprivacy** + **annoyances-cookies** + **annoyances-overlays** + **ublock-filters** + **tur** + **pgl** + **ublock-badware** + **urlhaus** + **annoyances-social/notifications/others/widgets** + **adguard-spyware-url** (takip parametrelerini URL'den söker). |
| 2. Tespit karşıtı yönlendirme | `rules.json` | Bilinen ~68 reklam/tespit sunucusuna giden istekler nötr kaynaklara yönlendirilir — "ads.js yüklenemedi → engelleyici var!" kontrolü **başarılı** görünür. Öncelik (11) liste bloklarından (10) yüksek olduğu için tespit amaçlı scriptler bloklanmak yerine sahte başarı alır. |
| 3. Sayfa içi ağ patch'i | `inject.js` | Sayfanın kendi bağlamında (MAIN world) `fetch()` ve `XMLHttpRequest`'i yamalar: tespit URL'lerine giden istekler sahte 200 yanıtı alır. |
| 4. Kozmetik gizleme | `background.js` + `lists/cosmetic/` | uBOL'un **generic** (tüm siteler) + **specific** (site bazlı, binary-search eşleme) element gizleme kuralları `chrome.scripting.insertCSS` (USER origin) ile uygulanır — dizipal, google, youtube dahil binlerce siteye özel kurallar. Tespit yem elementleri CSS'in sonunda tekrar 1px görünür yapılır ki tespit bozulmasın. |
| 5. Direkt banner avcısı | `content.js` | Sitenin **kendi alan adından** gömülen banner reklamları (bahis/promo) filtre listeleriyle engellenemez; harici yönlendirmeli link + banner boyutlu görsel kalıbı puanlanıp silinir ve tıklama yönlendirmesi kesilir. |
| 6. Yem elementleri | `content.js` | Tespit scriptlerinin gizli "adsbox / ad-slot" div'leriyle `offsetHeight === 0` kontrolü yapmasını engeller; oynatıcı barındıran kapsayıcılar muaf tutulur. |
| 7. Global değişkenler | `inject.js` | `window.canRunAds`, `adblockDetected` gibi yaygın kontrol değişkenleri hep "reklamlar serbest" değerini döndürür. |
| 8. Çerez banner gizleme | `content.js` | CMP banner'ları hem özel kök CSS'iyle hem de JS taramasıyla (yalnız sabit overlay'ler) gizlenir; kilitlenen sayfa kaydırması geri açılır. |
| 9. DOM temizliği | `content.js` | Her şeye rağmen bir uyarı pop-up'ı görünürse: 10+ dilde tespit metnini tarar, kutuyu + arkadaki backdrop'ı siler ve `MutationObserver` ile yeniden eklenenleri silmeye devam eder. |

Ekstra: pop-under reklam ağlarının arka planda sekme açmasını keser; `neutered.js` ve `web_accessible_resources/` içindeki uBO sapları (GPT, adsbygoogle, apstag, nofab…) yönlendirilen reklam scriptleri için hatasız sahte API sağlar.

## Sosyal medya akış reklamları (Facebook / Instagram / X / Reddit / LinkedIn / TikTok)

Platformların kendi feed reklamları iki katmanla kapatılır:

1. **Kozmetik CSS** (`lists/cosmetic/social.json`, yalnız sosyal medya domainlerinde): X'in `placementTracking` promoted göstergesi, Facebook'un `aria-label="Sponsored/Sponsorlu"` işaretçisi, Reddit'in `shreddit-ad-post` özel elementi ve LinkedIn promo kartları gizlenir.
2. **JS taraması** (`content.js socialSweep`): "Sponsored / Sponsorlu / Promoted / Reklam Edilmiş / Tanıtım" işaretçisini aria-label veya yaprak span metninde exact-match arayıp akış öğesini (`article` / `cellInnerDiv` / `shreddit-post` / `FeedUnit`) gizler. Dil dosyasından bağımsız çalışır, feed sonsuz kaydırmada MutationObserver ile yeniden taranır.

## YouTube reklamları

YouTube video reklamları içerikle aynı sunucudan (googlevideo.com) geldiği için normal liste kuralları yetmez. Eklenti dört yolla bunları keser:

1. **Player verisi budama** (`inject.js`, MAIN world): `ytInitialPlayerResponse` tuzağı + `JSON.parse` yaması ile `adPlacements` / `adSlots` / `playerAds` anahtarları silinir — video öncesi/banner reklamları hiç hazır olmaz.
2. **Ağ kuralları**: `api/stats/ads`, `ptracking`, `player_204`, `get_midroll_`, `pagead/adinfo` ve `adformat=` parametreli reklam video segmentleri bloklanır.
3. **Otomatik atlama** (`content.js`): "Reklamları Atla" / skip butonları sınıf bazlı otomatik tıklanır; player "ad-showing" durumundayken reklam videosu sona sarılır.
4. **Kozmetik**: ana sayfa banner'ı (`#masthead-ad`), akış reklam kartları ve oynatıcı overlay'leri gizlenir.

Google "Devam etmeden önce" rıza duvarı da otomatik kaldırılır: **"Tümünü reddet"** butonu otomatik tıklanır (çerez kabul edilmez).

## Kullanım

Araç çubuğundaki eklenti ikonuna tıkladığında açılan panelde:

- **Kalkan kadranı** — koruma durumunu tek bakışta gösterir; kapalıyken söner.
- **Bu site** — sekmedeki site için aç/kapat; altta o sekmede silinen uyarı sayısı canlı yazar.
- **Tüm sitelerde koruma** — global anahtar.
- **Sayfayı yenile** — değişiklikleri anında uygulatmak için tek tıkla yenileme.
- **İzin verilen siteler** — kapatmış olduğun sitelerin listesi; "Geri aç" ile tek tıkla kaldırılır.
- Rozet: o sekmede kaç uyarı pop-up'ı silindiğini gösterir.

## Sorun devam ederse

Tespit yöntemi siteye özel olabilir. Hangi sitede sorun yaşadığını söyle, o sitenin tespit scriptine özel kural ekleyeyim. Ayrıca `content.js` içindeki `PHRASES` listesine sitenin kullandığı metni eklemek yeterli olabilir.

## Sorun giderme

**Filmler/açılır pencereler çalışmıyorsa:**

1. `chrome://extensions` → Vavix Block kartındaki **yenile** (↻) butonuna bas → siteyi Ctrl+F5 ile yenile. (Kural güncellemelerinin oturabilmesi için gerekebilir.)
2. **Yenilendiğini doğrula:** eklenti popup'ını aç — başlıkta `v1.0.7` (veya daha yeni) yazmalı. Eski sürüm yazıyorsa eklenti henüz yenilenmemiş demektir; kod değişiklikleri ↻ olmadan asla devreye girmez.
3. Hâlâ bozuksa: eklenti popup'ını aç → **"Bu site"** anahtarını kapat → sayfayı yenile. Bu seçenek artık ağ kuralları dahil her şeyi o site için tamamen devre dışı bırakır — site eski haline döner.
4. Site düzeldiyse: sorun o sitenin altyapısının eklentiyle çakışması demektir. Site adını söyle, o siteye özel hassas kural ekleyeyim.
5. Eklenti tamamen kapalıyken de açılmıyorsa sorun sitede/kaynağında olabilir (DNS engelleyicin de kapalıyken dene).

**Banner/reklam hâlâ görünüyorsa:** popup'taki rozet sayısına bak — artıyorsa eklenti çalışıyor ama o banner'ın deseni farklı demektir; banner'a sağ tık → "İncele" ile element sınıfını söyle, siteye özel kural ekleyeyim.

## Dosyalar

```
manifest.json   → MV3 manifest (Chrome 118+; 15 kural seti + scripting izni)
rules.json      → 72 anti-tespit / dedektör yönlendirme kuralı (öncelik 11-12)
lists/          → 26.287 kural: easylist, easyprivacy, annoyances, tur, …
lists/cosmetic/ → uBOL element-gizleme verisi: generic CSS +
                  44.000+ host'a özel specific kurallar (dizipal dahil)
inject.js       → MAIN world: fetch/XHR patch + global değişkenler
content.js      → overlay temizleme + çerez banner gizleme + direkt banner avcısı
                  + yem CSS + MutationObserver + pre-roll anında bitirici
background.js   → rozet sayacı + anahtar senkronu + kozmetik CSS enjeksiyonu
neutered.js     → yönlendirilen reklam scriptleri için güvenli sap (Proxy tabanlı)
web_accessible_resources/ → uBO nötr kaynakları (GPT/adsbygoogle/apstag/nofab… sapları)
blank.html      → yönlendirilen reklam iframe'leri
1x1.png         → yönlendirilen reklam görselleri
popup.html/js   → Vavix Block arayüzü (logo madalyon, sayaç, izin listesi)
icons/          → altın V madalyon ikonları (gen_icons.ps1 ile üretilir)
tools/          → build/doğrulama/test scriptleri (eklentiye dahil değil)
tools/make_release.js → Chrome Web Store paketi üretir (dist/ + zip)
```

## Chrome Web Store'da yayınlama

Paketi üretmek:

```
node tools/make_release.js
```

Çıktı: `dist/vavix-block/` (temiz runtime klasörü) + `dist/vavix-block-v1.0.0.zip`
(77 dosya, ~8.9 MB açık / 2.3 MB zip; dev dosyaları hariç).

Yükleme adımları:

1. [chrome.google.com/webstore/devconsole](https://chrome.google.com/webstore/devconsole) → **Yeni öğe** → zip dosyasını yükle (5$ tek seferlik kayıt ücreti).
2. **Mağaza listing**: ad `Vavix Block`, açıklama (≤132 krk), kategori *Gizlilik ve Güvenlik*, dil *Türkçe*.
3. **Görseller**: en az 1 adet 1280×800 ekran görüntüsü + 440×280 küçük tanıtım resmi.
4. **Gizlilik sekmesi**: tek amaç açıklaması — "kullanıcı tarafından ziyaret edilen sitelerde reklam/izleyici/tespit engelleme; hiçbir veri toplanmaz, hiçbir istek dışarı gönderilmez". İzin talepleri (`<all_urls>`, `declarativeNetRequest`, `storage`, `scripting`) uBlock Origin Lite ile aynı modeldedir.
5. İnceleme: geniş izinli reklam engelleyiciler için süre uzayabilir (birkaç gün–hafta); kod tamamen yereldir, uzak kod yok.

## Kaynaklar, lisanslar ve katkı

Bu proje **GPL-3.0** ile lisanslanmıştır (bkz. `LICENSE`).

| Bileşen | Kaynak | Lisans |
|---|---|---|
| EasyList, EasyPrivacy, Annoyances | [uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home) MV3 derlemeleri | CC BY-SA 4.0 |
| uBlock Filters | uBlock Origin Lite | GPL-3.0 |
| Türkçe liste (tur) | uBlock Origin Lite derlemeleri | uBOL ile aynı |
| AdGuard Spyware-URL | [AdguardFilters](https://github.com/AdguardTeam/AdguardFilters) | kaynağın lisansı (bkz. depo) |
| URLhaus badware derlemesi | [abuse.ch URLhaus](https://urlhaus.abuse.ch) | kullanım koşulları için bkz. abuse.ch |
| Peter Lowe's ad servers | [pgl.yoyo.org](https://pgl.yoyo.org/adservers/) | CC BY-SA 3.0 |
| Nötr kaynaklar (saplar) | uBOL `web_accessible_resources` | uBOL ile aynı (GPL-3.0) |
| Anti-tespit katmanları, arayüz, derleme araçları | bu proje | GPL-3.0 |

Filtre verileri kendi lisanslarını korur; listeler `tools/list_src/` içindeki
kaynaklardan `tools/build_rules.js` / `tools/build_cosmetics.js` ile derlenir.

### Geliştirme

```
git clone <repo>
cd vavix-block
node tools/make_i18n.js       # 30 dil üret (degisiklik olursa)
node tools/validate.js        + test_rules.js + test_cosmetics.js + test_content_load.js
node tools/make_release.js    # mağaza paketi → dist/vavix-block-vX.Y.Z.zip
```

Katkı: siteye özel düzeltmeler için `content.js` içindeki `PHRASES` listesine
görülen uyarı metnini eklemek veya `tools/list_src` içindeki kozmetik kaynağı
genişletmek yeterli — PR'lar için önce ilgili testi çalıştırın
(`node tools/test_cosmetics.js`) ve ekran görüntüsü ekleyin. CI
(`.github/workflows/ci.yml`) her itmede tüm testleri çalıştırır.

## Bot tespiti uyumluluğu

Gelişmiş korumalı siteler (Cloudflare, DataDome, PerimeterX vb.) tarayıcı fonksiyonlarının bütünlüğünü kontrol eder: `fetch.name` boşsa veya `fetch.toString()` native kaynak kodu içermiyorsa kullanıcı **bot** sanılır. Vavix Block'in tüm yamaları bu yüzden `Proxy` ile sarılır:

- `fetch` / `XMLHttpRequest.open|send` / `window.open` / `JSON.parse` — `toString()` ve `name` değerleri native gibi döner
- XHR instance'larına property yazılmaz (WeakMap) — parmak izi vektörü yok
- Global bayraklar Symbol anahtarlıdır (`Object.keys(window)` içinde görünmez)
- `window.open` bloğu yalnız bilinen reklam kısaltıcıları + pop ağları + bahis kalıplarında çalışır; `?ref=`/`aff.` gibi geniş kalıplar KASTEN hariçtir — temiz sitelerin OAuth/paylaş/ödeme pencereleri etkilenmez

## Yükümlülük notu

Bu eklenti kişisel kullanım içindir. Birçok site reklamlarla ayakta kalır; kalıcı olarak ziyaret ettiğin siteleri whitelist'e almak geliştiricilerin hayatta kalmasına yardımcı olur. 🙂
