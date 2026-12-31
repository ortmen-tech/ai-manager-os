AI MANAGER OS — V1.0 / COMMAND CENTER
====================================
Bu sürüm tek yönetici için hazırlanmış responsive PWA'dır. Arayüz İngilizce,
yerel yönetim uyarıları ve canlı AI yanıtları Türkçedir. Takma isimlerle kayıt yapılır.
Örnek veriler kurgusaldır; ilk açılışta gerçek veri yoktur.

1. HEMEN DENEME
ZIP'i aç. index.html'yi PC'de açarak temel arayüzü deneyebilirsin.
PWA/çevrimdışı kullanım ve bulut bağlantısı için HTTPS yayın gereklidir.

2. GITHUB PAGES
GitHub'da yeni bir repo oluştur. AI_Manager_OS_v1_0 klasörünün İÇİNDEKİ
index.html, styles.css, app.js, manifest.webmanifest, sw.js, icon dosyalarını
repo köküne yükle. İstersen README_TR.txt ve backend klasörünü de ekleyebilirsin.
Settings > Pages > Deploy from a branch > main / (root) üzerinden yayınla.
GitHub Pages üzerinde yayımlanan kod, site erişimi olan kişilerce okunabilir.
Gerçek çalışan verilerini veya erişim token'ını repo içine yazma.
iPhone: Safari'de yayın adresini aç, Paylaş > Ana Ekrana Ekle.
PC: tarayıcıda aynı adresi aç; destekleniyorsa uygulama olarak yükle.
Bulut kurulmadan kayıtlar cihaz/tarayıcı bazında ayrıdır. Export/Import ile
manuel taşıyabilirsin. Tarayıcı depolaması silinirse yerel kayıtlar kaybolabilir.
Düzenli JSON yedeği al.

3. OPSİYONEL BULUT + GERÇEK AI (BİR SONRAKİ KURULUM)
Backend örneği bu pakettedir; henüz herhangi bir hesaba dağıtılmadı.
Cloudflare'da D1 veritabanı oluştur ve backend/schema.sql sorgusunu çalıştır.
Worker oluştur, backend/worker.js içeriğini ES module olarak yükle.
D1 veritabanını Worker'a DB adıyla bağla.
Worker değişkenleri:
APP_ORIGIN : yayın adresinin SADECE origin'i, örn. https://kullanici.github.io
WORKSPACE_TOKEN : uzun rastgele benzersiz gizli token (Secret).
OPENAI_API_KEY : canlı AI istersen OpenAI API anahtarı (Secret).
OPENAI_MODEL : OpenAI hesabında kullanılabilir Responses API destekleyen model.
API çağrıları OpenAI hesabındaki kota/ücretlendirmeye tabidir.
Worker'ı deploy et. Uygulama Settings ekranında Worker HTTPS URL'sini ve
WORKSPACE_TOKEN değerini gir, Save connection ile kaydet.
İlk cihaz: Push to cloud (bulut boşsa).
İkinci cihaz: aynı bilgilerle Save connection + Pull from cloud.
Auto-sync seçeneği açıkken değişiklikler senkronize edilir; çakışmada
sessizce üzerine yazılmaz. Çakışma olduğunda yerel JSON yedeği alıp
bulut kaydını kontrol et ve gerektiğinde Pull from cloud yap.
Token cihazda tarayıcı depolamasında tutulur; paylaşma, ortak cihazda kullanma.
Worker tek yöneticiye ait bir çalışma alanı içindir. Ayrı kullanıcı hesapları,
rol bazlı yetkilendirme ve ortak ekip erişimi bu sürümde yoktur.
AI Manager Coach > Ask coach gerçek AI bağlantısı gerektirir. Sol taraftaki
yerel uyarılar ağsız çalışır. "Include pseudonymous workspace records"
işaretlenmeden uygulama kayıtları AI'a gönderilmez, yalnızca soru gönderilir.
İşaretlenirse çalışma alanındaki kayıtlar istekle beraber gönderilir.
Takma isim kullanmak tek başına anonimlik sağlamaz; gizli/kişisel bilgileri
girmemeye dikkat et. İnsanlarla ilgili önemli kararları AI çıktısına bırakma.

4. MODÜLLER
Dashboard, My Team, 1:1 Meetings, Action Tracker, Workload & Workforce,
AI Manager Coach, Manager Journal, Reports, Settings.
Silme işlemleri onay gerektirir; bağlı kayıtları bulunan profil silinemez.
