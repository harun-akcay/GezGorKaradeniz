/* ==========================================================
   GezGör Karadeniz – harita sayfası
   - İlleri data/iller.json dosyasından çeker ve SVG olarak çizer
   - Bir ile tıklanınca harita o ile yaklaşır, ilçeleri yüklenir
   - Arama kutusu il listesini ve haritayı süzer
   - Gezilecek yerleri data/yerler.json'dan çeker; seçili ilin (ya da
     ilçenin) yerlerini Wikipedia fotoğraflarıyla panelde listeler
   Ortak fonksiyonlar (wikiOzetiGetir, yerFotografiOlustur, TUR_ADLARI)
   js/ortak.js dosyasındadır.
   ========================================================== */

const SVG_NS = "http://www.w3.org/2000/svg";
const ILLER_ADRESI = "data/iller.json";
const YAKLASMA_SURESI = 650; // milisaniye

// Sayfadaki öğeler
const harita = document.getElementById("harita");
const katmanIller = document.getElementById("katman-iller");
const katmanIlceler = document.getElementById("katman-ilceler");
const katmanEtiketler = document.getElementById("katman-etiketler");
const haritaDurum = document.getElementById("harita-durum");
const geriDugmesi = document.getElementById("geri-dugmesi");
const ilDetay = document.getElementById("il-detay");
const ilAdi = document.getElementById("il-adi");
const ilOzet = document.getElementById("il-ozet");
const ilceDurum = document.getElementById("ilce-durum");
const ilceListesi = document.getElementById("ilce-listesi");
const yerDurum = document.getElementById("yer-durum");
const yerListesi = document.getElementById("yer-listesi");
const aramaKutusu = document.getElementById("il-ara");
const aramaSonucu = document.getElementById("arama-sonucu");
const ilListesi = document.getElementById("il-listesi");

const azHareket = window.matchMedia("(prefers-reduced-motion: reduce)");

// Durum
let iller = [];
let yerler = [];
let yerlerYuklenemedi = false;
let seciliIlId = null;
let seciliIlceId = null;
let ilceAdlari = {}; // seçili ilin ilçeleri: { caykara: "Çaykara", ... }
let tumBolgeKutusu = [348, -44, 944, 290]; // [x, y, genişlik, yükseklik]
let mevcutKutu = tumBolgeKutusu.slice();
let animasyonNo = 0;

/* ---------- Yardımcılar ---------- */

// Türkçe harflere duyarlı küçük harfe çevirme (İ → i, I → ı)
function kucukHarf(metin) {
  return metin.toLocaleLowerCase("tr-TR").trim();
}

function svgOgesi(etiket, ozellikler) {
  const oge = document.createElementNS(SVG_NS, etiket);
  for (const [ad, deger] of Object.entries(ozellikler)) {
    oge.setAttribute(ad, deger);
  }
  return oge;
}

function icerigiTemizle(oge) {
  while (oge.firstChild) {
    oge.removeChild(oge.firstChild);
  }
}

// [minX, minY, maxX, maxY] kutusunu kenar payı ekleyerek viewBox'a çevirir
function viewBoxaCevir(kutu, payOrani) {
  const genislik = kutu[2] - kutu[0];
  const yukseklik = kutu[3] - kutu[1];
  const pay = Math.max(genislik, yukseklik) * payOrani;
  return [kutu[0] - pay, kutu[1] - pay, genislik + pay * 2, yukseklik + pay * 2];
}

function kutuyuUygula(kutu) {
  mevcutKutu = kutu;
  harita.setAttribute("viewBox", kutu.map((sayi) => sayi.toFixed(2)).join(" "));
}

// viewBox'ı hedef kutuya doğru yumuşakça kaydırır (yaklaşma efekti)
function kutuyaGit(hedef) {
  cancelAnimationFrame(animasyonNo);
  if (azHareket.matches) {
    kutuyuUygula(hedef);
    return;
  }
  const baslangic = mevcutKutu.slice();
  const baslamaZamani = performance.now();

  function adim(simdi) {
    const ilerleme = Math.min((simdi - baslamaZamani) / YAKLASMA_SURESI, 1);
    // Yavaş başla, hızlan, yavaş bitir
    const yumusak = ilerleme < 0.5
      ? 4 * ilerleme ** 3
      : 1 - (-2 * ilerleme + 2) ** 3 / 2;
    kutuyuUygula(baslangic.map((b, i) => b + (hedef[i] - b) * yumusak));
    if (ilerleme < 1) {
      animasyonNo = requestAnimationFrame(adim);
    }
  }
  animasyonNo = requestAnimationFrame(adim);
}

/* ---------- İlleri yükleme ve çizme ---------- */

// Yerler yüklenemese de harita çalışmaya devam eder; sadece panelde uyarı çıkar
async function yerleriYukle() {
  try {
    const yanit = await fetch(YERLER_ADRESI);
    if (!yanit.ok) {
      throw new Error("Sunucu yanıtı: " + yanit.status);
    }
    yerler = await yanit.json();
    yerlerYuklenemedi = false;
  } catch (hata) {
    console.error("Gezilecek yerler yüklenemedi:", hata);
    yerlerYuklenemedi = true;
  }
}

async function illeriYukle() {
  haritaDurum.hidden = false;
  haritaDurum.classList.remove("hata");
  haritaDurum.textContent = "Harita yükleniyor…";

  // İllerle aynı anda yerleri de istemeye başla
  const yerlerHazir = yerler.length > 0 ? Promise.resolve() : yerleriYukle();

  try {
    const yanit = await fetch(ILLER_ADRESI);
    if (!yanit.ok) {
      throw new Error("Sunucu yanıtı: " + yanit.status);
    }
    iller = await yanit.json();
    iller.sort((a, b) => a.ad.localeCompare(b.ad, "tr"));

    haritayiCiz();
    ilListesiniCiz(iller);
    haritaDurum.hidden = true;

    await yerlerHazir;
    adrestekiIliAc();
  } catch (hata) {
    console.error("İller yüklenemedi:", hata);
    haritaDurum.classList.add("hata");
    haritaDurum.textContent = "Harita yüklenemedi. Bağlantını kontrol edip tekrar dene.";
    const tekrarDugmesi = document.createElement("button");
    tekrarDugmesi.type = "button";
    tekrarDugmesi.textContent = "Tekrar dene";
    tekrarDugmesi.addEventListener("click", illeriYukle);
    haritaDurum.appendChild(tekrarDugmesi);
  }
}

function haritayiCiz() {
  icerigiTemizle(katmanIller);
  icerigiTemizle(katmanEtiketler);

  for (const il of iller) {
    const yol = svgOgesi("path", {
      d: il.d,
      class: "il",
      "data-id": il.id,
      tabindex: "0",
      role: "button",
      "aria-label": il.ad + " ilini aç",
    });
    const ipucu = document.createElementNS(SVG_NS, "title");
    ipucu.textContent = il.ad;
    yol.appendChild(ipucu);
    katmanIller.appendChild(yol);

    const etiket = svgOgesi("text", {
      class: "il-etiket",
      x: ((il.kutu[0] + il.kutu[2]) / 2).toFixed(1),
      y: ((il.kutu[1] + il.kutu[3]) / 2).toFixed(1),
    });
    etiket.textContent = il.ad;
    katmanEtiketler.appendChild(etiket);
  }

  // Tüm illeri içine alan kutu
  const hepsi = [
    Math.min(...iller.map((il) => il.kutu[0])),
    Math.min(...iller.map((il) => il.kutu[1])),
    Math.max(...iller.map((il) => il.kutu[2])),
    Math.max(...iller.map((il) => il.kutu[3])),
  ];
  // Kuzeyde "Karadeniz" yazısı için biraz daha fazla yer bırak
  tumBolgeKutusu = [hepsi[0] - 20, hepsi[1] - 45, hepsi[2] - hepsi[0] + 40, hepsi[3] - hepsi[1] + 65];
  kutuyuUygula(tumBolgeKutusu);
}

/* ---------- İl listesi ve arama ---------- */

function ilListesiniCiz(gosterilecekIller) {
  icerigiTemizle(ilListesi);

  for (const il of gosterilecekIller) {
    const satir = document.createElement("li");
    const dugme = document.createElement("button");
    dugme.type = "button";
    dugme.dataset.id = il.id;
    dugme.setAttribute("aria-pressed", String(il.id === seciliIlId));

    const ad = document.createElement("span");
    ad.textContent = il.ad;
    const plaka = document.createElement("span");
    plaka.className = "plaka";
    plaka.textContent = il.plaka;

    dugme.append(ad, plaka);
    satir.appendChild(dugme);
    ilListesi.appendChild(satir);
  }
}

function aramayiUygula() {
  const aranan = kucukHarf(aramaKutusu.value);
  const eslesenler = iller.filter((il) => kucukHarf(il.ad).includes(aranan));
  const eslesenIdler = new Set(eslesenler.map((il) => il.id));

  ilListesiniCiz(eslesenler);
  for (const yol of katmanIller.children) {
    yol.classList.toggle("eslesmiyor", !eslesenIdler.has(yol.dataset.id));
  }

  if (aranan === "") {
    aramaSonucu.textContent = "";
  } else if (eslesenler.length === 0) {
    aramaSonucu.textContent = "Bu adla bir Karadeniz ili yok. Yazımı kontrol et.";
  } else {
    aramaSonucu.textContent = eslesenler.length + " il bulundu.";
  }
}

/* ---------- İl seçme ve ilçeler ---------- */

function ilSec(ilId) {
  const il = iller.find((aday) => aday.id === ilId);
  if (!il || il.id === seciliIlId) {
    return;
  }
  seciliIlId = il.id;

  harita.classList.add("yakin");
  for (const yol of katmanIller.children) {
    yol.classList.toggle("secili", yol.dataset.id === il.id);
  }
  for (const dugme of ilListesi.querySelectorAll("button")) {
    dugme.setAttribute("aria-pressed", String(dugme.dataset.id === il.id));
  }

  icerigiTemizle(katmanIlceler);
  icerigiTemizle(ilceListesi);
  seciliIlceId = null;
  ilceAdlari = {};
  yerListesiniCiz();
  ilAdi.textContent = il.ad;
  ilOzet.textContent = "Plaka kodu " + il.plaka + ".";
  ilDetay.hidden = false;
  geriDugmesi.hidden = false;

  history.replaceState(null, "", "#" + il.id);
  kutuyaGit(viewBoxaCevir(il.kutu, 0.12));
  ilceleriYukle(il);
  havaDurumunuGoster(il.id, il.ad); // js/hava.js
}

async function ilceleriYukle(il) {
  ilceDurum.classList.remove("hata");
  ilceDurum.textContent = "İlçeler yükleniyor…";

  try {
    const yanit = await fetch("data/ilceler/" + il.id + ".json");
    if (!yanit.ok) {
      throw new Error("Sunucu yanıtı: " + yanit.status);
    }
    const veri = await yanit.json();

    // Yükleme sürerken başka bir il seçildiyse bu sonucu kullanma
    if (seciliIlId !== il.id) {
      return;
    }
    ilceleriCiz(il, veri);
    ilOzet.textContent = "Plaka kodu " + il.plaka + ", " + veri.ilceler.length + " ilçe.";
    ilceDurum.textContent = "";
    // Artık ilçe adları biliniyor; yer kartlarına ilçe adını da yaz
    yerListesiniCiz();
  } catch (hata) {
    console.error("İlçeler yüklenemedi:", hata);
    if (seciliIlId !== il.id) {
      return;
    }
    ilceDurum.classList.add("hata");
    ilceDurum.textContent = il.ad + " ilçeleri yüklenemedi. Başka bir il seçip tekrar dene.";
  }
}

function ilceleriCiz(il, veri) {
  icerigiTemizle(katmanIlceler);
  icerigiTemizle(ilceListesi);

  // İlçe dosyası kendi koordinatlarını kullanır (0–300).
  // İlin haritadaki kutusuna oturması için ölçekle ve kaydır.
  const olcek = (il.kutu[2] - il.kutu[0]) / (veri.kutu[2] - veri.kutu[0]);
  const kaydirX = il.kutu[0] - veri.kutu[0] * olcek;
  const kaydirY = il.kutu[1] - veri.kutu[1] * olcek;
  const grup = svgOgesi("g", {
    transform: "translate(" + kaydirX.toFixed(3) + " " + kaydirY.toFixed(3) + ") scale(" + olcek.toFixed(5) + ")",
  });

  const siraliIlceler = veri.ilceler.slice().sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  const ilinYerleri = yerler.filter((yer) => yer.il === il.id);

  for (const ilce of siraliIlceler) {
    ilceAdlari[ilce.id] = ilce.ad;
    const yerSayisi = ilinYerleri.filter((yer) => yer.ilce === ilce.id).length;
    const yerEki = yerSayisi > 0 ? ", " + yerSayisi + " gezilecek yer" : "";

    const yol = svgOgesi("path", {
      d: ilce.d,
      class: yerSayisi > 0 ? "ilce yer-var" : "ilce",
      "data-id": ilce.id,
      tabindex: "0",
      role: "button",
      "aria-label": ilce.ad + " ilçesi" + yerEki,
    });
    const ipucu = document.createElementNS(SVG_NS, "title");
    ipucu.textContent = ilce.ad + yerEki;
    yol.appendChild(ipucu);
    grup.appendChild(yol);

    const satir = document.createElement("li");
    const dugme = document.createElement("button");
    dugme.type = "button";
    dugme.dataset.id = ilce.id;
    dugme.setAttribute("aria-pressed", "false");
    dugme.textContent = ilce.ad;
    // Gezilecek yeri olan ilçenin düğmesinde yer sayısı görünür
    if (yerSayisi > 0) {
      dugme.classList.add("yer-var");
      const sayi = document.createElement("span");
      sayi.className = "yer-sayisi";
      sayi.textContent = yerSayisi;
      sayi.setAttribute("aria-label", yerSayisi + " gezilecek yer");
      dugme.appendChild(sayi);
    }
    satir.appendChild(dugme);
    ilceListesi.appendChild(satir);
  }

  katmanIlceler.appendChild(grup);
}

function ilceOgeleri(ilceId) {
  return {
    yol: katmanIlceler.querySelector('[data-id="' + ilceId + '"]'),
    dugme: ilceListesi.querySelector('[data-id="' + ilceId + '"]'),
  };
}

// Fare ilçenin (haritada ya da listede) üzerindeyken iki yerde de vurgula
function ilceyiVurgula(ilceId, vurgulansin) {
  const { yol, dugme } = ilceOgeleri(ilceId);
  if (yol) yol.classList.toggle("vurgulu", vurgulansin);
  if (dugme) dugme.classList.toggle("vurgulu", vurgulansin);
}

function ilceSec(ilceId) {
  const { dugme } = ilceOgeleri(ilceId);
  if (!dugme) {
    return;
  }
  const zatenSecili = dugme.getAttribute("aria-pressed") === "true";

  for (const yol of katmanIlceler.querySelectorAll(".ilce")) {
    yol.classList.toggle("secili", !zatenSecili && yol.dataset.id === ilceId);
  }
  for (const digerDugme of ilceListesi.querySelectorAll("button")) {
    const secili = !zatenSecili && digerDugme.dataset.id === ilceId;
    digerDugme.setAttribute("aria-pressed", String(secili));
  }
  // Aynı ilçeye ikinci kez dokununca seçim kalkar, ilin tüm yerleri görünür
  seciliIlceId = zatenSecili ? null : ilceId;
  yerListesiniCiz();
}

/* ---------- Gezilecek yerler paneli ---------- */

// Seçili ilin yerlerini listeler; bir ilçe seçiliyse sadece o ilçenin yerlerini
function yerListesiniCiz() {
  icerigiTemizle(yerListesi);
  yerDurum.classList.remove("hata");

  if (yerlerYuklenemedi) {
    yerDurum.classList.add("hata");
    yerDurum.textContent = "Gezilecek yerler yüklenemedi. Sayfayı yenileyip tekrar dene.";
    return;
  }

  const ilinYerleri = yerler.filter((yer) => yer.il === seciliIlId);
  const gosterilecekler = seciliIlceId === null
    ? ilinYerleri
    : ilinYerleri.filter((yer) => yer.ilce === seciliIlceId);
  const ilceAdi = ilceAdlari[seciliIlceId];

  if (ilinYerleri.length === 0) {
    yerDurum.textContent = "Bu il için henüz gezilecek yer eklenmedi.";
  } else if (seciliIlceId !== null && gosterilecekler.length === 0) {
    yerDurum.textContent = ilceAdi + " ilçesinde kayıtlı gezilecek yer yok. Koyu renkli bir ilçe seç.";
  } else if (seciliIlceId !== null) {
    yerDurum.textContent = ilceAdi + " ilçesinden " + gosterilecekler.length + " yer. Tümünü görmek için ilçeye tekrar dokun.";
  } else {
    yerDurum.textContent = "";
  }

  for (const yer of gosterilecekler) {
    yerListesi.appendChild(yerKartiOlustur(yer));
  }
}

function yerKartiOlustur(yer) {
  const satir = document.createElement("li");
  const kart = document.createElement("article");
  kart.className = "yer-mini";

  const metin = document.createElement("div");
  metin.className = "yer-mini-metin";

  // Başlıktaki düğme CSS ile tüm kartı kaplar; karta tıklayınca detay penceresi açılır
  const baslik = document.createElement("h4");
  const dugme = document.createElement("button");
  dugme.type = "button";
  dugme.className = "kart-dugme";
  dugme.dataset.id = yer.id;
  dugme.textContent = yer.ad;
  baslik.appendChild(dugme);

  const etiket = document.createElement("p");
  etiket.className = "yer-etiket";
  const ilceAdi = ilceAdlari[yer.ilce];
  etiket.textContent = (TUR_ADLARI[yer.tur] || yer.tur) + (ilceAdi ? " · " + ilceAdi : "");

  const aciklama = document.createElement("p");
  aciklama.textContent = yer.aciklama;

  metin.append(baslik, etiket, aciklama);
  kart.append(yerFotografiOlustur(yer), metin);
  satir.appendChild(kart);
  return satir;
}

function tumBolgeyeDon() {
  if (seciliIlId === null) {
    return;
  }
  seciliIlId = null;
  seciliIlceId = null;

  harita.classList.remove("yakin");
  for (const yol of katmanIller.children) {
    yol.classList.remove("secili");
  }
  for (const dugme of ilListesi.querySelectorAll("button")) {
    dugme.setAttribute("aria-pressed", "false");
  }
  icerigiTemizle(katmanIlceler);
  ilDetay.hidden = true;
  geriDugmesi.hidden = true;

  history.replaceState(null, "", location.pathname + location.search);
  kutuyaGit(tumBolgeKutusu);
}

// Adres #trabzon gibi bitiyorsa o ili aç; # yoksa tüm bölgeyi göster
function adrestekiIliAc() {
  const adrestekiIl = decodeURIComponent(location.hash.slice(1));
  if (iller.some((il) => il.id === adrestekiIl)) {
    ilSec(adrestekiIl);
  } else if (adrestekiIl === "") {
    tumBolgeyeDon();
  }
}

/* ---------- Olaylar ---------- */

window.addEventListener("hashchange", adrestekiIliAc);

// Haritada tıklama: önce ilçe mi, sonra il mi diye bak
harita.addEventListener("click", (olay) => {
  const ilce = olay.target.closest(".ilce");
  if (ilce) {
    ilceSec(ilce.dataset.id);
    return;
  }
  const il = olay.target.closest(".il");
  if (il) {
    ilSec(il.dataset.id);
  }
});

// Klavye: odaktaki il/ilçe Enter ya da Boşluk ile açılır
harita.addEventListener("keydown", (olay) => {
  if (olay.key !== "Enter" && olay.key !== " ") {
    return;
  }
  const hedef = olay.target.closest(".il, .ilce");
  if (!hedef) {
    return;
  }
  olay.preventDefault();
  if (hedef.classList.contains("ilce")) {
    ilceSec(hedef.dataset.id);
  } else {
    ilSec(hedef.dataset.id);
  }
});

harita.addEventListener("mouseover", (olay) => {
  const ilce = olay.target.closest(".ilce");
  if (ilce) ilceyiVurgula(ilce.dataset.id, true);
});

harita.addEventListener("mouseout", (olay) => {
  const ilce = olay.target.closest(".ilce");
  if (ilce) ilceyiVurgula(ilce.dataset.id, false);
});

ilListesi.addEventListener("click", (olay) => {
  const dugme = olay.target.closest("button");
  if (!dugme) {
    return;
  }
  ilSec(dugme.dataset.id);
  harita.scrollIntoView({ behavior: azHareket.matches ? "auto" : "smooth", block: "center" });
});

ilceListesi.addEventListener("click", (olay) => {
  const dugme = olay.target.closest("button");
  if (dugme) ilceSec(dugme.dataset.id);
});

ilceListesi.addEventListener("mouseover", (olay) => {
  const dugme = olay.target.closest("button");
  if (dugme) ilceyiVurgula(dugme.dataset.id, true);
});

ilceListesi.addEventListener("mouseout", (olay) => {
  const dugme = olay.target.closest("button");
  if (dugme) ilceyiVurgula(dugme.dataset.id, false);
});

// Yer kartına tıklayınca detay penceresi (js/ortak.js) açılır
yerListesi.addEventListener("click", (olay) => {
  const dugme = olay.target.closest(".kart-dugme");
  if (!dugme) {
    return;
  }
  const yer = yerler.find((aday) => aday.id === dugme.dataset.id);
  const il = iller.find((aday) => aday.id === seciliIlId);
  yerDetayiniAc(yer, { ilAdi: il ? il.ad : "", ilceAdi: ilceAdlari[yer.ilce] });
});

aramaKutusu.addEventListener("input", aramayiUygula);

geriDugmesi.addEventListener("click", tumBolgeyeDon);

// Esc tüm bölgeye döndürür; ama detay penceresi açıksa Esc sadece pencereyi kapatsın
document.addEventListener("keydown", (olay) => {
  if (olay.key === "Escape" && !olay.target.closest("dialog")) {
    tumBolgeyeDon();
  }
});

illeriYukle();
