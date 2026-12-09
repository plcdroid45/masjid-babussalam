const assert = require('assert');
const { createContext, call } = require('./mock-gas');
const ctx = createContext();
console.log(ctx.setup());
const ok = r => { if (!r.ok) throw new Error(r.error); return r.data; };
const fail = (r, re) => { assert.strictEqual(r.ok, false, 'harusnya gagal: ' + JSON.stringify(r).slice(0, 200)); assert.match(r.error, re); };

let info = ok(call(ctx, { action: 'info' }));
assert.strictEqual(info.pengaturan.nama_masjid, 'Masjid Babussalam');
assert.strictEqual(info.akses_publik, true);
assert.ok(info.kategori.some(k => k.nama === 'Kotak Amal Jumat'));
fail(call(ctx, { action: 'login', username: 'admin', password: 'salah' }), /salah/);
const admin = ok(call(ctx, { action: 'login', username: 'Admin', password: 'admin123' })).token;

// pengaturan: saldo awal
ok(call(ctx, { action: 'simpanPengaturan', token: admin, data: { saldo_awal: 1000000, tanggal_saldo_awal: '2026-10-31', nama_ketua: 'Pak Ketua', nama_bendahara: 'Pak Bendahara' } }));
info = ok(call(ctx, { action: 'info' }));
assert.strictEqual(info.pengaturan.saldo_awal, 1000000);
assert.strictEqual(info.pengaturan.nama_ketua, 'Pak Ketua');
assert.strictEqual(info.pengaturan.koordinat, '-7.4568037,112.6795756');

// pengguna
ok(call(ctx, { action: 'simpanPengguna', token: admin, data: { baru: true, username: 'bendahara', nama: 'Bu Bendahara', peran: 'bendahara', password: 'rahasia1' } }));
ok(call(ctx, { action: 'simpanPengguna', token: admin, data: { baru: true, username: 'jamaah1', nama: 'Jamaah', peran: 'jamaah', password: 'rahasia1' } }));
fail(call(ctx, { action: 'simpanPengguna', token: admin, data: { baru: true, username: 'jamaah1', nama: 'x', peran: 'jamaah', password: 'rahasia1' } }), /sudah dipakai/);
fail(call(ctx, { action: 'simpanPengguna', token: admin, data: { username: 'admin', nama: 'A', peran: 'jamaah' } }), /akun sendiri/);
const b = ok(call(ctx, { action: 'login', username: 'bendahara', password: 'rahasia1' })).token;
const j = ok(call(ctx, { action: 'login', username: 'jamaah1', password: 'rahasia1' })).token;

const add = (tok, d) => call(ctx, { action: 'simpanTransaksi', token: tok, data: d });
const png = Buffer.from('89504e470d0a1a0a', 'hex').toString('base64');
ok(add(admin, { tanggal: '2026-11-07', jenis: 'masuk', kategori: 'Kotak Amal Jumat', uraian: 'Jumat I', jumlah: 500000 }));
ok(add(admin, { tanggal: '2026-12-02', jenis: 'keluar', kategori: 'Honor Marbot', uraian: 'Honor marbot Des', jumlah: 200000 }));
ok(add(admin, { tanggal: '2026-12-05', jenis: 'masuk', kategori: 'Kotak Amal Jumat', uraian: 'Jumat I', jumlah: 300000 }));
const bt = ok(add(b, { tanggal: '2026-12-06', jenis: 'keluar', kategori: 'Listrik, Air & Internet', uraian: 'Token listrik', jumlah: 150000,
  fileBaru: [{ mime: 'image/png', data: png, nama: 'nota.png' }, { mime: 'application/pdf', data: png, nama: 'kuitansi.pdf' }] }));
fail(add(b, { tanggal: '2026-10-30', jenis: 'masuk', uraian: 'x', jumlah: 1 }), /setelah tanggal saldo awal/);
fail(add(j, { tanggal: '2026-12-04', jenis: 'masuk', uraian: 'x', jumlah: 1 }), /hanya bisa melihat/);
fail(add(null, { tanggal: '2026-12-04', jenis: 'masuk', uraian: 'x', jumlah: 1 }), /login/);
fail(add(b, { tanggal: '2026-12-04', jenis: 'masuk', uraian: 'x', jumlah: 0 }), /lebih dari 0/);
fail(add(b, { tanggal: '2026-12-04', jenis: 'masuk', uraian: 'x', jumlah: 5, fileBaru: [{ mime: 'text/html', data: png }] }), /foto/);
fail(call(ctx, { action: 'hapusTransaksi', token: b, id: bt.id }), /admin/);

// data publik
let d = ok(call(ctx, { action: 'transaksi' }));
assert.strictEqual(d.saldo_awal, 1000000);
assert.strictEqual(d.transaksi.length, 4);
assert.strictEqual(d.transaksi[0].id, bt.id); // terbaru di atas
assert.strictEqual(d.transaksi[0].nama_pembuat, 'Bu Bendahara');
assert.strictEqual(d.transaksi[0].lampiran.length, 2);
const f0 = d.transaksi[0].lampiran[0];
const lamp = ok(call(ctx, { action: 'lampiran', id: bt.id, fileId: f0.id }));
assert.strictEqual(lamp.mime, 'image/png'); assert.strictEqual(lamp.nama, 'nota.png'); assert.strictEqual(lamp.data, png);
fail(call(ctx, { action: 'lampiran', id: bt.id, fileId: 'F999' }), /tidak ditemukan/);

// bendahara ubah miliknya: hapus 1 lampiran, tambah 1
ok(add(b, { id: bt.id, tanggal: '2026-12-06', jenis: 'keluar', kategori: 'Listrik, Air & Internet', uraian: 'Token listrik (revisi)', jumlah: 175000,
  hapusLampiran: [f0.id], fileBaru: [{ mime: 'image/jpeg', data: png, nama: 'baru.jpg' }] }));
assert.strictEqual(ctx.__files[f0.id].trashed, true);
d = ok(call(ctx, { action: 'transaksi', token: b }));
const rev = d.transaksi.find(t => t.id === bt.id);
assert.strictEqual(rev.jumlah, 175000); assert.deepStrictEqual(rev.lampiran.map(a => a.nama), ['kuitansi.pdf', 'baru.jpg']);
assert.strictEqual(rev.nama_pengubah, 'Bu Bendahara');
const milikAdmin = d.transaksi.find(t => t.dibuat_oleh === 'admin');
fail(add(b, { id: milikAdmin.id, tanggal: '2026-12-04', jenis: 'masuk', uraian: 'x', jumlah: 1 }), /input sendiri/);

// saldo awal tidak boleh dipindah setelah transaksi pertama
fail(call(ctx, { action: 'simpanPengaturan', token: admin, data: { tanggal_saldo_awal: '2026-11-30' } }), /sebelum transaksi pertama/);

// kategori
const kat = ok(call(ctx, { action: 'simpanKategori', token: admin, data: [{ jenis: 'masuk', nama: 'Infaq', urutan: 1 }, { jenis: 'keluar', nama: 'Listrik', urutan: 1, aktif: false }] }));
assert.strictEqual(kat.length, 2); assert.strictEqual(kat[1].aktif, false);
fail(call(ctx, { action: 'simpanKategori', token: admin, data: [{ jenis: 'masuk', nama: 'A' }, { jenis: 'masuk', nama: 'a' }] }), /ganda/);
fail(call(ctx, { action: 'simpanKategori', token: b, data: [] }), /admin/);

// akses publik off
ok(call(ctx, { action: 'simpanPengaturan', token: admin, data: { akses_publik: 'TIDAK' } }));
fail(call(ctx, { action: 'transaksi' }), /login/);
ok(call(ctx, { action: 'transaksi', token: j }));
info = ok(call(ctx, { action: 'info' }));
assert.strictEqual(info.akses_publik, false); assert.strictEqual(info.pengaturan.saldo_awal, 1000000);

// hapus (lampiran ikut dibuang), log, ganti password, nonaktif
ok(call(ctx, { action: 'hapusTransaksi', token: admin, id: bt.id }));
assert.ok(rev.lampiran.every(a => ctx.__files[a.id].trashed));
const log = ok(call(ctx, { action: 'log', token: admin }));
assert.ok(log.some(r => r.aksi === 'hapus_transaksi' && JSON.parse(r.detail).lama.uraian === 'Token listrik (revisi)'));
fail(call(ctx, { action: 'log', token: b }), /admin/);
ok(call(ctx, { action: 'gantiPassword', token: b, lama: 'rahasia1', baru: 'barubaru' }));
ok(call(ctx, { action: 'login', username: 'bendahara', password: 'barubaru' }));
ok(call(ctx, { action: 'simpanPengguna', token: admin, data: { username: 'jamaah1', nama: 'Jamaah', peran: 'jamaah', aktif: false } }));
fail(call(ctx, { action: 'login', username: 'jamaah1', password: 'rahasia1' }), /salah/);
fail(call(ctx, { action: 'transaksi', token: j }), /login/); // sesi lama ikut mati
const users = ok(call(ctx, { action: 'pengguna', token: admin }));
assert.ok(users.every(u => !('hash' in u) && !('salt' in u)));
ok(call(ctx, { action: 'hapusPengguna', token: admin, username: 'jamaah1' }));
ok(call(ctx, { action: 'logout', token: admin }));
fail(call(ctx, { action: 'pengguna', token: admin }), /Sesi berakhir/);

console.log('Semua uji lulus.');
