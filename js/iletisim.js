/* ==========================================================
   GezGör Karadeniz – İletişim / Yer öner sayfası
   - Gönderimde JS ile doğrulama (preventDefault), hata mesajı alanın yanında
   - "Yer önerisi" seçilince il ve yer adı alanları açılır
   - Yazılanlar taslak olarak localStorage'a kaydedilir, sayfa açılınca geri yüklenir
   - Gönderilen mesajlar bu tarayıcıda saklanır ve yanda listelenir
   Kullanıcının yazdığı her şey ekrana textContent ile yazılır (innerHTML yok).
   ========================================================== */

const TASLAK_ANAHTARI = "gezgor-iletisim-taslak";
const GONDERILENLER_ANAHTARI = "gezgor-gonderilen-mesajlar";
const GOSTERILECEK_MESAJ_SAYISI = 5;

// Sayfadaki öğeler
const form = document.getElementById("iletisim-formu");
const adAlani = document.getElementById("ad");
const epostaAlani = document.getElementById("eposta");
const konuAlani = document.getElementById("konu");
const oneriAlanlari = document.getElementById("oneri-alanlari");
const oneriIlAlani = document.getElementById("oneri-il");
const oneriYerAlani = document.getElementById("oneri-yer");
const mesajAlani = document.getElementById("mesaj");
const mesajSayaci = document.getElementById("mesaj-sayac");
const onayAlani = document.getElementById("onay");
const taslakBilgisi = document.getElementById("taslak-bilgisi");
const taslagiSilDugmesi = document.getElementById("taslagi-sil");
const basariMesaji = document.getElementById("basari-mesaji");
const basariBaslik = document.getElementById("basari-baslik");
const basariMetni = document.getElementById("basari-metni");
const yeniMesajDugmesi = document.getElementById("yeni-mesaj");
const gonderilenlerListesi = document.getElementById("gonderilenler");
const gonderilenlerBos = document.getElementById("gonderilenler-bos");

// Taslağa kaydedilen alanlar (onay kutusu bilerek kaydedilmez)
const taslakAlanlari = [adAlani, epostaAlani, konuAlani, oneriIlAlani, oneriYerAlani, mesajAlani];

const KONU_ADLARI = { oneri: "Yer önerisi", hata: "Hata bildirimi", diger: "Diğer" };
let illerinAdlari = {}; // { rize: "Rize", ... }

/* ---------- Doğrulama ---------- */

// Bir alan için Türkçe hata mesajı döner; sorun yoksa "" döner.
// HTML'deki required, minlength, maxlength ve type="email" nitelikleri
// tarayıcının validity bilgisiyle okunur.
function hataMesaji(alan) {
  const durum = alan.validity;
  const deger = alan.value.trim();

  if (alan.type === "checkbox") {
    return alan.required && !alan.checked ? "Devam etmek için onay kutusunu işaretlemelisin." : "";
  }
  if (alan.required && deger === "") {
    if (alan.tagName === "SELECT") return "Lütfen bir seçim yap.";
    return "Bu alan boş bırakılamaz.";
  }
  if (deger === "") {
    return "";
  }
  // Baştaki ve sondaki boşluklar sayılmasın diye uzunluğu kendimiz ölçüyoruz
  if (alan.minLength > 0 && deger.length < alan.minLength) {
    return "En az " + alan.minLength + " karakter yazmalısın (şu an " + deger.length + ").";
  }
  if (alan.maxLength > 0 && deger.length > alan.maxLength) {
    return "En fazla " + alan.maxLength + " karakter yazabilirsin.";
  }
  if (alan.type === "email" && (durum.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(deger))) {
    return "Geçerli bir e-posta adresi yaz (örn. ad@mail.com).";
  }
  if (alan === adAlani && !/^[\p{L}\s.'-]+$/u.test(deger)) {
    return "Ad soyad sadece harf içermeli.";
  }
  return "";
}

// Hata mesajını alanın altındaki <p> içine yazar ve alanı işaretler
function alaniKontrolEt(alan) {
  const mesaj = hataMesaji(alan);
  const hataKutusu = document.getElementById(alan.id + "-hata");
  hataKutusu.textContent = mesaj;
  alan.setAttribute("aria-invalid", String(mesaj !== ""));
  alan.closest(".form-alani").classList.toggle("hatali", mesaj !== "");
  return mesaj === "";
}

// Gizli öneri alanları doğrulanmaz; görünürken zorunlu olur
function kontrolEdilecekAlanlar() {
  const alanlar = [adAlani, epostaAlani, konuAlani];
  if (!oneriAlanlari.hidden) {
    alanlar.push(oneriIlAlani, oneriYerAlani);
  }
  alanlar.push(mesajAlani, onayAlani);
  return alanlar;
}

/* ---------- "Yer önerisi" alanları ---------- */

function oneriAlanlariniAyarla() {
  const oneriMi = konuAlani.value === "oneri";
  oneriAlanlari.hidden = !oneriMi;
  oneriIlAlani.required = oneriMi;
  oneriYerAlani.required = oneriMi;
  if (!oneriMi) {
    // Gizlenen alanlardaki eski hata mesajlarını temizle
    for (const alan of [oneriIlAlani, oneriYerAlani]) {
      document.getElementById(alan.id + "-hata").textContent = "";
      alan.removeAttribute("aria-invalid");
      alan.closest(".form-alani").classList.remove("hatali");
    }
  }
}

// İl listesi data/il-ilce-adlari.json'dan gelir; gelmezse il yazılmadan da öneri gönderilebilsin
async function illeriYukle() {
  try {
    const yanit = await fetch(IL_ILCE_ADLARI_ADRESI);
    if (!yanit.ok) {
      throw new Error("Sunucu yanıtı: " + yanit.status);
    }
    const iller = await yanit.json();
    iller.sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
    for (const il of iller) {
      illerinAdlari[il.id] = il.ad;
      const secenek = document.createElement("option");
      secenek.value = il.id;
      secenek.textContent = il.ad;
      oneriIlAlani.appendChild(secenek);
    }
  } catch (hata) {
    console.error("İl listesi yüklenemedi:", hata);
    const secenek = document.createElement("option");
    secenek.value = "bilinmiyor";
    secenek.textContent = "İl listesi yüklenemedi (mesajda belirt)";
    oneriIlAlani.appendChild(secenek);
  }
}

/* ---------- Karakter sayacı ---------- */

function sayaciGuncelle() {
  const uzunluk = mesajAlani.value.trim().length;
  mesajSayaci.textContent = uzunluk + " / " + mesajAlani.maxLength;
  mesajSayaci.classList.toggle("az", uzunluk > 0 && uzunluk < mesajAlani.minLength);
}

/* ---------- Taslak (localStorage) ---------- */

function taslagiKaydet() {
  const taslak = {};
  for (const alan of taslakAlanlari) {
    taslak[alan.name] = alan.value;
  }
  const bosMu = Object.values(taslak).every((deger) => deger.trim() === "");
  try {
    if (bosMu) {
      localStorage.removeItem(TASLAK_ANAHTARI);
    } else {
      localStorage.setItem(TASLAK_ANAHTARI, JSON.stringify(taslak));
    }
  } catch {
    // localStorage kapalıysa taslak kaydedilmez; form yine çalışır
  }
}

function taslagiGeriYukle() {
  let taslak = null;
  try {
    taslak = JSON.parse(localStorage.getItem(TASLAK_ANAHTARI));
  } catch {
    taslak = null;
  }
  if (!taslak || typeof taslak !== "object") {
    return;
  }
  for (const alan of taslakAlanlari) {
    if (typeof taslak[alan.name] === "string") {
      alan.value = taslak[alan.name];
    }
  }
  oneriAlanlariniAyarla();
  sayaciGuncelle();
  taslakBilgisi.hidden = false;
}

function taslagiSil() {
  try {
    localStorage.removeItem(TASLAK_ANAHTARI);
  } catch {
    // önemli değil
  }
  taslakBilgisi.hidden = true;
}

/* ---------- Gönderilen mesajlar (localStorage) ---------- */

function gonderilenleriOku() {
  try {
    const kayit = JSON.parse(localStorage.getItem(GONDERILENLER_ANAHTARI));
    return Array.isArray(kayit) ? kayit : [];
  } catch {
    return [];
  }
}

function gonderilenleriCiz() {
  while (gonderilenlerListesi.firstChild) {
    gonderilenlerListesi.removeChild(gonderilenlerListesi.firstChild);
  }
  const mesajlar = gonderilenleriOku().slice(-GOSTERILECEK_MESAJ_SAYISI).reverse();
  gonderilenlerBos.hidden = mesajlar.length > 0;

  for (const kayit of mesajlar) {
    const satir = document.createElement("li");
    const kart = document.createElement("article");
    kart.className = "gonderilen";

    const baslik = document.createElement("h3");
    baslik.textContent = KONU_ADLARI[kayit.konu] || "Mesaj";
    if (kayit.oneriYer) {
      baslik.textContent += ": " + kayit.oneriYer;
    }

    const tarih = document.createElement("time");
    tarih.dateTime = kayit.tarih;
    tarih.textContent = new Date(kayit.tarih).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });

    const ozet = document.createElement("p");
    ozet.textContent = kayit.mesaj.length > 90 ? kayit.mesaj.slice(0, 90) + "…" : kayit.mesaj;

    kart.append(baslik, tarih, ozet);
    satir.appendChild(kart);
    gonderilenlerListesi.appendChild(satir);
  }
}

function mesajiKaydet(kayit) {
  const mesajlar = gonderilenleriOku();
  mesajlar.push(kayit);
  try {
    // Sadece son 20 mesajı sakla
    localStorage.setItem(GONDERILENLER_ANAHTARI, JSON.stringify(mesajlar.slice(-20)));
  } catch {
    // saklanamazsa liste güncellenmez
  }
}

/* ---------- Gönderim ---------- */

function formuGonder(olay) {
  olay.preventDefault(); // sayfa yenilenmesin, önce kendimiz doğrulayalım

  const alanlar = kontrolEdilecekAlanlar();
  // every() ilk hatada durur; tüm alanların hatası görünsün diye map kullanıyoruz
  const sonuclar = alanlar.map(alaniKontrolEt);
  const ilkHataliAlan = alanlar[sonuclar.indexOf(false)];

  if (ilkHataliAlan) {
    ilkHataliAlan.focus();
    return;
  }

  const kayit = {
    ad: adAlani.value.trim(),
    eposta: epostaAlani.value.trim(),
    konu: konuAlani.value,
    oneriIl: konuAlani.value === "oneri" ? oneriIlAlani.value : "",
    oneriYer: konuAlani.value === "oneri" ? oneriYerAlani.value.trim() : "",
    mesaj: mesajAlani.value.trim(),
    tarih: new Date().toISOString(),
  };
  mesajiKaydet(kayit);
  gonderilenleriCiz();

  // Başarı bildirimi: kullanıcının adı textContent ile yazılır
  const ilkAd = kayit.ad.split(/\s+/)[0];
  basariBaslik.textContent = "Teşekkürler, " + ilkAd + "!";
  basariMetni.textContent = kayit.konu === "oneri"
    ? (illerinAdlari[kayit.oneriIl] || "Karadeniz") + " için önerdiğin \"" + kayit.oneriYer +
      "\" kaydedildi. İnceleyip listeye eklemeye çalışacağız."
    : "Mesajın alındı. " + kayit.eposta + " adresine dönüş yapacağız.";

  form.reset();
  for (const alan of alanlar) {
    alan.removeAttribute("aria-invalid");
  }
  oneriAlanlariniAyarla();
  sayaciGuncelle();
  taslagiSil();

  form.hidden = true;
  basariMesaji.hidden = false;
  basariMesaji.focus();
}

/* ---------- Olaylar ---------- */

form.addEventListener("submit", formuGonder);

// Her yazışta taslağı kaydet; hata görünen alanda hata düzelince mesaj kalksın
form.addEventListener("input", (olay) => {
  taslagiKaydet();
  if (olay.target === mesajAlani) {
    sayaciGuncelle();
  }
  if (olay.target.getAttribute("aria-invalid") === "true") {
    alaniKontrolEt(olay.target);
  }
});

// Alandan çıkınca (dolu ise) kontrol et; boş alana sadece tıklayıp geçince hata gösterme
form.addEventListener("focusout", (olay) => {
  const alan = olay.target;
  if (alan.matches("input, select, textarea") && alan.type !== "checkbox" && alan.value.trim() !== "") {
    alaniKontrolEt(alan);
  }
});

konuAlani.addEventListener("change", () => {
  oneriAlanlariniAyarla();
  taslagiKaydet();
});

onayAlani.addEventListener("change", () => {
  if (onayAlani.getAttribute("aria-invalid") === "true") {
    alaniKontrolEt(onayAlani);
  }
});

taslagiSilDugmesi.addEventListener("click", () => {
  form.reset();
  for (const alan of kontrolEdilecekAlanlar()) {
    document.getElementById(alan.id + "-hata").textContent = "";
    alan.removeAttribute("aria-invalid");
    alan.closest(".form-alani").classList.remove("hatali");
  }
  oneriAlanlariniAyarla();
  sayaciGuncelle();
  taslagiSil();
  adAlani.focus();
});

yeniMesajDugmesi.addEventListener("click", () => {
  basariMesaji.hidden = true;
  form.hidden = false;
  adAlani.focus();
});

/* ---------- Başlangıç ---------- */

// İller yüklendikten sonra taslağı geri yükle; böylece taslaktaki il de seçili gelir
illeriYukle().then(() => {
  taslagiGeriYukle();
  gonderilenleriCiz();
});
sayaciGuncelle();
