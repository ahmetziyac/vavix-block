# Vavix Block — Chrome Web Store Yayın Rehberi (madde madde)

## A. Yayından önce — klasörde hazırlık

1. **Tüm testleri koş** (hepsi "…GECTI / TAMAM" yazmalı):
   ```
   node tools/validate.js
   node tools/test_rules.js
   node tools/test_cosmetics.js
   node tools/test_content_load.js
   ```
2. **Sürümü kontrol et** — `manifest.json` → `"version": "1.0.1"`.
   Her yeni mağaza yüklemesinde sürümü ARTIR (yama: 1.0.2, özellik: 1.1.0).
   Chrome aynı sürümü ikinci kez kabul etmez.
3. **Yayın paketini üret:**
   ```
   node tools/make_release.js
   ```
   Çıktı: `dist/vavix-block-v1.0.1.zip` (~2.4 MB, manifest zip kökünde, dev dosyalar hariç,
   30 dil + 26.287 kural + tüm ikonlar dahil).
4. **Paketi son kez kendi Chrome'unda dene:** zip'i bir klasöre çıkar →
   `chrome://extensions` → **Paketlenmemiş öğe yükle** → o klasörü seç.
   Gmail / YouTube / bir dizi sitesinde hızlı tur: mailler, video, popup, altın ikon ✓

## B. Developer hesabı (tek seferlik)

5. **[chrome.google.com/webstore/devconsole](https://chrome.google.com/webstore/devconsole)**
   → Google hesabınla giriş yap.
6. **5 $ kayıt ücreti öde** (kredi kartı; tek seferlik, ömür boyu geçerli).
7. Doğrulama e-postası gelirse onayla.

## C. Yeni öğe yükleme

8. Dashboard → **Yeni öğe** → `dist/vavix-block-v1.0.1.zip` seç ve yükle.
   (Yükleme 1-2 dk sürer; hata verirse sürüm numarasını artırıp yeniden dene.)

## D. "Mağazada listeleyin" — sekme sekme

9. **Mağaza deneyimi:**
   - Ad: `Vavix Block`
   - Kısa açıklama (≤132 krk) — hazır, `_locales/tr/messages.json → extDescription`:
     > Reklam, takipçi ve çerez bannerlarını engeller; "AdBlock Detected" duvarlarını kaldırır, tespit scriptlerini nötralize eder.
   - Kategori: **Gizlilik ve Güvenlik** (Privacy & Security)
   - Dil: **Türkçe** (ana dil). İstersen İngilizce ve diğer 28 dili de ekle — her dilin
     açıklaması `_locales/<kod>/messages.json` dosyasında hazır, kopyala-yapıştır.
   - Etiketler: `adblock`, `reklam engelleyici`, `anti adblock`, `tracker blocker`,
     `cookie banner`, `reklam engelle`

10. **Grafikler:**
    - ✅ **HAZIR — hepsi `C:\Users\Jamsh\Desktop\video` klasöründe:**
      - `01-vitrin-dizipal-1280x800.png` → hero (temiz site + altın popup arayüzü)
      - `02-popup-arayuz-1280x800.png` → altın V arayüz vitrini
      - `03-youtube-temiz-1280x800.png` → reklamsız YouTube
      - `tanitim-440x280.png` → küçük tanıtım karesi
      - `genis-banner-1400x560.png` → geniş banner (isteğe bağlı)
      - `magaza-ikon-128x128.png` → mağaza ikonu
      - Yeniden üretmek istersen: `powershell -File tools\make_store_graphics.ps1`
    - Ekran görüntüleri: **1-5 adet, 1280×800 px** (PNG/JPG).

11. **Uzun açıklama** (mağaza sayfası metni — kopyala-yapıştır):
    > **Vavix Block — Anti Anti-AdBlock**
    >
    > Reklamları, izleyicileri ve çerez afişlerini engeller; sitelerin "Reklam Engelleyici
    > Tespit Edildi" duvarlarını otomatik kaldırır.
    >
    > • 26.000+ ağ kuralı: EasyList, EasyPrivacy, uBlock Filters, Türkçe liste, kötü yazılım
    >   ve URLhaus derlemeleri (uBlock Origin Lite'ın resmi MV3 listeleri)
    > • Anti-tespit katmanları: tespit scriptleri nötr kaynaklara yönlendirilir,
    >   "AdBlock Detected" duvarları 10+ dilde anında temizlenir
    > • Video reklamları sayım beklemeden atlar
    > • Çerez/CMP afişleri ve push bildirim istemleri kapatılır
    > • Sosyal medya akış reklamları (Sponsored) gizlenir
    > • 30 dilde arayüz, RTL desteğiyle
    > • Veri toplamaz, uzak kod kullanmaz — tüm filtreleme cihaz üzerinde
    >
    > Kalıcı ziyaret ettiğin siteleri popup'tan tek tıkla "izin verilen sitelere" ekleyerek
    > içerik üreticileri destekleyebilirsin.

## E. Gizlilik sekmesi (zorunlu — incelemenin kalbi)

12. **Tek amaç (single purpose) açıklaması:**
    > TR: "Kullanıcının ziyaret ettiği sitelerde reklam, izleyici ve çerez afişlerini
    > engellemek ve anti-adblock tespit duvarlarını kaldırmak. Hiçbir veri toplanmaz;
    > tüm filtreleme cihaz üzerinde, yerel liste dosyalarıyla yapılır."
    >
    > EN: "Block ads, trackers and cookie banners on visited sites and remove
    > anti-adblock walls. No data is collected; all filtering happens on-device
    > with local filter lists."

13. **İzin gerekçeleri** (her izin için kutuya yaz):
    - `<all_urls>` (host izni):
      > "The blocker must see page requests on every site to filter ads and trackers
      > — the same permission model as uBlock Origin Lite. No page content is sent anywhere."
    - `declarativeNetRequest`:
      > "Filter lists (EasyList etc.) are enforced through Chrome's declarativeNetRequest
      > API — compiled, privacy-preserving request filtering without interception."
    - `scripting`:
      > "Injects cosmetic element-hiding CSS into the current page to hide ad slots
      > and remove anti-adblock overlays."
    - `storage`:
      > "Stores the user's per-site on/off preferences locally. Nothing is synced or uploaded."

14. **Veri kullanımı beyanları:** "Veri toplamıyor" seç (kutular boş bırakılabilir) —
    analytics/izleme yok, uzak kod yok, üçüncü taraf kod yok.

15. **Uzaktan kod:** "Paketimde uzak kod bulunmuyor" beyanı (MV3 CSP default ✓ — kodun tamamı pakette).

## F. Gönderim ve inceleme

16. Sağ üstten **"Gönder ve inceleme için gönder"**.
17. Görünürlük: **Herkese açık (Public)** seç → kaydet.
18. İnceleme süreci: geniş izinli engelleyicilerde **birkaç gün — 2-3 hafta** sürebilir.
    Durumu dashboard'dan izle; ek soru gelirse developer e-postana gelir —
    gerekçeleri D.13'teki metinlerle yanıtla.
19. Onaylanınca mağaza linkin yayınlanır: `chrome.google.com/webstore/detail/vavix-block/…`

## G. Yayın sonrası bakım

20. Yorumları haftada bir oku; sorun bildirilen sitede teşhis → düzelt →
    sürümü artır → `node tools/make_release.js` → dashboard **Paket** sekmesinden yeni zip'i yükle.
21. Chrome güncellemeleri: `minimum_chrome_version: 118` — major API kırılırsa burayı güncelle.
22. Filtre listelerini tazelemek istersen: `tools/list_src` derlemelerini yenile →
    `node tools/build_rules.js` + `node tools/build_cosmetics.js` → sürümü artır → yeni zip.

## Hızlı hatırlatma (özet akış)

```
testler → make_release → zip'i dene → devconsole → 5$ → yeni öğe →
listing + grafikler + gizlilik metinleri → gönder → onay bekle → yayın 🚀
```

Her adımda takıldığın yeri söyle — o adımı birlikte ekrandan geçeriz.
Grafikleri (1280×800 ekran görüntüleri + 440×280 tanıtım karesi) istersen ben hazırlarım.
