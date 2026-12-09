# Website Masjid Babussalam

Website **Masjid Babussalam**, Jl. Sidodadi, Sudo, Sidodadi, Kec. Candi, Kabupaten Sidoarjo, Jawa Timur 61271.

- **Tampilan web**: file statis di repo ini, di-hosting gratis di **GitHub Pages**.
- **Database**: satu **Google Sheet** milik takmir.
- **Server (API)**: **Google Apps Script** yang menempel di Google Sheet tersebut.
- **Lampiran bukti**: folder privat **Masjid Babussalam - Bukti Transaksi** di Google Drive takmir.

Tidak perlu Supabase, Vercel, atau server berbayar.

Website terdiri dari dua bagian:

- **Beranda untuk umum** (`index.html`): profil masjid, jadwal sholat otomatis (kriteria Kemenag RI) dan hitung mundur sholat berikutnya, agenda kegiatan, berita & pengumuman, info rekening infaq, dan peta lokasi. **Tidak menampilkan data keuangan apa pun.**
- **Keuangan pengurus** (`keuangan.html`): kas masjid, hanya bisa dibuka setelah login (bisa dibuka untuk umum hanya jika admin menyalakan "akses publik" di Pengaturan).

## Fitur

| Fitur | Keterangan |
|---|---|
| Beranda website | Jadwal sholat, kegiatan, berita & pengumuman, rekening infaq, foto sampul, peta. Diisi dari menu **Konten Website** dan **Pengaturan** |
| Dashboard | Saldo kas, pemasukan, pengeluaran, surplus/defisit bulan terpilih; grafik 12 bulan; sumber pemasukan & penggunaan dana per kategori; peta lokasi |
| Transaksi | Filter tanggal, jenis, kategori, cari; tambah, ubah, hapus; ekspor Excel |
| Lampiran bukti | Sampai 5 foto/PDF per transaksi. Foto dikecilkan otomatis, PDF maks 5 MB. Tersimpan privat di Google Drive, ditampilkan lewat website |
| Laporan bulanan | Format MASUK vs KELUAR seperti lembar laporan takmir, kop hitam, tanda tangan Bendahara & Ketua Takmir; cetak/PDF dan Excel |
| Buku Kas Umum | Saldo berjalan per transaksi untuk rentang tanggal bebas |
| Rekap tahunan | Per bulan dan per kategori |
| Profil & Lokasi | Alamat, peta Google Maps, tombol petunjuk arah |
| Pengguna | Admin, Bendahara, Jamaah |
| Konten Website | Admin & bendahara menulis berita, pengumuman, dan kegiatan (dengan 1 foto), bisa disimpan sebagai draf |
| Pengaturan | Slogan, deskripsi, rekening infaq, foto sampul beranda, nama masjid, alamat kop, alamat lengkap, koordinat peta, kontak, nama ketua & bendahara, saldo awal, akses publik, kategori |
| Riwayat | Catatan siapa menambah/mengubah/menghapus apa, termasuk nilai sebelum dan sesudah |

### Hak akses

| Peran | Lihat | Tambah transaksi | Ubah transaksi | Hapus | Kelola kategori, pengguna, pengaturan |
|---|---|---|---|---|---|
| Admin | Ya | Ya | Semua | Ya | Ya |
| Bendahara | Ya | Ya | Hanya yang dia input | Tidak | Tidak |
| Jamaah | Ya | Tidak | Tidak | Tidak | Tidak |
| Tanpa login | Hanya beranda; data kas hanya jika "akses publik" dinyalakan | Tidak | Tidak | Tidak | Tidak |

---

## Cara pasang (sekitar 15 menit)

### Langkah 1 — Buat Google Sheet dan Apps Script

1. Buka <https://sheets.new> dengan akun Google takmir. Beri nama **Keuangan Masjid Babussalam - Database**.
2. Menu **Ekstensi → Apps Script**. Beri nama proyek **Keuangan Masjid Babussalam API**.
3. Hapus isi `Code.gs`, lalu tempel seluruh isi file [`apps-script/Code.gs`](apps-script/Code.gs). Klik **Simpan**.
4. Di bagian atas pilih fungsi **`setup`** lalu klik **Jalankan**.
5. Izinkan akses: **Tinjau izin → pilih akun → Lanjutan → Buka … (tidak aman) → Izinkan**.
   Peringatan "tidak aman" muncul karena skrip ini buatan sendiri. Ini normal.
6. Di Google Sheet sekarang ada tab **Transaksi, Kategori, Pengguna, Pengaturan, Log**, dan di Google Drive ada folder **Masjid Babussalam - Bukti Transaksi**.

### Langkah 2 — Deploy sebagai Web App

1. Di Apps Script klik **Terapkan → Deployment baru**.
2. Ikon roda gigi → **Aplikasi web**.
3. Isi: Deskripsi `v1`, **Jalankan sebagai: Saya**, **Yang memiliki akses: Siapa saja**.
4. Klik **Terapkan**, lalu salin **URL aplikasi web** (berakhiran `/exec`).

> Tes cepat: buka URL itu di browser. Harus tampil `{"ok":true,"pesan":"API Keuangan Masjid Babussalam aktif. Gunakan POST."}`.

### Langkah 3 — Hubungkan website

Edit [`assets/config.js`](assets/config.js), ganti `PASTE_URL_APPS_SCRIPT_DI_SINI` dengan URL dari Langkah 2, lalu commit.

### Langkah 4 — Aktifkan GitHub Pages

1. Repo harus **public** (data keuangan tidak ada di repo, hanya di Google Sheet; password tersimpan sebagai hash).
2. **Settings → Pages**: Source **Deploy from a branch**, Branch **main**, folder **/ (root)** → **Save**.
3. Tunggu 1–2 menit. Beranda: `https://plcdroid45.github.io/masjid-babussalam/`, keuangan: `https://plcdroid45.github.io/masjid-babussalam/keuangan.html`

### Langkah 5 — Mulai pakai

1. Buka website, klik **Masuk pengurus**, login **`admin` / `admin123`**, lalu segera ganti password di **Akun Saya**.
2. **Pengaturan**: isi nama Ketua Takmir dan Bendahara, **saldo awal** kas beserta tanggalnya. Alamat dan titik peta sudah terisi dari Google Maps.
3. **Kategori**: sesuaikan daftar pemasukan/pengeluaran.
4. **Pengguna**: buat akun bendahara, dan akun jamaah bila perlu.
5. **Pengaturan → Landing page**: isi slogan, deskripsi, rekening infaq, dan unggah foto sampul masjid.
6. **Konten Website**: tambahkan jadwal kegiatan rutin, berita, dan pengumuman untuk beranda.

---

## Mengubah kode Apps Script nanti

URL harus tetap sama: **Terapkan → Kelola deployment → ikon pensil → Versi: Versi baru → Terapkan**.
(Jangan "Deployment baru", karena URL-nya akan berubah.)

Setelah mengubah CSS/JS di repo, naikkan angka `?v=` di `index.html` / `keuangan.html` agar browser jamaah memuat versi terbaru.

## Catatan

- Data bisa juga dilihat langsung di Google Sheet. Kolom `tanggal` berformat `yyyy-mm-dd`, `jenis` berisi `masuk` atau `keluar`. Kolom `lampiran` diisi otomatis oleh website, jangan diubah manual.
- Cadangan: **File → Histori versi** di Google Sheet, atau **File → Download → Excel** tiap bulan.
- Sesi login berlaku 6 jam sejak aktivitas terakhir.

## Uji di komputer sendiri (opsional, butuh Node.js)

```bash
npm test      # uji logika Apps Script dengan Google Sheet tiruan
npm run dev   # buka http://localhost:8080 (data tiruan, hilang saat server dimatikan)
```

## Struktur

```
index.html            beranda untuk umum (landing page)
assets/landing.*      gaya & logika beranda (jadwal sholat, konten)
keuangan.html         aplikasi keuangan (login)
assets/app.js         logika aplikasi keuangan
assets/style.css      gaya (sama dengan website Masjid Muttahidin)
assets/config.js      URL Apps Script  <- diisi saat pemasangan
assets/vendor/        Chart.js dan SheetJS (Excel)
apps-script/Code.gs   kode server untuk Google Apps Script
test/                 uji otomatis + server lokal tiruan
```
