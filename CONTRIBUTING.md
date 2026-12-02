# Katkı Rehberi — Vavix Block

Teşekkürler! Katkı yapmadan önce bu dosyayı okuyun.

## Geliştirme ortamı

- Chrome 118+ yüklü bir tarayıcı ve Node.js 20+ yeterlidir; bağımlılık yoktur.
- Depoyu klonlayın, sonra `chrome://extensions` → **Geliştirici modu** →
  **Paketlenmemiş öğe yükle** ile klasörü yükleyin.

## Değişiklik yapmadan önce

Tüm testler yeşil olmalı:

```
node tools/validate.js          # manifest, ruleset, ikon, sözdizimi
node tools/test_rules.js        # DNR regex desenleri
node tools/test_cosmetics.js    # kozmetik eşleme
node tools/test_content_load.js # content/inject/popup/background yüklenmesi
node tools/make_i18n.js         # 30 dil bütünlüğü
```

CI, her itme/pull request'te bunları otomatik çalıştırır.

## Nerede neyi değiştirirsin

| Amaç | Dosya |
|---|---|
| Yeni bir tespit/uyarı metni eklemek | `content.js` → `PHRASES` |
| Bir sitenin reklamını gizlemek (CSS) | `tools/list_src/…` kaynakları → `node tools/build_cosmetics.js` |
| Ağ engelleme kuralları (DNR) | `tools/list_src/…` → `node tools/build_rules.js` veya `rules.json` (özel kurallar) |
| Nötr yönlendirme hedefleri | `rules.json` + `neutered.js` (sap) |
| Arayüz metinleri (30 dil) | `tools/make_i18n.js` içindeki çeviri tablosu → `node tools/make_i18n.js` |
| İkonlar | `tools/logo_src.png` → `powershell -File tools/gen_icons.ps1` |

## Kurallar

1. **Hata temelli değişiklik:** hangi sitede ne bozuktu — ekran görüntüsü +
   site adı ekleyin. Yanlış pozitifleri koruyan testleri (`tools/test_*`)
   bozmayın.
2. **Kişisel veri koymayın:** commit'lerde e-posta içeriği, hesap adı vb. olmasın.
3. **Lisans:** katkılar projenin lisansına (GPL-3.0) tabidir; PR açan bunu
   kabul etmiş sayılır.
4. Sürüm numarasını (`manifest.json`) yalnızca yayın akışında artırın.
