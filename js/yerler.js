/* ==========================================================
   GezGör Karadeniz – Gezilecek Yerler sayfası
   - Yerleri data/yerler.json'dan çeker, kartları createElement ile oluşturur
   - Arama, il, tür ve "sadece favoriler" süzgeçleri
   - Favoriler localStorage'da saklanır (js/ortak.js)
   - Karta tıklayınca detay penceresi açılır (js/ortak.js)
   Adres "yerler.html?il=rize" ise sayfa o il seçili açılır.
   ========================================================== */

// Sayfadaki öğeler
const aramaKutusu = document.getElementById("yer-ara");
const ilSecimi = document.getElementById("il-secimi");
const turDugmeleri = document.getElementById("tur-dugmeleri");
const sadeceFavoriler = document.getElementById("sadece-favoriler");
const favoriSayisi = document.getElementById("favori-sayisi");
const temizleDugmesi = document.getElementById("suzgecleri-temizle");
const sonucDurum = document.getElementById("sonuc-durum");
const kartListesi = document.getElementById("yer-kartlari");

// Durum
let tumYerler = [];
let ilBilgileri = {}; // { rize: { ad: "Rize", ilceler: { pazar: "Pazar", ... } }, ... }
let seciliTur = ""; // "" = tüm türler

/* ---------- Yardımcılar ---------- */

function kucukHarf(metin) {
  return metin.toLocaleLowerCase("tr-TR").trim();
}

function icerigiBosalt(oge) {
  while (oge.firstChild) {
    oge.removeChild(oge.firstChild);
  }
}

function ilAdi(yer) {
  return ilBilgileri[yer.il] ? ilBilgileri[yer.il].ad : yer.il;
}

function ilceAdi(yer) {
  const il = ilBilgileri[yer.il];
  return il && il.ilceler[yer.ilce] ? il.ilceler[yer.ilce] : "";
}

/* ---------- Veriyi yükleme ---------- */

async function verileriYukle() {
  sonucDurum.classList.remove("hata");
  sonucDurum.textContent = "Yerler yükleniyor…";
  icerigiBosalt(kartListesi);

  try {
    // İki dosya aynı anda istenir
    const [yerYaniti, adYaniti] = await Promise.all([
      fetch(YERLER_ADRESI),
      fetch(IL_ILCE_ADLARI_ADRESI),
    ]);
    if (!yerYaniti.ok || !adYaniti.ok) {
      throw new Error("Sunucu yanıtı: " + yerYaniti.status + " / " + adYaniti.status);
    }
    tumYerler = await yerYaniti.json();
    const adlar = await adYaniti.json();

    ilBilgileri = {};
    for (const il of adlar) {
      ilBilgileri[il.id] = il;
    }
    // Yerler önce ile, sonra ada göre sıralı görünsün
    tumYerler.sort((a, b) =>
      ilAdi(a).localeCompare(ilAdi(b), "tr") || a.ad.localeCompare(b.ad, "tr")
    );

    ilSeceneklerimiOlustur();
    turDugmeleriniOlustur();
    adrestekiIliSec();
    favoriSayisiniGuncelle();
    suzgecleriUygula();
  } catch (hata) {
    console.error("Yerler yüklenemedi:", hata);
    sonucDurum.classList.add("hata");
    sonucDurum.textContent = "Gezilecek yerler yüklenemedi. Bağlantını kontrol edip tekrar dene. ";
    const tekrarDugmesi = document.createElement("button");
    tekrarDugmesi.type = "button";
    tekrarDugmesi.className = "metin-dugme";
    tekrarDugmesi.textContent = "Tekrar dene";
    tekrarDugmesi.addEventListener("click", verileriYukle);
    sonucDurum.appendChild(tekrarDugmesi);
  }
}

/* ---------- Süzgeç seçeneklerini oluşturma ---------- */

// Sadece yeri olan iller listelenir; yanında yer sayısı yazar
function ilSeceneklerimiOlustur() {
  while (ilSecimi.options.length > 1) {
    ilSecimi.remove(1);
  }
  const ilIdleri = [...new Set(tumYerler.map((yer) => yer.il))];
  ilIdleri.sort((a, b) => (ilBilgileri[a]?.ad ?? a).localeCompare(ilBilgileri[b]?.ad ?? b, "tr"));

  for (const ilId of ilIdleri) {
    const secenek = document.createElement("option");
    secenek.value = ilId;
    const sayi = tumYerler.filter((yer) => yer.il === ilId).length;
    secenek.textContent = (ilBilgileri[ilId]?.ad ?? ilId) + " (" + sayi + ")";
    ilSecimi.appendChild(secenek);
  }
}

// "Tümü" + veride geçen her tür için bir düğme
function turDugmeleriniOlustur() {
  icerigiBosalt(turDugmeleri);
  const turler = Object.keys(TUR_ADLARI).filter((tur) => tumYerler.some((yer) => yer.tur === tur));

  for (const tur of ["", ...turler]) {
    const dugme = document.createElement("button");
    dugme.type = "button";
    dugme.className = "tur-dugmesi";
    dugme.dataset.tur = tur;
    dugme.textContent = tur === "" ? "Tümü" : TUR_ADLARI[tur];
    dugme.setAttribute("aria-pressed", String(tur === seciliTur));
    turDugmeleri.appendChild(dugme);
  }
}

function adrestekiIliSec() {
  const adrestekiIl = new URLSearchParams(location.search).get("il");
  if (adrestekiIl && [...ilSecimi.options].some((secenek) => secenek.value === adrestekiIl)) {
    ilSecimi.value = adrestekiIl;
  }
}

/* ---------- Süzme ve kartları çizme ---------- */

function suzgecleriUygula() {
  const aranan = kucukHarf(aramaKutusu.value);
  const il = ilSecimi.value;
  const favoriler = favorileriOku();

  const sonuclar = tumYerler.filter((yer) => {
    if (il !== "" && yer.il !== il) return false;
    if (seciliTur !== "" && yer.tur !== seciliTur) return false;
    if (sadeceFavoriler.checked && !favoriler.includes(yer.id)) return false;
    if (aranan === "") return true;
    // Ad, açıklama, il, ilçe ve tür adında arar
    const aranacakMetin = [yer.ad, yer.aciklama, ilAdi(yer), ilceAdi(yer), TUR_ADLARI[yer.tur]].join(" ");
    return kucukHarf(aranacakMetin).includes(aranan);
  });

  kartlariCiz(sonuclar, favoriler);
  sonucMesajiniYaz(sonuclar.length);

  // Seçili il adreste de dursun; sayfa yenilenince ya da paylaşılınca kaybolmasın
  const adres = il === "" ? location.pathname : location.pathname + "?il=" + encodeURIComponent(il);
  history.replaceState(null, "", adres);
}

function sonucMesajiniYaz(sayi) {
  sonucDurum.classList.remove("hata");
  const herhangiSuzgecVar =
    aramaKutusu.value.trim() !== "" || ilSecimi.value !== "" || seciliTur !== "" || sadeceFavoriler.checked;
  temizleDugmesi.hidden = !herhangiSuzgecVar;

  if (sayi > 0) {
    sonucDurum.textContent = herhangiSuzgecVar
      ? sayi + " yer bulundu."
      : "Toplam " + sayi + " gezilecek yer.";
  } else if (sadeceFavoriler.checked && favorileriOku().length === 0) {
    sonucDurum.textContent = "Henüz favori eklemedin. Kartlardaki kalp düğmesiyle ekleyebilirsin.";
  } else {
    sonucDurum.textContent = "Süzgeçlere uyan yer bulunamadı. Aramayı değiştir ya da süzgeçleri temizle.";
  }
}

function kartlariCiz(gosterilecekler, favoriler) {
  icerigiBosalt(kartListesi);
  for (const yer of gosterilecekler) {
    kartListesi.appendChild(yerKartiOlustur(yer, favoriler.includes(yer.id)));
  }
}

function yerKartiOlustur(yer, favorideMi) {
  const satir = document.createElement("li");
  const kart = document.createElement("article");
  kart.className = "yer-kart";

  const fotograf = yerFotografiOlustur(yer); // js/ortak.js: Wikipedia'dan fotoğraf

  const govde = document.createElement("div");
  govde.className = "yer-kart-govde";

  const tur = document.createElement("p");
  tur.className = "tur-rozeti";
  tur.dataset.tur = yer.tur;
  tur.textContent = TUR_ADLARI[yer.tur] || yer.tur;

  // Başlıktaki düğme CSS ile tüm kartı kaplar; karta tıklayınca detay açılır
  const baslik = document.createElement("h3");
  const kartDugmesi = document.createElement("button");
  kartDugmesi.type = "button";
  kartDugmesi.className = "kart-dugme";
  kartDugmesi.dataset.id = yer.id;
  kartDugmesi.textContent = yer.ad;
  baslik.appendChild(kartDugmesi);

  const konum = document.createElement("p");
  konum.className = "yer-konum";
  konum.textContent = [ilceAdi(yer), ilAdi(yer)].filter(Boolean).join(", ");

  const aciklama = document.createElement("p");
  aciklama.className = "yer-aciklama";
  aciklama.textContent = yer.aciklama;

  govde.append(tur, baslik, konum, aciklama);

  const favoriDugmesi = document.createElement("button");
  favoriDugmesi.type = "button";
  favoriDugmesi.className = "favori-dugmesi";
  favoriDugmesi.dataset.id = yer.id;
  favoriDugmesiniAyarla(favoriDugmesi, yer.ad, favorideMi);
  favoriDugmesi.appendChild(kalpIkonu());

  kart.append(fotograf, govde, favoriDugmesi);
  satir.appendChild(kart);
  return satir;
}

function kalpIkonu() {
  const ad = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ad, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const yol = document.createElementNS(ad, "path");
  yol.setAttribute("d", "M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.2 4.5 7 4.5c2.1 0 3.7 1.2 5 3 1.3-1.8 2.9-3 5-3 3.8 0 6 3.8 4.5 7.3C19.5 16.4 12 21 12 21z");
  svg.appendChild(yol);
  return svg;
}

function favoriDugmesiniAyarla(dugme, yerAdi, favorideMi) {
  dugme.setAttribute("aria-pressed", String(favorideMi));
  const etiket = favorideMi ? yerAdi + " favorilerimden çıkar" : yerAdi + " favorilerime ekle";
  dugme.setAttribute("aria-label", etiket);
  dugme.title = favorideMi ? "Favorilerden çıkar" : "Favorilere ekle";
}

function favoriSayisiniGuncelle() {
  // Silinmiş ya da artık olmayan yerlerin id'leri sayılmasın
  const sayi = favorileriOku().filter((id) => tumYerler.some((yer) => yer.id === id)).length;
  favoriSayisi.textContent = sayi;
}

/* ---------- Olaylar ---------- */

aramaKutusu.addEventListener("input", suzgecleriUygula);
ilSecimi.addEventListener("change", suzgecleriUygula);
sadeceFavoriler.addEventListener("change", suzgecleriUygula);

turDugmeleri.addEventListener("click", (olay) => {
  const dugme = olay.target.closest(".tur-dugmesi");
  if (!dugme) {
    return;
  }
  seciliTur = dugme.dataset.tur;
  for (const digerDugme of turDugmeleri.children) {
    digerDugme.setAttribute("aria-pressed", String(digerDugme === dugme));
  }
  suzgecleriUygula();
});

temizleDugmesi.addEventListener("click", () => {
  aramaKutusu.value = "";
  ilSecimi.value = "";
  sadeceFavoriler.checked = false;
  seciliTur = "";
  for (const dugme of turDugmeleri.children) {
    dugme.setAttribute("aria-pressed", String(dugme.dataset.tur === ""));
  }
  suzgecleriUygula();
  aramaKutusu.focus();
});

// Kart listesindeki tıklamalar: kalp düğmesi ya da kartın kendisi
kartListesi.addEventListener("click", (olay) => {
  const favoriDugmesi = olay.target.closest(".favori-dugmesi");
  if (favoriDugmesi) {
    const yer = tumYerler.find((aday) => aday.id === favoriDugmesi.dataset.id);
    const favorideMi = favoriDegistir(yer.id);
    favoriDugmesiniAyarla(favoriDugmesi, yer.ad, favorideMi);
    favoriSayisiniGuncelle();
    // "Sadece favorilerim" açıkken favoriden çıkan kart listeden kalksın
    if (sadeceFavoriler.checked && !favorideMi) {
      suzgecleriUygula();
    }
    return;
  }

  const kartDugmesi = olay.target.closest(".kart-dugme");
  if (kartDugmesi) {
    const yer = tumYerler.find((aday) => aday.id === kartDugmesi.dataset.id);
    yerDetayiniAc(yer, { ilAdi: ilAdi(yer), ilceAdi: ilceAdi(yer) });
  }
});

verileriYukle();
