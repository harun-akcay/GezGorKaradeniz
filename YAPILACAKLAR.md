# GezGör Karadeniz – Yapılacaklar

Son teslim: **25.12.2026** (Google Classroom, `AdSoyad_OgrenciNo.zip`)
Kural: Sadece HTML + CSS + JavaScript. Kütüphane yok (Bootstrap, Tailwind, jQuery, Leaflet…). Google Fonts ve ikon serbest.

Her madde bitince `[x]` yapılır ve ayrı bir commit atılır.

## 1. Ortak yapı (tüm sayfalar)
- [x] Ortak menüde tüm sayfaların bağlantıları (Harita, Gezilecek Yerler, İletişim)
- [x] Mobilde açılıp kapanan menü (hamburger düğmesi, `classList`)
- [x] Karanlık mod düğmesi, tercih `localStorage`'da saklanır
- [x] Ortak kodlar `js/ortak.js` dosyasında

## 2. Gezilecek yer verisi
- [x] `data/yerler.json`: her yer için ad, il, ilçe, tür (yayla, göl, şelale, tarihi…), kısa açıklama, Wikipedia sayfa adı
- [x] Önce birkaç il ile dene, Wikipedia API'den fotoğraf ve özet geliyor mu kontrol et
- [x] 18 ilin hepsini doldur (70 yer, hepsi Wikipedia ile doğrulandı) (Harun listeyi kontrol eder: doğru mu, eksik mi)

## 3. Harita sayfası (`index.html`)
- [x] İl panelinde o ilin gezilecek yerleri
- [x] Gezilecek yeri olan ilçeler haritada farklı renkte
- [x] İlçeye tıklayınca o ilçedeki yerler listelenir
- [x] Yer kartına tıklayınca detay penceresi: büyük fotoğraf, galeri, Wikipedia'dan uzun bilgi (ek özellik)
- [x] İlin anlık hava durumu ve 3 günlük tahmin (Open-Meteo API, anahtarsız)

## 4. Gezilecek Yerler sayfası (`yerler.html`)
- [x] Yer kartları `data/yerler.json`'dan `createElement` ile (`article`, görsel, `alt`)
- [x] Fotoğraf ve özet Wikipedia API'den; yükleniyor ve hata durumları
- [x] Karta tıklayınca aynı detay penceresi açılsın (yerDetayiniAc, js/ortak.js)
- [x] İl ve türe göre filtre + arama kutusu
- [x] Favori düğmesi (`localStorage`) ve "Sadece favoriler" filtresi

## 5. İletişim / Yer öner sayfası (`iletisim.html`)
- [x] Form: ad (`required`, `minlength`), e-posta (`type="email"`), il seçimi, mesaj
- [x] Gönderimde JS doğrulaması (`preventDefault`), hata mesajı alanın yanında
- [x] Başarılı gönderimde geri bildirim
- [x] Form taslağı `localStorage`'da saklanır

## 6. Görseller
- [x] `img/` klasörü: logo ve favicon (SVG, elle çizildi)

## 7. Son kontroller
- [x] Telefon, tablet ve masaüstünde test (320, 375, 768, 1024, 1440 px; taşma yok)
- [x] Hiçbir yerde `innerHTML` ile kullanıcı girdisi yazılmadığını kontrol et (projede hiç `innerHTML` yok)
- [x] HTML içinde `onclick` gibi satır içi olay olmadığını kontrol et (yok; kütüphane, CDN ve API anahtarı da yok)
- [x] Erişilebilirlik: tüm görsellerde alt, tüm alanlarda etiket, tekrar eden id yok, harita klavyeyle kullanılabiliyor

## 8. Yayına alma ve teslim
- [ ] GitHub Pages'te yayına al
- [ ] README: canlı link, GitHub linki, amaç, sayfalar, gereksinim–dosya–satır tablosu, API'ler, ekran görüntüleri
- [ ] README: yapay zekâ kullanım beyanı (Claude nerede, nasıl kullanıldı)
- [ ] Zip hazırla ve Classroom'a yükle
