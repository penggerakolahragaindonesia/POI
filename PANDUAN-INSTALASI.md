# Penggerak Olahraga Indonesia v5 — Panduan Instalasi & Operasional

Versi 5.4.3. Versi 5 mengubah aplikasi menjadi **frontend statis di GitHub Pages** + **Google Apps Script sebagai REST API JSON**. Basis data bisa **Google Sheets** (bawaan) atau **Supabase/PostgreSQL** (opsional, bisa bolak-balik). Semua rahasia tersimpan di **Script Properties**.

> Panduan interaktif (tombol salin nama & isi tiap berkas, centang kemajuan) tersedia sebagai halaman terpisah. Dokumen ini adalah versi lengkapnya.

---

## 1. Isi paket

```
penggerak-olahraga-v5/
├── backend/                 ← tempel ke Google Apps Script (11 berkas)
│   ├── appsscript.json      pengaturan proyek & izin
│   ├── Kode.gs              inti: skema, login, data publik, pendaftaran, admin
│   ├── Rest.gs              doGet / doPost (REST API) + daftar izin fungsi
│   ├── Turbo.gs             cache per tabel, antrean email latar, pemanasan
│   ├── Skala.gs             banyak event bersamaan: data per event, cache terkompresi, admin per event
│   ├── Rahasia.gs           alamat & kunci di Script Properties (tersamar)
│   ├── Supabase.gs          penghubung Supabase, snapshot publik, salin/cek
│   ├── Migrasi.gs           impor dari app lama (pindai, idempoten, delta)
│   ├── Cabor.gs             20 cabor, skor, rekor, e-sertifikat, cek QR
│   ├── Tagihan.gs           tagihan, pembayaran, kwitansi, pengingat
│   └── Fitur52.gs           v5.2: ekspor Excel, template sertifikat, logo, acara, Lynk.id, penyimpanan, pengajuan perubahan biodata
├── frontend/                ← kirim ke GitHub Pages
│   ├── index.html
│   ├── .nojekyll
│   ├── css/style.css
│   ├── js/config.js         ← SATU-SATUNYA berkas yang perlu diedit
│   ├── js/app.js            aplikasi (SPA)
│   ├── js/logo.js
│   └── img/
├── supabase/
│   └── SETUP_SUPABASE.sql   jalankan di Supabase → SQL Editor (aman diulang)
├── PANDUAN-INSTALASI.md     dokumen ini
├── PANDUAN-UPDATE-v5.2.md   cara memperbarui dari 5.1 ke 5.2 + panduan Lynk.id
└── README.md
```

## 2. Cara kerja singkat

```
              BACA publik (±100–300 ms, opsional)
 Browser ───────────────────────────────────────► Supabase (tabel BootCache, RLS: SELECT saja)
 (GitHub Pages)                                          ▲ kunci secret (Script Properties)
   │  fetch POST text/plain  (tanpa preflight CORS)       │
   └────────────► Apps Script /exec (Rest.gs) ───────────┴──► Google Sheets / Drive / Gmail
                  token sesi di body, bukan di URL
```

- **Tampilan instan**: data publik disimpan di browser (localStorage). Kunjungan ulang langsung tampil, lalu disegarkan di latar.
- **Pindah menu tanpa jeda**: semua halaman dirender dari data di memori, tidak menunggu server.
- **Simpan tanpa menunggu**: perubahan langsung tampil (optimistis), dikirim berurutan di latar; email dikirim setelahnya.
- **Muat ulang hemat**: panel admin hanya mengambil tabel yang berubah (delta per versi tabel).
- **Banyak event bersamaan**: halaman publik hanya memuat data inti; data satu event (atlet, entri, skor, bagan) diunduh saat event itu dibuka, dan hanya diunduh ulang bila event itu berubah. Panel admin memuat per event (pilihan di bilah atas).

---

## 3. Backend (Google Apps Script)

1. Buka <https://script.google.com/home/projects/create> dengan **akun Google pemilik aplikasi**. Beri nama `Penggerak Olahraga Indonesia Backend`.
   - Sudah memakai v4? **Buat proyek baru**, jangan menimpa yang lama (lihat bagian 6).
2. ⚙ **Setelan proyek** → centang **Tampilkan file manifes "appsscript.json"**.
3. Tempel 11 berkas dari folder `backend/`:
   - `appsscript.json` dan `Kode.gs` sudah ada → cukup ganti isinya (bila bernama `Code.gs`, ganti nama menjadi `Kode`).
   - Berkas lain: **+ → Skrip** → ketik nama (tanpa `.gs`) → tempel isi → **Ctrl+S**.
4. Pilih fungsi **`setupAppEnvironment`** → **▷ Jalankan** → izinkan akses (Lanjutan → Buka … (tidak aman) → Izinkan). Tunggu log `✅ Setup selesai.`
5. **Catat kata sandi darurat** yang tampil sekali di log (`🔐 AKSES DARURAT`). Hilang? Jalankan `resetAksesDarurat`.
6. **Deploy → Deployment baru → Aplikasi web** · Jalankan sebagai **Saya** · Akses **Siapa saja** → salin URL `/exec`.
7. Uji: buka `URL_EXEC?action=ping` → harus tampil `{"success":true,"data":{"app":"Penggerak Olahraga Indonesia","versi":"5.4.3",…`

`setupAppEnvironment` aman dijalankan ulang: tidak menimpa rahasia, spreadsheet, atau data yang sudah ada.

### Trigger yang dipasang otomatis

| Fungsi | Jadwal | Gunanya |
|---|---|---|
| `prosesAntrean` | tiap 5 menit | kirim email antrean + segarkan snapshot Supabase |
| `pemanasan` | tiap 10 menit | isi ulang cache boot & tabel admin |
| `backupHarian` | 02.00 | salinan spreadsheet / berkas JSON (mode Supabase), simpan 10 terakhir |
| `pengingatTagihan` | 07.00 | email pengingat H-3 & H-0 |
| `saatSheetDiedit` | saat spreadsheet diedit manual | naikkan versi tabel → cache segar |

## 4. Frontend (GitHub Pages)

1. Edit `frontend/js/config.js` — hanya nilai **publik**:
   ```js
   window.APP_CONFIG = {
     GAS_URL: 'https://script.google.com/macros/s/ID_DEPLOYMENT/exec',
     SUPABASE_URL: '',        // opsional, lihat bagian 7
     SUPABASE_ANON_KEY: ''    // opsional: kunci PUBLISHABLE, bukan secret
   };
   ```
2. Buat repository **Public** di <https://github.com/new> tanpa README.
3. Di folder `frontend` (PowerShell/Terminal), jalankan satu per satu:
   ```bash
   git init
   git add .
   git commit -m "Penggerak Olahraga Indonesia v5.2.0"
   git branch -M main
   git remote add origin https://github.com/USERNAME/NAMA-REPO.git
   git push -u origin main
   ```
   Bila diminta password: pakai **Personal Access Token** (<https://github.com/settings/tokens>, centang `repo`). Saat ditempel memang tidak terlihat; tekan Enter.
4. Repository → **Settings → Pages** → Source **Deploy from a branch** → **main / (root)** → **Save**. Tunggu 1–2 menit sampai *Your site is live at …*; centang **Enforce HTTPS**.
5. Perbarui situs kapan saja: `git add .` → `git commit -m "…"` → `git push`.

> Jangan unggah lewat tombol **Upload files** di web GitHub — folder `css/` & `js/` akan rata dan tampilan rusak.

## 5. Masuk pertama & setelan awal

1. Buka situs → ikon 🛡 **Portal panitia** → email pemilik proyek (otomatis Super Admin) → kode 6 digit dari email. Cadangan: **Akses darurat meja** (`darurat` + sandi dari log).
2. **Sistem & Database → Alamat & kunci → Alamat situs (GitHub Pages)** → tempel URL situs → Simpan. (Dipakai QR sertifikat/kwitansi/ID card.)
3. **Pengaturan → Akses darurat meja** → ganti sandi (≥12 karakter, huruf + angka).
4. **Admin & Akses** → tambah panitia: Super Admin · Verifikator Berkas · Operator Skor (FOP) · Admin Keuangan. Admin Keuangan yang memakai akun Google lain dan ingin membuka **Link Bukti Transfer** dari Excel keuangan perlu diberi akses **Pelihat** ke folder Drive `Bukti_Pembayaran` (jangan dijadikan publik).
5. **Pengaturan**: nama situs, kontak, info rekening, email notifikasi. **Event, Cabor & Nomor**: buat event + generator nomor.
6. **Portofolio & Profil** (opsional, Super Admin): isi profil, event yang pernah diselenggarakan, dan riwayat nilai kurasi. Hasilnya tampil di menu **Lainnya → Portofolio** pada situs publik.
7. **Akun peserta setelah pendaftaran ditutup**: di **Pengaturan** pilih *Otomatis* (disarankan), *Selalu normal*, atau *Selalu terbatas*. Dalam mode terbatas peserta tetap bisa masuk untuk mengunduh berkas/ID card dan mengajukan perubahan data, tetapi tidak bisa menambah atlet atau mendaftar nomor baru.
8. **Memeriksa akun yang sudah mendaftar** (Super Admin): **Akun Peserta** → filter *Sudah mendaftar* → **Atlet & berkas** untuk melihat semua atlet beserta pas foto, dokumen, dan bukti transfer akun itu. Setiap pembukaan tercatat di **Log**.
9. **Template sertifikat** (Super Admin): **Template Sertifikat** → pilih kejuaraan → unggah gambar desain A4 (JPG/PNG). Nama, predikat, nomor, instansi, QR, dan nomor sertifikat **ditata & disimpan otomatis** di area kosong desain; cek lewat pilihan contoh *Asli: …* lalu **Uji PDF**. Detail dan kasus yang butuh penyesuaian manual: **PANDUAN-UPDATE-v5.2.md** bagian O.
10. **Layar Tayang untuk TV/proyektor** (Super Admin & Operator Skor): **Skor Lapangan (FOP)** → **Tayangkan ke layar** → pilih event dan pilihan tayangan (semua partai Live, satu nomor, atau satu arena) → **Buka layar tayang** → seret jendela ke layar TV → tekan **F** untuk layar penuh. Layar hanya menampilkan skor dan hasil publik, tanpa menu admin. Tautannya juga bisa dibuka di komputer lain tanpa login. Rincian: `PANDUAN-UPDATE-v5.2.md` bagian P.
11. **Impor Hasil Resmi** (Super Admin & Operator Skor): **Impor Hasil Resmi** → pilih event → unggah berkas hasil (CSV/JSON; untuk Kejuaraan Shorinji Kempo Pelajar se-Jabodetabek 2026 sudah disiapkan `hasil-jbd26-simperkemi.csv`) → **Pindai** → periksa nama yang ditandai → **Terapkan ke event**. Podium, peringkat, nilai, dan klasemen medali terisi sekaligus (rincian di `PANDUAN-UPDATE-v5.2.md` bagian Q).
12. **Kelola Sertifikat** (Super Admin & Operator Skor): **E-Sertifikat** → gulir ke daftar **Sertifikat terbit**. Ikon pensil mengubah isi sertifikat (ejaan nama/sekolah, peringkat, nomor lomba, tanggal, nomor, atau ganti berkas) tanpa mengubah data atlet; ikon tempat sampah menghapus satu; centang beberapa baris lalu **Hapus terpilih**; **Hapus semua…** (khusus Super Admin, harus mengetik HAPUS). Sertifikat yang direvisi diberi lencana **Rev. N** dan tampil sebagai *Revisi ke-N* di halaman verifikasi QR (rincian di `PANDUAN-UPDATE-v5.2.md` bagian R).
13. **Sertifikat petugas** (Super Admin & Operator Skor): **E-Sertifikat** → kartu **Sertifikat panitia, wasit, juri & tim medis** → pilih event → **Terbitkan dari ID Card** (memakai ID Card aktif berkategori Panitia/Wasit/Juri/Medis) atau **Tempel daftar nama…** (daftar dari Excel: Nama · Peran · Instansi). Nomor `SRT-…` dan QR dibuat otomatis, tidak ada dobel bila diulang, maks. 500 nama sekali terbit. Ubah/hapus lewat daftar **Sertifikat terbit** (saring *Semua petugas*, *Panitia*, *Wasit*, *Juri*, *Tim Medis*); **Unduh PDF terpilih** menggabungkan banyak sertifikat dalam satu PDF siap cetak. Desain sendiri: **Template Sertifikat** → *Dipakai untuk* → **Semua petugas** atau per peran. Tidak mengirim email (rincian di `PANDUAN-UPDATE-v5.2.md` bagian S).
14. **Rekap & daftar juara** (Super Admin, Operator Skor & Verifikator Berkas): **Rekap & Daftar Juara** → pilih event. Tab **Daftar juara** menampilkan juara tiap nomor, **Rekap medali** menampilkan klasemen sekolah/dojo/atlet/cabor, dan **Temuan kroscek** menandai hal yang perlu diperiksa (juara tanpa pendaftaran, podium bolong, skor tidak sama dengan podium, klasemen usang). Tandai nomor yang sudah dicek dengan **Tandai**; tanda otomatis berubah menjadi *Podium berubah* bila podium diganti sesudahnya. Bisa dicetak atau diunduh sebagai Excel.
15. **Cek peserta** (Super Admin, Operator Skor & Verifikator Berkas): **Cek Peserta** (di bawah *Data Master*) → pilih event. Lima kartu menampilkan **total atlet terdaftar** (disetujui/menunggu), putra/putri, entri nomor, kontingen/sekolah/dojo/official, dan kelengkapan data. Tab **Daftar peserta** memuat **nama peserta** yang bisa dicari (nama, NIK, NISN, sekolah, dojo) dan disaring (status, jenis kelamin, kondisi data, nomor, cabor); tab **Rekap** menghitung peserta per sekolah, dojo, kontingen, nomor, cabor, wilayah, tingkat, atau jenis kelamin. Tombol **Lihat / ubah** membuka data atlet untuk **diperbaiki** (nama, NIK, NISN, tanggal lahir, sekolah, dojo, kontak, dsb.): klik **Periksa perubahan** untuk melihat *Sebelum → Sesudah* dan dampaknya (syarat nomor, aturan tim, ID card, sertifikat, medali), lalu **Simpan perubahan**. Perubahan tercatat di **Log Aktivitas** (isian pribadi hanya dicatat nama isiannya). Bisa dicetak atau diunduh sebagai Excel tanpa NIK/HP (rincian di `PANDUAN-UPDATE-v5.2.md` bagian U).
16. **Hasil resmi lengkap & e-sertifikat semua nama** (Super Admin & Operator Skor, v5.4.1): di **Impor Hasil Resmi** biarkan kotak **Masukkan semua nama ke hasil resmi** menyala → **Pindai** → **Terapkan**. Semua nama di berkas — juara 1–3, juara 3 tanpa medali, peringkat 4 dst., termasuk tiap anggota tim/pasangan — menjadi hasil di web (atlet yang belum ada dibuat otomatis; data boleh belum lengkap) dan **klasemen medali tetap hanya medali resmi**. Lalu **E-Sertifikat** → pilih event → *Prestasi saja* → pastikan **Termasuk peringkat 4 dst.** menyala → **Terbitkan**: satu sertifikat per nama sesuai peringkatnya. Mengimpor ulang berkas yang sama aman (hasil diganti, tidak ada data ganda). Rinciannya di `PANDUAN-UPDATE-v5.2.md` bagian V.
17. **Link bukti transfer di rekap keabsahan** (Super Admin & Admin Keuangan, v5.4.2): **Laporan & Ekspor** → pilih event → **Rekap keabsahan pelajar → Excel**. Tiap baris atlet kini memuat **ID Tagihan**, **Status Bukti**, **Tgl Bukti**, dan **Link Bukti Transfer** (tautan Google Drive; satu pengajuan = satu bukti, jadi atlet dalam pengajuan yang sama memakai tautan yang sama). Tautan hanya terbuka untuk akun Google yang punya akses ke folder Drive `Bukti_Pembayaran`; **Verifikator Berkas** tidak menerima kolom ini. Judul kolom sudah berfilter untuk mencari nama atlet (rincian di `PANDUAN-UPDATE-v5.2.md` bagian W).
18. **Unduh ZIP sertifikat** (Super Admin & Operator Skor, v5.4.3): **E-Sertifikat** → **Sertifikat terbit** → saring event/jenis → centang (atau **Pilih semua hasil**) → **Unduh ZIP terpilih**. ZIP berisi **satu PDF per sertifikat** dengan nama **`Nama Penerima - Nomor Lomba.pdf`** (petugas: `Nama - Peran`; nama kembar diberi `(2)`, `(3)`). Lebih dari 60 sertifikat dipecah menjadi `…_bagian-1-dari-N.zip` (izinkan unduhan berganda di browser). Atlet yang punya dua sertifikat atau lebih mendapat tombol **Unduh semua (ZIP)** di halaman publik **Sertifikat**. Dibuat di browser; tidak ada langkah SQL. Rincian di `PANDUAN-UPDATE-v5.2.md` bagian X.
19. Uji satu alur: akun peserta uji → atlet → pendaftaran → verifikasi berkas → bayar → verifikasi keuangan → pindai QR kwitansi (**ASLI & TERDAFTAR**).

---

## 6. Migrasi dari versi lama (v4) — tanpa menyentuh app lama

Panel **Sistem & Database → Migrasi dari app lama**:

1. Tempel URL spreadsheet lama (`DB_Penggerak_Olahraga_Indonesia`). Sumber **hanya dibaca**.
2. **Pindai (dry-run)** → tabel *Di app lama / Ditambah / Diperbarui / Dilewati* + peringatan. Tidak ada yang ditulis.
3. **Jalankan impor**. Pilihan:
   - *Hapus data contoh di app baru sebelum impor* (bawaan: aktif).
   - *Timpa data yang sudah ada* (bawaan: mati). Aktifkan hanya untuk sinkron terakhir bila app baru belum dipakai.
4. Salin **`QR_SECRET`**: proyek lama → ⚙ Setelan proyek → Properti skrip → salin nilai → proyek baru → Edit properti skrip → ganti `QR_SECRET` → Simpan. Tanpa ini QR yang sudah tercetak dianggap tidak cocok.
5. **Sinkron akhir** tepat sebelum pindah: Jalankan impor sekali lagi (delta: data baru masuk, tidak ada yang dobel; pengajuan/tagihan/pembayaran yang masih *menunggu* ikut diperbarui).
6. Umumkan alamat baru. Bila sudah ada QR tercetak dari app lama, **biarkan deployment lama tetap aktif** agar QR itu tetap bisa dicek.

Yang perlu diketahui:
- Aturan: baca berdasarkan **nama kolom**, kunci alami = kolom pertama (Admin = email huruf kecil; Log = gabungan waktu+email+aksi+detail, diurutkan ulang menurut waktu).
- **Pengaturan** lama dipakai bila nilai di app baru masih kosong/nilai bawaan.
- **Sesi login tidak ikut pindah**: admin & peserta cukup masuk ulang (kata sandi akun peserta tetap sama).
- Foto, dokumen, dan bukti transfer cukup ID Drive-nya: gunakan **akun Google yang sama**.
- Data sangat besar (> ±20 ribu baris per sheet): impor per kelompok tabel lewat pilihan *Pilih data*.

---

## 7. Supabase (opsional) — Pola Hybrid

**Mengapa**: data publik dibaca browser langsung dari Supabase (±100–300 ms) tanpa memakai kuota eksekusi Apps Script; Apps Script tetap menangani tulis, berkas Drive, email, dan PDF.

### Langkah
1. <https://supabase.com/dashboard> → **New project** → region **Southeast Asia (Singapore)**.
2. **SQL Editor → New query** → tempel seluruh `supabase/SETUP_SUPABASE.sql` → **Run** (*Success. No rows returned*; notice *policy … does not exist, skipping* normal). Cek: `select public.gas_info();`
3. **Project Settings → Data API**: Project URL. **Project Settings → API Keys**: *Publishable key* (`sb_publishable_…`) dan *Secret key* (`sb_secret_…`). Kunci lama `anon`/`service_role` (`eyJ…`) juga diterima.
4. Panel **Sistem & Database → Alamat & kunci**: isi URL, kunci publishable, kunci secret → **Uji koneksi** (hijau: *Supabase terhubung*). Panel menolak bila kunci tertukar.
5. **Salin ke Supabase** (ulang bila "sebagian") → **Cek konsistensi** (semua *sama*) → **Aktifkan Supabase** (salin ulang + cek di dalam kunci, baru pindah).
6. Opsional: isi `SUPABASE_URL` & `SUPABASE_ANON_KEY` (publishable) di `js/config.js` lalu push, agar pengunjung baru membaca Supabase sejak awal.

**Kembali ke Sheets**: tombol **Kembali ke Google Sheets** (data terbaru disalin ke spreadsheet dulu; browser otomatis berhenti membaca Supabase).

Alternatif dari editor Apps Script: `ujiKoneksiSupabase`, `migrasiSheetsKeSupabase` (Run lagi untuk melanjutkan), `cekKonsistensiSupabase`, `aktifkanSupabase`, `kembaliKeSheets`.

### Isi `SETUP_SUPABASE.sql`
- 34 tabel bernama **sama persis** dengan sheet; kolom identik (uang = `numeric`, lainnya `text`); kolom teknis `_urut` menjaga urutan baris.
- **RLS** di semua tabel. `anon`/`authenticated` hanya **SELECT** data publik (event non-draft, nomor, hasil, skor, rekor, berita terbit, sponsor aktif, pengaturan publik, snapshot `BootCache`). Akun, atlet (NIK), tagihan, pembayaran, log: **tidak bisa dibaca** browser.
- Fungsi `gas_read_many`, `gas_upsert`, `gas_append`, `gas_rewrite`, `gas_delete`, `gas_tail`, `gas_snapshot`, `gas_info` — hanya `service_role`.
- Idempoten: `create … if not exists`, `add column if not exists`, `create or replace`. Jalankan ulang setiap pembaruan versi.
- ID tetap dibuat Apps Script di dalam `LockService`, jadi tidak perlu sequence ID terpisah.

---

## 8. Rahasia & konfigurasi (Script Properties)

Lokasi: Apps Script → ⚙ **Setelan proyek** → **Properti skrip**. Tidak ada rahasia di kode, spreadsheet, frontend, atau log.

| Kunci | Kelas | Diisi oleh | Keterangan |
|---|---|---|---|
| `SESSION_SECRET` | A rahasia | otomatis (setup) | tanda tangan token login; rotasi: `rotasiSecretSesi` (semua keluar) |
| `QR_SECRET` | A rahasia | otomatis | tanda tangan QR; **salin dari app lama** saat migrasi |
| `EMERGENCY_USER` / `EMERGENCY_PASS_HASH` / `EMERGENCY_SALT` | A rahasia | otomatis | akses darurat (hash + salt, sandi tidak pernah disimpan); ganti dari panel |
| `SUPABASE_SERVICE_KEY` | A rahasia | panel Sistem | kunci secret Supabase; hanya dipakai server |
| `SPREADSHEET_ID`, `FOLDER_*` | B identitas | otomatis | lokasi database & folder Drive |
| `FRONTEND_URL` | B identitas | panel Sistem | alamat GitHub Pages untuk QR |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | B identitas (publik) | panel Sistem | dikirim ke browser hanya saat mode Supabase aktif |
| `DB_BACKEND` | D operasional | otomatis / panel | `sheets` atau `supabase` |
| `VER_PUB`, `TV_<Tabel>`, `SNAP_VER`, `REV_<email>`, `MIG_SB_SELESAI`, `DARURAT_KUNCI_SAMPAI` | D operasional | otomatis | versi cache, pencabutan sesi, kemajuan migrasi, penguncian |

Panel **Sistem & Database** hanya menerima daftar kunci yang diizinkan (FRONTEND_URL & tiga kunci Supabase), menampilkan nilai **tersamar**, dan tidak mencatat nilainya di Log.

**Bila kunci bocor**: buat kunci baru di layanan terkait → simpan di panel → hapus kunci lama → jalankan `rotasiSecretSesi` bila perlu → periksa Log aktivitas → kurangi editor proyek Apps Script. Jangan membagikan spreadsheet database atau menambah editor proyek sembarangan.

---

## 9. Performa & skala besar (gas-scale-turbo)

Dirancang untuk **10 event berjalan bersamaan × 3.000 atlet** (30.000 atlet, 30.000 pendaftaran, 30.000 skor).

| Lapisan | Isi | Masa berlaku |
|---|---|---|
| L1 memori browser | data yang sedang dibuka | selama tab terbuka |
| L2 IndexedDB browser | data inti, data per event, indeks atlet | sampai versinya berubah |
| L3 Supabase `BootCache` | snapshot inti (`pub`), per event (`ev:<ID>`), indeks atlet (`atlet`) | diterbitkan ulang hanya bagian yang berubah |
| L4 CacheService | boot, shard event, tiap tabel (kunci = versi; dikompresi gzip) | 6 jam, tidak pernah basi |
| L5 Sheets / Supabase | sumber data | — |

Cara kerjanya:
- **Data publik dipecah**: *inti* (event, nomor, cabor, rekor, klasemen medali, ringkasan statistik, hasil terbaru) untuk semua halaman; *data event* (atlet yang ikut, entri, skor, bagan) dimuat saat halaman event/hasil dibuka; *indeks atlet* hanya di Direktori & Profil.
- **Versi per event**: skor baru di event A tidak membuat penonton event B mengunduh ulang apa pun.
- **Panel admin per event**: pilih event di bilah atas panel (ikon corong). Bila pendaftar total > 6.000, panel otomatis memuat event terdekat; pilih **Semua event** bila memang perlu.
- **Tulis-langsung ke cache**: setelah simpan, cache tabel diperbarui dari memori, jadi permintaan berikutnya tidak membaca ulang puluhan ribu baris.
- **Tulis Sheets per baris**: hanya baris yang berubah yang ditulis (dicari lewat kolom kunci), bukan blok besar.
- **Kemasan kolom**: nama kolom tidak diulang per baris (data ±45% lebih kecil sebelum gzip).

Hasil uji otomatis (10 event × 3.000 atlet; setiap panggilan Apps Script dibuat lambat 0,8 detik):

| Ukuran / waktu | 5.0 | 5.1 |
|---|---|---|
| Data publik saat buka beranda | 17,3 MB | **0,11 MB** |
| Data satu event (saat dibuka) | — | 0,94 MB (±0,07 MB terkompresi) |
| Panel admin (1 event) | 37 MB | **2,4 MB** (±0,15 MB terkompresi) |
| Buka halaman event | — | kerangka 12 ms, data 0,9 dtk |
| Kembali ke event / kunjungan ulang | — | 8 ms / 84 ms (IndexedDB) |
| Direktori 30.000 atlet | — | 0,9 dtk, cari 0,6 dtk |
| Render menu admin terberat | — | 111 ms |
| Kunjungan pertama, mode Supabase | — | 0,3 dtk |

**Rekomendasi**: untuk lebih dari ±10.000 atlet atau banyak event yang mendaftar bersamaan, aktifkan **Supabase** (bagian 7). Mode Sheets tetap berjalan, tetapi setiap simpan masih dibatasi kecepatan Google Sheets dan antrean kunci Apps Script (±1–3 detik per simpan, berurutan). Kuota Apps Script akun Gmail biasa juga lebih kecil daripada Google Workspace.

Angka nyata di internet bergantung pada jaringan dan waktu tanggap Apps Script, tetapi layar tidak menunggu panggilan tulis.

## 10. Pemeliharaan

### Memperbarui dari 5.1.0 ke 5.2.0
Ikuti **PANDUAN-UPDATE-v5.2.md** (urutan: Supabase SQL → Apps Script + `setupAppEnvironment` → deploy versi baru → frontend).

### Memperbarui dari 5.0.0 ke 5.1.0
1. Apps Script: tambah berkas baru **`Skala.gs`**, lalu ganti isi semua berkas `.gs` lainnya dengan versi 5.1.0 (struktur data tidak berubah).
2. **Deploy → Kelola deployment → ✏ → Versi baru → Deploy** (URL `/exec` tetap).
3. Frontend: ganti isi folder `frontend` (kecuali `js/config.js` milik Anda) → `git add .` → `git commit -m "v5.1.0"` → `git push`.
4. Mode Supabase: jalankan ulang `SETUP_SUPABASE.sql` (aman), lalu **Pengaturan → Pemeliharaan → Segarkan semua cache** agar snapshot per event diterbitkan.

- **Perbarui backend**: tempel berkas baru → **Deploy → Kelola deployment → ✏ → Versi: Versi baru → Deploy**. URL `/exec` tetap.
- **Perbarui frontend**: ganti berkas di folder `frontend` → `git add .` → `git commit` → `git push`.
- **Perbarui Supabase**: jalankan ulang `SETUP_SUPABASE.sql` (aman).
- **Edit langsung di spreadsheet**: boleh; trigger `saatSheetDiedit` menyegarkan cache. Bila ragu: **Pengaturan → Pemeliharaan → Segarkan semua cache**.
- **Cadangan**: otomatis harian di folder Drive `Penggerak_Olahraga_Indonesia/Backup` (10 terakhir); manual: **Pengaturan → Pemeliharaan → Cadangkan database**.

## 11. Jika ada masalah

| Gejala | Penyelesaian |
|---|---|
| "Konfigurasi belum lengkap" | `js/config.js` masih berisi contoh; isi `GAS_URL` lalu push |
| Tidak bisa terhubung ke server | URL harus berakhiran `/exec`; deployment akses **Siapa saja** |
| "… is not defined" saat Jalankan | ada berkas `.gs` belum ditempel/disimpan |
| Kode backend berubah tetapi aplikasi tidak | buat **Versi baru** di Kelola deployment |
| Email lambat/tidak sampai | email dikirim di latar (detik s.d. 5 menit); cek Spam & kuota harian di Pengaturan |
| QR lama "tidak cocok" | salin `QR_SECRET` dari proyek lama |
| Supabase "Fungsi SQL belum ada" | jalankan `SETUP_SUPABASE.sql` utuh |
| Supabase 401/403 | kunci tertukar/terhapus; simpan ulang di panel |
| Situs polos / 404 di GitHub Pages | kirim ulang dengan git (bukan upload web); Pages: main / (root) |
| Tampilan versi lama | Ctrl+Shift+R |

---

Struktur tabel tidak berubah dari v4 (data suci); v5 hanya menambah kolom teknis `_urut` di Supabase dan properti versi di Script Properties.
