/**
 * Keuangan Masjid Babussalam — backend Google Apps Script.
 *
 * Cara pakai singkat (lihat README untuk langkah lengkap):
 *   1. Buat Google Sheet baru, buka Ekstensi > Apps Script.
 *   2. Tempel isi file ini ke Code.gs, simpan.
 *   3. Jalankan fungsi `setup` sekali (izinkan akses).
 *   4. Terapkan > Deployment baru > Aplikasi web
 *      (Jalankan sebagai: Saya, Yang memiliki akses: Siapa saja).
 *   5. Salin URL /exec ke assets/config.js di repo GitHub.
 */

var SHEETS = {
  TRANSAKSI: 'Transaksi',
  KATEGORI: 'Kategori',
  PENGGUNA: 'Pengguna',
  PENGATURAN: 'Pengaturan',
  KONTEN: 'Konten',
  LOG: 'Log'
};

var HEADERS = {
  Transaksi: ['id', 'tanggal', 'jenis', 'kategori', 'uraian', 'keterangan', 'jumlah',
              'dibuat_oleh', 'dibuat_pada', 'diubah_oleh', 'diubah_pada', 'lampiran'],
  Kategori: ['jenis', 'nama', 'urutan', 'aktif'],
  Pengguna: ['username', 'nama', 'peran', 'salt', 'hash', 'aktif', 'dibuat_pada', 'login_terakhir'],
  Pengaturan: ['kunci', 'nilai'],
  Konten: ['id', 'jenis', 'judul', 'tanggal', 'waktu', 'isi', 'foto', 'tampil', 'dibuat_oleh', 'dibuat_pada', 'diubah_pada'],
  Log: ['waktu', 'username', 'aksi', 'detail']
};

var PENGATURAN_DEFAULT = [
  ['nama_masjid', 'Masjid Babussalam'],
  ['alamat', 'Desa Sidodadi, Kec. Candi, Kab. Sidoarjo'],
  ['alamat_lengkap', 'Jl. Sidodadi, Sudo, Sidodadi, Kec. Candi, Kabupaten Sidoarjo, Jawa Timur 61271'],
  ['nama_ketua', ''],
  ['nama_bendahara', ''],
  ['saldo_awal', '0'],
  ['tanggal_saldo_awal', ''],
  ['akses_publik', 'TIDAK'],
  ['koordinat', '-7.4568037,112.6795756'],
  ['maps_url', 'https://maps.app.goo.gl/9DgaKYH7yvNoYFLG7'],
  ['telepon', ''],
  ['deskripsi', 'Masjid Babussalam adalah rumah ibadah dan pusat kegiatan umat Islam di Desa Sidodadi, Kecamatan Candi, Sidoarjo. Masjid terbuka untuk sholat berjamaah lima waktu, sholat Jumat, kajian, dan kegiatan sosial bersama warga.'],
  ['slogan', 'Memakmurkan masjid, menguatkan ukhuwah'],
  ['rekening_bank', ''],
  ['rekening_nomor', ''],
  ['rekening_atas_nama', ''],
  ['foto_sampul', '']
];
var JENIS_KONTEN = ['berita', 'pengumuman', 'kegiatan'];
var KUNCI_PENGATURAN = PENGATURAN_DEFAULT.map(function (r) { return r[0]; });

var PERAN = ['admin', 'bendahara', 'jamaah'];
var FOLDER_LAMPIRAN = 'Masjid Babussalam - Bukti Transaksi';
var MAKS_LAMPIRAN = 5 * 1024 * 1024; // 5 MB per file
var MAKS_JUMLAH_LAMPIRAN = 5;
var MIME_LAMPIRAN = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
var SESSION_TTL = 21600; // 6 jam (batas maksimum CacheService)
var TZ = 'Asia/Jakarta';

/* ============================================================
 *  SETUP
 * ============================================================ */

/** Jalankan sekali dari editor Apps Script untuk membuat semua sheet. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HEADERS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    ensureHeader_(sh, name);
  });
  folderLampiran_();
  // Kolom id, tanggal, dan lampiran disimpan sebagai teks agar tidak berubah format.
  var trx = ss.getSheetByName(SHEETS.TRANSAKSI);
  trx.getRange('A:B').setNumberFormat('@');
  trx.getRange('L:L').setNumberFormat('@');
  ss.getSheetByName(SHEETS.PENGATURAN).getRange('B:B').setNumberFormat('@');

  var kat = ss.getSheetByName(SHEETS.KATEGORI);
  if (kat.getLastRow() < 2) {
    var masuk = ['Kotak Amal Jumat', 'Kotak Amal Harian', 'Infaq / Sedekah', 'Donatur Tetap',
                 'Zakat / Fidyah', 'Infaq Pembangunan', 'Infaq TPQ', 'Lain-lain'];
    var keluar = ['Honor Khotib / Imam', 'Honor Marbot', 'Listrik, Air & Internet', 'Kebersihan & Perawatan',
                  'Pembangunan / Renovasi', 'Kegiatan PHBI & Kajian', 'TPQ / Pendidikan', 'Sosial & Santunan',
                  'ATK & Operasional', 'Lain-lain'];
    var rows = [];
    masuk.forEach(function (n, i) { rows.push(['masuk', n, i + 1, 'YA']); });
    keluar.forEach(function (n, i) { rows.push(['keluar', n, i + 1, 'YA']); });
    kat.getRange(2, 1, rows.length, 4).setValues(rows);
  }

  var set = ss.getSheetByName(SHEETS.PENGATURAN);
  if (set.getLastRow() < 2) {
    var n = new Date();
    var tgl = Utilities.formatDate(new Date(n.getFullYear(), n.getMonth(), 0, 12), TZ, 'yyyy-MM-dd');
    var rowsSet = PENGATURAN_DEFAULT.map(function (r) { return [r[0], r[0] === 'tanggal_saldo_awal' ? tgl : r[1]]; });
    set.getRange(2, 1, rowsSet.length, 2).setValues(rowsSet);
  }

  var kon = ss.getSheetByName(SHEETS.KONTEN);
  kon.getRange('A:A').setNumberFormat('@');
  kon.getRange('D:E').setNumberFormat('@');
  if (kon.getLastRow() < 2) {
    kon.appendRow([newId_(), 'pengumuman', 'Website resmi Masjid Babussalam telah hadir',
      Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), '',
      'Assalamu\'alaikum warahmatullahi wabarakatuh. Mulai hari ini informasi jadwal sholat, kegiatan, dan pengumuman Masjid Babussalam dapat dilihat melalui website ini. Pengurus dapat menambahkan berita dan kegiatan dari menu Konten Website.',
      '[]', 'YA', 'admin', nowStr_(), '']);
  }

  var usr = ss.getSheetByName(SHEETS.PENGGUNA);
  if (usr.getLastRow() < 2) {
    var salt = newId_();
    usr.appendRow(['admin', 'Administrator', 'admin', salt, hash_('admin123', salt), 'YA', nowStr_(), '']);
  }
  return 'Setup selesai. Login awal: admin / admin123 (segera ganti password).';
}

/** Tulis ulang baris judul bila sheet lama belum punya kolom baru. */
function ensureHeader_(sh, name) {
  var h = HEADERS[name];
  var cur = sh.getLastRow() === 0 ? [] : sh.getRange(1, 1, 1, h.length).getValues()[0];
  if (cur.join('|') !== h.join('|')) {
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
}

/* ============================================================
 *  LAMPIRAN (Google Drive, folder privat)
 * ============================================================ */

function folderLampiran_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('FOLDER_LAMPIRAN_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* folder terhapus, buat lagi */ }
  }
  var f = DriveApp.createFolder(FOLDER_LAMPIRAN);
  props.setProperty('FOLDER_LAMPIRAN_ID', f.getId());
  return f;
}

/** Simpan satu file base64 ke Drive, kembalikan metadata {id,nama,mime,size}. */
function simpanFile_(file, tanggal) {
  var mime = String(file.mime || '');
  var ext = MIME_LAMPIRAN[mime];
  if (!ext) throw new Error('Lampiran harus foto (JPG/PNG/WEBP) atau PDF.');
  var bytes = Utilities.base64Decode(String(file.data || ''));
  if (!bytes.length) throw new Error('File lampiran kosong.');
  if (bytes.length > MAKS_LAMPIRAN) throw new Error('Lampiran maksimal 5 MB per file.');
  var namaAsli = String(file.nama || ('bukti.' + ext)).replace(/[\\\/:*?"<>|]/g, '_').substr(0, 80);
  var namaDrive = tanggal + '_' + newId_().substr(0, 6) + '.' + ext;
  var f = folderLampiran_().createFile(Utilities.newBlob(bytes, mime, namaDrive));
  return { id: f.getId(), nama: namaAsli, mime: mime, size: bytes.length };
}

function buangFile_(id) {
  if (!id) return;
  try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* abaikan */ }
}

function parseLampiran_(v) {
  if (!v) return [];
  if (Object.prototype.toString.call(v) === '[object Array]') return v;
  try {
    var arr = JSON.parse(String(v));
    return Object.prototype.toString.call(arr) === '[object Array]' ? arr : [];
  } catch (e) {
    return [{ id: String(v), nama: 'bukti', mime: '', size: 0 }];
  }
}

/* ============================================================
 *  ENTRY POINT
 * ============================================================ */

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action) return handle_(p);
  return json_({ ok: true, pesan: 'API Keuangan Masjid Babussalam aktif. Gunakan POST.' });
}

function doPost(e) {
  var body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'Format permintaan tidak valid.' });
  }
  return handle_(body);
}

function handle_(req) {
  try {
    var action = String(req.action || '');
    var fn = ACTIONS[action];
    if (!fn) throw new Error('Aksi tidak dikenal: ' + action);
    var user = sessionUser_(req.token);
    var data = fn(req, user);
    return json_({ ok: true, data: data });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ============================================================
 *  ACTIONS
 * ============================================================ */

var ACTIONS = {
  /** Data awal: profil masjid, kategori, status login. Selalu boleh dipanggil. */
  info: function (req, user) {
    var s = settings_();
    var p = publicSettings_(s);
    if (!user && !isYa_(s.akses_publik)) { delete p.saldo_awal; delete p.tanggal_saldo_awal; }
    return {
      pengaturan: p,
      akses_publik: isYa_(s.akses_publik),
      kategori: listKategori_(),
      user: user ? publicUser_(user) : null
    };
  },

  login: function (req) {
    var username = String(req.username || '').trim().toLowerCase();
    var u = findUser_(username);
    if (!u || !isYa_(u.aktif) || hash_(String(req.password || ''), u.salt) !== u.hash) {
      Utilities.sleep(500);
      throw new Error('Username atau password salah.');
    }
    var token = newId_() + newId_();
    CacheService.getScriptCache().put('sess_' + token, u.username, SESSION_TTL);
    try { updateUserRow_(u.username, { login_terakhir: nowStr_() }); } catch (e) { /* abaikan */ }
    log_(u.username, 'login', '');
    return { token: token, user: publicUser_(u) };
  },

  logout: function (req) {
    if (req.token) CacheService.getScriptCache().remove('sess_' + req.token);
    return true;
  },

  gantiPassword: function (req, user) {
    requireLogin_(user);
    if (hash_(String(req.lama || ''), user.salt) !== user.hash) throw new Error('Password lama salah.');
    var baru = String(req.baru || '');
    if (baru.length < 6) throw new Error('Password baru minimal 6 karakter.');
    var salt = newId_();
    updateUserRow_(user.username, { salt: salt, hash: hash_(baru, salt) });
    log_(user.username, 'ganti_password', '');
    return true;
  },

  /** Semua transaksi + saldo awal. Perhitungan laporan dilakukan di browser. */
  transaksi: function (req, user) {
    requireRead_(user);
    var s = settings_();
    var names = userNames_();
    var rows = listTrx_().map(function (t) {
      t.nama_pembuat = names[t.dibuat_oleh] || t.dibuat_oleh;
      t.nama_pengubah = t.diubah_oleh ? (names[t.diubah_oleh] || t.diubah_oleh) : '';
      t.lampiran = t.lampiran.map(function (a) { return { id: a.id, nama: a.nama, mime: a.mime, size: a.size }; });
      return t;
    });
    rows.sort(sortTrxDesc_);
    return {
      saldo_awal: Number(s.saldo_awal) || 0,
      tanggal_saldo_awal: dateStr_(s.tanggal_saldo_awal),
      transaksi: rows
    };
  },

  simpanTransaksi: function (req, user) {
    requireLogin_(user);
    if (user.peran === 'jamaah') throw new Error('Akun jamaah hanya bisa melihat.');
    var t = req.data || {};
    var tanggal = String(t.tanggal || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new Error('Tanggal tidak valid.');
    var awal = dateStr_(settings_().tanggal_saldo_awal);
    if (awal && tanggal <= awal) throw new Error('Tanggal harus setelah tanggal saldo awal (' + awal + ').');
    var jenis = t.jenis === 'keluar' ? 'keluar' : (t.jenis === 'masuk' ? 'masuk' : '');
    if (!jenis) throw new Error('Jenis harus masuk atau keluar.');
    var jumlah = Math.round(Number(t.jumlah));
    if (!(jumlah > 0)) throw new Error('Jumlah harus lebih dari 0.');
    var uraian = String(t.uraian || '').trim().substr(0, 200);
    if (!uraian) throw new Error('Uraian wajib diisi.');
    var keterangan = String(t.keterangan || '').trim().substr(0, 500);
    var kategori = String(t.kategori || 'Lain-lain').trim();

    var baru = (t.fileBaru || []).filter(function (f) { return f && f.data; });
    var hapus = (t.hapusLampiran || []).map(String);
    var saved = [];
    try {
      baru.forEach(function (f) { saved.push(simpanFile_(f, tanggal)); });
      return withLock_(function () {
        var sh = sheet_(SHEETS.TRANSAKSI);
        ensureHeader_(sh, SHEETS.TRANSAKSI);
        if (t.id) {
          var idx = findRowIndex_(sh, 0, t.id);
          if (idx < 0) throw new Error('Transaksi tidak ditemukan.');
          var old = normTrx_(rowToObj_(HEADERS.Transaksi, sh.getRange(idx, 1, 1, HEADERS.Transaksi.length).getValues()[0]));
          if (user.peran !== 'admin' && old.dibuat_oleh !== user.username) {
            throw new Error('Bendahara hanya bisa mengubah transaksi yang dia input sendiri.');
          }
          var sisa = old.lampiran.filter(function (a) { return hapus.indexOf(String(a.id)) < 0; });
          var lampiran = sisa.concat(saved);
          if (lampiran.length > MAKS_JUMLAH_LAMPIRAN) throw new Error('Maksimal ' + MAKS_JUMLAH_LAMPIRAN + ' lampiran per transaksi.');
          sh.getRange(idx, 2, 1, 6).setValues([[tanggal, jenis, kategori, uraian, keterangan, jumlah]]);
          sh.getRange(idx, 10, 1, 3).setValues([[user.username, nowStr_(), JSON.stringify(lampiran)]]);
          old.lampiran.forEach(function (a) { if (hapus.indexOf(String(a.id)) >= 0) buangFile_(a.id); });
          log_(user.username, 'ubah_transaksi', JSON.stringify({
            id: t.id,
            lama: ringkas_(old),
            baru: { tanggal: tanggal, jenis: jenis, kategori: kategori, uraian: uraian, keterangan: keterangan, jumlah: jumlah, lampiran: lampiran.length }
          }));
          return { id: t.id };
        }
        if (saved.length > MAKS_JUMLAH_LAMPIRAN) throw new Error('Maksimal ' + MAKS_JUMLAH_LAMPIRAN + ' lampiran per transaksi.');
        var id = newId_();
        sh.appendRow([id, tanggal, jenis, kategori, uraian, keterangan, jumlah, user.username, nowStr_(), '', '', JSON.stringify(saved)]);
        log_(user.username, 'tambah_transaksi', JSON.stringify({
          id: id, baru: { tanggal: tanggal, jenis: jenis, kategori: kategori, uraian: uraian, keterangan: keterangan, jumlah: jumlah, lampiran: saved.length }
        }));
        return { id: id };
      });
    } catch (err) {
      saved.forEach(function (a) { buangFile_(a.id); });
      throw err;
    }
  },

  hapusTransaksi: function (req, user) {
    requireAdmin_(user);
    return withLock_(function () {
      var sh = sheet_(SHEETS.TRANSAKSI);
      var idx = findRowIndex_(sh, 0, req.id);
      if (idx < 0) throw new Error('Transaksi tidak ditemukan.');
      var old = normTrx_(rowToObj_(HEADERS.Transaksi, sh.getRange(idx, 1, 1, HEADERS.Transaksi.length).getValues()[0]));
      sh.deleteRow(idx);
      old.lampiran.forEach(function (a) { buangFile_(a.id); });
      log_(user.username, 'hapus_transaksi', JSON.stringify({ id: old.id, lama: ringkas_(old) }));
      return true;
    });
  },

  /** Ambil isi satu lampiran (base64). File hanya bisa diambil jika tercatat di transaksi. */
  lampiran: function (req, user) {
    requireRead_(user);
    var fid = String(req.fileId || '');
    var t = listTrx_().filter(function (x) { return x.id === String(req.id); })[0];
    if (!t) throw new Error('Transaksi tidak ditemukan.');
    var a = t.lampiran.filter(function (x) { return String(x.id) === fid; })[0];
    if (!a) throw new Error('Lampiran tidak ditemukan.');
    var blob = DriveApp.getFileById(a.id).getBlob();
    return { mime: blob.getContentType(), nama: a.nama || blob.getName(), data: Utilities.base64Encode(blob.getBytes()) };
  },

  simpanKategori: function (req, user) {
    requireAdmin_(user);
    var seen = {};
    var list = (req.data || []).filter(function (r) {
      if (!r || !String(r.nama || '').trim() || (r.jenis !== 'masuk' && r.jenis !== 'keluar')) return false;
      var key = r.jenis + '|' + String(r.nama).trim().toLowerCase();
      if (seen[key]) throw new Error('Kategori "' + r.nama + '" ganda.');
      seen[key] = true;
      return true;
    });
    return withLock_(function () {
      writeAll_(SHEETS.KATEGORI, list.map(function (r) {
        return [r.jenis, String(r.nama).trim().substr(0, 60), Number(r.urutan) || 50, r.aktif === false ? 'TIDAK' : 'YA'];
      }));
      log_(user.username, 'ubah_kategori', list.length + ' kategori');
      return listKategori_();
    });
  },

  pengaturan: function (req, user) {
    requireAdmin_(user);
    return settings_();
  },

  simpanPengaturan: function (req, user) {
    requireAdmin_(user);
    var d = req.data || {};
    var cur = settings_();
    var tgl = String(d.tanggal_saldo_awal == null ? cur.tanggal_saldo_awal : d.tanggal_saldo_awal);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw new Error('Tanggal saldo awal tidak valid.');
    var pertama = listTrx_().map(function (t) { return t.tanggal; }).sort()[0];
    if (pertama && pertama <= tgl) throw new Error('Tanggal saldo awal harus sebelum transaksi pertama (' + pertama + ').');
    if (!String(d.nama_masjid == null ? cur.nama_masjid : d.nama_masjid).trim()) throw new Error('Nama masjid wajib diisi.');
    return withLock_(function () {
      writeAll_(SHEETS.PENGATURAN, KUNCI_PENGATURAN.map(function (k) {
        var v = (d[k] == null || k === 'foto_sampul') ? (cur[k] == null ? '' : cur[k]) : d[k];
        if (k === 'saldo_awal') v = Math.round(Number(v) || 0);
        if (k === 'tanggal_saldo_awal') v = tgl;
        if (k === 'akses_publik') v = isYa_(v) ? 'YA' : 'TIDAK';
        return [k, String(v).trim()];
      }));
      log_(user.username, 'ubah_pengaturan', '');
      return publicSettings_(settings_());
    });
  },

  pengguna: function (req, user) {
    requireAdmin_(user);
    return readAll_(SHEETS.PENGGUNA).map(publicUser_);
  },

  simpanPengguna: function (req, user) {
    requireAdmin_(user);
    var d = req.data || {};
    var username = String(d.username || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error('Username 3-30 karakter: huruf kecil, angka, titik, minus.');
    if (PERAN.indexOf(d.peran) < 0) throw new Error('Peran tidak valid.');
    return withLock_(function () {
      var existing = findUser_(username);
      if (d.baru && existing) throw new Error('Username sudah dipakai.');
      if (!existing) {
        var pw = String(d.password || '');
        if (pw.length < 6) throw new Error('Password minimal 6 karakter.');
        var salt = newId_();
        sheet_(SHEETS.PENGGUNA).appendRow([username, String(d.nama || username).trim(), d.peran, salt, hash_(pw, salt), d.aktif === false ? 'TIDAK' : 'YA', nowStr_(), '']);
        log_(user.username, 'tambah_pengguna', username + ' ' + d.peran);
        return true;
      }
      if (username === user.username && (d.peran !== 'admin' || d.aktif === false)) {
        throw new Error('Tidak bisa menurunkan peran atau menonaktifkan akun sendiri.');
      }
      var patch = { nama: String(d.nama || username).trim(), peran: d.peran, aktif: d.aktif === false ? 'TIDAK' : 'YA' };
      if (d.password) {
        if (String(d.password).length < 6) throw new Error('Password minimal 6 karakter.');
        patch.salt = newId_();
        patch.hash = hash_(String(d.password), patch.salt);
      }
      updateUserRow_(username, patch);
      log_(user.username, 'ubah_pengguna', username + ' ' + d.peran + (d.password ? ' (reset password)' : ''));
      return true;
    });
  },

  hapusPengguna: function (req, user) {
    requireAdmin_(user);
    var username = String(req.username || '').toLowerCase();
    if (username === user.username) throw new Error('Tidak bisa menghapus akun sendiri.');
    return withLock_(function () {
      var sh = sheet_(SHEETS.PENGGUNA);
      var idx = findRowIndex_(sh, 0, username);
      if (idx < 0) throw new Error('Pengguna tidak ditemukan.');
      sh.deleteRow(idx);
      log_(user.username, 'hapus_pengguna', username);
      return true;
    });
  },

  /** Data landing page: profil masjid + konten yang tampil. Tanpa data keuangan. */
  publik: function () {
    var s = publicSettings_(settings_());
    delete s.saldo_awal; delete s.tanggal_saldo_awal; delete s.akses_publik;
    var konten = listKonten_().filter(function (k) { return k.tampil; }).map(function (k) {
      return { id: k.id, jenis: k.jenis, judul: k.judul, tanggal: k.tanggal, waktu: k.waktu, isi: k.isi, ada_foto: !!k.foto.length };
    });
    return { pengaturan: s, konten: konten };
  },

  /** Gambar publik: foto sampul atau foto konten yang tampil. */
  gambar: function (req) {
    var fid = '';
    if (req.sampul) fid = String(settings_().foto_sampul || '');
    else {
      var k = listKonten_().filter(function (x) { return x.id === String(req.id) && x.tampil; })[0];
      if (k && k.foto.length) fid = k.foto[0].id;
    }
    if (!fid) throw new Error('Gambar tidak ditemukan.');
    var blob = DriveApp.getFileById(fid).getBlob();
    return { mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
  },

  konten: function (req, user) {
    requireLogin_(user);
    if (user.peran === 'jamaah') throw new Error('Akun jamaah hanya bisa melihat.');
    return listKonten_();
  },

  simpanKonten: function (req, user) {
    requireLogin_(user);
    if (user.peran === 'jamaah') throw new Error('Akun jamaah hanya bisa melihat.');
    var d = req.data || {};
    var jenis = JENIS_KONTEN.indexOf(d.jenis) >= 0 ? d.jenis : '';
    if (!jenis) throw new Error('Jenis konten tidak valid.');
    var judul = String(d.judul || '').trim().substr(0, 150);
    if (!judul) throw new Error('Judul wajib diisi.');
    var tanggal = String(d.tanggal || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new Error('Tanggal tidak valid.');
    var waktu = String(d.waktu || '').trim().substr(0, 60);
    var isi = String(d.isi || '').trim().substr(0, 5000);
    var tampil = d.tampil === false ? 'TIDAK' : 'YA';
    var baru = d.fotoBaru && d.fotoBaru.data ? simpanFile_(d.fotoBaru, tanggal) : null;
    if (baru && baru.mime === 'application/pdf') { buangFile_(baru.id); throw new Error('Foto harus berupa gambar.'); }
    try {
      return withLock_(function () {
        var sh = sheet_(SHEETS.KONTEN);
        ensureHeader_(sh, SHEETS.KONTEN);
        if (d.id) {
          var idx = findRowIndex_(sh, 0, d.id);
          if (idx < 0) throw new Error('Konten tidak ditemukan.');
          var old = normKonten_(rowToObj_(HEADERS.Konten, sh.getRange(idx, 1, 1, HEADERS.Konten.length).getValues()[0]));
          if (user.peran !== 'admin' && old.dibuat_oleh !== user.username) throw new Error('Bendahara hanya bisa mengubah konten yang dia buat.');
          var foto = old.foto;
          if (baru || d.hapusFoto) { foto.forEach(function (a) { buangFile_(a.id); }); foto = baru ? [baru] : []; }
          sh.getRange(idx, 2, 1, 7).setValues([[jenis, judul, tanggal, waktu, isi, JSON.stringify(foto), tampil]]);
          sh.getRange(idx, 11).setValue(nowStr_());
          log_(user.username, 'ubah_konten', judul);
          return { id: d.id };
        }
        var id = newId_();
        sh.appendRow([id, jenis, judul, tanggal, waktu, isi, JSON.stringify(baru ? [baru] : []), tampil, user.username, nowStr_(), '']);
        log_(user.username, 'tambah_konten', judul);
        return { id: id };
      });
    } catch (err) {
      if (baru) buangFile_(baru.id);
      throw err;
    }
  },

  hapusKonten: function (req, user) {
    requireAdmin_(user);
    return withLock_(function () {
      var sh = sheet_(SHEETS.KONTEN);
      var idx = findRowIndex_(sh, 0, req.id);
      if (idx < 0) throw new Error('Konten tidak ditemukan.');
      var old = normKonten_(rowToObj_(HEADERS.Konten, sh.getRange(idx, 1, 1, HEADERS.Konten.length).getValues()[0]));
      sh.deleteRow(idx);
      old.foto.forEach(function (a) { buangFile_(a.id); });
      log_(user.username, 'hapus_konten', old.judul);
      return true;
    });
  },

  /** Unggah / hapus foto sampul landing page. */
  simpanSampul: function (req, user) {
    requireAdmin_(user);
    var lama = String(settings_().foto_sampul || '');
    var baru = req.foto && req.foto.data ? simpanFile_(req.foto, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd')) : null;
    if (baru && baru.mime === 'application/pdf') { buangFile_(baru.id); throw new Error('Foto sampul harus berupa gambar.'); }
    return withLock_(function () {
      var cur = settings_();
      cur.foto_sampul = baru ? baru.id : '';
      writeAll_(SHEETS.PENGATURAN, KUNCI_PENGATURAN.map(function (k) { return [k, cur[k] == null ? '' : String(cur[k])]; }));
      if (lama) buangFile_(lama);
      log_(user.username, baru ? 'ganti_sampul' : 'hapus_sampul', '');
      return { ada_sampul: !!baru };
    });
  },

  log: function (req, user) {
    requireAdmin_(user);
    var names = userNames_();
    return readAll_(SHEETS.LOG).reverse().slice(0, 300).map(function (r) {
      r.waktu = dateTimeStr_(r.waktu);
      r.nama = names[r.username] || r.username;
      return r;
    });
  }
};

/* ============================================================
 *  AKSES
 * ============================================================ */

function sessionUser_(token) {
  if (!token) return null;
  var cache = CacheService.getScriptCache();
  var username = cache.get('sess_' + token);
  if (!username) return null;
  var u = findUser_(username);
  if (!u || !isYa_(u.aktif)) return null;
  cache.put('sess_' + token, username, SESSION_TTL); // perpanjang sesi
  return u;
}

function requireLogin_(user) {
  if (!user) throw new Error('Sesi berakhir, silakan login lagi.');
}

function requireAdmin_(user) {
  requireLogin_(user);
  if (user.peran !== 'admin') throw new Error('Hanya admin yang boleh melakukan ini.');
}

function requireRead_(user) {
  if (user) return;
  if (!isYa_(settings_().akses_publik)) throw new Error('Silakan login untuk melihat data.');
}

function publicUser_(u) {
  return {
    username: String(u.username), nama: String(u.nama || u.username), peran: String(u.peran),
    aktif: isYa_(u.aktif), dibuat_pada: dateTimeStr_(u.dibuat_pada), login_terakhir: dateTimeStr_(u.login_terakhir)
  };
}

function publicSettings_(s) {
  var o = {};
  KUNCI_PENGATURAN.forEach(function (k) { o[k] = s[k] == null ? '' : String(s[k]); });
  o.tanggal_saldo_awal = dateStr_(s.tanggal_saldo_awal);
  o.saldo_awal = Number(s.saldo_awal) || 0;
  o.akses_publik = isYa_(s.akses_publik);
  o.ada_sampul = !!o.foto_sampul;
  delete o.foto_sampul;
  return o;
}

/* ============================================================
 *  DATA HELPERS
 * ============================================================ */

function sheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh && name === SHEETS.KONTEN) {
    sh = ss.insertSheet(name);
    ensureHeader_(sh, name);
    sh.getRange('A:A').setNumberFormat('@');
    sh.getRange('D:E').setNumberFormat('@');
  }
  if (!sh) throw new Error('Sheet "' + name + '" belum ada. Jalankan fungsi setup.');
  return sh;
}

function readAll_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var h = HEADERS[name];
  return sh.getRange(2, 1, last - 1, h.length).getValues()
    .filter(function (r) { return String(r[0]) !== ''; })
    .map(function (r) { return rowToObj_(h, r); });
}

function writeAll_(name, rows) {
  var sh = sheet_(name);
  var h = HEADERS[name];
  var last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, h.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, h.length).setValues(rows);
}

function rowToObj_(h, r) {
  var o = {};
  for (var i = 0; i < h.length; i++) o[h[i]] = r[i];
  return o;
}

function findRowIndex_(sh, col, value) {
  var last = sh.getLastRow();
  if (last < 2) return -1;
  var vals = sh.getRange(2, col + 1, last - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === String(value)) return i + 2;
  return -1;
}

function normTrx_(t) {
  t.id = String(t.id);
  t.tanggal = dateStr_(t.tanggal);
  t.jenis = String(t.jenis).toLowerCase();
  t.kategori = String(t.kategori || '');
  t.uraian = String(t.uraian || '');
  t.keterangan = String(t.keterangan || '');
  t.jumlah = Number(t.jumlah) || 0;
  t.dibuat_oleh = String(t.dibuat_oleh || '');
  t.dibuat_pada = dateTimeStr_(t.dibuat_pada);
  t.diubah_oleh = String(t.diubah_oleh || '');
  t.diubah_pada = dateTimeStr_(t.diubah_pada);
  t.lampiran = parseLampiran_(t.lampiran);
  return t;
}

function listTrx_() {
  return readAll_(SHEETS.TRANSAKSI).map(normTrx_);
}

function ringkas_(t) {
  return { tanggal: t.tanggal, jenis: t.jenis, kategori: t.kategori, uraian: t.uraian, keterangan: t.keterangan, jumlah: t.jumlah, lampiran: t.lampiran.length };
}

function normKonten_(k) {
  k.id = String(k.id);
  k.jenis = String(k.jenis || 'berita');
  k.judul = String(k.judul || '');
  k.tanggal = dateStr_(k.tanggal);
  k.waktu = String(k.waktu || '');
  k.isi = String(k.isi || '');
  k.foto = parseLampiran_(k.foto);
  k.tampil = k.tampil === '' ? true : isYa_(k.tampil);
  k.dibuat_oleh = String(k.dibuat_oleh || '');
  k.dibuat_pada = dateTimeStr_(k.dibuat_pada);
  k.diubah_pada = dateTimeStr_(k.diubah_pada);
  return k;
}

function listKonten_() {
  return readAll_(SHEETS.KONTEN).map(normKonten_).sort(function (a, b) {
    return a.tanggal === b.tanggal ? (a.dibuat_pada < b.dibuat_pada ? 1 : -1) : (a.tanggal < b.tanggal ? 1 : -1);
  });
}

function listKategori_() {
  return readAll_(SHEETS.KATEGORI).map(function (k) {
    return { jenis: String(k.jenis), nama: String(k.nama), urutan: Number(k.urutan) || 50, aktif: k.aktif === '' ? true : isYa_(k.aktif) };
  }).sort(function (a, b) {
    if (a.jenis !== b.jenis) return a.jenis === 'masuk' ? -1 : 1;
    return a.urutan - b.urutan || (a.nama < b.nama ? -1 : 1);
  });
}

function findUser_(username) {
  username = String(username || '').toLowerCase();
  return readAll_(SHEETS.PENGGUNA).filter(function (u) { return String(u.username).toLowerCase() === username; })[0] || null;
}

function userNames_() {
  var o = {};
  readAll_(SHEETS.PENGGUNA).forEach(function (u) { o[String(u.username)] = String(u.nama || u.username); });
  return o;
}

function updateUserRow_(username, patch) {
  var sh = sheet_(SHEETS.PENGGUNA);
  var idx = findRowIndex_(sh, 0, username);
  if (idx < 0) throw new Error('Pengguna tidak ditemukan.');
  var h = HEADERS.Pengguna;
  var row = sh.getRange(idx, 1, 1, h.length).getValues()[0];
  Object.keys(patch).forEach(function (k) { var i = h.indexOf(k); if (i >= 0) row[i] = patch[k]; });
  sh.getRange(idx, 1, 1, h.length).setValues([row]);
}

function settings_() {
  var o = {};
  readAll_(SHEETS.PENGATURAN).forEach(function (r) { o[r.kunci] = r.nilai; });
  PENGATURAN_DEFAULT.forEach(function (r) { if (o[r[0]] == null) o[r[0]] = r[1]; });
  return o;
}

function log_(username, aksi, detail) {
  try {
    sheet_(SHEETS.LOG).appendRow([nowStr_(), username, aksi, String(detail || '').substr(0, 2000)]);
  } catch (e) { /* log tidak boleh menggagalkan aksi */ }
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ============================================================
 *  UTIL
 * ============================================================ */

function isYa_(v) { return v === true || /^(ya|yes|true|1)$/i.test(String(v)); }
function newId_() { return Utilities.getUuid().replace(/-/g, '').substr(0, 16); }
function nowStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

function sortTrxDesc_(a, b) {
  if (a.tanggal !== b.tanggal) return a.tanggal < b.tanggal ? 1 : -1;
  return String(a.dibuat_pada) < String(b.dibuat_pada) ? 1 : -1;
}

function dateStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v || '').substr(0, 10);
}

function dateTimeStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm:ss');
  return String(v || '');
}

function hash_(password, salt) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '::' + password, Utilities.Charset.UTF_8);
  var out = salt;
  for (var round = 0; round < 200; round++) {
    bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytesToHex_(bytes) + out.substr(0, 16));
  }
  return bytesToHex_(bytes);
}

function bytesToHex_(bytes) {
  var s = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] + 256) % 256;
    s += (b < 16 ? '0' : '') + b.toString(16);
  }
  return s;
}
