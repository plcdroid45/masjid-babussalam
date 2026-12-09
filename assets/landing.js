/* Landing page Masjid Babussalam: profil, jadwal sholat, kegiatan, berita, infaq, lokasi.
 * Data keuangan TIDAK ditampilkan di sini; hanya bisa dilihat pengurus setelah login (keuangan.html).
 */
(() => {
"use strict";
const C = window.APP_CONFIG || {};
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const BLN3 = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
const HARI = ["Ahad","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const tglID = (s) => { const [y, m, d] = String(s).split("-"); return `${+d} ${BULAN[+m - 1]} ${y}`; };
const pad = (n) => String(n).padStart(2, "0");

// Nilai bawaan (dari Google Maps) dipakai sampai data dari server termuat.
let P = {
  nama_masjid: "Masjid Babussalam",
  alamat: "Desa Sidodadi, Kec. Candi, Kab. Sidoarjo",
  alamat_lengkap: "Jl. Sidodadi, Sudo, Sidodadi, Kec. Candi, Kabupaten Sidoarjo, Jawa Timur 61271",
  koordinat: "-7.4568037,112.6795756",
  maps_url: "https://maps.app.goo.gl/9DgaKYH7yvNoYFLG7",
  slogan: "Memakmurkan masjid, menguatkan ukhuwah",
  deskripsi: "Masjid Babussalam adalah rumah ibadah dan pusat kegiatan umat Islam di Desa Sidodadi, Kecamatan Candi, Sidoarjo. Masjid terbuka untuk sholat berjamaah lima waktu, sholat Jumat, kajian, dan kegiatan sosial bersama warga.",
};

async function api(action, params = {}) {
  if (!C.API_URL || !/^https?:/.test(C.API_URL)) throw new Error("API belum diatur");
  const r = await fetch(C.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, ...params }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || "Gagal");
  return j.data;
}

/* ---------- Jadwal sholat (perhitungan astronomis, kriteria Kemenag RI) ---------- */
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const fixH = (h) => ((h % 24) + 24) % 24;
function sunPos(jd) {
  const D = jd - 2451545.0;
  const g = rad((357.529 + 0.98560028 * D) % 360);
  const q = (280.459 + 0.98564736 * D) % 360;
  const L = rad((q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) % 360);
  const e = rad(23.439 - 0.00000036 * D);
  const RA = deg(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15;
  return { decl: Math.asin(Math.sin(e) * Math.sin(L)), eqt: q / 15 - fixH(RA) };
}
function prayerTimes(date, lat, lng, tz) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const A = Math.floor((14 - m) / 12), Y = y + 4800 - A, M = m + 12 * A - 3;
  const jd = d + Math.floor((153 * M + 2) / 5) + 365 * Y + Math.floor(Y / 4) - Math.floor(Y / 100) + Math.floor(Y / 400) - 32045 - 0.5 - lng / 360;
  const { decl, eqt } = sunPos(jd);
  const phi = rad(lat);
  const noon = fixH(12 + tz - lng / 15 - eqt);
  const T = (alt) => deg(Math.acos((Math.sin(rad(alt)) - Math.sin(phi) * Math.sin(decl)) / (Math.cos(phi) * Math.cos(decl)))) / 15;
  const asrAlt = deg(Math.atan(1 / (1 + Math.tan(Math.abs(phi - decl)))));
  const ih = 2 / 60; // ihtiyat 2 menit
  return {
    subuh: noon - T(-20) + ih,
    terbit: noon - T(-0.833) - ih,
    dzuhur: noon + ih,
    ashar: noon + T(asrAlt) + ih,
    maghrib: noon + T(-0.833) + ih,
    isya: noon + T(-18) + ih,
  };
}
const toHM = (h) => { const mins = Math.ceil(h * 60 - 1e-6); return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`; };
const NAMES = [["subuh", "Subuh"], ["terbit", "Terbit"], ["dzuhur", "Dzuhur"], ["ashar", "Ashar"], ["maghrib", "Maghrib"], ["isya", "Isya"]];

function renderTimes() {
  const [lat, lng] = String(P.koordinat || "-7.4568037,112.6795756").split(",").map(Number);
  // Waktu WIB (UTC+7) apa pun zona waktu perangkat pengunjung.
  const nowUtc = Date.now();
  const wib = new Date(nowUtc + 7 * 3600e3);
  const day = new Date(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate());
  const t = prayerTimes(day, lat, lng, 7);
  const nowH = wib.getUTCHours() + wib.getUTCMinutes() / 60 + wib.getUTCSeconds() / 3600;
  const isFri = wib.getUTCDay() === 5;
  const wajib = NAMES.filter(([k]) => k !== "terbit");
  let next = wajib.find(([k]) => Math.ceil(t[k] * 60) / 60 > nowH);
  let nextTime, nextLabel;
  if (next) { nextTime = t[next[0]]; nextLabel = next[0] === "dzuhur" && isFri ? "Jumat" : next[1]; }
  else {
    const tm = prayerTimes(new Date(day.getTime() + 864e5), lat, lng, 7);
    nextTime = tm.subuh + 24; nextLabel = "Subuh"; next = ["subuh", "Subuh"];
  }
  const curKey = [...wajib].reverse().find(([k]) => Math.ceil(t[k] * 60) / 60 <= nowH)?.[0];
  $("#times").innerHTML = NAMES.map(([k, n]) => `<div class="tm ${k === curKey ? "now" : ""} ${k === "terbit" ? "sunrise" : ""}"><div class="n">${k === "dzuhur" && isFri ? "Jumat" : n}</div><div class="t">${toHM(t[k])}</div></div>`).join("");
  $("#ncName").textContent = nextLabel;
  $("#ncTime").textContent = toHM(nextTime % 24);
  const left = Math.max(0, Math.ceil((Math.ceil(nextTime * 60) / 60 - nowH) * 60));
  $("#ncLeft").textContent = left >= 60 ? `${Math.floor(left / 60)} jam ${left % 60} menit lagi` : `${left} menit lagi`;
  let hijri = "";
  try { hijri = new Intl.DateTimeFormat("id-ID-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(nowUtc)).replace(/\s*H$/, "") + " H"; } catch { /* abaikan */ }
  const masehi = `${HARI[wib.getUTCDay()]}, ${wib.getUTCDate()} ${BULAN[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
  $("#ncDate").textContent = masehi + (hijri ? ` · ${hijri}` : "");
  $("#stripHijri").textContent = hijri ? `${masehi} · ${hijri}` : masehi;
}

/* ---------- Profil, lokasi, infaq ---------- */
const coord = () => String(P.koordinat || "").replace(/\s+/g, "");
const mapsEmbed = () => `https://maps.google.com/maps?q=${encodeURIComponent(coord() || P.nama_masjid + " " + P.alamat_lengkap)}&z=17&output=embed`;
const mapsRoute = () => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coord() || P.nama_masjid)}`;
const ICO = {
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
};
const ic = (n) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICO[n]}</svg>`;

function renderProfil() {
  const nama = P.nama_masjid || "Masjid Babussalam";
  document.title = `${nama} · ${P.alamat || "Sidoarjo"}`;
  $(".logo .nm").textContent = nama;
  $("#heroNama").textContent = nama;
  $("#heroSlogan").textContent = P.slogan || "";
  $("#heroAlamat").textContent = P.alamat_lengkap || P.alamat || "";
  $("#stripAlamat").textContent = P.alamat_lengkap || P.alamat || "";
  $("#profilJudul").textContent = nama;
  $("#profilDeskripsi").textContent = P.deskripsi || "";
  const facts = [
    ["pin", "Alamat", P.alamat_lengkap || P.alamat],
    ["clock", "Sholat berjamaah", "Lima waktu setiap hari dan sholat Jumat"],
    P.nama_ketua ? ["user", "Ketua Takmir", P.nama_ketua] : null,
    P.telepon ? ["phone", "Kontak takmir", P.telepon] : null,
  ].filter(Boolean);
  $("#facts").innerHTML = facts.map(([i, b, s]) => `<li><span class="fi">${ic(i)}</span><div><b>${esc(b)}</b><span>${esc(s)}</span></div></li>`).join("");
  $("#lokAlamat").textContent = P.alamat_lengkap || P.alamat || "";
  $("#lokRute").href = mapsRoute(); $("#heroRute").href = mapsRoute();
  $("#lokMaps").href = P.maps_url || mapsRoute();
  if (!$("#lokFrame").src) $("#lokFrame").src = mapsEmbed();
  if (P.telepon) { $("#lokTelpRow").hidden = false; $("#lokTelp").textContent = P.telepon; $("#lokTelp").href = "tel:" + P.telepon.replace(/[^\d+]/g, ""); }
  $("#footNama").textContent = nama;
  $("#footAlamat").textContent = P.alamat_lengkap || P.alamat || "";
  $("#year").textContent = new Date().getFullYear();
  if (P.rekening_nomor) {
    $("#rekBox").innerHTML = `<div class="bank">${esc(P.rekening_bank || "Rekening masjid")}</div><div class="no" id="rekNo">${esc(P.rekening_nomor)}</div><div class="an">a.n. ${esc(P.rekening_atas_nama || P.nama_masjid)}</div>
      <button class="btn green sm" id="rekCopy" type="button">Salin nomor rekening</button><div class="note">Konfirmasi infaq dapat disampaikan kepada takmir${P.telepon ? ` di ${esc(P.telepon)}` : ""}.</div>`;
    $("#rekCopy").onclick = async () => { try { await navigator.clipboard.writeText(P.rekening_nomor.replace(/\s/g, "")); $("#rekCopy").textContent = "Tersalin ✓"; } catch { /* abaikan */ } };
  } else {
    $("#rekBox").innerHTML = `<div class="bank">Kotak infaq</div><div class="no" style="font-size:22px">Tersedia di dalam masjid</div><div class="an">Infaq juga dapat diserahkan langsung kepada takmir atau bendahara masjid.</div>${P.telepon ? `<a class="btn green sm" href="tel:${esc(P.telepon.replace(/[^\d+]/g, ""))}">Hubungi takmir</a>` : ""}`;
  }
}

/* ---------- Konten (berita, pengumuman, kegiatan) ---------- */
let KONTEN = [];
const imgCache = {};
async function loadImg(params, key) {
  if (imgCache[key]) return imgCache[key];
  const d = await api("gambar", params);
  return (imgCache[key] = `data:${d.mime};base64,${d.data}`);
}
function fillPhotos() {
  document.querySelectorAll("[data-ph]").forEach(async (el) => {
    const id = el.dataset.ph;
    try { const url = await loadImg({ id }, id); el.style.backgroundImage = `url("${url}")`; el.classList.remove("none"); } catch { /* tetap pola */ }
  });
}
const label = (j) => ({ berita: "Berita", pengumuman: "Pengumuman", kegiatan: "Kegiatan" }[j] || j);
const ph = (k) => `<div class="ph none" ${k.ada_foto ? `data-ph="${esc(k.id)}"` : ""}></div>`;
function renderKonten() {
  const keg = KONTEN.filter((k) => k.jenis === "kegiatan");
  $("#kegList").innerHTML = keg.length ? keg.slice(0, 9).map((k) => {
    const [, m, d] = k.tanggal.split("-");
    return `<button class="kg" data-open="${esc(k.id)}"><div class="kg-date"><b>${+d}</b><small>${BLN3[+m - 1]}</small></div><div><h3>${esc(k.judul)}</h3>${k.waktu ? `<div class="w">${esc(k.waktu)}</div>` : ""}${k.isi ? `<p>${esc(k.isi)}</p>` : ""}</div></button>`;
  }).join("") : `<div class="empty">Agenda kegiatan akan diumumkan di sini oleh takmir.</div>`;

  const news = KONTEN.filter((k) => k.jenis !== "kegiatan");
  if (!news.length) { $("#beritaBox").innerHTML = `<div class="empty">Belum ada berita atau pengumuman.</div>`; return; }
  const [f, ...rest] = news;
  const side = rest.slice(0, 3), grid = rest.slice(3);
  let html = `<div class="news-top" ${side.length ? "" : 'style="grid-template-columns:1fr"'}>
    <button class="feat" data-open="${esc(f.id)}">${ph(f)}<div class="ov"><span class="tag ${f.jenis}">${label(f.jenis)}</span><h3>${esc(f.judul)}</h3><p>${esc(f.isi)}</p><div class="meta" style="margin-top:8px">${tglID(f.tanggal)}</div></div></button>
    ${side.length ? `<div class="side-list">${side.map((k) => `<button class="side" data-open="${esc(k.id)}">${ph(k)}<div class="ov"><span class="tag ${k.jenis}">${label(k.jenis)}</span><h4>${esc(k.judul)}</h4><div class="meta">${tglID(k.tanggal)}</div></div></button>`).join("")}</div>` : ""}
  </div>`;
  if (grid.length) {
    html += `<div class="news-grid" id="ngrid">${grid.map((k, i) => `<button class="nw" data-open="${esc(k.id)}" ${i >= 6 ? "hidden" : ""}><div class="img">${ph(k)}</div><div><span class="tag ${k.jenis}">${label(k.jenis)}</span><h4>${esc(k.judul)}</h4><div class="m">${tglID(k.tanggal)}</div><p>${esc(k.isi)}</p></div></button>`).join("")}</div>`;
    if (grid.length > 6) html += `<div class="more"><button class="btn green" id="moreBtn" type="button">Berita lainnya</button></div>`;
  }
  $("#beritaBox").innerHTML = html;
  const mb = $("#moreBtn");
  if (mb) mb.onclick = () => { document.querySelectorAll("#ngrid [hidden]").forEach((e) => (e.hidden = false)); mb.remove(); };
  fillPhotos();
}
function openReader(id) {
  const k = KONTEN.find((x) => x.id === id);
  if (!k) return;
  $("#rdTag").className = "tag " + k.jenis; $("#rdTag").textContent = label(k.jenis);
  $("#rdTitle").textContent = k.judul;
  $("#rdMeta").textContent = tglID(k.tanggal) + (k.waktu ? " · " + k.waktu : "");
  $("#rdIsi").textContent = k.isi || "";
  const box = $("#rdImg");
  box.hidden = !k.ada_foto; box.innerHTML = "";
  if (k.ada_foto) loadImg({ id: k.id }, k.id).then((u) => { box.innerHTML = `<img src="${u}" alt="">`; }).catch(() => (box.hidden = true));
  $("#reader").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeReader() { $("#reader").hidden = true; document.body.style.overflow = ""; }
document.addEventListener("click", (e) => {
  const o = e.target.closest("[data-open]"); if (o) openReader(o.dataset.open);
  if (e.target.id === "reader" || e.target.id === "rdClose") closeReader();
  if (e.target.closest("#nav a")) { $("#nav").classList.remove("open"); $("#burger").setAttribute("aria-expanded", "false"); }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeReader(); });
$("#burger").onclick = () => { const o = $("#nav").classList.toggle("open"); $("#burger").setAttribute("aria-expanded", String(o)); };

/* ---------- Mulai ---------- */
renderProfil();
renderTimes();
setInterval(renderTimes, 30000);
api("publik").then((d) => {
  P = { ...P, ...d.pengaturan };
  KONTEN = d.konten || [];
  renderProfil(); renderTimes(); renderKonten();
  if (P.ada_sampul) loadImg({ sampul: true }, "sampul").then((u) => { const bg = $("#heroBg"); bg.classList.add("photo"); bg.style.backgroundImage = `url("${u}")`; }).catch(() => {});
}).catch(() => {
  $("#kegList").innerHTML = `<div class="empty">Agenda kegiatan belum bisa dimuat. Coba muat ulang halaman.</div>`;
  $("#beritaBox").innerHTML = `<div class="empty">Berita belum bisa dimuat. Coba muat ulang halaman.</div>`;
});
})();
