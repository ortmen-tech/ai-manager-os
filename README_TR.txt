AI MANAGER OS — V2.0 / WORKLOAD & WORKFORCE
==========================================
Güncelleme: 2027 (JH = Jour-Homme).

MEVCUT GITHUB UYGULAMASINI GÜNCELLE
1. Önce mevcut uygulamada Settings > Export JSON ile tüm verilerin yedeğini al.
2. Arka plan senkronizasyonunu tamamla. Telefon/PC'de yerel kayıtlar bekliyorsa önce
   kaydet ve senkronize et. Uygulamanın GitHub repo köküne ZIP içindeki ön yüz
   dosyalarını yükle: index.html, app.js, styles.css, sw.js, manifest.webmanifest,
   icon-192.png, icon-512.png, inflate.js, budget-import.js, wlwf.js.
   Mevcut dosyaların üzerine yazılacak, yeni dosyalar eklenecek.
3. Commit changes. GitHub Pages yayınlandıktan sonra PC ve iPhone'da yenile;
   gerekirse iPhone uygulamasını kapatıp tekrar aç.
4. Workload & Workforce içinde 2027 Budget / Allocation / Budget overview /
   Working calendar / Legacy records görünmeli.
5. Cloudflare Worker ve D1 ayarlarını değiştirme. Bu sürüm mevcut schema:1
   çalışma alanı JSON'una yeni wlwf alanını ekler. Eski V1 workload kayıtları
   Legacy records içinde korunur. Yeni plandaki JH hesaplarına karışmaz.
   Her iki cihazı da yeni sürüme yükselt; eski cihazla Clear all / eski JSON
   import kullanma. Cloud sync, revision çakışması durumunda üzerine yazmaz.

BÜTÇE YÜKLE
- Workload & Workforce > Import budget Excel.
- Excel dosyasını seç (.xlsx, en fazla 15 MB). Dosya tarayıcıda okunur.
- BD sayfası öncelikli. Başlıklar konumdan bağımsız bulunur: GD, PI, PI Nom,
  JU Code, JU Nom, 2027_01 ... 2027_12. Başlık satırı ilk 50 satırda olmalı.
  2028 ve önceki dönemlerden gelen kolonlar kullanılmaz.
- 2027 boş hücreler = 0 JH; negatifler azaltım olarak korunur.
- 2027 bütçe satırı kimliği GD + PI + JU Code + JU Nom. Yinelenen kimlik,
  zorunlu kolon eksikliği, tamamlanmamış kimlik ya da geçersiz JH varsa
  yükleme reddedilir (eski bütçe ve planlar korunur). Excel formüllerinin
  hesaplanmış değerleri dosyada bulunmalıdır.
- Özet kontrolünü onayla. Revize dosya yeni bütçe tutarlarını günceller,
  eski atamalar korunur. Yeni dosyada yer almayan fakat kullanılmış
  satırlar sıfır bütçeli, kaldırılmış satır olarak işaretlenir.
- Kaynak Excel GitHub'a yüklenmez. İzin verilen uygulama kayıtları, erişim
  token'ı ile korunan mevcut D1 çalışma alanına senkronize edilir.
  AI Coach bağlamına 2027 bütçe ve atamaları dahil edilmez.

AYLIK PLANLAMA
- Working calendar ekranından şirket takvimindeki 2027 aylık JH kotalarını gir.
  Varsayılan hafta içi günleri sayar, resmi tatilleri veya şirketin
  kapanışlarını otomatik düşmez. Kotayı ay bazında elle güncelle.
- Allocation > ay + çalışan > GD / PI / JU Code / JU Nom seç > JH gir.
  Aylık ve yıllık kalan bütçeyi yeni girişten önce ve sonra gör.
- Add to plan ile taslak satıra ekle; ayrı Leave ve Training satırları
  çalışanın kotasını doldurur, proje bütçesini tüketmez.
- Save monthly plan ile o çalışan ve ayın planı kaydedilir. Aşımda
  uyarı ve onay gösterilir; devam edilebilir. Yeni ayda önceki ayın
  proje kayıtları taslak olarak kopyalanır. İzin ve eğitim kopyalanmaz.
  Taslak bütçeyi tüketmez; sadece kayıtlı planlar diğer çalışanların
  bütçesinden düşer.
- Budget overview: 12 aylık WL/WF, seçili ayın çalışan kota kontrolü,
  departman/proje/JU filtreleri ve yıllık bütçe aşımı (kırmızı).
- Rutin olarak Settings > Export JSON ile yedek al.

Bu sürüm ücretsiz Cloudflare Workers AI entegrasyonunu korur.
Worker'da ayrıca ücretli OpenAI anahtarı gerekmiyor. Cloudflare Free
kotasını aşarsan istekler durur. Uygulamanın veritabanı limiti mevcut
Worker'da 1 MB JSON çalışma alanıdır.
