AI MANAGER OS V2.1 — BÜTÇE KOLON EŞLEMESİ
========================================
V2.0 üzerine küçük güncelleme.

1. Mevcut uygulamada Settings > Export JSON ile yedek al.
   PC ve iPhone senkronizasyonunun tamamlanmasını bekle.
2. GitHub repo köküne bu ZIP'teki budget-import.js, wlwf.js ve sw.js
   dosyalarını yükle; eski dosyaların üzerine yaz. Commit changes.
3. GitHub Pages yayını tamamlanınca her iki cihazda uygulamayı yenile.
4. Workload & Workforce > Import revised Excel ile aynı güncel bütçe
   Excel dosyasını tekrar yükle; 2027 bütçesi ve atamaları kontrol et.

Yeni başlık eşlemesi (Excel'de kolon konumu değişse bile başlık tanınır):
- Department = DMM (J)
- Project Code = Code DPG (D)
- Project Name = PI Nom (B)
- Job Unit = JU Code (R)
- Task = JU Nom (S)
- 2027_01 ... 2027_12 = JH bütçesi. 2028 kullanılmaz.

İlk yeniden yüklemede eski GD + PI + JU Code + JU Nom ile eşleşen biricik
satırlardaki kayıtlı atamalar yeni DMM + Code DPG + JU Code + JU Nom
kimliğine taşınır, JH miktarları değiştirilmez. Eski GD/PI başlıkları
dosyada bulunuyorsa yalnızca geçiş eşlemesinde kullanılır.
Eşleştirilemeyen veya belirsiz eski satırlar mevcut atamalarıyla
korunur ve sıfır bütçeli kaldırılmış satır olarak gösterilir; silinmez.
Yükleme öncesi kaç atamanın taşınacağı onay penceresinde görünür.
Yeni dosyanın başlıkları doğru değilse yükleme reddedilir.
Cloudflare Worker veya D1 tarafında değişiklik gerekmez.
