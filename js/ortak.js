/* ==========================================================
   GezGör Karadeniz – tüm sayfalarda ortak kodlar
   - Karanlık mod: tercih localStorage'da saklanır
   - Telefonda açılıp kapanan menü
   Bu dosya <head> içinde defer olmadan yüklenir; böylece tema
   sayfa çizilmeden önce uygulanır ve ekran bir an beyaz yanıp sönmez.
   ========================================================== */

const TEMA_ANAHTARI = "gezgor-tema";

// localStorage kapalı olabilir (gizli sekme vb.); o zaman hata vermeden devam et
function kayitliTemayiOku() {
  try {
    return localStorage.getItem(TEMA_ANAHTARI);
  } catch {
    return null;
  }
}

function temayiKaydet(tema) {
  try {
    localStorage.setItem(TEMA_ANAHTARI, tema);
  } catch {
    // Kaydedilemezse tema sadece bu sayfada geçerli kalır
  }
}

function temayiUygula(karanlikMi) {
  document.documentElement.classList.toggle("karanlik", karanlikMi);
}

// Kayıtlı tercih yoksa işletim sisteminin tercihine uy
const kayitliTema = kayitliTemayiOku();
temayiUygula(
  kayitliTema !== null
    ? kayitliTema === "karanlik"
    : window.matchMedia("(prefers-color-scheme: dark)").matches
);

/* ---------- Gezilecek yerler: ortak bilgiler ---------- */

const YERLER_ADRESI = "data/yerler.json";

// yerler.json'daki tür kodlarının ekranda görünen adları
const TUR_ADLARI = {
  yayla: "Yayla",
  gol: "Göl",
  selale: "Şelale",
  doga: "Doğa",
  magara: "Mağara",
  tarihi: "Tarihi yer",
  muze: "Müze",
};

const IL_ILCE_ADLARI_ADRESI = "data/il-ilce-adlari.json";

/* ---------- Favoriler (localStorage) ---------- */

const FAVORI_ANAHTARI = "gezgor-favoriler";

// Favori yerlerin id listesini okur; kayıt yoksa ya da bozuksa boş liste döner
function favorileriOku() {
  try {
    const kayit = JSON.parse(localStorage.getItem(FAVORI_ANAHTARI));
    return Array.isArray(kayit) ? kayit : [];
  } catch {
    return [];
  }
}

function favoriMi(yerId) {
  return favorileriOku().includes(yerId);
}

// Yer favorideyse çıkarır, değilse ekler; yeni durumu döner (true = favoride)
function favoriDegistir(yerId) {
  const favoriler = favorileriOku();
  const sira = favoriler.indexOf(yerId);
  if (sira === -1) {
    favoriler.push(yerId);
  } else {
    favoriler.splice(sira, 1);
  }
  try {
    localStorage.setItem(FAVORI_ANAHTARI, JSON.stringify(favoriler));
  } catch {
    // Kaydedilemezse favori sadece bu sayfa açıkken geçerli olur
  }
  return sira === -1;
}

/* ---------- Wikipedia API (anahtarsız, ücretsiz) ---------- */

const WIKI_OZET_ADRESI = "https://tr.wikipedia.org/api/rest_v1/page/summary/";
const wikiOnbellegi = new Map(); // aynı sayfa ikinci kez istenmesin

// Bir Wikipedia sayfasının fotoğrafını, özetini ve adresini getirir.
// Hata olursa fırlatır; çağıran taraf hata durumunu ekranda gösterir.
async function wikiOzetiGetir(sayfaAdi) {
  if (wikiOnbellegi.has(sayfaAdi)) {
    return wikiOnbellegi.get(sayfaAdi);
  }
  const yanit = await fetch(WIKI_OZET_ADRESI + encodeURIComponent(sayfaAdi.replaceAll(" ", "_")));
  if (!yanit.ok) {
    throw new Error("Wikipedia yanıtı: " + yanit.status);
  }
  const veri = await yanit.json();
  const ozet = {
    foto: veri.thumbnail ? veri.thumbnail.source : null,
    metin: veri.extract || "",
    adres: veri.content_urls ? veri.content_urls.desktop.page : null,
  };
  wikiOnbellegi.set(sayfaAdi, ozet);
  return ozet;
}

// Yer için fotoğraf alanı oluşturur; fotoğraf Wikipedia'dan gelince yerleştirilir.
// Gelmezse "Fotoğraf yok" yazısı gösterilir. (Harita ve Yerler sayfası birlikte kullanır.)
function yerFotografiOlustur(yer) {
  const kutu = document.createElement("div");
  kutu.className = "yer-foto yukleniyor";

  wikiOzetiGetir(yer.wiki)
    .then((ozet) => {
      if (!ozet.foto) {
        throw new Error("Fotoğraf yok");
      }
      const resim = document.createElement("img");
      resim.src = ozet.foto;
      resim.alt = yer.ad + " fotoğrafı";
      resim.loading = "lazy";
      resim.addEventListener("load", () => kutu.classList.remove("yukleniyor"));
      resim.addEventListener("error", () => fotografYok(kutu));
      kutu.appendChild(resim);
    })
    .catch(() => fotografYok(kutu));

  return kutu;
}

function fotografYok(kutu) {
  kutu.classList.remove("yukleniyor");
  kutu.classList.add("foto-yok");
  kutu.textContent = "Fotoğraf yok";
}

/* ---------- Yer detayı: daha uzun bilgi ve fotoğraf galerisi ---------- */

const WIKI_API_ADRESI = "https://tr.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&redirects=1";
const GALERI_EN_FAZLA = 8;
const wikiDetayOnbellegi = new Map();

// Fotoğraf adresinden dosya yolunu ayıklar; aynı fotoğrafın farklı boyutlarını eşleştirmek için
function dosyaYolu(adres) {
  const eslesme = adres.match(/\/thumb\/(.+?)\/\d+px-/);
  return eslesme ? eslesme[1] : adres;
}

// Bir Wikipedia sayfasının uzun metnini, adresini ve fotoğraflarını getirir.
// İki istek aynı anda gönderilir: biri metin ve ana fotoğraf, diğeri sayfadaki tüm görseller.
async function wikiDetayiGetir(sayfaAdi) {
  if (wikiDetayOnbellegi.has(sayfaAdi)) {
    return wikiDetayOnbellegi.get(sayfaAdi);
  }
  const baslik = "&titles=" + encodeURIComponent(sayfaAdi);
  const bilgiAdresi = WIKI_API_ADRESI + baslik +
    "&action=query&prop=extracts|pageimages|info&explaintext=1&exsectionformat=plain&exchars=1500" +
    "&piprop=thumbnail&pithumbsize=900&inprop=url";
  const galeriAdresi = WIKI_API_ADRESI + baslik +
    "&action=query&generator=images&gimlimit=40&prop=imageinfo&iiprop=url|mime&iiurlwidth=900";

  const [bilgiYaniti, galeriYaniti] = await Promise.all([fetch(bilgiAdresi), fetch(galeriAdresi)]);
  if (!bilgiYaniti.ok) {
    throw new Error("Wikipedia yanıtı: " + bilgiYaniti.status);
  }
  const bilgi = await bilgiYaniti.json();
  const sayfa = bilgi.query.pages[0];
  if (sayfa.missing) {
    throw new Error("Wikipedia sayfası bulunamadı: " + sayfaAdi);
  }

  // Galeri: sadece JPEG fotoğraflar (logo, ikon ve haritalar SVG/PNG olduğu için elenir)
  let fotolar = [];
  if (galeriYaniti.ok) {
    const galeri = await galeriYaniti.json();
    const dosyalar = galeri.query ? galeri.query.pages : [];
    fotolar = dosyalar
      .filter((dosya) => dosya.imageinfo && dosya.imageinfo[0].mime === "image/jpeg")
      .map((dosya) => ({ adres: dosya.imageinfo[0].thumburl }));
  }

  // Sayfanın ana fotoğrafı galerinin başında olsun
  if (sayfa.thumbnail) {
    const anaYol = dosyaYolu(sayfa.thumbnail.source);
    fotolar = fotolar.filter((foto) => dosyaYolu(foto.adres) !== anaYol);
    fotolar.unshift({ adres: sayfa.thumbnail.source });
  }

  const detay = {
    metin: sayfa.extract || "",
    adres: sayfa.fullurl,
    fotolar: fotolar.slice(0, GALERI_EN_FAZLA),
  };
  wikiDetayOnbellegi.set(sayfaAdi, detay);
  return detay;
}

// Detay penceresi sayfada bir kez oluşturulur, sonra her yer için yeniden doldurulur
let detayPenceresi = null;
let detayAcilisNo = 0; // eski bir isteğin sonucu yeni açılan yerin üstüne yazılmasın
let galeriFotolari = [];
let galeriSirasi = 0;

function svgIkon(yolVerisi) {
  const ad = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ad, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("aria-hidden", "true");
  const yol = document.createElementNS(ad, "path");
  yol.setAttribute("d", yolVerisi);
  svg.appendChild(yol);
  return svg;
}

function oge(etiket, sinif, metin) {
  const yeni = document.createElement(etiket);
  if (sinif) yeni.className = sinif;
  if (metin) yeni.textContent = metin;
  return yeni;
}

function detayPenceresiniOlustur() {
  const pencere = oge("dialog", "yer-detay");
  pencere.setAttribute("aria-labelledby", "detay-baslik");

  const kapat = oge("button", "ikon-dugme detay-kapat");
  kapat.type = "button";
  kapat.setAttribute("aria-label", "Kapat");
  kapat.appendChild(svgIkon("M6 6l12 12M18 6L6 18"));

  // Büyük fotoğraf, önceki/sonraki düğmeleri ve sayaç
  const sahne = oge("figure", "detay-sahne");
  const buyukFoto = oge("img");
  const onceki = oge("button", "ikon-dugme galeri-onceki");
  onceki.type = "button";
  onceki.setAttribute("aria-label", "Önceki fotoğraf");
  onceki.appendChild(svgIkon("M15 5l-7 7 7 7"));
  const sonraki = oge("button", "ikon-dugme galeri-sonraki");
  sonraki.type = "button";
  sonraki.setAttribute("aria-label", "Sonraki fotoğraf");
  sonraki.appendChild(svgIkon("M9 5l7 7-7 7"));
  const sayac = oge("figcaption", "galeri-sayac");
  sahne.append(buyukFoto, onceki, sonraki, sayac);

  const galeri = oge("ul", "detay-galeri");
  galeri.setAttribute("aria-label", "Fotoğraflar");

  const metin = oge("div", "detay-metin");
  const etiket = oge("p", "yer-etiket");
  const baslik = oge("h2");
  baslik.id = "detay-baslik";
  const kisa = oge("p", "detay-kisa");
  const durum = oge("p", "durum-satir");
  durum.setAttribute("role", "status");
  const wikiMetni = oge("div", "detay-wiki");
  const kaynak = oge("a", "detay-kaynak", "Wikipedia'da devamını oku");
  kaynak.target = "_blank";
  kaynak.rel = "noopener";
  metin.append(etiket, baslik, kisa, durum, wikiMetni, kaynak);

  pencere.append(kapat, sahne, galeri, metin);
  document.body.appendChild(pencere);

  /* Olaylar */
  kapat.addEventListener("click", () => pencere.close());

  // Pencerenin dışındaki karartılmış alana tıklayınca kapanır
  pencere.addEventListener("click", (olay) => {
    if (olay.target === pencere) {
      pencere.close();
    }
  });

  onceki.addEventListener("click", () => galeriyeGit(galeriSirasi - 1));
  sonraki.addEventListener("click", () => galeriyeGit(galeriSirasi + 1));

  galeri.addEventListener("click", (olay) => {
    const dugme = olay.target.closest("button");
    if (dugme) galeriyeGit(Number(dugme.dataset.sira));
  });

  // Ok tuşlarıyla fotoğraflar arasında gezinme (Esc'yi <dialog> kendisi yönetir)
  pencere.addEventListener("keydown", (olay) => {
    if (olay.key === "ArrowLeft") galeriyeGit(galeriSirasi - 1);
    if (olay.key === "ArrowRight") galeriyeGit(galeriSirasi + 1);
  });

  buyukFoto.addEventListener("load", () => sahne.classList.remove("yukleniyor"));
  buyukFoto.addEventListener("error", () => sahne.classList.remove("yukleniyor"));

  detayPenceresi = { pencere, sahne, buyukFoto, onceki, sonraki, sayac, galeri, etiket, baslik, kisa, durum, wikiMetni, kaynak };
}

function galeriyeGit(sira) {
  if (galeriFotolari.length === 0) {
    return;
  }
  // Sondan sonra başa, baştan önce sona dön
  galeriSirasi = (sira + galeriFotolari.length) % galeriFotolari.length;
  const { sahne, buyukFoto, sayac, galeri } = detayPenceresi;

  if (buyukFoto.src !== galeriFotolari[galeriSirasi].adres) {
    sahne.classList.add("yukleniyor");
  }
  buyukFoto.src = galeriFotolari[galeriSirasi].adres;
  buyukFoto.alt = galeriFotolari[galeriSirasi].alt;
  sayac.textContent = (galeriSirasi + 1) + " / " + galeriFotolari.length;

  for (const dugme of galeri.querySelectorAll("button")) {
    const secili = Number(dugme.dataset.sira) === galeriSirasi;
    dugme.setAttribute("aria-current", String(secili));
    if (secili) dugme.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

function galeriyiDoldur(yer, fotolar) {
  const { sahne, galeri, onceki, sonraki, sayac } = detayPenceresi;
  icerikTemizle(galeri);

  galeriFotolari = fotolar.map((foto, sira) => ({
    adres: foto.adres,
    alt: yer.ad + " fotoğrafı " + (sira + 1),
  }));

  sahne.hidden = galeriFotolari.length === 0;
  const tekFoto = galeriFotolari.length < 2;
  onceki.hidden = tekFoto;
  sonraki.hidden = tekFoto;
  sayac.hidden = tekFoto;
  galeri.hidden = tekFoto;

  galeriFotolari.forEach((foto, sira) => {
    const satir = oge("li");
    const dugme = oge("button");
    dugme.type = "button";
    dugme.dataset.sira = sira;
    dugme.setAttribute("aria-label", (sira + 1) + ". fotoğrafı göster");
    const kucuk = oge("img");
    kucuk.src = foto.adres;
    kucuk.alt = "";
    kucuk.loading = "lazy";
    dugme.appendChild(kucuk);
    satir.appendChild(dugme);
    galeri.appendChild(satir);
  });

  galeriyeGit(0);
}

// Wikipedia metnini paragraflara ayırır; kısa ve noktasız satırlar alt başlık olur
function wikiMetniniYaz(metin) {
  const { wikiMetni } = detayPenceresi;
  icerikTemizle(wikiMetni);
  for (const satir of metin.split("\n")) {
    const temiz = satir.trim();
    if (temiz === "") continue;
    const baslikMi = temiz.length < 50 && !/[.!?:…)]$/.test(temiz);
    wikiMetni.appendChild(oge(baslikMi ? "h3" : "p", null, temiz));
  }
}

function icerikTemizle(kutu) {
  while (kutu.firstChild) {
    kutu.removeChild(kutu.firstChild);
  }
}

// yer: yerler.json'daki bir kayıt. konum: { ilAdi, ilceAdi } (bilinmiyorsa boş bırakılabilir)
async function yerDetayiniAc(yer, konum = {}) {
  if (!detayPenceresi) {
    detayPenceresiniOlustur();
  }
  const { pencere, etiket, baslik, kisa, durum, wikiMetni, kaynak } = detayPenceresi;
  const buAcilis = ++detayAcilisNo;

  const yerAdi = [konum.ilceAdi, konum.ilAdi].filter(Boolean).join(", ");
  etiket.textContent = (TUR_ADLARI[yer.tur] || yer.tur) + (yerAdi ? " · " + yerAdi : "");
  baslik.textContent = yer.ad;
  kisa.textContent = yer.aciklama;
  icerikTemizle(wikiMetni);
  kaynak.hidden = true;
  durum.classList.remove("hata");
  durum.textContent = "Bilgiler ve fotoğraflar yükleniyor…";

  // İstek sürerken ilk küçük fotoğrafı göster
  const hizliOzet = wikiOnbellegi.get(yer.wiki);
  galeriyiDoldur(yer, hizliOzet && hizliOzet.foto ? [{ adres: hizliOzet.foto }] : []);

  if (!pencere.open) {
    pencere.showModal();
  }

  try {
    const detay = await wikiDetayiGetir(yer.wiki);
    if (buAcilis !== detayAcilisNo) return;
    durum.textContent = "";
    galeriyiDoldur(yer, detay.fotolar);
    wikiMetniniYaz(detay.metin);
    if (detay.adres) {
      kaynak.href = detay.adres;
      kaynak.hidden = false;
    }
  } catch (hata) {
    console.error("Yer detayı yüklenemedi:", hata);
    if (buAcilis !== detayAcilisNo) return;
    durum.classList.add("hata");
    durum.textContent = "Ek bilgiler yüklenemedi. Bağlantını kontrol edip tekrar dene.";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const temaDugmesi = document.getElementById("tema-dugmesi");
  const menuDugmesi = document.getElementById("menu-dugmesi");
  const anaMenu = document.getElementById("ana-menu");

  /* ---------- Karanlık mod ---------- */

  function temaDugmesiniGuncelle() {
    const karanlikMi = document.documentElement.classList.contains("karanlik");
    temaDugmesi.setAttribute("aria-pressed", String(karanlikMi));
    temaDugmesi.title = karanlikMi ? "Açık moda geç" : "Karanlık moda geç";
  }

  temaDugmesi.addEventListener("click", () => {
    const karanlikMi = !document.documentElement.classList.contains("karanlik");
    temayiUygula(karanlikMi);
    temayiKaydet(karanlikMi ? "karanlik" : "acik");
    temaDugmesiniGuncelle();
  });

  temaDugmesiniGuncelle();

  /* ---------- Telefon menüsü ---------- */

  function menuyuAyarla(acikMi) {
    anaMenu.classList.toggle("acik", acikMi);
    menuDugmesi.setAttribute("aria-expanded", String(acikMi));
    menuDugmesi.setAttribute("aria-label", acikMi ? "Menüyü kapat" : "Menüyü aç");
  }

  menuDugmesi.addEventListener("click", () => {
    menuyuAyarla(!anaMenu.classList.contains("acik"));
  });

  // Esc ile kapanır ve odak menü düğmesine döner
  document.addEventListener("keydown", (olay) => {
    if (olay.key === "Escape" && anaMenu.classList.contains("acik")) {
      menuyuAyarla(false);
      menuDugmesi.focus();
    }
  });
});
