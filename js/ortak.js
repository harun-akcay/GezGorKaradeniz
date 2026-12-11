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
