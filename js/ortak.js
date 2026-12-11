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
  tarihi: "Tarihi yer",
};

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
