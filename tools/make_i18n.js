/* Vavix Block — i18n üretici.
   _locales/<kod>/messages.json dosyalarını (30 dil) üretir.
   Manifest __MSG_extDescription__ ile bu dosyalara bağlanır;
   popup chrome.i18n.getMessage() ile okur. */
const fs = require('fs');
const path = require('path');

const LOCALES = ['en', 'tr', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'pl', 'ru',
  'uk', 'ar', 'fa', 'he', 'hi', 'bn', 'id', 'ms', 'th', 'vi',
  'ja', 'ko', 'zh_CN', 'zh_TW', 'sv', 'da', 'fi', 'no', 'cs', 'el'];

const T = {
  en: {
    extDescription: 'Blocks ads, trackers and cookie banners; removes "AdBlock Detected" walls, neutralizes detection scripts.',
    statusOn: 'Protection on', statusOff: 'Protection off',
    thisSite: 'This site', removedThis: 'Blocked in this tab:',
    allSites: 'Protection on all sites', allSitesNote: 'Network rules and hiding layers',
    reload: 'Reload page', allowedSites: 'Allowed sites', reenable: 'Re-enable',
    hint: 'Changes fully apply after a page reload.',
    nocsTitle: 'Extension isn\'t running on this page',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ reload, then refresh the page with Ctrl+F5.',
    noTab: 'No active tab found.', setupNeeded: 'Setup required'
  },
  tr: {
    extDescription: 'Reklam, takipçi ve çerez bannerlarını engeller; "AdBlock Detected" duvarlarını kaldırır, tespit scriptlerini nötralize eder.',
    statusOn: 'Koruma açık', statusOff: 'Koruma kapalı',
    thisSite: 'Bu site', removedThis: 'Bu sekmede silinen:',
    allSites: 'Tüm sitelerde koruma', allSitesNote: 'Ağ kuralları ve gizleme katmanları',
    reload: 'Sayfayı yenile', allowedSites: 'İzin verilen siteler', reenable: 'Geri aç',
    hint: 'Değişiklikler sayfayı yenileyince tam geçerli olur.',
    nocsTitle: 'Bu sayfada eklenti çalışmıyor',
    nocsDesc: 'chrome://extensions → Vavix Block kartındaki ↻ yenile, sonra sayfayı Ctrl+F5 ile tazele.',
    noTab: 'Aktif sekme bulunamadı.', setupNeeded: 'Kurulum gerekli'
  },
  de: {
    extDescription: 'Blockiert Werbung, Tracker und Cookie-Banner; entfernt "AdBlock Detected"-Sperren, neutralisiert Erkennungsskripte.',
    statusOn: 'Schutz aktiv', statusOff: 'Schutz aus',
    thisSite: 'Diese Seite', removedThis: 'In diesem Tab entfernt:',
    allSites: 'Schutz auf allen Seiten', allSitesNote: 'Netzwerkregeln und Ausblendung',
    reload: 'Seite neu laden', allowedSites: 'Erlaubte Seiten', reenable: 'Wieder aktivieren',
    hint: 'Änderungen greifen nach dem Neuladen der Seite vollständig.',
    nocsTitle: 'Erweiterung läuft auf dieser Seite nicht',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ neu laden, dann Seite mit Strg+F5 aktualisieren.',
    noTab: 'Kein aktiver Tab gefunden.', setupNeeded: 'Einrichtung erforderlich'
  },
  fr: {
    extDescription: 'Bloque publicités, traqueurs et bandeaux cookies ; supprime les murs « AdBlock Detected », neutralise les scripts de détection.',
    statusOn: 'Protection active', statusOff: 'Protection inactive',
    thisSite: 'Ce site', removedThis: 'Bloqué dans cet onglet :',
    allSites: 'Protection sur tous les sites', allSitesNote: 'Règles réseau et masquage',
    reload: 'Recharger la page', allowedSites: 'Sites autorisés', reenable: 'Réactiver',
    hint: 'Les changements s\'appliquent pleinement après rechargement.',
    nocsTitle: 'L\'extension ne fonctionne pas sur cette page',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ recharger, puis actualiser avec Ctrl+F5.',
    noTab: 'Aucun onglet actif trouvé.', setupNeeded: 'Configuration requise'
  },
  es: {
    extDescription: 'Bloquea anuncios, rastreadores y banners de cookies; elimina los muros "AdBlock Detected", neutraliza scripts de detección.',
    statusOn: 'Protección activada', statusOff: 'Protección desactivada',
    thisSite: 'Este sitio', removedThis: 'Bloqueado en esta pestaña:',
    allSites: 'Protección en todos los sitios', allSitesNote: 'Reglas de red y ocultamiento',
    reload: 'Recargar la página', allowedSites: 'Sitios permitidos', reenable: 'Reactivar',
    hint: 'Los cambios se aplican del todo al recargar la página.',
    nocsTitle: 'La extensión no funciona en esta página',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ recargar, luego actualiza con Ctrl+F5.',
    noTab: 'No se encontró pestaña activa.', setupNeeded: 'Configuración necesaria'
  },
  it: {
    extDescription: 'Blocca pubblicità, tracker e banner cookie; rimuove i muri "AdBlock Detected", neutralizza gli script di rilevamento.',
    statusOn: 'Protezione attiva', statusOff: 'Protezione disattiva',
    thisSite: 'Questo sito', removedThis: 'Rimosso in questa scheda:',
    allSites: 'Protezione su tutti i siti', allSitesNote: 'Regole di rete e occultamento',
    reload: 'Ricarica la pagina', allowedSites: 'Siti consentiti', reenable: 'Riattiva',
    hint: 'Le modifiche valgono appieno dopo il ricaricamento.',
    nocsTitle: 'L\'estensione non funziona su questa pagina',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ ricarica, poi aggiorna con Ctrl+F5.',
    noTab: 'Nessuna scheda attiva trovata.', setupNeeded: 'Configurazione necessaria'
  },
  pt: {
    extDescription: 'Bloqueia anúncios, rastreadores e banners de cookies; remove murais "AdBlock Detected", neutraliza scripts de deteção.',
    statusOn: 'Proteção ativa', statusOff: 'Proteção desativada',
    thisSite: 'Este site', removedThis: 'Bloqueado nesta guia:',
    allSites: 'Proteção em todos os sites', allSitesNote: 'Regras de rede e ocultação',
    reload: 'Recarregar a página', allowedSites: 'Sites permitidos', reenable: 'Reativar',
    hint: 'As alterações aplicam-se por completo ao recarregar.',
    nocsTitle: 'A extensão não funciona nesta página',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ recarregar, depois atualize com Ctrl+F5.',
    noTab: 'Nenhuma guia ativa encontrada.', setupNeeded: 'Configuração necessária'
  },
  nl: {
    extDescription: 'Blokkeert advertenties, trackers en cookiebanners; verwijdert "AdBlock Detected"-muren, neutraliseert detectiescripts.',
    statusOn: 'Bescherming aan', statusOff: 'Bescherming uit',
    thisSite: 'Deze site', removedThis: 'Geblokkeerd in dit tabblad:',
    allSites: 'Bescherming op alle sites', allSitesNote: 'Netwerkregels en verbergen',
    reload: 'Pagina herladen', allowedSites: 'Toegestane sites', reenable: 'Opnieuw inschakelen',
    hint: 'Wijzigingen zijn volledig actief na herladen.',
    nocsTitle: 'Extensie werkt niet op deze pagina',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ herladen, ververs daarna met Ctrl+F5.',
    noTab: 'Geen actief tabblad gevonden.', setupNeeded: 'Installatie vereist'
  },
  pl: {
    extDescription: 'Blokuje reklamy, trackery i banery cookie; usuwa ściany "AdBlock Detected", neutralizuje skrypty wykrywające.',
    statusOn: 'Ochrona włączona', statusOff: 'Ochrona wyłączona',
    thisSite: 'Ta strona', removedThis: 'Usunięte w tej karcie:',
    allSites: 'Ochrona na wszystkich stronach', allSitesNote: 'Reguły sieci i ukrywanie',
    reload: 'Odśwież stronę', allowedSites: 'Dozwolone strony', reenable: 'Włącz ponownie',
    hint: 'Zmiany działają w pełni po odświeżeniu strony.',
    nocsTitle: 'Rozszerzenie nie działa na tej stronie',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ odśwież, potem odśwież stronę przez Ctrl+F5.',
    noTab: 'Nie znaleziono aktywnej karty.', setupNeeded: 'Wymagana konfiguracja'
  },
  ru: {
    extDescription: 'Блокирует рекламу, трекеры и cookie-баннеры; убирает заграждения «AdBlock Detected», обезвреживает скрипты детекта.',
    statusOn: 'Защита включена', statusOff: 'Защита выключена',
    thisSite: 'Этот сайт', removedThis: 'Удалено в этой вкладке:',
    allSites: 'Защита на всех сайтах', allSitesNote: 'Сетевые правила и скрытие',
    reload: 'Обновить страницу', allowedSites: 'Разрешённые сайты', reenable: 'Включить снова',
    hint: 'Изменения полностью применятся после обновления страницы.',
    nocsTitle: 'Расширение не работает на этой странице',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ обновить, затем обновите страницу по Ctrl+F5.',
    noTab: 'Активная вкладка не найдена.', setupNeeded: 'Требуется настройка'
  },
  uk: {
    extDescription: 'Блокує рекламу, трекери та cookie-банери; прибирає стіни «AdBlock Detected», нейтралізує скрипти виявлення.',
    statusOn: 'Захист увімкнено', statusOff: 'Захист вимкнено',
    thisSite: 'Цей сайт', removedThis: 'Прибрано в цій вкладці:',
    allSites: 'Захист на всіх сайтах', allSitesNote: 'Мережеві правила і приховування',
    reload: 'Оновити сторінку', allowedSites: 'Дозволені сайти', reenable: 'Увімкнути знову',
    hint: 'Зміни повністю застосуються після оновлення сторінки.',
    nocsTitle: 'Розширення не працює на цій сторінці',
    nocsDesc: 'chrome://extensions → Vavix Block ↻ оновити, потім оновіть сторінку через Ctrl+F5.',
    noTab: 'Активну вкладку не знайдено.', setupNeeded: 'Потрібне налаштування'
  },
  ar: {
    extDescription: 'يحجب الإعلانات والمتتبعات ولافتات ملفات تعريف الارتباط؛ يزيل جدران "AdBlock Detected" ويعطّل سكربتات الكشف.',
    statusOn: 'الحماية مُفعّلة', statusOff: 'الحماية موقوفة',
    thisSite: 'هذا الموقع', removedThis: 'المحجوب في هذه علامة التبويب:',
    allSites: 'الحماية على جميع المواقع', allSitesNote: 'قواعد الشبكة والإخفاء',
    reload: 'إعادة تحميل الصفحة', allowedSites: 'المواقع المسموحة', reenable: 'إعادة التفعيل',
    hint: 'تُطبَّق التغييرات بالكامل بعد إعادة تحميل الصفحة.',
    nocsTitle: 'الإضافة لا تعمل على هذه الصفحة',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ أعد التحميل، ثم حدّث الصفحة بـ Ctrl+F5.',
    noTab: 'لم يتم العثور على علامة تبويب نشطة.', setupNeeded: 'الإعداد مطلوب'
  },
  fa: {
    extDescription: 'تبلیغات، ردیاب‌ها و بنرهای کوکی را مسدود می‌کند؛ دیوارهای "AdBlock Detected" را حذف و اسکریپت‌های تشخیص را خنثی می‌کند.',
    statusOn: 'محافظت روشن است', statusOff: 'محافظت خاموش است',
    thisSite: 'این سایت', removedThis: 'مسدودشده در این زبانه:',
    allSites: 'محافظت در همه سایت‌ها', allSitesNote: 'قواعد شبکه و مخفی‌سازی',
    reload: 'بارگذاری دوباره صفحه', allowedSites: 'سایت‌های مجاز', reenable: 'فعال‌سازی دوباره',
    hint: 'تغییرات پس از بارگذاری دوباره صفحه کاملاً اعمال می‌شوند.',
    nocsTitle: 'افزونه در این صفحه کار نمی‌کند',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ بازخوانی، سپس صفحه را با Ctrl+F5 تازه کنید.',
    noTab: 'زبانه فعالی پیدا نشد.', setupNeeded: 'نیاز به راه‌اندازی'
  },
  he: {
    extDescription: 'חוסם מודעות, עוקבים ובאנרים של עוגיות; מסיר חומות "AdBlock Detected" ומנטרל סקריפטים לזיהוי.',
    statusOn: 'ההגנה פעילה', statusOff: 'ההגנה כבויה',
    thisSite: 'אתר זה', removedThis: 'נחסם בלשונית זו:',
    allSites: 'הגנה בכל האתרים', allSitesNote: 'כללי רשת והסתרה',
    reload: 'רענון הדף', allowedSites: 'אתרים מותרים', reenable: 'הפעלה מחדש',
    hint: 'השינויים חלים במלואם לאחר רענון הדף.',
    nocsTitle: 'ההרחבה לא פועלת בדף זה',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ רענון, ואז רעננו את הדף ב-Ctrl+F5.',
    noTab: 'לא נמצאה לשונית פעילה.', setupNeeded: 'נדרשת הגדרה'
  },
  hi: {
    extDescription: 'विज्ञापन, ट्रैकर और कुकी बैनर अवरुद्ध करता है; "AdBlock Detected" दीवारें हटाता है, डिटेक्शन स्क्रिप्ट निष्क्रिय करता है।',
    statusOn: 'सुरक्षा चालू', statusOff: 'सुरक्षा बंद',
    thisSite: 'यह साइट', removedThis: 'इस टैब में रोका गया:',
    allSites: 'सभी साइटों पर सुरक्षा', allSitesNote: 'नेटवर्क नियम और छिपाना',
    reload: 'पेज पुनः लोड करें', allowedSites: 'अनुमत साइटें', reenable: 'फिर से चालू करें',
    hint: 'पेज पुनः लोड करने पर बदलाव पूरी तरह लागू होते हैं।',
    nocsTitle: 'इस पेज पर एक्सटेंशन नहीं चल रहा',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ पुनः लोड करें, फिर Ctrl+F5 से पेज ताज़ा करें।',
    noTab: 'कोई सक्रिय टैब नहीं मिला।', setupNeeded: 'सेटअप आवश्यक'
  },
  bn: {
    extDescription: 'বিজ্ঞাপন, ট্র্যাকার ও কুকি ব্যানার ব্লক করে; "AdBlock Detected" দেয়াল সরায়, ডিটেকশন স্ক্রিপ্ট নিষ্ক্রিয় করে।',
    statusOn: 'সুরক্ষা চালু', statusOff: 'সুরক্ষা বন্ধ',
    thisSite: 'এই সাইট', removedThis: 'এই ট্যাবে আটকেছে:',
    allSites: 'সব সাইটে সুরক্ষা', allSitesNote: 'নেটওয়ার্ক নিয়ম ও লুকানো',
    reload: 'পৃষ্ঠা পুনরায় লোড করুন', allowedSites: 'অনুমোদিত সাইট', reenable: 'আবার চালু করুন',
    hint: 'পৃষ্ঠা পুনরায় লোড করলে পরিবর্তন সম্পূর্ণ প্রযোজ্য হয়।',
    nocsTitle: 'এই পৃষ্ঠায় এক্সটেনশন চলছে না',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ পুনরায় লোড করুন, তারপর Ctrl+F5 দিয়ে পৃষ্ঠা রিফ্রেশ করুন।',
    noTab: 'কোনো সক্রিয় ট্যাব পাওয়া যায়নি।', setupNeeded: 'সেটআপ প্রয়োজন'
  },
  id: {
    extDescription: 'Memblokir iklan, pelacak, dan spanduk cookie; menghapus dinding "AdBlock Detected", menetralkan skrip deteksi.',
    statusOn: 'Proteksi aktif', statusOff: 'Proteksi nonaktif',
    thisSite: 'Situs ini', removedThis: 'Diblokir di tab ini:',
    allSites: 'Proteksi di semua situs', allSitesNote: 'Aturan jaringan dan penyembunyian',
    reload: 'Muat ulang halaman', allowedSites: 'Situs yang diizinkan', reenable: 'Aktifkan kembali',
    hint: 'Perubahan berlaku penuh setelah halaman dimuat ulang.',
    nocsTitle: 'Ekstensi tidak berjalan di halaman ini',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ muat ulang, lalu segarkan halaman dengan Ctrl+F5.',
    noTab: 'Tab aktif tidak ditemukan.', setupNeeded: 'Penyiapan diperlukan'
  },
  ms: {
    extDescription: 'Menyekat iklan, penjejak dan sepanduk kuki; membuang dinding "AdBlock Detected", meneutralkan skrip pengesanan.',
    statusOn: 'Perlindungan aktif', statusOff: 'Perlindungan mati',
    thisSite: 'Laman ini', removedThis: 'Disekat dalam tab ini:',
    allSites: 'Perlindungan di semua laman', allSitesNote: 'Peraturan rangkaian dan penyembunyian',
    reload: 'Muat semula halaman', allowedSites: 'Laman dibenarkan', reenable: 'Aktifkan semula',
    hint: 'Perubahan terpakai sepenuhnya selepas halaman dimuat semula.',
    nocsTitle: 'Sambungan tidak berfungsi di halaman ini',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ muat semula, kemudian segar halaman dengan Ctrl+F5.',
    noTab: 'Tab aktif tidak ditemui.', setupNeeded: 'Persediaan diperlukan'
  },
  th: {
    extDescription: 'บล็อกโฆษณา ตัวติดตาม และแบนเนอร์คุกกี้ ลบกำแพง "AdBlock Detected" และเพิกถอนสคริปต์ตรวจจับ',
    statusOn: 'การป้องกันเปิดอยู่', statusOff: 'การป้องกันปิดอยู่',
    thisSite: 'ไซต์นี้', removedThis: 'ถูกบล็อกในแท็บนี้:',
    allSites: 'ป้องกันทุกไซต์', allSitesNote: 'กฎเครือข่ายและการซ่อน',
    reload: 'โหลดหน้าเว็บใหม่', allowedSites: 'ไซต์ที่อนุญาต', reenable: 'เปิดใช้อีกครั้ง',
    hint: 'การเปลี่ยนแปลงมีผลเต็มที่หลังโหลดหน้าเว็บใหม่',
    nocsTitle: 'ส่วนขยายไม่ทำงานในหน้านี้',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ โหลดใหม่ แล้วกด Ctrl+F5 เพื่อรีเฟรชหน้า',
    noTab: 'ไม่พบแท็บที่ใช้งานอยู่', setupNeeded: 'ต้องตั้งค่า'
  },
  vi: {
    extDescription: 'Chặn quảng cáo, trình theo dõi và biểu ngữ cookie; gỡ tường "AdBlock Detected", vô hiệu hóa tập lệnh phát hiện.',
    statusOn: 'Bảo vệ đang bật', statusOff: 'Bảo vệ đang tắt',
    thisSite: 'Trang này', removedThis: 'Đã chặn trong thẻ này:',
    allSites: 'Bảo vệ trên mọi trang', allSitesNote: 'Quy tắc mạng và ẩn phần tử',
    reload: 'Tải lại trang', allowedSites: 'Trang được phép', reenable: 'Bật lại',
    hint: 'Thay đổi có hiệu lực đầy đủ sau khi tải lại trang.',
    nocsTitle: 'Tiện ích không chạy trên trang này',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ tải lại, rồi làm mới trang bằng Ctrl+F5.',
    noTab: 'Không tìm thấy thẻ đang hoạt động.', setupNeeded: 'Cần thiết lập'
  },
  ja: {
    extDescription: '広告、トラッカー、Cookieバナーをブロック。「AdBlock Detected」の壁を取り除き、検出スクリプトを無効化します。',
    statusOn: '保護オン', statusOff: '保護オフ',
    thisSite: 'このサイト', removedThis: 'このタブでブロック:',
    allSites: 'すべてのサイトで保護', allSitesNote: 'ネットワークルールと非表示',
    reload: 'ページを再読み込み', allowedSites: '許可したサイト', reenable: '再有効化',
    hint: '変更はページ再読み込み後に完全に適用されます。',
    nocsTitle: 'このページでは拡張機能が動作していません',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ 更新し、Ctrl+F5 でページを再読み込みしてください。',
    noTab: 'アクティブなタブが見つかりません。', setupNeeded: '設定が必要です'
  },
  ko: {
    extDescription: '광고, 추적기, 쿠키 배너를 차단합니다. "AdBlock Detected" 배너를 제거하고 탐지 스크립트를 무력화합니다.',
    statusOn: '보호 켜짐', statusOff: '보호 꺼짐',
    thisSite: '이 사이트', removedThis: '이 탭에서 차단:',
    allSites: '모든 사이트에서 보호', allSitesNote: '네트워크 규칙 및 숨김',
    reload: '페이지 새로고침', allowedSites: '허용한 사이트', reenable: '다시 켜기',
    hint: '페이지를 새로고침하면 변경 사항이 완전히 적용됩니다.',
    nocsTitle: '이 페이지에서 확장 프로그램이 작동하지 않습니다',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ 새로고침 후 Ctrl+F5로 페이지를 새로고침하세요.',
    noTab: '활성 탭을 찾을 수 없습니다.', setupNeeded: '설정 필요'
  },
  zh_CN: {
    extDescription: '拦截广告、跟踪器和 Cookie 横幅；移除"AdBlock Detected"拦截墙，停用检测脚本。',
    statusOn: '保护已开启', statusOff: '保护已关闭',
    thisSite: '此站点', removedThis: '在此标签页中拦截：',
    allSites: '在所有站点保护', allSitesNote: '网络规则与元素隐藏',
    reload: '刷新页面', allowedSites: '已允许的站点', reenable: '重新启用',
    hint: '刷新页面后更改才会完全生效。',
    nocsTitle: '扩展程序未在此页面运行',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ 重新加载，然后按 Ctrl+F5 刷新页面。',
    noTab: '未找到活动标签页。', setupNeeded: '需要设置'
  },
  zh_TW: {
    extDescription: '封鎖廣告、追蹤器與 Cookie 橫幅；移除「AdBlock Detected」封鎖牆，停用偵測指令碼。',
    statusOn: '保護已開啟', statusOff: '保護已關閉',
    thisSite: '此網站', removedThis: '在此分頁中封鎖：',
    allSites: '在所有網站保護', allSitesNote: '網路規則與元素隱藏',
    reload: '重新載入頁面', allowedSites: '已允許的網站', reenable: '重新啟用',
    hint: '重新載入頁面後變更才會完全生效。',
    nocsTitle: '擴充功能未在此頁面運作',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ 重新載入，然後按 Ctrl+F5 重新整理頁面。',
    noTab: '找不到作用中的分頁。', setupNeeded: '需要設定'
  },
  sv: {
    extDescription: 'Blockerar annonser, spårare och cookie-banners; tar bort "AdBlock Detected"-väggar, neutraliserar detekteringsskript.',
    statusOn: 'Skydd på', statusOff: 'Skydd av',
    thisSite: 'Denna sida', removedThis: 'Blockerat i denna flik:',
    allSites: 'Skydd på alla sajter', allSitesNote: 'Nätverksregler och döljande',
    reload: 'Ladda om sidan', allowedSites: 'Tillåtna sajter', reenable: 'Aktivera igen',
    hint: 'Ändringar gäller fullt ut efter sidladdning.',
    nocsTitle: 'Tillägget körs inte på denna sida',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ ladda om, uppdatera sedan sidan med Ctrl+F5.',
    noTab: 'Ingen aktiv flik hittades.', setupNeeded: 'Konfiguration krävs'
  },
  da: {
    extDescription: 'Blokerer annoncer, trackere og cookie-bannere; fjerner "AdBlock Detected"-vægge, neutraliserer detekteringsscripts.',
    statusOn: 'Beskyttelse slået til', statusOff: 'Beskyttelse slået fra',
    thisSite: 'Dette sted', removedThis: 'Blokeret i dette faneblad:',
    allSites: 'Beskyttelse på alle steder', allSitesNote: 'Netværksregler og skjulning',
    reload: 'Genindlæs siden', allowedSites: 'Tilladte steder', reenable: 'Aktivér igen',
    hint: 'Ændringer gælder helt efter genindlæsning.',
    nocsTitle: 'Udvidelsen kører ikke på denne side',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ genindlæs, og opdater siden med Ctrl+F5.',
    noTab: 'Ingen aktiv faneblad fundet.', setupNeeded: 'Opsætning påkrævet'
  },
  fi: {
    extDescription: 'Estää mainokset, seuraimet ja evästebannerit; poistaa "AdBlock Detected"-seinät, neutraloi tunnistusskriptit.',
    statusOn: 'Suojaus päällä', statusOff: 'Suojaus pois',
    thisSite: 'Tämä sivusto', removedThis: 'Estetty tässä välilehdessä:',
    allSites: 'Suojaus kaikilla sivustoilla', allSitesNote: 'Verkkosäännöt ja piilotus',
    reload: 'Lataa sivu uudelleen', allowedSites: 'Sallitut sivustot', reenable: 'Ota uudelleen käyttöön',
    hint: 'Muutokset tulevat voimaan sivun lataamisen jälkeen.',
    nocsTitle: 'Laajennus ei toimi tällä sivulla',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ lataa uudelleen ja päivitä sivu Ctrl+F5:llä.',
    noTab: 'Aktiivista välilehteä ei löytynyt.', setupNeeded: 'Määritys vaaditaan'
  },
  no: {
    extDescription: 'Blokkerer annonser, sporere og cookie-bannere; fjerner "AdBlock Detected"-vegger, nøytraliserer deteksjonsskript.',
    statusOn: 'Beskyttelse på', statusOff: 'Beskyttelse av',
    thisSite: 'Dette nettstedet', removedThis: 'Blokkert i denne fanen:',
    allSites: 'Beskyttelse på alle nettsteder', allSitesNote: 'Nettverksregler og skjuling',
    reload: 'Last inn siden på nytt', allowedSites: 'Tillatte nettsteder', reenable: 'Aktiver igjen',
    hint: 'Endringer trer fullt i kraft etter sidelasting.',
    nocsTitle: 'Utvidelsen kjører ikke på denne siden',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ last inn på nytt, og oppdater siden med Ctrl+F5.',
    noTab: 'Ingen aktiv fane funnet.', setupNeeded: 'Oppsett kreves'
  },
  cs: {
    extDescription: 'Blokuje reklamy, trackery a cookie bannery; odstraňuje zdi "AdBlock Detected", neutralizuje detekční skripty.',
    statusOn: 'Ochrana zapnuta', statusOff: 'Ochrana vypnuta',
    thisSite: 'Tento web', removedThis: 'Blokováno v této kartě:',
    allSites: 'Ochrana na všech webech', allSitesNote: 'Síťová pravidla a skrývání',
    reload: 'Znovu načíst stránku', allowedSites: 'Povolené weby', reenable: 'Znovu povolit',
    hint: 'Změny se plně projeví po znovunačtení stránky.',
    nocsTitle: 'Rozšíření na této stránce neběží',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ znovu načíst, pak obnovte stránku pomocí Ctrl+F5.',
    noTab: 'Aktivní karta nebyla nalezena.', setupNeeded: 'Vyžaduje nastavení'
  },
  el: {
    extDescription: 'Αποκλείει διαφημίσεις, ιχνηλάτες και banner cookie· αφαιρεί τους τοίχους "AdBlock Detected", εξουδετερώνει σκριπτ εντοπισμού.',
    statusOn: 'Προστασία ενεργή', statusOff: 'Προστασία ανενεργή',
    thisSite: 'Αυτός ο ιστότοπος', removedThis: 'Αποκλείστηκε σε αυτή την καρτέλα:',
    allSites: 'Προστασία σε όλους τους ιστότοπους', allSitesNote: 'Κανόνες δικτύου και απόκρυψη',
    reload: 'Επαναφόρτωση σελίδας', allowedSites: 'Επιτρεπόμενοι ιστότοποι', reenable: 'Επανενεργοποίηση',
    hint: 'Οι αλλαγές ισχύουν πλήρως μετά την επαναφόρτωση.',
    nocsTitle: 'Η επέκταση δεν εκτελείται σε αυτή τη σελίδα',
    nocsDesc: 'chrome://extensions ← Vavix Block ↻ επαναφόρτωση, μετά ανανεώστε τη σελίδα με Ctrl+F5.',
    noTab: 'Δεν βρέθηκε ενεργή καρτέλα.', setupNeeded: 'Απαιτείται ρύθμιση'
  }
};

/* ---------- üretim + doğrulama ---------- */
const root = path.join(__dirname, '..');
const KEY_TEMPLATE = Object.keys(T.en);
let ok = true;

for (const loc of LOCALES) {
  const t = T[loc];
  if (!t) { console.log('HATA: çeviri tablosunda yok → ' + loc); ok = false; continue; }
  for (const k of KEY_TEMPLATE) {
    if (typeof t[k] !== 'string' || !t[k]) { console.log('HATA: ' + loc + ' → anahtar eksik: ' + k); ok = false; }
  }
  if (t.extDescription && t.extDescription.length > 132) {
    console.log('HATA: ' + loc + ' açıklama 132 krk aşıyor (' + t.extDescription.length + ')'); ok = false;
  }
  const dir = path.join(root, '_locales', loc);
  fs.mkdirSync(dir, { recursive: true });
  const out = {};
  for (const [k, v] of Object.entries(t)) out[k] = { message: v };
  fs.writeFileSync(path.join(dir, 'messages.json'), JSON.stringify(out, null, 2));
}
console.log('OK _locales: ' + LOCALES.length + ' dil üretildi (' + LOCALES.join(', ') + ')');
console.log(ok ? 'i18n DOĞRULAMA TAMAM' : 'i18n SORUNLAR VAR');
process.exit(ok ? 0 : 1);
