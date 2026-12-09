/* Sistem Informasi Keuangan Masjid Babussalam
 * Aplikasi satu halaman (tanpa build). Data di Google Sheet, API lewat Google Apps Script,
 * lampiran bukti di Google Drive pengurus. Hosting statis di GitHub Pages.
 */
(() => {
"use strict";
const C = window.APP_CONFIG || {};

// ---------- State ----------
const S = {
  token: localStorage.getItem("babussalam_token") || "",
  me: null, settings: {}, categories: [], publik: false,
  data: null, charts: [], renderToken: 0,
};

// ---------- Helpers ----------
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(Number(n || 0)));
const rp = (n) => "Rp " + fmt(n);
const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const BLN3 = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const tglID = (s) => { if (!s) return "-"; const [y, m, d] = String(s).slice(0, 10).split("-"); return `${+d} ${BLN3[+m - 1]} ${y}`; };
const dtID = (s) => { if (!s) return "-"; const [d, t] = String(s).split(" "); return tglID(d) + (t ? ", " + t.slice(0, 5) : ""); };
const nowStr = () => { const d = new Date(); return `${iso(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const monthStart = (y, m) => `${y}-${pad(m)}-01`;
const monthEnd = (y, m) => iso(new Date(y, m, 0));
const nextMonthStart = (y, m) => (m === 12 ? monthStart(y + 1, 1) : monthStart(y, m + 1));
const parseNum = (s) => Number(String(s).replace(/[^\d]/g, "")) || 0;
const role = () => S.me?.peran;
const isAdmin = () => role() === "admin";
const canAdd = () => ["admin", "bendahara"].includes(role());
const canEdit = (t) => isAdmin() || (role() === "bendahara" && t.dibuat_oleh === S.me.username);
const canDelete = () => isAdmin();
const ROLE_LABEL = { admin: "Admin", bendahara: "Bendahara", jamaah: "Jamaah" };
const nama = () => S.settings.nama_masjid || "Masjid Babussalam";
const coord = () => String(S.settings.koordinat || "").replace(/\s+/g, "");
const mapsEmbed = () => coord() ? `https://maps.google.com/maps?q=${encodeURIComponent(coord())}&z=17&output=embed` : `https://maps.google.com/maps?q=${encodeURIComponent(nama() + " " + (S.settings.alamat_lengkap || S.settings.alamat || ""))}&z=16&output=embed`;
const mapsLink = () => S.settings.maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coord() || nama())}`;
const mapsRoute = () => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coord() || nama())}`;

const ICON = {
  dash: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8M8 9h2"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/><path d="M20 17v5H6.5A2.5 2.5 0 0 1 4 19.5"/>',
  tag: '<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><path d="M7 7h.01"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  log: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  in: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  clip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
  xls: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13l4 5M12 13l-4 5"/>',
  menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  nav: '<path d="m3 11 19-9-9 19-2-8z"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  mosque: '<path d="M12 2c-.8 1-1 1.6-1 2.2 0 .6.4 1 1 1s1-.4 1-1c0-.6-.2-1.2-1-2.2zM12 6c-2.5 1.7-5 3.3-5 6.5V21h10v-8.5C17 9.3 14.5 7.7 12 6zM3 10v11h2V10l-1-1.5zM21 10v11h-2V10l1-1.5zM10 21v-4a2 2 0 0 1 4 0v4"/>',
};
const ic = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;

function toast(msg, err = false) {
  const t = document.createElement("div");
  t.className = "toast" + (err ? " err" : "");
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), err ? 5000 : 2800);
}
function errMsg(e) {
  const m = e?.message || String(e);
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Koneksi internet bermasalah atau server sedang sibuk. Coba lagi.";
  return m;
}
function modal(html, { wide = false } = {}) {
  const bg = document.createElement("div");
  bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal ${wide ? "wide" : ""}">${html}</div>`;
  document.body.appendChild(bg);
  const onKey = (e) => { if (e.key === "Escape") close(); };
  const close = () => { bg.remove(); document.removeEventListener("keydown", onKey); };
  bg.addEventListener("mousedown", (e) => { if (e.target === bg) close(); });
  $$("[data-close]", bg).forEach((b) => b.addEventListener("click", close));
  document.addEventListener("keydown", onKey);
  return { el: bg, close };
}
function confirmBox(title, text, okLabel = "Hapus") {
  return new Promise((res) => {
    const m = modal(`<div class="hd"><h3>${esc(title)}</h3></div><div class="bd">${esc(text)}</div>
      <div class="ft"><button class="btn" data-close>Batal</button><button class="btn primary" style="background:var(--red);border-color:var(--red)" id="ok">${esc(okLabel)}</button></div>`);
    $("#ok", m.el).onclick = () => { m.close(); res(true); };
    $$("[data-close]", m.el).forEach((b) => b.addEventListener("click", () => res(false)));
  });
}
function destroyCharts() { S.charts.forEach((c) => c.destroy()); S.charts = []; }

// ---------- API (Google Apps Script) ----------
async function api(action, params = {}) {
  if (!C.API_URL || !/^https?:/.test(C.API_URL)) throw new Error("URL Apps Script belum diisi di assets/config.js.");
  // text/plain menghindari preflight CORS yang tidak didukung Apps Script.
  const r = await fetch(C.API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, token: S.token, ...params }),
    redirect: "follow",
  });
  if (!r.ok) throw new Error("Server error " + r.status);
  const res = await r.json();
  if (!res.ok) {
    if (/Sesi berakhir/.test(res.error) && S.token) { setToken(""); S.me = null; setTimeout(boot, 50); }
    throw new Error(res.error || "Gagal");
  }
  return res.data;
}
function setToken(t) {
  S.token = t || "";
  if (t) localStorage.setItem("babussalam_token", t); else localStorage.removeItem("babussalam_token");
}

// ---------- Data (semua transaksi dimuat sekali, dihitung di browser) ----------
async function loadData(force = false) {
  if (!S.data || force) S.data = await api("transaksi");
  return S.data;
}
const invalidate = () => { S.data = null; };
const signed = (t) => (t.jenis === "masuk" ? t.jumlah : -t.jumlah);
async function saldoSebelum(tgl) {
  const d = await loadData();
  return d.transaksi.reduce((a, t) => (t.tanggal < tgl ? a + signed(t) : a), Number(d.saldo_awal) || 0);
}
async function fetchTx({ from, to, jenis, kategori, q, limit } = {}) {
  const d = await loadData();
  const qq = (q || "").toLowerCase();
  let rows = d.transaksi.filter((t) =>
    (!from || t.tanggal >= from) && (!to || t.tanggal <= to) && (!jenis || t.jenis === jenis) &&
    (!kategori || t.kategori === kategori) &&
    (!qq || `${t.uraian} ${t.keterangan} ${t.kategori}`.toLowerCase().includes(qq)));
  if (limit) rows = rows.slice(0, limit);
  return rows;
}
const asc = (a, b) => a.tanggal.localeCompare(b.tanggal) || String(a.dibuat_pada).localeCompare(String(b.dibuat_pada));

// ---------- Boot ----------
async function boot() {
  try {
    const info = await api("info");
    S.settings = info.pengaturan || {};
    S.categories = info.kategori || [];
    S.publik = !!info.akses_publik;
    S.me = info.user;
    if (S.token && !info.user) setToken("");
  } catch (e) {
    $("#root").innerHTML = `<div style="max-width:560px;margin:80px auto;padding:0 16px"><div class="card"><div class="bd">
      <h3 style="margin-top:0">Tidak bisa terhubung ke server</h3><div class="alert err">${esc(errMsg(e))}</div>
      <button class="btn primary" onclick="location.reload()">${ic("refresh", 16)} Coba lagi</button></div></div></div>`;
    return;
  }
  const r = currentRoute().name;
  if (!S.me && (!S.publik || r === "masuk")) return renderLogin();
  renderShell();
  route();
}

function renderLogin(msg = "") {
  destroyCharts();
  const st = S.settings;
  $("#root").innerHTML = `
  <div class="login-wrap">
    <div class="login-hero">
      <div class="brand"><div class="logo">${ic("mosque", 24)}</div><div>${esc(nama().toUpperCase())}<br><small style="font-weight:500;opacity:.75">${esc(st.alamat || "")}</small></div></div>
      <div>
        <h1>Sistem Informasi<br>Keuangan Masjid</h1>
        <p>Pencatatan pemasukan dan pengeluaran kas masjid yang tertib, transparan, dan dapat dipertanggungjawabkan, lengkap dengan bukti lampiran.</p>
      </div>
      <div class="small" style="opacity:.6">&copy; ${new Date().getFullYear()} Takmir ${esc(nama())}</div>
    </div>
    <div class="login-form">
      <a class="login-back" href="${S.publik ? "#/dashboard" : "index.html"}">${S.publik ? "← Lihat laporan tanpa login" : "← Kembali ke beranda website"}</a>
      <form class="login-card" id="loginForm" autocomplete="on">
        <h2>Masuk</h2>
        <div class="sub">Silakan masuk dengan akun yang diberikan pengurus.</div>
        ${msg ? `<div class="alert err">${esc(msg)}</div>` : ""}
        <div id="lerr"></div>
        <label class="f"><span>Username</span><input name="username" autocomplete="username" required autofocus autocapitalize="none" placeholder="contoh: bendahara"></label>
        <label class="f"><span>Password</span><input name="password" type="password" autocomplete="current-password" required placeholder="••••••••"></label>
        <button class="btn primary block" type="submit">Masuk</button>
      </form>
    </div>
  </div>`;
  $("#loginForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, btn = $("button", f);
    btn.disabled = true; btn.textContent = "Memproses…";
    try {
      const d = await api("login", { username: f.username.value.trim().toLowerCase(), password: f.password.value });
      setToken(d.token);
      invalidate();
      history.replaceState(null, "", "#/dashboard");
      await boot();
      toast(`Assalamu'alaikum, ${d.user.nama}`);
    } catch (err) {
      $("#lerr").innerHTML = `<div class="alert err">${esc(errMsg(err))}</div>`;
      btn.disabled = false; btn.textContent = "Masuk";
    }
  };
}

// ---------- Shell ----------
const ROUTES = {
  dashboard: { title: "Dashboard", icon: "dash", render: viewDashboard },
  transaksi: { title: "Transaksi Kas", icon: "list", render: viewTransaksi },
  laporan: { title: "Laporan Bulanan", icon: "report", render: viewLaporan },
  "buku-kas": { title: "Buku Kas Umum", icon: "book", render: viewBukuKas },
  rekap: { title: "Rekap Tahunan", icon: "hash", render: viewRekap },
  profil: { title: "Profil & Lokasi", icon: "pin", render: viewProfil },
  konten: { title: "Konten Website", icon: "globe", render: viewKonten, writer: true },
  kategori: { title: "Kategori", icon: "tag", render: viewKategori, admin: true },
  pengguna: { title: "Pengguna & Hak Akses", icon: "users", render: viewPengguna, admin: true },
  pengaturan: { title: "Pengaturan", icon: "gear", render: viewPengaturan, admin: true },
  log: { title: "Riwayat Aktivitas", icon: "log", render: viewLog, admin: true },
  akun: { title: "Akun Saya", icon: "key", render: viewAkun, login: true },
};
function currentRoute() {
  const [name, qs] = (location.hash.replace(/^#\/?/, "") || "dashboard").split("?");
  return { name, qs: new URLSearchParams(qs || "") };
}
function renderShell() {
  const link = (k) => `<a href="#/${k}" data-r="${k}">${ic(ROUTES[k].icon)} ${ROUTES[k].title}</a>`;
  const who = S.me
    ? `<div class="user-chip"><div class="who" style="text-align:right"><div style="font-weight:600">${esc(S.me.nama)}</div><span class="badge ${S.me.peran}">${ROLE_LABEL[S.me.peran] || S.me.peran}</span></div><div class="avatar">${esc((S.me.nama || "?")[0].toUpperCase())}</div></div>`
    : `<div class="user-chip"><span class="badge publik hide-sm">Mode jamaah</span><a class="btn primary sm" href="#/masuk">${ic("in", 16)} Masuk pengurus</a></div>`;
  $("#root").innerHTML = `
  <div class="app">
    <aside class="sidebar" id="sidebar">
      <div class="brand"><div class="logo">${ic("mosque", 22)}</div><div>${esc(nama())}<small>${esc(S.settings.alamat || "")}</small></div></div>
      <nav class="nav">
        <div class="sec">Menu Utama</div>
        ${link("dashboard")}${link("transaksi")}
        <div class="sec">Laporan</div>
        ${link("laporan")}${link("buku-kas")}${link("rekap")}
        <div class="sec">Masjid</div>
        ${link("profil")}${canAdd() ? link("konten") : ""}
        <a href="index.html" target="_blank" rel="noopener">${ic("home")} Beranda Website</a>
        ${isAdmin() ? `<div class="sec">Administrasi</div>${link("kategori")}${link("pengguna")}${link("pengaturan")}${link("log")}` : ""}
        ${S.me ? `<div class="sec">Akun</div>${link("akun")}<a href="#" id="logout">${ic("out")} Keluar</a>` : ""}
      </nav>
      ${S.me ? "" : `<div class="guest">Anda melihat laporan sebagai jamaah. Pengurus silakan masuk untuk mencatat transaksi.<a class="btn gold sm" href="#/masuk">${ic("in", 16)} Masuk pengurus</a></div>`}
      <div class="foot">Sistem Keuangan Masjid v1.0</div>
    </aside>
    <div class="main">
      <header class="topbar">
        <div style="display:flex;align-items:center;gap:10px"><button class="menu-btn" id="menuBtn" aria-label="Menu">${ic("menu", 22)}</button><h1 id="pageTitle"></h1></div>
        ${who}
      </header>
      <main class="content" id="view"></main>
    </div>
  </div>`;
  const lo = $("#logout");
  if (lo) lo.onclick = async (e) => {
    e.preventDefault();
    api("logout").catch(() => {});
    setToken(""); S.me = null; invalidate();
    history.replaceState(null, "", "#/dashboard");
    await boot();
    toast("Anda sudah keluar");
  };
  $("#menuBtn").onclick = (e) => { e.stopPropagation(); $("#sidebar").classList.toggle("open"); };
}
document.addEventListener("click", (e) => { const sbEl = $("#sidebar"); if (sbEl?.classList.contains("open") && !sbEl.contains(e.target)) sbEl.classList.remove("open"); });
window.addEventListener("hashchange", () => {
  const { name } = currentRoute();
  if (name === "masuk") { if (!S.me) renderLogin(); else location.hash = "#/dashboard"; return; }
  if (!$("#view")) { if (S.me || S.publik) { renderShell(); route(); } return; }
  route();
});
async function route() {
  const { name, qs } = currentRoute();
  const r = ROUTES[name];
  if (!r || (r.admin && !isAdmin()) || (r.login && !S.me) || (r.writer && !canAdd())) { location.hash = "#/dashboard"; return; }
  $$(".nav a[data-r]").forEach((a) => a.classList.toggle("active", a.dataset.r === name));
  $("#sidebar")?.classList.remove("open");
  $("#pageTitle").textContent = r.title;
  document.title = `${r.title} · Keuangan ${nama()}`;
  destroyCharts();
  $$(".modal-bg,.lightbox").forEach((el) => el.remove());
  S.renderToken++;
  const v = document.createElement("div");
  v.innerHTML = `<div class="spinner"></div>`;
  $("#view").replaceChildren(v);
  window.scrollTo(0, 0);
  try { await r.render(v, qs); }
  catch (e) { console.error(e); v.innerHTML = `<div class="alert err">Terjadi kesalahan: ${esc(errMsg(e))}</div>`; }
}

// ---------- Dashboard ----------
const COL_IN = "#0e8a6a", COL_OUT = "#e08a1e"; // aman untuk buta warna
const pct = (a, b) => (b ? ((a - b) / b) * 100 : null);
function deltaHtml(cur, prev, goodWhenUp, prevLabel) {
  const p = pct(cur, prev);
  if (p === null) return `<span class="small muted">${prevLabel}: ${rp(prev)}</span>`;
  const up = p >= 0, good = up === goodWhenUp;
  return `<span class="delta ${good ? "good" : "bad"}">${up ? "▲" : "▼"} ${Math.abs(p).toFixed(0)}%</span> <span class="small muted">vs ${prevLabel}: ${rp(prev)}</span>`;
}
function catBars(list, total, color) {
  if (!list.length) return `<div class="empty" style="padding:24px">Belum ada data bulan ini</div>`;
  return list.map((c) => {
    const w = total ? Math.max(2, (c.jumlah / total) * 100) : 0;
    return `<div class="cbar"><div class="cbar-top"><span>${esc(c.nama)} <span class="muted small">· ${c.n}×</span></span><b>${rp(c.jumlah)}</b></div>
      <div class="cbar-track"><div class="cbar-fill" style="width:${w}%;background:${color}"></div></div>
      <div class="small muted">${total ? ((c.jumlah / total) * 100).toFixed(1) : 0}% dari total</div></div>`;
  }).join("");
}
function byKategori(list) {
  const g = {};
  list.forEach((t) => { const k = t.kategori || "Lain-lain"; (g[k] = g[k] || { nama: k, jumlah: 0, n: 0 }); g[k].jumlah += t.jumlah; g[k].n++; });
  return Object.values(g).sort((a, b) => b.jumlah - a.jumlah);
}
async function viewDashboard(v, qs) {
  const token = S.renderToken;
  const now = new Date();
  const y = Number(qs.get("y")) || now.getFullYear(), m = Number(qs.get("m")) || now.getMonth() + 1;
  const isNow = y === now.getFullYear() && m === now.getMonth() + 1;
  const d = await loadData();
  if (token !== S.renderToken) return;
  const all = d.transaksi;
  const saldoAwal = Number(d.saldo_awal) || 0;
  const saldoAt = (tgl) => all.reduce((a, t) => (t.tanggal < tgl ? a + signed(t) : a), saldoAwal);
  const saldoKini = all.reduce((a, t) => a + signed(t), saldoAwal);
  const startKey = (d.tanggal_saldo_awal || "2000-01").slice(0, 7);
  const series = [];
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(y, m - 1 - i, 1), yy = dt.getFullYear(), mm = dt.getMonth() + 1, key = `${yy}-${pad(mm)}`;
    if (key < startKey) continue;
    const tx = all.filter((t) => t.tanggal.startsWith(key));
    series.push({ m: key, masuk: tx.filter((t) => t.jenis === "masuk").reduce((a, t) => a + t.jumlah, 0), keluar: tx.filter((t) => t.jenis === "keluar").reduce((a, t) => a + t.jumlah, 0), n: tx.length, saldo: saldoAt(nextMonthStart(yy, mm)) });
  }
  const key = `${y}-${pad(m)}`;
  const monthTx = all.filter((t) => t.tanggal.startsWith(key));
  const cur = series.find((r) => r.m === key) || { masuk: 0, keluar: 0, n: 0, saldo: saldoAt(nextMonthStart(y, m)) };
  const pdt = new Date(y, m - 2, 1), pkey = `${pdt.getFullYear()}-${pad(pdt.getMonth() + 1)}`;
  const prev = series.find((r) => r.m === pkey) || { masuk: 0, keluar: 0 };
  const saldoAwalBulan = cur.saldo - cur.masuk + cur.keluar;
  const surplus = cur.masuk - cur.keluar;
  const kIn = byKategori(monthTx.filter((t) => t.jenis === "masuk"));
  const kOut = byKategori(monthTx.filter((t) => t.jenis === "keluar"));
  const tanpaLampiran = monthTx.filter((t) => !t.lampiran.length).length;
  const bln = `${BULAN[m - 1]} ${y}`;
  const recent = monthTx.slice(0, 8);

  v.innerHTML = `
  ${S.me ? "" : `<div class="profile-hero"><div class="small" style="opacity:.75;font-weight:600;letter-spacing:.5px">LAPORAN KEUANGAN TERBUKA UNTUK JAMAAH</div><h2>${esc(nama())}</h2><p>${esc(S.settings.alamat_lengkap || S.settings.alamat || "")}</p>
    <div class="chips"><span>Saldo kas ${rp(saldoKini)}</span><a href="#/laporan">Laporan bulanan →</a><a href="#/profil">${"Lokasi masjid →"}</a></div></div>`}
  <div class="dash-head">
    <div class="toolbar">${monthPicker(y, m)}${isNow ? "" : `<a class="btn sm" href="#/dashboard">Bulan ini</a>`}</div>
    <div class="toolbar">${canAdd() ? `<button class="btn primary sm" id="addIn">${ic("plus", 16)} Pemasukan</button><button class="btn sm" id="addOut">${ic("plus", 16)} Pengeluaran</button>` : ""}
      <a class="btn sm" href="#/laporan?y=${y}&m=${m}">${ic("report", 16)} Laporan ${BLN3[m - 1]}</a></div>
  </div>
  ${canAdd() && tanpaLampiran ? `<div class="alert warn">${ic("clip", 16)}<span>Ada <b>${tanpaLampiran}</b> transaksi di ${bln} yang belum punya lampiran bukti.</span><a href="#/transaksi?from=${monthStart(y, m)}&to=${monthEnd(y, m)}">Lengkapi sekarang →</a></div>` : ""}
  <div class="grid g4" style="margin-bottom:16px">
    <div class="card stat saldo"><div class="lbl"><span class="ic">${ic("wallet", 16)}</span>Saldo Kas Saat Ini</div><div class="val">${rp(saldoKini)}</div><div class="small" style="opacity:.8">per ${tglID(today())}</div></div>
    <div class="card stat"><div class="lbl"><span class="ic g">${ic("down", 16)}</span>Pemasukan ${BLN3[m - 1]}</div><div class="val">${rp(cur.masuk)}</div><div>${deltaHtml(cur.masuk, prev.masuk, true, BLN3[(m + 10) % 12])}</div></div>
    <div class="card stat"><div class="lbl"><span class="ic y">${ic("up", 16)}</span>Pengeluaran ${BLN3[m - 1]}</div><div class="val">${rp(cur.keluar)}</div><div>${deltaHtml(cur.keluar, prev.keluar, false, BLN3[(m + 10) % 12])}</div></div>
    <div class="card stat"><div class="lbl"><span class="ic ${surplus >= 0 ? "g" : "y"}">${ic("hash", 16)}</span>${surplus >= 0 ? "Surplus" : "Defisit"} ${BLN3[m - 1]}</div><div class="val">${surplus < 0 ? "− " : ""}${rp(Math.abs(surplus))}</div>
      <div class="small muted">Awal ${rp(saldoAwalBulan)}<br>Akhir ${rp(cur.saldo)} · ${cur.n} transaksi</div></div>
  </div>
  <div class="grid g2" style="margin-bottom:16px">
    <div class="card"><div class="hd"><h3>Pemasukan & Pengeluaran per Bulan</h3><span class="small muted">${series.length} bulan terakhir</span></div><div class="bd"><div style="height:280px"><canvas id="chBar"></canvas></div></div></div>
    <div class="card"><div class="hd"><h3>Saldo Kas Akhir Bulan</h3></div><div class="bd"><div style="height:280px"><canvas id="chLine"></canvas></div></div></div>
  </div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));margin-bottom:16px">
    <div class="card"><div class="hd"><h3>Sumber Pemasukan · ${bln}</h3><b style="color:${COL_IN}">${rp(cur.masuk)}</b></div><div class="bd">${catBars(kIn, cur.masuk, COL_IN)}</div></div>
    <div class="card"><div class="hd"><h3>Penggunaan Dana · ${bln}</h3><b>${rp(cur.keluar)}</b></div><div class="bd">${catBars(kOut, cur.keluar, COL_OUT)}</div></div>
  </div>
  <div class="card" style="margin-bottom:16px">
    <div class="hd"><h3>Transaksi ${bln}</h3><a class="btn sm" href="#/transaksi?from=${monthStart(y, m)}&to=${monthEnd(y, m)}">Lihat semua (${cur.n})</a></div>
    <div class="tbl-wrap">${txTable(recent, { compact: true })}</div>
  </div>
  <div class="card" style="margin-bottom:16px"><div class="hd"><h3>${ic("pin", 16)} Lokasi ${esc(nama())}</h3><a class="btn sm" href="#/profil">Profil masjid</a></div>
    <div class="bd"><div class="small muted">${esc(S.settings.alamat_lengkap || S.settings.alamat || "")}</div>
    <iframe class="mini-map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Peta lokasi masjid" src="${esc(mapsEmbed())}"></iframe></div></div>
  <details class="card no-print"><summary class="hd" style="cursor:pointer"><h3>Tabel data grafik</h3></summary>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bulan</th><th class="num">Pemasukan</th><th class="num">Pengeluaran</th><th class="num">Saldo akhir</th></tr></thead><tbody>
    ${series.map((r) => `<tr><td>${BULAN[+r.m.slice(5) - 1]} ${r.m.slice(0, 4)}</td><td class="num">${rp(r.masuk)}</td><td class="num">${rp(r.keluar)}</td><td class="num">${rp(r.saldo)}</td></tr>`).join("")}</tbody></table></div></details>`;

  const go = () => (location.hash = `#/dashboard?y=${$("#pY").value}&m=${$("#pM").value}`);
  $("#pY").onchange = go; $("#pM").onchange = go;
  bindTxTable(v, recent, () => route());
  if (canAdd()) { $("#addIn").onclick = () => txForm({ jenis: "masuk" }, () => route()); $("#addOut").onclick = () => txForm({ jenis: "keluar" }, () => route()); }

  if (!window.Chart) return;
  const labels = series.map((r) => `${BLN3[+r.m.slice(5) - 1]} ${r.m.slice(2, 4)}`);
  const tick = { callback: (val) => (Math.abs(val) >= 1e6 ? fmt(val / 1e6) + " jt" : fmt(val)) };
  const grid = { color: "#eef1f4" }, font = { family: "Inter" };
  Chart.defaults.font.family = "Inter";
  Chart.defaults.color = "#7b8594";
  S.charts.push(new Chart($("#chBar"), {
    type: "bar",
    data: { labels, datasets: [
      { label: "Pemasukan", data: series.map((r) => r.masuk), backgroundColor: COL_IN, borderRadius: 4, borderSkipped: "bottom", maxBarThickness: 28, categoryPercentage: 0.7, barPercentage: 0.9 },
      { label: "Pengeluaran", data: series.map((r) => r.keluar), backgroundColor: COL_OUT, borderRadius: 4, borderSkipped: "bottom", maxBarThickness: 28, categoryPercentage: 0.7, barPercentage: 0.9 },
    ] },
    options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: { position: "top", labels: { boxWidth: 12, boxHeight: 12, font } }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${rp(c.raw)}` } } },
      scales: { y: { beginAtZero: true, ticks: tick, grid, border: { display: false } }, x: { grid: { display: false } } } },
  }));
  S.charts.push(new Chart($("#chLine"), {
    type: "line",
    data: { labels, datasets: [{ label: "Saldo akhir bulan", data: series.map((r) => r.saldo), borderColor: "#0f4c3a", backgroundColor: "rgba(15,76,58,.08)", fill: true, tension: 0.25, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: "#0f4c3a", pointBorderColor: "#fff", pointBorderWidth: 2 }] },
    options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` Saldo: ${rp(c.raw)}` } } },
      scales: { y: { ticks: tick, grid, border: { display: false } }, x: { grid: { display: false } } } },
  }));
}

// ---------- Tabel transaksi (dipakai ulang) ----------
function txTable(rows, { compact = false } = {}) {
  if (!rows.length) return `<div class="empty">Belum ada transaksi.</div>`;
  let tin = 0, tout = 0;
  const body = rows.map((t) => {
    if (t.jenis === "masuk") tin += t.jumlah; else tout += t.jumlah;
    return `<tr>
      <td style="white-space:nowrap">${tglID(t.tanggal)}</td>
      <td class="hide-sm"><span class="badge ${t.jenis}">${t.jenis === "masuk" ? "Masuk" : "Keluar"}</span></td>
      <td><div style="font-weight:600">${esc(t.uraian)}</div><div class="small muted">${esc(t.kategori)}${t.keterangan ? " · " + esc(t.keterangan) : ""}</div></td>
      <td class="num ${t.jenis === "masuk" ? "amt-in" : "amt-out"}">${t.jenis === "masuk" ? "+" : "−"} ${rp(t.jumlah)}</td>
      <td class="hide-sm">${t.lampiran.length ? `<span class="clip">${ic("clip", 14)} ${t.lampiran.length}</span>` : `<span class="muted small">-</span>`}</td>
      ${compact ? "" : `<td class="small muted">${esc(t.nama_pembuat || t.dibuat_oleh || "-")}</td>`}
      <td><div class="actions">
        <button class="btn icon sm" title="Detail" data-act="view" data-id="${esc(t.id)}">${ic("eye", 16)}</button>
        ${canEdit(t) ? `<button class="btn icon sm" title="Ubah" data-act="edit" data-id="${esc(t.id)}">${ic("edit", 16)}</button>` : ""}
        ${canDelete() ? `<button class="btn icon sm danger" title="Hapus" data-act="del" data-id="${esc(t.id)}">${ic("trash", 16)}</button>` : ""}
      </div></td></tr>`;
  }).join("");
  return `<table class="tbl"><thead><tr><th>Tanggal</th><th class="hide-sm">Jenis</th><th>Uraian</th><th class="num">Jumlah</th><th class="hide-sm">Lampiran</th>${compact ? "" : "<th>Diinput oleh</th>"}<th></th></tr></thead>
    <tbody>${body}</tbody>
    ${compact ? "" : `<tfoot><tr><td colspan="3">Total (${rows.length} transaksi)</td><td class="num"><div class="amt-in">+ ${rp(tin)}</div><div class="amt-out">− ${rp(tout)}</div></td><td colspan="3"></td></tr></tfoot>`}</table>`;
}
function bindTxTable(root, rows, refresh) {
  $$("[data-act]", root).forEach((b) => b.addEventListener("click", () => {
    const t = rows.find((r) => String(r.id) === b.dataset.id);
    if (!t) return;
    if (b.dataset.act === "view") txDetail(t, refresh);
    if (b.dataset.act === "edit") txForm(t, refresh);
    if (b.dataset.act === "del") delTx(t, refresh);
  }));
}
async function delTx(t, refresh) {
  if (!(await confirmBox("Hapus transaksi?", `"${t.uraian}" sebesar ${rp(t.jumlah)} beserta lampirannya akan dihapus permanen.`))) return;
  try {
    await api("hapusTransaksi", { id: t.id });
    invalidate();
    toast("Transaksi dihapus");
    refresh();
  } catch (e) { toast(errMsg(e), true); }
}

// ---------- Halaman Transaksi ----------
async function viewTransaksi(v, qs) {
  const now = new Date();
  const st = {
    from: qs.get("from") || monthStart(now.getFullYear(), now.getMonth() + 1),
    to: qs.get("to") || monthEnd(now.getFullYear(), now.getMonth() + 1),
    jenis: qs.get("jenis") || "", kategori: qs.get("cat") || "", q: qs.get("q") || "",
  };
  v.innerHTML = `
  <div class="card">
    <div class="hd">
      <div class="toolbar" style="flex:1">
        <input type="date" id="fFrom" value="${st.from}" title="Dari tanggal">
        <input type="date" id="fTo" value="${st.to}" title="Sampai tanggal">
        <select id="fJenis"><option value="">Semua jenis</option><option value="masuk">Pemasukan</option><option value="keluar">Pengeluaran</option></select>
        <select id="fCat"></select>
        <input class="grow" id="fQ" placeholder="Cari uraian / keterangan…" value="${esc(st.q)}">
      </div>
      <div class="toolbar">
        <button class="btn sm" id="exp">${ic("xls", 16)} Excel</button>
        ${canAdd() ? `<button class="btn primary sm" id="addIn">${ic("plus", 16)} Pemasukan</button><button class="btn sm danger" id="addOut">${ic("plus", 16)} Pengeluaran</button>` : ""}
      </div>
    </div>
    <div id="sum" class="bd" style="display:flex;gap:28px;flex-wrap:wrap;border-bottom:1px solid var(--line)"></div>
    <div class="tbl-wrap" id="tbl"><div class="spinner"></div></div>
  </div>`;
  $("#fJenis").value = st.jenis;
  const fillCat = () => {
    const j = $("#fJenis").value;
    const names = [...new Set(S.categories.filter((c) => !j || c.jenis === j).map((c) => `${c.jenis}|${c.nama}`))];
    $("#fCat").innerHTML = `<option value="">Semua kategori</option>` + names.map((k) => { const [jj, n] = k.split("|"); return `<option value="${esc(n)}">${jj === "masuk" ? "↓" : "↑"} ${esc(n)}</option>`; }).join("");
  };
  fillCat(); $("#fCat").value = st.kategori;
  let rows = [];
  const load = async () => {
    st.from = $("#fFrom").value; st.to = $("#fTo").value; st.jenis = $("#fJenis").value; st.kategori = $("#fCat").value; st.q = $("#fQ").value.trim();
    history.replaceState(null, "", `#/transaksi?from=${st.from}&to=${st.to}&jenis=${st.jenis}&cat=${encodeURIComponent(st.kategori)}&q=${encodeURIComponent(st.q)}`);
    try {
      rows = await fetchTx(st);
      const tin = rows.filter((t) => t.jenis === "masuk").reduce((a, t) => a + t.jumlah, 0);
      const tout = rows.filter((t) => t.jenis === "keluar").reduce((a, t) => a + t.jumlah, 0);
      $("#sum").innerHTML = `<div><div class="small muted">Pemasukan</div><b style="color:var(--green-700);font-size:16px">${rp(tin)}</b></div>
        <div><div class="small muted">Pengeluaran</div><b style="color:var(--red);font-size:16px">${rp(tout)}</b></div>
        <div><div class="small muted">Selisih</div><b style="font-size:16px">${rp(tin - tout)}</b></div>
        <div><div class="small muted">Jumlah transaksi</div><b style="font-size:16px">${rows.length}</b></div>`;
      $("#tbl").innerHTML = txTable(rows);
      bindTxTable($("#tbl"), rows, async () => { await loadData(); load(); });
    } catch (e) { $("#tbl").innerHTML = `<div class="alert err" style="margin:16px">${esc(errMsg(e))}</div>`; }
  };
  ["fFrom", "fTo", "fCat"].forEach((id) => $("#" + id).addEventListener("change", load));
  $("#fJenis").addEventListener("change", () => { fillCat(); load(); });
  let deb; $("#fQ").addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(load, 250); });
  if (canAdd()) { $("#addIn").onclick = () => txForm({ jenis: "masuk" }, load); $("#addOut").onclick = () => txForm({ jenis: "keluar" }, load); }
  $("#exp").onclick = () => {
    const data = [...rows].reverse().map((t, i) => ({ No: i + 1, Tanggal: t.tanggal, Jenis: t.jenis === "masuk" ? "Pemasukan" : "Pengeluaran", Kategori: t.kategori, Uraian: t.uraian, Keterangan: t.keterangan || "", Pemasukan: t.jenis === "masuk" ? t.jumlah : "", Pengeluaran: t.jenis === "keluar" ? t.jumlah : "", Lampiran: t.lampiran.length, "Diinput oleh": t.nama_pembuat || "" }));
    const ws = XLSX.utils.json_to_sheet(data); ws["!cols"] = [{ wch: 5 }, { wch: 12 }, { wch: 12 }, { wch: 22 }, { wch: 34 }, { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 9 }, { wch: 18 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Transaksi");
    XLSX.writeFile(wb, `Transaksi_${st.from}_sd_${st.to}.xlsx`);
  };
  load();
}

// ---------- Lampiran (Google Drive lewat Apps Script) ----------
const canPreview = (t) => /^image\/(jpeg|png|webp|gif)$/.test(t || "");
const blobCache = {};
async function fetchLampiran(trxId, a) {
  if (blobCache[a.id]) return blobCache[a.id];
  const d = await api("lampiran", { id: trxId, fileId: a.id });
  const bin = atob(d.data), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([arr], { type: d.mime }));
  return (blobCache[a.id] = { url, mime: d.mime, nama: d.nama });
}
async function openLampiran(trxId, a) {
  const box = document.createElement("div");
  box.className = "lightbox";
  box.innerHTML = `<div class="spinner" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></div>`;
  box.onclick = (e) => { if (e.target === box || e.target.classList.contains("close")) box.remove(); };
  document.body.appendChild(box);
  try {
    const f = await fetchLampiran(trxId, a);
    box.innerHTML = `<button class="close" aria-label="Tutup">&times;</button><a class="dlbtn" href="${f.url}" download="${esc(f.nama)}">Unduh</a>` +
      (f.mime === "application/pdf" ? `<iframe title="Lampiran PDF" src="${f.url}"></iframe>` : `<img src="${f.url}" alt="Lampiran bukti">`);
  } catch (e) {
    box.innerHTML = `<button class="close">&times;</button><div class="alert err">${esc(errMsg(e))}</div>`;
  }
}
async function compressImage(file, max = 1600) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error(`${file.name}: format foto tidak didukung. Gunakan JPG atau PNG.`);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
  const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.8));
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}
const toBase64 = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = () => rej(new Error("Gagal membaca file.")); r.readAsDataURL(file); });
function fileTile(a, url, removable) {
  const isImg = canPreview(a.mime);
  return `<div class="file ${a._new ? "new" : ""}" data-fid="${esc(a.id)}">
    <div class="th">${isImg && url ? `<img src="${esc(url)}" alt="">` : `<span style="color:var(--ink-3)">${ic(isImg ? "eye" : "file", 30)}</span>`}</div>
    <div class="nm" title="${esc(a.nama)}">${esc(a.nama)}</div>
    ${removable ? `<button type="button" class="x" data-rm="${esc(a.id)}" title="Hapus">&times;</button>` : ""}</div>`;
}
function loadThumbs(root, trxId, list) {
  list.filter((a) => canPreview(a.mime)).forEach(async (a) => {
    try {
      const f = await fetchLampiran(trxId, a);
      const th = $(`.file[data-fid="${CSS.escape(a.id)}"] .th`, root);
      if (th) th.innerHTML = `<img src="${f.url}" alt="">`;
    } catch { /* biarkan ikon */ }
  });
}
const MAKS_LAMPIRAN = 5;

// ---------- Form transaksi ----------
async function txForm(t, refresh) {
  const isEdit = !!t.id;
  if (isEdit && !canEdit(t)) return toast("Anda tidak punya hak mengubah transaksi ini", true);
  if (!canAdd()) return;
  const existing = isEdit ? t.lampiran.slice() : [];
  const pending = []; // {id, file, url}
  const removed = [];
  const sa = S.settings.tanggal_saldo_awal;
  const minDate = sa ? (([yy, mm, dd]) => iso(new Date(+yy, +mm - 1, +dd + 1)))(sa.split("-")) : "";
  const m = modal(`
    <form id="txf">
    <div class="hd"><h3>${isEdit ? "Ubah" : "Tambah"} Transaksi</h3><button type="button" class="btn icon sm" data-close>&times;</button></div>
    <div class="bd">
      <div class="seg" style="margin-bottom:14px">
        <label><input type="radio" name="jenis" value="masuk" ${t.jenis !== "keluar" ? "checked" : ""}><span>↓ Pemasukan</span></label>
        <label><input type="radio" name="jenis" value="keluar" ${t.jenis === "keluar" ? "checked" : ""}><span>↑ Pengeluaran</span></label>
      </div>
      <div class="row2">
        <label class="f"><span>Tanggal *</span><input type="date" name="tanggal" required value="${t.tanggal || today()}" ${minDate ? `min="${minDate}"` : ""}></label>
        <label class="f"><span>Kategori *</span><select name="kategori" required></select></label>
      </div>
      <label class="f"><span>Uraian *</span><input name="uraian" required maxlength="200" value="${esc(t.uraian || "")}" placeholder="contoh: Kotak amal Jum'at I / Honor khotib"></label>
      <label class="f"><span>Jumlah (Rp) *</span><input name="jumlah" required inputmode="numeric" value="${t.jumlah ? fmt(t.jumlah) : ""}" placeholder="0" style="font-size:18px;font-weight:700;text-align:right"></label>
      <label class="f"><span>Keterangan</span><textarea name="keterangan" maxlength="500" placeholder="Opsional">${esc(t.keterangan || "")}</textarea></label>
      <div class="f"><span style="display:block;font-weight:600;font-size:13px;margin-bottom:6px;color:var(--ink-2)">Lampiran bukti (foto nota / kuitansi / PDF)</span>
        <div class="drop" id="drop">${ic("clip", 20)}<div>Klik untuk pilih file / foto, atau seret ke sini</div><div class="small">Foto JPG/PNG/WEBP (dikecilkan otomatis) atau PDF maks 5 MB · maks ${MAKS_LAMPIRAN} file</div></div>
        <input type="file" id="fileIn" multiple accept="image/*,application/pdf" class="hidden">
        <div class="files" id="files"></div>
        <div class="small muted" style="margin-top:6px">Disimpan privat di Google Drive pengurus.</div>
      </div>
      <div id="ferr"></div>
    </div>
    <div class="ft"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" id="save">Simpan</button></div>
    </form>`);
  const f = $("#txf", m.el);
  const fillCat = () => {
    const j = f.jenis.value;
    const list = S.categories.filter((c) => c.jenis === j && (c.aktif || c.nama === t.kategori)).map((c) => c.nama);
    if (t.kategori && t.jenis === j && !list.includes(t.kategori)) list.unshift(t.kategori);
    f.kategori.innerHTML = list.map((n) => `<option>${esc(n)}</option>`).join("");
    if (t.kategori && t.jenis === j) f.kategori.value = t.kategori;
  };
  fillCat();
  $$("input[name=jenis]", f).forEach((r) => r.addEventListener("change", fillCat));
  f.jumlah.addEventListener("input", () => { const n = parseNum(f.jumlah.value); f.jumlah.value = n ? fmt(n) : ""; });
  const drawFiles = () => {
    const keep = existing.filter((a) => !removed.includes(a.id));
    $("#files", m.el).innerHTML =
      keep.map((a) => fileTile(a, blobCache[a.id]?.url, true)).join("") +
      pending.map((p) => fileTile({ id: p.id, nama: p.file.name, mime: p.file.type, _new: true }, p.url, true)).join("");
    $$("[data-rm]", m.el).forEach((b) => (b.onclick = () => {
      const id = b.dataset.rm;
      const pi = pending.findIndex((p) => p.id === id);
      if (pi >= 0) pending.splice(pi, 1); else removed.push(id);
      drawFiles();
    }));
    loadThumbs(m.el, t.id, keep.filter((a) => !blobCache[a.id]));
  };
  drawFiles();
  const addFiles = (list) => {
    for (const file of list) {
      const count = existing.length - removed.length + pending.length;
      if (count >= MAKS_LAMPIRAN) { toast(`Maksimal ${MAKS_LAMPIRAN} lampiran per transaksi`, true); break; }
      const isPdf = file.type === "application/pdf";
      if (!isPdf && !/^image\//.test(file.type)) { toast(`${file.name}: pilih foto atau PDF`, true); continue; }
      if (isPdf && file.size > 5 * 1024 * 1024) { toast(`${file.name} lebih dari 5 MB`, true); continue; }
      if (file.size > 25 * 1024 * 1024) { toast(`${file.name} terlalu besar`, true); continue; }
      pending.push({ id: "n" + Math.random().toString(36).slice(2), file, url: canPreview(file.type) ? URL.createObjectURL(file) : null });
    }
    drawFiles();
  };
  const drop = $("#drop", m.el), fileIn = $("#fileIn", m.el);
  drop.onclick = () => fileIn.click();
  fileIn.onchange = () => { addFiles(fileIn.files); fileIn.value = ""; };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); addFiles(e.dataTransfer.files); };

  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("#save", m.el);
    const rec = {
      id: t.id || "", tanggal: f.tanggal.value, jenis: f.jenis.value, kategori: f.kategori.value,
      uraian: f.uraian.value.trim(), jumlah: parseNum(f.jumlah.value), keterangan: f.keterangan.value.trim(),
      hapusLampiran: removed, fileBaru: [],
    };
    if (!rec.jumlah) { $("#ferr", m.el).innerHTML = `<div class="alert err">Jumlah harus lebih dari 0</div>`; return; }
    btn.disabled = true;
    try {
      let i = 0;
      for (const p of pending) {
        btn.textContent = `Menyiapkan lampiran ${++i}/${pending.length}…`;
        const file = p.file.type === "application/pdf" ? p.file : await compressImage(p.file);
        rec.fileBaru.push({ nama: p.file.name, mime: file.type, data: await toBase64(file) });
      }
      btn.textContent = pending.length ? "Mengunggah…" : "Menyimpan…";
      await api("simpanTransaksi", { data: rec });
      invalidate();
      toast(isEdit ? "Perubahan disimpan" : "Transaksi ditambahkan");
      m.close();
      refresh && refresh();
    } catch (err) {
      $("#ferr", m.el).innerHTML = `<div class="alert err">${esc(errMsg(err))}</div>`;
      btn.disabled = false; btn.textContent = "Simpan";
    }
  };
}
function txDetail(t, refresh) {
  const m = modal(`
    <div class="hd"><h3>Detail Transaksi</h3><button class="btn icon sm" data-close>&times;</button></div>
    <div class="bd">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:8px">
        <span class="badge ${t.jenis}" style="font-size:12px">${t.jenis === "masuk" ? "Pemasukan" : "Pengeluaran"}</span>
        <div style="font-size:24px;font-weight:800;color:${t.jenis === "masuk" ? "var(--green-700)" : "var(--red)"}">${rp(t.jumlah)}</div>
      </div>
      <dl class="dl">
        <dt>Tanggal</dt><dd>${tglID(t.tanggal)}</dd>
        <dt>Kategori</dt><dd>${esc(t.kategori)}</dd>
        <dt>Uraian</dt><dd>${esc(t.uraian)}</dd>
        <dt>Keterangan</dt><dd>${esc(t.keterangan || "-")}</dd>
        <dt>Diinput oleh</dt><dd>${esc(t.nama_pembuat || t.dibuat_oleh || "-")} <span class="muted small">· ${dtID(t.dibuat_pada)}</span></dd>
        ${t.diubah_pada ? `<dt>Terakhir diubah</dt><dd>${esc(t.nama_pengubah || "-")} <span class="muted small">· ${dtID(t.diubah_pada)}</span></dd>` : ""}
      </dl>
      <h4 style="margin:20px 0 8px">Lampiran (${t.lampiran.length})</h4>
      ${t.lampiran.length ? `<div class="files" id="dfiles">${t.lampiran.map((a) => `<div style="position:relative;cursor:pointer" data-open="${esc(a.id)}">${fileTile(a, blobCache[a.id]?.url, false)}</div>`).join("")}</div>` : `<div class="muted">Tidak ada lampiran.</div>`}
    </div>
    <div class="ft">${canEdit(t) ? `<button class="btn" id="dEdit">${ic("edit", 16)} Ubah</button>` : ""}<button class="btn primary" data-close>Tutup</button></div>`, { wide: true });
  $$("[data-open]", m.el).forEach((el) => el.addEventListener("click", () => openLampiran(t.id, t.lampiran.find((a) => a.id === el.dataset.open))));
  loadThumbs(m.el, t.id, t.lampiran.filter((a) => !blobCache[a.id]));
  const ed = $("#dEdit", m.el); if (ed) ed.onclick = () => { m.close(); txForm(t, refresh); };
}

// ---------- Laporan bulanan (format lembar laporan takmir) ----------
function monthPicker(y, m) {
  const ys = []; const cy = new Date().getFullYear();
  for (let i = cy + 1; i >= cy - 6; i--) ys.push(i);
  return `<select id="pM" aria-label="Bulan">${BULAN.map((b, i) => `<option value="${i + 1}" ${i + 1 === m ? "selected" : ""}>${b}</option>`).join("")}</select>
    <select id="pY" aria-label="Tahun">${ys.map((x) => `<option ${x === y ? "selected" : ""}>${x}</option>`).join("")}</select>`;
}
async function viewLaporan(v, qs) {
  const now = new Date();
  const y = Number(qs.get("y")) || now.getFullYear(), m = Number(qs.get("m")) || now.getMonth() + 1;
  const group = qs.get("g") === "1";
  v.innerHTML = `
    <div class="card no-print" style="margin-bottom:16px"><div class="hd">
      <div class="toolbar">${monthPicker(y, m)}
        <label style="display:flex;align-items:center;gap:6px;font-weight:500"><input type="checkbox" id="pG" style="width:auto" ${group ? "checked" : ""}> Gabungkan per kategori</label></div>
      <div class="toolbar"><button class="btn sm" id="xl">${ic("xls", 16)} Excel</button><button class="btn primary sm" id="pr">${ic("print", 16)} Cetak / PDF</button></div>
    </div></div>
    <div id="paper"><div class="spinner"></div></div>`;
  const go = () => { location.hash = `#/laporan?y=${$("#pY").value}&m=${$("#pM").value}&g=${$("#pG").checked ? 1 : 0}`; };
  ["pY", "pM", "pG"].forEach((id) => ($("#" + id).onchange = go));
  $("#pr").onclick = () => window.print();

  const from = monthStart(y, m), to = monthEnd(y, m);
  const [saldoLalu, txs] = await Promise.all([saldoSebelum(from), fetchTx({ from, to })]);
  txs.sort(asc);
  const pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y;
  const groupRows = (list) => {
    if (!group) return list.map((t) => ({ uraian: t.uraian, jumlah: t.jumlah }));
    const g = {}; list.forEach((t) => { g[t.kategori] = (g[t.kategori] || 0) + t.jumlah; });
    return Object.entries(g).map(([uraian, jumlah]) => ({ uraian, jumlah }));
  };
  const masuk = [{ uraian: `Saldo bulan lalu (${BLN3[pm - 1]} ${py})`, jumlah: saldoLalu, saldo: true }, ...groupRows(txs.filter((t) => t.jenis === "masuk"))];
  const keluarTx = groupRows(txs.filter((t) => t.jenis === "keluar"));
  const totalMasuk = masuk.reduce((a, r) => a + r.jumlah, 0);
  const totalKeluarRiil = keluarTx.reduce((a, r) => a + r.jumlah, 0);
  const saldoAkhir = totalMasuk - totalKeluarRiil;
  const keluar = [...keluarTx, { uraian: `Saldo ${BULAN[m - 1]} ${y}`, jumlah: saldoAkhir, saldo: true }];
  const n = Math.max(masuk.length, keluar.length, 8);
  const cell = (r, i) => r
    ? `<td class="no"${r.saldo ? ' style="background:#fffbea"' : ""}>${i + 1}.</td><td>${esc(r.uraian)}</td><td class="rp">Rp.</td><td class="jml">${fmt(r.jumlah)}</td>`
    : `<td class="no">${i < 8 ? i + 1 + "." : ""}</td><td></td><td class="rp">Rp.</td><td class="jml">-</td>`;
  let rowsHtml = "";
  for (let i = 0; i < n; i++) rowsHtml += `<tr>${cell(masuk[i], i)}${cell(keluar[i], i)}</tr>`;
  const st = S.settings;
  $("#paper").innerHTML = `
  <div class="paper">
    <div class="band">Laporan Keuangan ${esc(nama())}<br>${esc(st.alamat || "")}</div>
    <div class="meta"><span>MASUK</span><span>BULAN : ${BULAN[m - 1].toUpperCase()} ${y}</span><span>KELUAR</span></div>
    <table>
      <thead><tr><th>No.</th><th>Uraian</th><th colspan="2">Jumlah</th><th>No.</th><th>Uraian</th><th colspan="2">Jumlah</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot><tr class="total"><td></td><td style="text-align:right">TOTAL</td><td class="rp">Rp.</td><td class="jml">${fmt(totalMasuk)}</td><td></td><td style="text-align:right">TOTAL</td><td class="rp">Rp.</td><td class="jml">${fmt(totalKeluarRiil + saldoAkhir)}</td></tr></tfoot>
    </table>
    <table style="margin-top:14px;width:auto;min-width:420px">
      <tr><td>Saldo awal bulan</td><td class="jml">${rp(saldoLalu)}</td></tr>
      <tr><td>Total pemasukan bulan ini</td><td class="jml">${rp(totalMasuk - saldoLalu)}</td></tr>
      <tr><td>Total pengeluaran bulan ini</td><td class="jml">${rp(totalKeluarRiil)}</td></tr>
      <tr class="saldo"><td>Saldo akhir ${BULAN[m - 1]} ${y}</td><td class="jml">${rp(saldoAkhir)}</td></tr>
    </table>
    <div class="sign">
      <div>BENDAHARA,<br><span class="ln">${esc(st.nama_bendahara || "")}&nbsp;</span></div>
      <div>KETUA TAKMIR,<br><span class="ln">${esc(st.nama_ketua || "")}&nbsp;</span></div>
    </div>
    <div class="printed">Dicetak dari Sistem Keuangan ${esc(nama())} · ${dtID(nowStr())}</div>
  </div>`;

  $("#xl").onclick = () => {
    const aoa = [[`LAPORAN KEUANGAN ${nama().toUpperCase()}`], [(st.alamat || "").toUpperCase()], [`BULAN: ${BULAN[m - 1].toUpperCase()} ${y}`], [],
      ["MASUK", "", "", "KELUAR"], ["NO.", "URAIAN", "JUMLAH (Rp)", "NO.", "URAIAN", "JUMLAH (Rp)"]];
    for (let i = 0; i < n; i++) { const a = masuk[i], b = keluar[i]; aoa.push([a ? i + 1 : "", a?.uraian || "", a ? a.jumlah : "", b ? i + 1 : "", b?.uraian || "", b ? b.jumlah : ""]); }
    aoa.push(["", "TOTAL", totalMasuk, "", "TOTAL", totalKeluarRiil + saldoAkhir], [], ["", "BENDAHARA", "", "", "KETUA TAKMIR"], [], [], ["", st.nama_bendahara || "", "", "", st.nama_ketua || ""]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 5 }, { wch: 34 }, { wch: 16 }, { wch: 5 }, { wch: 34 }, { wch: 16 }];
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } }, { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, `${BLN3[m - 1]} ${y}`);
    XLSX.writeFile(wb, `Laporan_Keuangan_${BULAN[m - 1]}_${y}.xlsx`);
  };
}

// ---------- Buku Kas Umum (saldo berjalan) ----------
async function viewBukuKas(v, qs) {
  const now = new Date();
  const from = qs.get("from") || monthStart(now.getFullYear(), now.getMonth() + 1);
  const to = qs.get("to") || monthEnd(now.getFullYear(), now.getMonth() + 1);
  v.innerHTML = `<div class="card"><div class="hd">
      <div class="toolbar"><input type="date" id="bF" value="${from}"><span class="muted">s/d</span><input type="date" id="bT" value="${to}"></div>
      <div class="toolbar"><button class="btn sm" id="xl">${ic("xls", 16)} Excel</button><button class="btn sm" id="pr">${ic("print", 16)} Cetak</button></div>
    </div><div class="tbl-wrap" id="bk"><div class="spinner"></div></div></div>`;
  const go = () => (location.hash = `#/buku-kas?from=${$("#bF").value}&to=${$("#bT").value}`);
  $("#bF").onchange = go; $("#bT").onchange = go; $("#pr").onclick = () => window.print();
  const [awal, txs] = await Promise.all([saldoSebelum(from), fetchTx({ from, to })]);
  txs.sort(asc);
  let saldo = awal, tin = 0, tout = 0;
  const rows = txs.map((t, i) => {
    if (t.jenis === "masuk") { saldo += t.jumlah; tin += t.jumlah; } else { saldo -= t.jumlah; tout += t.jumlah; }
    return { i: i + 1, t, saldo };
  });
  $("#bk").innerHTML = `<table class="tbl"><thead><tr><th>No</th><th>Tanggal</th><th>Uraian</th><th>Kategori</th><th class="num">Debet (Masuk)</th><th class="num">Kredit (Keluar)</th><th class="num">Saldo</th></tr></thead><tbody>
    <tr><td></td><td>${tglID(from)}</td><td colspan="4"><b>Saldo awal</b></td><td class="num"><b>${rp(awal)}</b></td></tr>
    ${rows.map(({ i, t, saldo }) => `<tr><td>${i}</td><td style="white-space:nowrap">${tglID(t.tanggal)}</td><td>${esc(t.uraian)}${t.lampiran.length ? ` <span class="clip">${ic("clip", 12)}</span>` : ""}</td><td class="small muted">${esc(t.kategori)}</td>
      <td class="num amt-in">${t.jenis === "masuk" ? rp(t.jumlah) : ""}</td><td class="num amt-out">${t.jenis === "keluar" ? rp(t.jumlah) : ""}</td><td class="num">${rp(saldo)}</td></tr>`).join("")}
    </tbody><tfoot><tr><td colspan="4">Jumlah / Saldo akhir</td><td class="num amt-in">${rp(tin)}</td><td class="num amt-out">${rp(tout)}</td><td class="num">${rp(awal + tin - tout)}</td></tr></tfoot></table>`;
  $("#xl").onclick = () => {
    const aoa = [["BUKU KAS UMUM " + nama().toUpperCase()], [`Periode ${tglID(from)} s/d ${tglID(to)}`], [], ["No", "Tanggal", "Uraian", "Kategori", "Debet", "Kredit", "Saldo"], ["", from, "Saldo awal", "", "", "", awal]];
    rows.forEach(({ i, t, saldo }) => aoa.push([i, t.tanggal, t.uraian, t.kategori, t.jenis === "masuk" ? t.jumlah : "", t.jenis === "keluar" ? t.jumlah : "", saldo]));
    aoa.push(["", "", "JUMLAH", "", tin, tout, awal + tin - tout]);
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = [{ wch: 5 }, { wch: 12 }, { wch: 34 }, { wch: 22 }, { wch: 14 }, { wch: 14 }, { wch: 16 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Buku Kas"); XLSX.writeFile(wb, `Buku_Kas_${from}_sd_${to}.xlsx`);
  };
}

// ---------- Rekap tahunan ----------
async function viewRekap(v, qs) {
  const y = Number(qs.get("y")) || new Date().getFullYear();
  const ys = []; for (let i = new Date().getFullYear() + 1; i >= new Date().getFullYear() - 6; i--) ys.push(i);
  v.innerHTML = `<div class="grid" style="gap:16px">
    <div class="card"><div class="hd"><div class="toolbar"><span style="font-weight:600">Tahun</span><select id="rY">${ys.map((x) => `<option ${x === y ? "selected" : ""}>${x}</option>`).join("")}</select></div><div class="toolbar"><button class="btn sm" id="pr">${ic("print", 16)} Cetak</button></div></div>
      <div class="tbl-wrap" id="rk"><div class="spinner"></div></div></div>
    <div class="card"><div class="hd"><h3>Rekap per Kategori ${y}</h3></div><div class="tbl-wrap" id="rc"></div></div></div>`;
  $("#rY").onchange = () => (location.hash = `#/rekap?y=${$("#rY").value}`);
  $("#pr").onclick = () => window.print();
  const [awal, txs] = await Promise.all([saldoSebelum(`${y}-01-01`), fetchTx({ from: `${y}-01-01`, to: `${y}-12-31` })]);
  let saldo = awal, TI = 0, TO = 0;
  const body = BULAN.map((b, i) => {
    const key = `${y}-${pad(i + 1)}`;
    const mi = txs.filter((t) => t.jenis === "masuk" && t.tanggal.startsWith(key)).reduce((a, t) => a + t.jumlah, 0);
    const mo = txs.filter((t) => t.jenis === "keluar" && t.tanggal.startsWith(key)).reduce((a, t) => a + t.jumlah, 0);
    const sa = saldo; saldo += mi - mo; TI += mi; TO += mo;
    return `<tr><td><a href="#/laporan?y=${y}&m=${i + 1}">${b}</a></td><td class="num">${rp(sa)}</td><td class="num amt-in">${rp(mi)}</td><td class="num amt-out">${rp(mo)}</td><td class="num">${rp(saldo)}</td></tr>`;
  }).join("");
  $("#rk").innerHTML = `<table class="tbl"><thead><tr><th>Bulan</th><th class="num">Saldo Awal</th><th class="num">Pemasukan</th><th class="num">Pengeluaran</th><th class="num">Saldo Akhir</th></tr></thead><tbody>${body}</tbody>
    <tfoot><tr><td>Total ${y}</td><td class="num">${rp(awal)}</td><td class="num amt-in">${rp(TI)}</td><td class="num amt-out">${rp(TO)}</td><td class="num">${rp(saldo)}</td></tr></tfoot></table>`;
  const sec = (j) => byKategori(txs.filter((t) => t.jenis === j)).map((c) => `<tr><td><span class="badge ${j}">${j}</span></td><td>${esc(c.nama)}</td><td class="num">${rp(c.jumlah)}</td><td class="num muted">${((c.jumlah / (j === "masuk" ? TI : TO)) * 100).toFixed(1)}%</td></tr>`).join("");
  $("#rc").innerHTML = TI + TO ? `<table class="tbl"><thead><tr><th>Jenis</th><th>Kategori</th><th class="num">Jumlah</th><th class="num">Porsi</th></tr></thead><tbody>${sec("masuk")}${sec("keluar")}</tbody></table>` : `<div class="empty">Belum ada data.</div>`;
}

// ---------- Profil & lokasi masjid ----------
async function viewProfil(v) {
  const st = S.settings;
  v.innerHTML = `
  <div class="profile-hero">
    <div class="small" style="opacity:.75;font-weight:600;letter-spacing:.5px">PROFIL MASJID</div>
    <h2>${esc(nama())}</h2>
    <p>${esc(st.alamat_lengkap || st.alamat || "")}</p>
    <div class="chips"><a href="${esc(mapsRoute())}" target="_blank" rel="noopener">${"Petunjuk arah →"}</a><a href="${esc(mapsLink())}" target="_blank" rel="noopener">Buka di Google Maps</a></div>
  </div>
  <div class="grid g2">
    <div class="card"><div class="hd"><h3>Peta Lokasi</h3></div><div class="bd">
      <iframe class="map-frame" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Peta lokasi ${esc(nama())}" src="${esc(mapsEmbed())}"></iframe></div></div>
    <div class="card"><div class="hd"><h3>Informasi</h3></div><div class="bd">
      <div class="loc" style="margin-bottom:16px"><span class="ic g stat" style="padding:0;width:34px;height:34px;display:grid;place-items:center;border-radius:8px">${ic("pin", 18)}</span><div><b>Alamat</b><div class="muted">${esc(st.alamat_lengkap || st.alamat || "-")}</div></div></div>
      ${coord() ? `<div class="loc" style="margin-bottom:16px"><span class="ic y stat" style="padding:0;width:34px;height:34px;display:grid;place-items:center;border-radius:8px">${ic("nav", 18)}</span><div><b>Koordinat</b><div class="muted">${esc(coord())}</div></div></div>` : ""}
      ${st.telepon ? `<div class="loc" style="margin-bottom:16px"><span class="ic g stat" style="padding:0;width:34px;height:34px;display:grid;place-items:center;border-radius:8px">${ic("phone", 18)}</span><div><b>Kontak takmir</b><div><a href="tel:${esc(st.telepon.replace(/[^\d+]/g, ""))}">${esc(st.telepon)}</a></div></div></div>` : ""}
      ${st.nama_ketua || st.nama_bendahara ? `<dl class="dl" style="margin-top:8px">${st.nama_ketua ? `<dt>Ketua Takmir</dt><dd>${esc(st.nama_ketua)}</dd>` : ""}${st.nama_bendahara ? `<dt>Bendahara</dt><dd>${esc(st.nama_bendahara)}</dd>` : ""}</dl>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px">
        <a class="btn primary sm" href="${esc(mapsRoute())}" target="_blank" rel="noopener">${ic("nav", 16)} Petunjuk arah</a>
        <a class="btn sm" href="#/laporan">${ic("report", 16)} Laporan keuangan</a>
      </div>
    </div></div>
  </div>`;
}

// ---------- Konten website (berita, pengumuman, kegiatan) ----------
const JENIS_KONTEN = { berita: "Berita", pengumuman: "Pengumuman", kegiatan: "Kegiatan" };
async function viewKonten(v) {
  const rows = await api("konten");
  v.innerHTML = `
  <div class="alert info">Konten di sini tampil di <a href="index.html" target="_blank" rel="noopener"><b>beranda website</b></a> untuk jamaah. Data keuangan tidak pernah tampil di beranda.</div>
  <div class="card"><div class="hd"><h3>Berita, Pengumuman & Kegiatan (${rows.length})</h3>
    <div class="toolbar"><button class="btn primary sm" data-new="kegiatan">${ic("plus", 16)} Kegiatan</button><button class="btn sm" data-new="berita">${ic("plus", 16)} Berita</button><button class="btn sm" data-new="pengumuman">${ic("plus", 16)} Pengumuman</button></div></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Judul</th><th class="hide-sm">Foto</th><th>Status</th><th></th></tr></thead><tbody>
  ${rows.map((k) => `<tr><td style="white-space:nowrap">${tglID(k.tanggal)}${k.waktu ? `<div class="small muted">${esc(k.waktu)}</div>` : ""}</td><td><span class="badge ${k.jenis === "kegiatan" ? "masuk" : k.jenis === "pengumuman" ? "publik" : "bendahara"}">${JENIS_KONTEN[k.jenis] || esc(k.jenis)}</span></td>
    <td><b>${esc(k.judul)}</b><div class="small muted" style="max-width:520px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(k.isi)}</div></td>
    <td class="hide-sm">${k.foto.length ? `<span class="clip">${ic("image", 14)} 1</span>` : `<span class="muted small">-</span>`}</td>
    <td>${k.tampil ? `<span class="badge masuk">Tampil</span>` : `<span class="badge off">Draf</span>`}</td>
    <td><div class="actions">${isAdmin() || k.dibuat_oleh === S.me.username ? `<button class="btn icon sm" data-ked="${esc(k.id)}" title="Ubah">${ic("edit", 16)}</button>` : ""}${isAdmin() ? `<button class="btn icon sm danger" data-kdel="${esc(k.id)}" title="Hapus">${ic("trash", 16)}</button>` : ""}</div></td></tr>`).join("") || `<tr><td colspan="6" class="empty">Belum ada konten.</td></tr>`}
  </tbody></table></div></div>`;
  const reload = () => viewKonten(v);
  const form = (k) => {
    const isNew = !k.id;
    let fotoBaru = null, hapusFoto = false;
    const m = modal(`<form id="kf"><div class="hd"><h3>${isNew ? "Tambah" : "Ubah"} ${JENIS_KONTEN[k.jenis]}</h3><button type="button" class="btn icon sm" data-close>&times;</button></div><div class="bd">
      <div class="row2"><label class="f"><span>Jenis</span><select name="jenis">${Object.entries(JENIS_KONTEN).map(([a, b]) => `<option value="${a}" ${a === k.jenis ? "selected" : ""}>${b}</option>`).join("")}</select></label>
      <label class="f"><span>Tanggal *</span><input type="date" name="tanggal" required value="${esc(k.tanggal || today())}"></label></div>
      <label class="f"><span>Judul *</span><input name="judul" required maxlength="150" value="${esc(k.judul || "")}" placeholder="${k.jenis === "kegiatan" ? "mis. Kajian rutin Ahad pagi" : "mis. Pengumuman jadwal sholat Idul Adha"}"></label>
      <label class="f"><span>Waktu / jam (opsional)</span><input name="waktu" maxlength="60" value="${esc(k.waktu || "")}" placeholder="mis. Ba'da Subuh / 19.30 WIB"></label>
      <label class="f"><span>Isi</span><textarea name="isi" rows="7" maxlength="5000">${esc(k.isi || "")}</textarea></label>
      <div class="f"><span style="display:block;font-weight:600;font-size:13px;margin-bottom:6px;color:var(--ink-2)">Foto (opsional, 1 foto)</span>
        <div class="files" id="kfoto"></div>
        <div style="margin-top:8px"><button type="button" class="btn sm" id="kpick">${ic("image", 16)} Pilih foto</button><input type="file" id="kin" accept="image/*" class="hidden"></div></div>
      <label class="check"><input type="checkbox" name="tampil" ${k.tampil === false ? "" : "checked"}> Tampilkan di beranda website</label>
      <div id="e"></div></div>
      <div class="ft"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" id="ksave">Simpan</button></div></form>`, { wide: true });
    const f = $("#kf", m.el);
    const draw = () => {
      const has = fotoBaru || (k.foto?.length && !hapusFoto);
      $("#kfoto", m.el).innerHTML = has ? `<div class="file ${fotoBaru ? "new" : ""}"><div class="th">${fotoBaru ? `<img src="${fotoBaru.url}" alt="">` : `<span style="color:var(--ink-3)">${ic("image", 30)}</span>`}</div><div class="nm">${esc(fotoBaru ? fotoBaru.nama : k.foto[0].nama)}</div><button type="button" class="x" id="kx">&times;</button></div>` : "";
      const x = $("#kx", m.el); if (x) x.onclick = () => { if (fotoBaru) fotoBaru = null; else hapusFoto = true; draw(); };
    };
    draw();
    $("#kpick", m.el).onclick = () => $("#kin", m.el).click();
    $("#kin", m.el).onchange = async () => {
      const file = $("#kin", m.el).files[0]; if (!file) return;
      try { const img = await compressImage(file); fotoBaru = { nama: file.name, mime: img.type, data: await toBase64(img), url: URL.createObjectURL(img) }; draw(); }
      catch (err) { toast(errMsg(err), true); }
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $("#ksave", m.el); btn.disabled = true; btn.textContent = fotoBaru ? "Mengunggah…" : "Menyimpan…";
      try {
        await api("simpanKonten", { data: { id: k.id || "", jenis: f.jenis.value, tanggal: f.tanggal.value, judul: f.judul.value.trim(), waktu: f.waktu.value.trim(), isi: f.isi.value.trim(), tampil: f.tampil.checked,
          fotoBaru: fotoBaru ? { nama: fotoBaru.nama, mime: fotoBaru.mime, data: fotoBaru.data } : null, hapusFoto } });
        m.close(); toast("Konten disimpan"); reload();
      } catch (err) { $("#e", m.el).innerHTML = `<div class="alert err">${esc(errMsg(err))}</div>`; btn.disabled = false; btn.textContent = "Simpan"; }
    };
  };
  $$("[data-new]", v).forEach((b) => (b.onclick = () => form({ jenis: b.dataset.new })));
  $$("[data-ked]", v).forEach((b) => (b.onclick = () => form(rows.find((k) => k.id === b.dataset.ked))));
  $$("[data-kdel]", v).forEach((b) => (b.onclick = async () => {
    const k = rows.find((x) => x.id === b.dataset.kdel);
    if (!(await confirmBox("Hapus konten?", `"${k.judul}" akan dihapus dari beranda website beserta fotonya.`))) return;
    try { await api("hapusKonten", { id: k.id }); toast("Konten dihapus"); reload(); } catch (err) { toast(errMsg(err), true); }
  }));
}

// ---------- Admin: Kategori ----------
async function viewKategori(v) {
  const d = await loadData();
  const used = {}; d.transaksi.forEach((t) => { const k = `${t.jenis}|${t.kategori}`; used[k] = (used[k] || 0) + 1; });
  const sec = (j) => `<div class="card"><div class="hd"><h3>Kategori ${j === "masuk" ? "Pemasukan" : "Pengeluaran"}</h3><button class="btn primary sm" data-add="${j}">${ic("plus", 16)} Tambah</button></div>
    <table class="tbl"><thead><tr><th>Urutan</th><th>Nama</th><th>Dipakai</th><th>Status</th><th></th></tr></thead><tbody>
    ${S.categories.map((c, i) => ({ ...c, i })).filter((c) => c.jenis === j).map((c) => { const u = used[`${j}|${c.nama}`] || 0; return `<tr><td>${c.urutan}</td><td>${esc(c.nama)}</td><td>${u}×</td><td>${c.aktif ? `<span class="badge masuk">Aktif</span>` : `<span class="badge off">Nonaktif</span>`}</td>
      <td><div class="actions"><button class="btn icon sm" data-ed="${c.i}" title="Ubah">${ic("edit", 16)}</button>${u ? "" : `<button class="btn icon sm danger" data-del="${c.i}" title="Hapus">${ic("trash", 16)}</button>`}</div></td></tr>`; }).join("")}
    </tbody></table></div>`;
  v.innerHTML = `<div class="alert info">Nama kategori yang sudah dipakai transaksi tidak bisa diganti atau dihapus, tapi bisa dinonaktifkan agar tidak muncul di form.</div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(380px,1fr))">${sec("masuk")}${sec("keluar")}</div>`;
  const save = async (list) => { S.categories = await api("simpanKategori", { data: list }); viewKategori(v); };
  const form = (c, idx) => {
    const u = c.nama ? used[`${c.jenis}|${c.nama}`] || 0 : 0;
    const m = modal(`<form id="cf"><div class="hd"><h3>${idx != null ? "Ubah" : "Tambah"} Kategori ${c.jenis === "masuk" ? "Pemasukan" : "Pengeluaran"}</h3></div><div class="bd">
      <label class="f"><span>Nama kategori</span><input name="nama" required maxlength="60" value="${esc(c.nama || "")}" ${u ? "readonly" : ""}></label>
      <div class="row2"><label class="f"><span>Urutan tampil</span><input name="urutan" type="number" value="${c.urutan ?? 50}"></label>
      <label class="f"><span>Status</span><select name="aktif"><option value="1">Aktif</option><option value="0" ${c.aktif === false ? "selected" : ""}>Nonaktif</option></select></label></div><div id="e"></div></div>
      <div class="ft"><button type="button" class="btn" data-close>Batal</button><button class="btn primary">Simpan</button></div></form>`);
    $("#cf", m.el).onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      const rec = { jenis: c.jenis, nama: f.nama.value.trim(), urutan: Number(f.urutan.value) || 50, aktif: f.aktif.value === "1" };
      const list = S.categories.map((x) => ({ ...x }));
      if (idx != null) list[idx] = rec; else list.push(rec);
      try { await save(list); m.close(); toast("Kategori disimpan"); }
      catch (err) { $("#e", m.el).innerHTML = `<div class="alert err">${esc(errMsg(err))}</div>`; }
    };
  };
  $$("[data-add]", v).forEach((b) => (b.onclick = () => form({ jenis: b.dataset.add })));
  $$("[data-ed]", v).forEach((b) => (b.onclick = () => form(S.categories[+b.dataset.ed], +b.dataset.ed)));
  $$("[data-del]", v).forEach((b) => (b.onclick = async () => {
    if (!(await confirmBox("Hapus kategori?", "Kategori yang belum dipakai akan dihapus."))) return;
    try { await save(S.categories.filter((_, i) => i !== +b.dataset.del)); toast("Kategori dihapus"); } catch (e) { toast(errMsg(e), true); }
  }));
}

// ---------- Admin: Pengguna ----------
async function viewPengguna(v) {
  const users = await api("pengguna");
  v.innerHTML = `
  <div class="card" style="margin-bottom:16px"><div class="bd">
    <b>Hak akses:</b>
    <ul style="margin:8px 0 0;padding-left:20px;color:var(--ink-2)">
      <li><span class="badge admin">Admin</span> semua fitur: input, ubah &amp; hapus semua transaksi, kelola kategori, pengguna, pengaturan, dan melihat riwayat aktivitas.</li>
      <li><span class="badge bendahara">Bendahara</span> boleh input pemasukan/pengeluaran dan lampiran, serta menulis berita/kegiatan di beranda. Hanya boleh mengubah data yang ia input sendiri, tidak bisa menghapus.</li>
      <li><span class="badge jamaah">Jamaah</span> hanya bisa melihat data, laporan, dan lampiran. Data kas hanya bisa dilihat setelah login, kecuali admin menyalakan akses publik di Pengaturan.</li>
    </ul></div></div>
  <div class="card"><div class="hd"><h3>Daftar Pengguna (${users.length})</h3><button class="btn primary sm" id="addU">${ic("plus", 16)} Tambah Pengguna</button></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody>
  ${users.map((u) => `<tr><td><b>${esc(u.nama || "-")}</b>${u.username === S.me.username ? ` <span class="muted small">(Anda)</span>` : ""}</td><td>${esc(u.username)}</td><td><span class="badge ${u.peran}">${ROLE_LABEL[u.peran] || esc(u.peran)}</span></td>
    <td>${u.aktif ? `<span class="badge masuk">Aktif</span>` : `<span class="badge off">Nonaktif</span>`}</td><td class="small muted">${u.login_terakhir ? dtID(u.login_terakhir) : "Belum pernah"}</td>
    <td><div class="actions"><button class="btn icon sm" data-ed="${esc(u.username)}" title="Ubah">${ic("edit", 16)}</button>${u.username !== S.me.username ? `<button class="btn icon sm danger" data-del="${esc(u.username)}" title="Hapus">${ic("trash", 16)}</button>` : ""}</div></td></tr>`).join("")}
  </tbody></table></div></div>`;
  const reload = () => viewPengguna(v);
  const form = (u) => {
    const isNew = !u.username;
    const m = modal(`<form id="uf"><div class="hd"><h3>${isNew ? "Tambah Pengguna" : "Ubah Pengguna"}</h3></div><div class="bd">
      <label class="f"><span>Nama lengkap</span><input name="nama" required value="${esc(u.nama || "")}"></label>
      <label class="f"><span>Username (untuk login)</span><input name="username" ${isNew ? "required" : "disabled"} value="${esc(u.username || "")}" pattern="[a-z0-9._\\-]{3,30}" autocapitalize="none" placeholder="huruf kecil, tanpa spasi"></label>
      <div class="row2"><label class="f"><span>Peran</span><select name="peran"><option value="jamaah">Jamaah (lihat saja)</option><option value="bendahara">Bendahara (input data)</option><option value="admin">Admin (semua akses)</option></select></label>
      <label class="f"><span>Status</span><select name="aktif"><option value="1">Aktif</option><option value="0">Nonaktif</option></select></label></div>
      <label class="f"><span>${isNew ? "Password" : "Password baru (kosongkan jika tidak diganti)"}</span><input name="password" type="text" ${isNew ? "required" : ""} minlength="6" autocomplete="new-password"></label>
      <div id="e"></div></div>
      <div class="ft"><button type="button" class="btn" data-close>Batal</button><button class="btn primary">Simpan</button></div></form>`);
    const f = $("#uf", m.el); f.peran.value = u.peran || "bendahara"; f.aktif.value = u.aktif === false ? "0" : "1";
    if (isNew) f.aktif.closest("label").classList.add("hidden");
    f.onsubmit = async (e) => {
      e.preventDefault(); const btn = $(".ft .primary", m.el); btn.disabled = true;
      try {
        await api("simpanPengguna", { data: { baru: isNew, username: isNew ? f.username.value.trim().toLowerCase() : u.username, nama: f.nama.value.trim(), peran: f.peran.value, aktif: f.aktif.value === "1", password: f.password.value } });
        m.close(); toast("Pengguna disimpan"); reload();
      } catch (err) { $("#e", m.el).innerHTML = `<div class="alert err">${esc(errMsg(err))}</div>`; btn.disabled = false; }
    };
  };
  $("#addU").onclick = () => form({});
  $$("[data-ed]", v).forEach((b) => (b.onclick = () => form(users.find((u) => u.username === b.dataset.ed))));
  $$("[data-del]", v).forEach((b) => (b.onclick = async () => {
    const u = users.find((x) => x.username === b.dataset.del);
    if (!(await confirmBox("Hapus pengguna?", `Akun "${u.username}" akan dihapus. Transaksi yang pernah ia input tetap tersimpan.`))) return;
    try { await api("hapusPengguna", { username: u.username }); toast("Pengguna dihapus"); reload(); } catch (e) { toast(errMsg(e), true); }
  }));
}

// ---------- Admin: Pengaturan ----------
async function viewPengaturan(v) {
  const s = await api("pengaturan");
  v.innerHTML = `<div class="card" style="max-width:760px"><form id="sf"><div class="hd"><h3>Identitas Masjid & Laporan</h3></div><div class="bd">
    <label class="f"><span>Nama masjid</span><input name="nama_masjid" required value="${esc(s.nama_masjid)}"></label>
    <label class="f"><span>Alamat singkat / desa (tampil di kop laporan)</span><input name="alamat" value="${esc(s.alamat)}"></label>
    <label class="f"><span>Alamat lengkap (halaman profil)</span><input name="alamat_lengkap" value="${esc(s.alamat_lengkap)}"></label>
    <div class="row2"><label class="f"><span>Nama Bendahara</span><input name="nama_bendahara" value="${esc(s.nama_bendahara)}"></label>
    <label class="f"><span>Nama Ketua Takmir</span><input name="nama_ketua" value="${esc(s.nama_ketua)}"></label></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:8px 0 18px">
    <div class="row2"><label class="f"><span>Koordinat peta (lintang,bujur)</span><input name="koordinat" value="${esc(s.koordinat)}" placeholder="-7.4568,112.6795"></label>
    <label class="f"><span>Kontak takmir (opsional, tampil publik)</span><input name="telepon" value="${esc(s.telepon)}" placeholder="08xx-xxxx-xxxx"></label></div>
    <label class="f"><span>Tautan Google Maps</span><input name="maps_url" value="${esc(s.maps_url)}"></label>
    <hr style="border:0;border-top:1px solid var(--line);margin:8px 0 18px">
    <h3 style="margin:0 0 12px;font-size:15px">Landing page (beranda website)</h3>
    <label class="f"><span>Slogan</span><input name="slogan" maxlength="120" value="${esc(s.slogan)}"></label>
    <label class="f"><span>Deskripsi profil masjid</span><textarea name="deskripsi" rows="4" maxlength="1500">${esc(s.deskripsi)}</textarea></label>
    <div class="row2"><label class="f"><span>Bank / dompet digital infaq</span><input name="rekening_bank" value="${esc(s.rekening_bank)}" placeholder="mis. BSI"></label>
    <label class="f"><span>Nomor rekening</span><input name="rekening_nomor" value="${esc(s.rekening_nomor)}" inputmode="numeric"></label></div>
    <label class="f"><span>Rekening atas nama</span><input name="rekening_atas_nama" value="${esc(s.rekening_atas_nama)}" placeholder="mis. Takmir Masjid Babussalam"></label>
    <div class="f"><span style="display:block;font-weight:600;font-size:13px;margin-bottom:6px;color:var(--ink-2)">Foto sampul beranda</span>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="small muted" id="sampulInfo">${s.foto_sampul ? "Sudah ada foto sampul." : "Belum ada. Beranda memakai latar hijau bermotif."}</span>
      <button type="button" class="btn sm" id="sampulPick">${ic("image", 16)} ${s.foto_sampul ? "Ganti foto" : "Unggah foto"}</button>${s.foto_sampul ? `<button type="button" class="btn sm danger" id="sampulDel">Hapus</button>` : ""}
      <input type="file" id="sampulIn" accept="image/*" class="hidden"></div></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:8px 0 18px">
    <div class="alert info">Saldo awal adalah saldo kas pada tanggal mulai pencatatan. Transaksi harus bertanggal setelah tanggal ini.</div>
    <div class="row2"><label class="f"><span>Saldo awal (Rp)</span><input name="saldo_awal" inputmode="numeric" value="${fmt(s.saldo_awal)}"></label>
    <label class="f"><span>Per tanggal</span><input name="tanggal_saldo_awal" type="date" required value="${esc(String(s.tanggal_saldo_awal || "").slice(0, 10))}"></label></div>
    <label class="check" style="margin:6px 0 4px"><input type="checkbox" name="akses_publik" ${/^(ya|yes|true|1)$/i.test(String(s.akses_publik)) ? "checked" : ""}> Data keuangan boleh dilihat tanpa login (biarkan kosong agar kas hanya untuk pengurus)</label>
    <div id="e"></div></div>
    <div class="ft"><button class="btn primary">Simpan Pengaturan</button></div></form></div>`;
  const f = $("#sf");
  const sampul = async (foto) => {
    try { await api("simpanSampul", { foto }); toast(foto ? "Foto sampul disimpan" : "Foto sampul dihapus"); viewPengaturan(v); }
    catch (err) { toast(errMsg(err), true); }
  };
  $("#sampulPick").onclick = () => $("#sampulIn").click();
  $("#sampulIn").onchange = async () => {
    const file = $("#sampulIn").files[0]; if (!file) return;
    $("#sampulInfo").textContent = "Mengunggah…";
    try { const img = await compressImage(file, 2000); await sampul({ nama: file.name, mime: img.type, data: await toBase64(img) }); }
    catch (err) { toast(errMsg(err), true); $("#sampulInfo").textContent = ""; }
  };
  if ($("#sampulDel")) $("#sampulDel").onclick = async () => { if (await confirmBox("Hapus foto sampul?", "Beranda akan kembali memakai latar hijau bermotif.")) sampul(null); };
  f.saldo_awal.oninput = () => (f.saldo_awal.value = fmt(parseNum(f.saldo_awal.value)));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $(".ft .primary", f); btn.disabled = true;
    const keys = ["nama_masjid", "alamat", "alamat_lengkap", "nama_bendahara", "nama_ketua", "koordinat", "telepon", "maps_url", "tanggal_saldo_awal", "slogan", "deskripsi", "rekening_bank", "rekening_nomor", "rekening_atas_nama"];
    const rec = {}; keys.forEach((k) => (rec[k] = f[k].value.trim()));
    rec.saldo_awal = parseNum(f.saldo_awal.value);
    rec.akses_publik = f.akses_publik.checked ? "YA" : "TIDAK";
    try {
      S.settings = await api("simpanPengaturan", { data: rec });
      S.publik = !!S.settings.akses_publik;
      invalidate(); renderShell(); route(); toast("Pengaturan disimpan");
    } catch (err) { $("#e").innerHTML = `<div class="alert err">${esc(errMsg(err))}</div>`; btn.disabled = false; }
  };
}

// ---------- Admin: Riwayat aktivitas ----------
async function viewLog(v) {
  const rows = await api("log");
  const AKSI = { tambah_transaksi: ["TAMBAH", "masuk"], ubah_transaksi: ["UBAH", "bendahara"], hapus_transaksi: ["HAPUS", "keluar"] };
  const label = (a) => AKSI[a] || [String(a).replace(/_/g, " ").toUpperCase(), "jamaah"];
  const FIELDS = ["tanggal", "jenis", "kategori", "uraian", "jumlah", "keterangan", "lampiran"];
  const detail = (r) => {
    if (!AKSI[r.aksi]) return `<span class="muted small">${esc(r.detail || "")}</span>`;
    let d; try { d = JSON.parse(r.detail); } catch { return esc(r.detail); }
    const x = d.baru || d.lama || {};
    let html = `${esc(x.uraian || "")} <span class="muted">(${esc(x.jenis || "")}, ${rp(x.jumlah)}, ${tglID(x.tanggal)})</span>`;
    if (d.lama && d.baru) {
      html += FIELDS.filter((k) => String(d.lama[k] ?? "") !== String(d.baru[k] ?? ""))
        .map((k) => `<div class="small muted">${k}: <s>${esc(d.lama[k] ?? "-")}</s> → ${esc(d.baru[k] ?? "-")}</div>`).join("");
    }
    return html;
  };
  v.innerHTML = `<div class="card"><div class="hd"><h3>300 aktivitas terakhir</h3><span class="small muted">Penambahan, perubahan, penghapusan transaksi, login, dan perubahan pengaturan tercatat otomatis.</span></div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Detail</th></tr></thead><tbody>
    ${rows.map((r) => { const [l, c] = label(r.aksi); return `<tr><td class="small" style="white-space:nowrap">${dtID(r.waktu)}</td><td>${esc(r.nama)}</td><td><span class="badge ${c}">${esc(l)}</span></td><td>${detail(r)}</td></tr>`; }).join("") || `<tr><td colspan="4" class="empty">Belum ada aktivitas.</td></tr>`}
    </tbody></table></div></div>`;
}

// ---------- Akun saya ----------
async function viewAkun(v) {
  v.innerHTML = `<div class="card" style="max-width:520px"><form id="pf"><div class="hd"><h3>Ganti Password</h3></div><div class="bd">
    <dl class="dl" style="margin-bottom:18px"><dt>Nama</dt><dd>${esc(S.me.nama)}</dd><dt>Username</dt><dd>${esc(S.me.username)}</dd><dt>Peran</dt><dd><span class="badge ${S.me.peran}">${ROLE_LABEL[S.me.peran]}</span></dd></dl>
    <label class="f"><span>Password lama</span><input name="lama" type="password" required autocomplete="current-password"></label>
    <label class="f"><span>Password baru</span><input name="p1" type="password" minlength="6" required autocomplete="new-password"></label>
    <label class="f"><span>Ulangi password baru</span><input name="p2" type="password" minlength="6" required autocomplete="new-password"></label><div id="e"></div></div>
    <div class="ft"><button class="btn primary">Simpan Password</button></div></form></div>`;
  $("#pf").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    if (f.p1.value !== f.p2.value) return ($("#e").innerHTML = `<div class="alert err">Password baru tidak sama</div>`);
    try { await api("gantiPassword", { lama: f.lama.value, baru: f.p1.value }); f.reset(); $("#e").innerHTML = ""; toast("Password berhasil diganti"); }
    catch (err) { $("#e").innerHTML = `<div class="alert err">${esc(errMsg(err))}</div>`; }
  };
}

boot();
})();
