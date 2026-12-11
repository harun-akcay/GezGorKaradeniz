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
- [ ] 18 ilin hepsini doldur (şu an: Trabzon, Rize, Artvin, Bolu) (Harun listeyi kontrol eder: doğru mu, eksik mi)

## 3. Harita sayfası (`index.html`)
- [x] İl panelinde o ilin gezilecek yerleri
- [x] Gezilecek yeri olan ilçeler haritada farklı renkte
- [x] İlçeye tıklayınca o ilçedeki yerler listelenir
- [x] Yer kartına tıklayınca detay penceresi: büyük fotoğraf, galeri, Wikipedia'dan uzun bilgi (ek özellik)
- [ ] İlin anlık hava durumu (Open-Meteo API, anahtarsız)

## 4. Gezilecek Yerler sayfası (`yerler.html`)
- [ ] Yer kartları `data/yerler.json`'dan `createElement` ile (`article`, görsel, `alt`)
- [ ] Fotoğraf ve özet Wikipedia API'den; yükleniyor ve hata durumları
- [ ] Karta tıklayınca aynı detay penceresi açılsın (yerDetayiniAc, js/ortak.js)
- [ ] İl ve türe göre filtre + arama kutusu
- [ ] Favori düğmesi (`localStorage`) ve "Sadece favoriler" filtresi

## 5. İletişim / Yer öner sayfası (`iletisim.html`)
- [ ] Form: ad (`required`, `minlength`), e-posta (`type="email"`), il seçimi, mesaj
- [ ] Gönderimde JS doğrulaması (`preventDefault`), hata mesajı alanın yanında
- [ ] Başarılı gönderimde geri bildirim
- [ ] Form taslağı `localStorage`'da saklanır

## 6. Görseller
- [ ] `img/` klasörü: logo ve favicon

## 7. Son kontroller
- [ ] Telefon, tablet ve masaüstünde test
- [ ] Hiçbir yerde `innerHTML` ile kullanıcı girdisi yazılmadığını kontrol et
- [ ] HTML içinde `onclick` gibi satır içi olay olmadığını kontrol et

## 8. Yayına alma ve teslim
- [ ] GitHub Pages'te yayına al
- [ ] README: canlı link, GitHub linki, amaç, sayfalar, gereksinim–dosya–satır tablosu, API'ler, ekran görüntüleri
- [ ] README: yapay zekâ kullanım beyanı (Claude nerede, nasıl kullanıldı)
- [ ] Zip hazırla ve Classroom'a yükle
