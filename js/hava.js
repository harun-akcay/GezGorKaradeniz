/* ==========================================================
   GezGör Karadeniz – hava durumu (harita sayfası)
   Open-Meteo API: ücretsiz, anahtar gerektirmez (https://open-meteo.com)
   - İl merkezinin koordinatları data/il-ilce-adlari.json dosyasındadır
   - Anlık sıcaklık, hissedilen sıcaklık, nem, rüzgâr ve 3 günlük tahmin
   - Aynı il 10 dakika içinde tekrar açılırsa API'ye yeniden gidilmez
   ========================================================== */

const HAVA_API_ADRESI = "https://api.open-meteo.com/v1/forecast";
const HAVA_ONBELLEK_SURESI = 10 * 60 * 1000; // 10 dakika (milisaniye)

// WMO hava kodlarının Türkçe karşılıkları ve simgeleri
const HAVA_KODLARI = {
  0: ["Açık", "☀️"],
  1: ["Az bulutlu", "🌤️"],
  2: ["Parçalı bulutlu", "⛅"],
  3: ["Kapalı", "☁️"],
  45: ["Sisli", "🌫️"],
  48: ["Kırağılı sis", "🌫️"],
  51: ["Hafif çisenti", "🌦️"],
  53: ["Çisenti", "🌦️"],
  55: ["Yoğun çisenti", "🌧️"],
  56: ["Donan çisenti", "🌧️"],
  57: ["Yoğun donan çisenti", "🌧️"],
  61: ["Hafif yağmurlu", "🌦️"],
  63: ["Yağmurlu", "🌧️"],
  65: ["Kuvvetli yağmurlu", "🌧️"],
  66: ["Donan yağmur", "🌧️"],
  67: ["Kuvvetli donan yağmur", "🌧️"],
  71: ["Hafif karlı", "🌨️"],
  73: ["Karlı", "❄️"],
  75: ["Yoğun kar", "❄️"],
  77: ["Kar taneleri", "🌨️"],
  80: ["Hafif sağanak", "🌦️"],
  81: ["Sağanak yağışlı", "🌧️"],
  82: ["Kuvvetli sağanak", "⛈️"],
  85: ["Hafif kar sağanağı", "🌨️"],
  86: ["Kuvvetli kar sağanağı", "❄️"],
  95: ["Gök gürültülü fırtına", "⛈️"],
  96: ["Dolulu fırtına", "⛈️"],
  99: ["Kuvvetli dolulu fırtına", "⛈️"],
};

const havaKutusu = document.getElementById("hava-icerik");
const havaOnbellegi = new Map(); // ilId -> { zaman, veri }
let ilKonumlari = null; // { rize: [41.02, 40.52], ... }
let havaIstekNo = 0; // eski bir yanıt yeni seçilen ilin üstüne yazılmasın

function havaKodu(kod, gunduzMu = true) {
  const [metin, simge] = HAVA_KODLARI[kod] || ["Bilinmiyor", "🌡️"];
  // Gece açık havada güneş yerine ay göster
  return { metin, simge: kod === 0 && !gunduzMu ? "🌙" : simge };
}

async function konumlariYukle() {
  if (ilKonumlari) {
    return ilKonumlari;
  }
  const yanit = await fetch(IL_ILCE_ADLARI_ADRESI);
  if (!yanit.ok) {
    throw new Error("Sunucu yanıtı: " + yanit.status);
  }
  const iller = await yanit.json();
  ilKonumlari = {};
  for (const il of iller) {
    ilKonumlari[il.id] = il.konum;
  }
  return ilKonumlari;
}

async function havaDurumuGetir(ilId) {
  const kayit = havaOnbellegi.get(ilId);
  if (kayit && Date.now() - kayit.zaman < HAVA_ONBELLEK_SURESI) {
    return kayit.veri;
  }

  const konumlar = await konumlariYukle();
  const konum = konumlar[ilId];
  if (!konum) {
    throw new Error("Bu ilin konumu bilinmiyor: " + ilId);
  }

  const parametreler = new URLSearchParams({
    latitude: konum[0],
    longitude: konum[1],
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "Europe/Istanbul",
    forecast_days: "3",
  });
  const yanit = await fetch(HAVA_API_ADRESI + "?" + parametreler);
  if (!yanit.ok) {
    throw new Error("Open-Meteo yanıtı: " + yanit.status);
  }
  const veri = await yanit.json();
  havaOnbellegi.set(ilId, { zaman: Date.now(), veri });
  return veri;
}

/* ---------- Ekrana yazma ---------- */

function yeniOge(etiket, sinif, metin) {
  const oge = document.createElement(etiket);
  if (sinif) oge.className = sinif;
  if (metin !== undefined) oge.textContent = metin;
  return oge;
}

function havaKutusunuBosalt() {
  while (havaKutusu.firstChild) {
    havaKutusu.removeChild(havaKutusu.firstChild);
  }
}

// "Bugün", "Yarın", sonra gün adı (Cumartesi…)
function gunAdi(tarihMetni, sira) {
  if (sira === 0) return "Bugün";
  if (sira === 1) return "Yarın";
  return new Date(tarihMetni + "T12:00").toLocaleDateString("tr-TR", { weekday: "long" });
}

function havayiCiz(ilAdi, veri) {
  havaKutusunuBosalt();
  const simdi = veri.current;
  const durum = havaKodu(simdi.weather_code, simdi.is_day === 1);

  // Anlık durum
  const anlik = yeniOge("div", "hava-anlik");
  const simge = yeniOge("span", "hava-simge", durum.simge);
  simge.setAttribute("aria-hidden", "true");
  const sicaklik = yeniOge("p", "hava-sicaklik", Math.round(simdi.temperature_2m) + "°C");
  const aciklama = yeniOge("p", "hava-aciklama", durum.metin);
  const yer = yeniOge("p", "hava-yer", ilAdi + " merkez, şu an");
  const metinler = yeniOge("div");
  metinler.append(sicaklik, aciklama, yer);
  anlik.append(simge, metinler);

  // Ayrıntılar: hissedilen, nem, rüzgâr
  const ayrintilar = yeniOge("dl", "hava-ayrinti");
  const satirlar = [
    ["Hissedilen", Math.round(simdi.apparent_temperature) + "°C"],
    ["Nem", simdi.relative_humidity_2m + "%"],
    ["Rüzgâr", Math.round(simdi.wind_speed_10m) + " km/sa"],
  ];
  for (const [baslik, deger] of satirlar) {
    const kutu = yeniOge("div");
    kutu.append(yeniOge("dt", null, baslik), yeniOge("dd", null, deger));
    ayrintilar.appendChild(kutu);
  }

  // 3 günlük tahmin
  const tahmin = yeniOge("ol", "hava-tahmin");
  tahmin.setAttribute("aria-label", "3 günlük tahmin");
  veri.daily.time.forEach((tarih, sira) => {
    const gun = havaKodu(veri.daily.weather_code[sira]);
    const satir = yeniOge("li");
    const gunSimge = yeniOge("span", "hava-simge-kucuk", gun.simge);
    gunSimge.setAttribute("aria-hidden", "true");
    const yagis = veri.daily.precipitation_probability_max[sira];
    satir.append(
      yeniOge("span", "hava-gun", gunAdi(tarih, sira)),
      gunSimge,
      yeniOge("span", "gorunmez", gun.metin + ", "),
      yeniOge("span", "hava-derece",
        Math.round(veri.daily.temperature_2m_max[sira]) + "° / " + Math.round(veri.daily.temperature_2m_min[sira]) + "°"),
      yeniOge("span", "hava-yagis", yagis === null ? "" : "☔ %" + yagis)
    );
    tahmin.appendChild(satir);
  });

  havaKutusu.append(anlik, ayrintilar, tahmin);
}

// Harita sayfası bir il seçince bunu çağırır (js/harita.js)
async function havaDurumunuGoster(ilId, ilAdi) {
  const buIstek = ++havaIstekNo;
  havaKutusunuBosalt();
  havaKutusu.appendChild(yeniOge("p", "hava-durum yukleniyor-yazi", "Hava durumu yükleniyor…"));

  try {
    const veri = await havaDurumuGetir(ilId);
    if (buIstek !== havaIstekNo) return;
    havayiCiz(ilAdi, veri);
  } catch (hata) {
    console.error("Hava durumu alınamadı:", hata);
    if (buIstek !== havaIstekNo) return;
    havaKutusunuBosalt();
    const mesaj = yeniOge("p", "hava-durum hata", "Hava durumu şu an alınamadı. ");
    const tekrar = yeniOge("button", "metin-dugme", "Tekrar dene");
    tekrar.type = "button";
    tekrar.addEventListener("click", () => havaDurumunuGoster(ilId, ilAdi));
    mesaj.appendChild(tekrar);
    havaKutusu.appendChild(mesaj);
  }
}
