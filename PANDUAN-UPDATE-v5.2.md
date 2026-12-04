# Panduan Update v5.1 → v5.4.3 — Penggerak Olahraga Indonesia

Pembaruan ini **tidak menghapus data**. Sheet/kolom baru ditambahkan otomatis, URL `/exec` dan alamat GitHub Pages tetap sama.
Perkiraan waktu: 20–30 menit (belum termasuk pendaftaran Lynk.id).

---

## A. Apa yang baru

| # | Fitur | Letak di panel admin |
|---|-------|----------------------|
| 1 | **Ekspor biodata ke Excel** — semua atlet, atau per kejuaraan (lembar Atlet, Official, Kontingen, Info) | **Ekspor Biodata (Excel)** — Super Admin & Verifikator |
| 2 | **No. HP atlet, nama & No. HP orang tua/wali** — wajib isi minimal satu nomor | Form atlet (akun peserta) & Data Master |
| 3 | **NISN wajib** 10 digit (juga di impor Excel) | Form atlet, impor Excel, Data Master |
| 4 | **Template sertifikat per kejuaraan** — unggah desain, nama/predikat/nomor/QR/nomor sertifikat **ditata & disimpan otomatis** (v5.3.4), letak masih bisa digeser | **Template Sertifikat** — Super Admin |
| 5 | **Foto ID card**: mode *Utuh* (tanpa potong) atau *Fokus wajah*, plus atur posisi per kartu | **ID Card** → kotak "Foto di kartu" & Pratinjau → **Atur posisi foto** |
| 6 | **Susunan & Buku Acara** — rundown otomatis dari nomor & jumlah peserta, cek bentrok arena, cetak buku acara, tampil di halaman event | **Susunan & Buku Acara** — Super Admin & Operator |
| 7 | **Pembayaran Lynk.id** — webhook otomatis menandai tagihan lunas + kwitansi | **Pembayaran Lynk.id** — Super Admin & Keuangan |
| 8 | **Logo & Identitas** — pustaka logo, pilih logo untuk ID card, sertifikat, invoice/kwitansi, buku acara (bisa berbeda per kejuaraan) | **Logo & Identitas** — Super Admin |
| 9 | **Dashboard penyimpanan** — database Supabase, Google Drive, sel spreadsheet | **Penyimpanan** — Super Admin |
| 10 | **Layar Tayang** (v5.3.5) — skor & hasil di TV/proyektor tanpa tampilan admin | **Skor Lapangan (FOP)** → **Tayangkan ke layar** — Super Admin & Operator Skor |
| 11 | **Impor Hasil Resmi** (v5.3.6) — masukkan hasil & medali resmi dari panitia (mis. SIMPERKEMI) sekaligus: podium, peringkat, nilai, klasemen medali | **Impor Hasil Resmi** — Super Admin & Operator Skor |
| 12 | **Kelola Sertifikat** (v5.3.7) — **ubah isi** sertifikat (ejaan nama/sekolah, peringkat, nomor lomba, tanggal, nomor, atau ganti berkas), **hapus satu per satu**, **hapus beberapa yang dicentang**, dan **hapus semua** | **E-Sertifikat** (daftar "Sertifikat terbit") — Super Admin & Operator Skor; *Hapus semua* khusus Super Admin |
| 13 | **Sertifikat Petugas** (v5.3.8) — sertifikat untuk **panitia, wasit, juri, dan tim medis**: terbit sekaligus dari **ID Card** atau dari **daftar nama yang ditempel** (langsung dari Excel), ber-QR, bisa diubah/dihapus dan diunduh sebagai **satu PDF gabungan siap cetak** | **E-Sertifikat** → kartu **Sertifikat panitia, wasit, juri & tim medis** — Super Admin & Operator Skor; desain sendiri lewat **Template Sertifikat** (Super Admin) |
| 14 | **Rekap & Daftar Juara** (v5.3.9) — daftar juara per nomor, **rekap medali** (sekolah, dojo, atlet, cabor), dan **temuan kroscek** (juara tanpa pendaftaran, podium bolong, skor tidak sama dengan podium, klasemen usang, dst.) lengkap dengan tanda **sudah dikroscek**, cetak, dan Excel | **Rekap & Daftar Juara** — Super Admin, Operator Skor & Verifikator Berkas |
| 15 | **Cek Peserta** (v5.4.0) — **daftar nama peserta**, **total peserta** (disetujui, menunggu, putra/putri, sekolah, dojo, nomor), **rekap** per sekolah/dojo/kontingen/nomor/cabor/wilayah/tingkat, dan **edit data peserta** dengan validasi serta pratinjau dampak (nomor, tim, ID card, sertifikat, medali) sebelum disimpan | **Cek Peserta** — Super Admin, Operator Skor & Verifikator Berkas |
| 16 | **Hasil resmi lengkap & e-sertifikat semua nama** (v5.4.1) — **setiap nama** di hasil resmi (juara 1–3, juara 3 tanpa medali, peringkat 4 dst., termasuk tiap anggota tim/pasangan) menjadi hasil di web dan bisa diberi **e-sertifikat sesuai peringkatnya**, termasuk nomor yang belum terdaftar; **klasemen medali tidak berubah** | **Impor Hasil Resmi** (kotak *Masukkan semua nama*) lalu **E-Sertifikat** → *Terbitkan* — Super Admin & Operator Skor |
| 17 | **Link bukti transfer di Rekap keabsahan pelajar** (v5.4.2) — Excel **Rekap keabsahan pelajar** kini memuat, **per nama atlet**, status bukti dan **tautan Google Drive** bukti transfer yang diunggah akun pendaftarnya | **Laporan & Ekspor** → **Rekap keabsahan pelajar** → **Excel** — Super Admin & Admin Keuangan |
| 18 | **Unduh ZIP sertifikat** (v5.4.3) — banyak sertifikat sekaligus dalam **satu ZIP**: **satu PDF per sertifikat**, nama berkas **`Nama Penerima - Nomor Lomba.pdf`** (petugas: `Nama - Peran`); pecah otomatis bila lebih dari 60 sertifikat. Peserta yang punya beberapa sertifikat juga mendapat tombol **Unduh semua (ZIP)** | **E-Sertifikat** → *Sertifikat terbit* → centang → **Unduh ZIP terpilih** — Super Admin & Operator Skor; **Sertifikat** (halaman publik) → **Unduh semua (ZIP)** — atlet |

Perbaikan: `SETUP_SUPABASE.sql` tidak lagi memicu galat *"DELETE requires a WHERE clause"*.

---

## B. Sebelum mulai

1. **Cadangkan**: panel admin → **Pengaturan → Pemeliharaan → Cadangkan database**.
2. Siapkan berkas v5.2 (dari zip): folder `backend/`, `frontend/`, `supabase/SETUP_SUPABASE.sql`.
3. Lakukan saat sepi pendaftar (mis. malam hari).

---

## C. Langkah update (urutan penting)

### Langkah 1 — Supabase (lewati bila tidak memakai Supabase)
1. Supabase → proyek Anda → **SQL Editor → New query**.
2. Tempel **seluruh isi** `supabase/SETUP_SUPABASE.sql` v5.2 → **Run**.
3. Harus selesai tanpa galat. Skrip ini menambah tabel `Acara` & `Lynk`, kolom `NamaOrtu`, `TelpOrtu`, `FotoPos`, dan fungsi `gas_ukuran` (dashboard penyimpanan). Data lama tidak disentuh.

> Kerjakan langkah ini **sebelum** Apps Script diperbarui. Kalau tidak, kode baru mencari tabel yang belum ada.

### Langkah 2 — Apps Script (backend)
Buka proyek Apps Script backend v5 Anda.

| Berkas | Tindakan |
|--------|----------|
| **`Fitur52.gs`** | **BARU** — klik **+ → Skrip** → ketik `Fitur52` → tempel isi → Ctrl+S |
| `Kode.gs` | ganti seluruh isi |
| `Rest.gs` | ganti seluruh isi |
| `Skala.gs` | ganti seluruh isi |
| `Supabase.gs` | ganti seluruh isi |
| `Migrasi.gs` | ganti seluruh isi |
| `Cabor.gs` | ganti seluruh isi |
| `Turbo.gs`, `Rahasia.gs`, `Tagihan.gs`, `appsscript.json` | tidak berubah (boleh dibiarkan) |

Cara ganti isi: buka berkas → **Ctrl+A** → **Delete** → tempel isi baru → **Ctrl+S**.

Lalu:
1. Pilih fungsi **`setupAppEnvironment`** → **▷ Jalankan**. Tunggu log `✅ Setup selesai.`
   Ini menambah sheet `Acara` & `Lynk` serta kolom baru di `Peserta` dan `IDCard`. Rahasia, spreadsheet, dan data **tidak ditimpa**.
2. **Terapkan → Kelola deployment → ✏ (Edit) → Versi: Versi baru → Terapkan**.
3. Uji: buka `URL_EXEC?action=ping` → harus tampil `"versi":"5.2.0"`.

### Langkah 3 — Frontend (GitHub Pages)
1. Salin dari folder `frontend/` v5.2 ke folder repo Anda, **timpa**: `index.html`, `css/style.css`, `js/app.js`.
   **Jangan** menimpa `js/config.js` milik Anda.
2. Terminal di folder repo:
   ```bash
   git add .
   git commit -m "Update v5.2.0"
   git push
   ```
3. Tunggu 1–2 menit, buka situs → **Ctrl+Shift+R**.

### Langkah 4 — Setelah update
1. Masuk panel admin → **Pengaturan → Pemeliharaan → Segarkan semua cache**.
2. Menu baru harus terlihat: *Susunan & Buku Acara, Pembayaran Lynk.id, Ekspor Biodata (Excel), Template Sertifikat, Logo & Identitas, Penyimpanan*.
3. Buka **Penyimpanan** → pastikan angka Supabase/Drive tampil.

---

## D. Cara memakai fitur baru

### 1. Ekspor biodata (Excel)
**Ekspor Biodata (Excel)** → pilih *Semua atlet* atau satu kejuaraan → (opsional) centang *Sertakan yang ditolak* → **Unduh Excel**.
- Per kejuaraan: lembar **Atlet** (biodata + cabor, nomor, status berkas/bayar), **Official**, **Kontingen** (rekap per akun + tagihan), **Info**.
- NIK, NISN, dan No. HP disimpan sebagai teks, jadi angka 0 di depan tidak hilang. Ada filter di baris judul.
- Berisi data pribadi. Setiap ekspor tercatat di **Log**.

### 2–3. NISN & nomor HP
- Form atlet sekarang punya **NISN \*** (10 digit), **No. HP atlet**, **Nama orang tua/wali**, **No. HP orang tua/wali**. Isi minimal satu nomor HP.
- Format bebas: `0812…`, `62812…`, atau `+62 812…` → disimpan sebagai `0812…`.
- **Atlet lama** yang belum punya NISN/HP tetap tersimpan, tetapi **tidak bisa didaftarkan ke event** sampai dilengkapi. Di wizard pendaftaran muncul tombol **Lengkapi**.
- Template impor Excel punya 3 kolom baru. Unduh ulang templatenya dari **Akun → Atlet → Impor Excel**.

### 4. Template sertifikat
**Template Sertifikat** (atau tombol di halaman E-Sertifikat):
1. Pilih **Kejuaraan** (atau *Semua kejuaraan* sebagai bawaan) dan **Dipakai untuk** (semua jenis / prestasi / partisipasi).
2. **Pilih JPG/PNG** desain Anda. **Mulai v5.3.4 selesai sampai di sini**: nama, predikat, nomor, instansi, QR, dan nomor sertifikat ditata & disimpan otomatis (lihat bagian O).
3. Bila perlu, seret isian di pratinjau ke tempat lain. Atur ukuran huruf, warna, rata, dan huruf di panel kanan. Centang/hapus centang untuk menampilkan atau menyembunyikan isian.
4. **Uji PDF** → periksa hasilnya → bila Anda mengubah sesuatu, klik **Simpan template**.

**Ketentuan gambar template**
- Ukuran A4 **mendatar 3508 × 2480 px** (300 dpi), atau tegak 2480 × 3508. Minimal 1000 × 700. Rasio harus A4.
- JPG/PNG maks ±6 MB. Gambar otomatis diperkecil ke 3508 px.
- **Kosongkan** area nama, predikat, nomor, instansi, dan kotak QR (±4 × 4 cm). Jangan menulis nama atau nomor sertifikat di desain.
- Judul, logo, tanda tangan, dan stempel boleh menyatu di desain.
- Teks bebas bisa memakai penanda `{nama} {juara} {nomor} {cabor} {instansi} {event} {tempat} {tanggal} {no} {kota} {terbit}`.
- Urutan pemakaian: kejuaraan + jenis → kejuaraan (semua jenis) → template bawaan → desain standar sistem.
- E-sertifikat digital yang sudah terbit otomatis memakai template saat diunduh — tidak perlu diterbitkan ulang. Sertifikat yang dulu diunggah sebagai berkas PDF tetap memakai berkas itu.

### 5. Foto ID card
- **ID Card** → kotak **Foto di kartu**:
  - **Utuh**: foto tampil penuh tanpa dipotong. Sisa ruang diisi versi buram dari foto yang sama.
  - **Fokus wajah**: foto dipotong rapi dengan wajah di tengah. Chrome memakai pendeteksi wajah bila tersedia, selain itu perkiraan warna kulit.
- Untuk kartu tertentu: **Pratinjau → Atur posisi foto** → geser kiri/kanan, atas/bawah, perbesar → **Simpan posisi**. **Kembali otomatis** menghapus pengaturan manual.
- Foto asli tidak diubah.

### 6. Susunan & Buku Acara
1. **Susunan & Buku Acara** → pilih event → **Buat otomatis**.
2. Isi rentang hari, jam mulai/selesai, ishoma, **arena per cabor** (mis. `Tatami 1, Tatami 2`), dan perkiraan menit per partai/seri/penampilan.
3. Sistem menghitung durasi tiap nomor dari jumlah peserta: gugur = partai, terukur = seri, juri = penampilan, liga = laga. Nomor lalu dibagi ke arena & hari.
4. Periksa tabel: ubah jam, arena, atau kegiatan; **Tambah kegiatan**, duplikat, atau hapus. Kotak **Bentrok arena** memberi peringatan bila ada jadwal bertabrakan.
5. **Simpan perubahan**. Kegiatan bercentang *Publik* tampil di halaman event, tab **Jadwal acara**.
6. **Cetak buku acara** → pilih bagian: sampul, kata pengantar, informasi umum, susunan acara, jadwal per arena, nomor & peserta, kontingen & official, catatan → **Simpan sebagai PDF**.

Menu **Jadwal Partai** (partai per pertandingan) dan **Skor Lapangan** tetap seperti sebelumnya.

### 8. Logo & Identitas
1. **Logo & Identitas** → **Unggah logo** (PNG transparan paling bagus; maks 24). Beri nama dan atur urutan dengan panah.
2. Di **Logo yang dipakai**, centang logo untuk: ID card, e-sertifikat, invoice & kwitansi, buku acara/hasil/start list. Maks 6 per dokumen.
3. **Berlaku untuk** → pilih satu kejuaraan untuk logo khusus event itu (hapus centang *Ikuti bawaan*).
4. **Simpan pengaturan logo**. Bila tidak ada yang dicentang, dokumen memakai logo utama situs.

### 9. Penyimpanan
Menampilkan database Supabase (vs 500 MB paket gratis) + rincian per tabel, Google Drive (akun & per folder aplikasi), serta sel spreadsheet (vs 10 juta). Klik **Hitung ulang** untuk angka terbaru. Drive diperbarui tiap 30 menit.
Memakai Supabase Pro? Tambahkan baris `sb_batas_mb` = `8192` di sheet **Pengaturan**.

---

## E. Panduan Lynk.id (dari nol)

> Lynk.id belum menerbitkan dokumentasi resmi format webhook-nya. Aplikasi membaca notifikasi secara fleksibel dan menyimpan data mentahnya. **Wajib lakukan 1× pembayaran uji sungguhan** sebelum dipakai peserta (langkah E5).

### E1. Buat akun Lynk.id
1. Buka **https://lynk.id** → **Daftar**. Pakai email resmi panitia/organisasi, bukan email pribadi.
2. Pilih **username**. Ini menjadi alamat halaman Anda, mis. `lynk.id/penggerakolahraga`.
3. Buka email → klik tautan verifikasi.
4. Lengkapi profil: nama, foto/logo, deskripsi singkat.

### E2. Atur penarikan dana
1. Menu samping → **Pengaturan → Pengaturan penarikan (payout)** → isi rekening bank atas nama organisasi/bendahara.
2. Lengkapi verifikasi identitas bila diminta.
3. Biaya menurut sumber pihak ketiga per Oktober 2026 (cek angka terbaru di FAQ Lynk.id):
   - Biaya transaksi ±5% untuk akun gratis (±3% untuk PRO).
   - Penarikan Rp5.000 per penarikan (akun gratis), minimal Rp100.000, proses ≤ 2 hari kerja.

   Pertimbangkan biaya ini saat menentukan biaya pendaftaran.

### E3. Buat produk pembayaran
1. Halaman Lynk → **Tambah blok baru → Produk Digital** (atau jenis produk yang tersedia).
2. Judul mis. **"Biaya Pendaftaran POP 2026"**. Deskripsi: *"Bayar sesuai total tagihan di Akun Saya. Tulis kode tagihan (REG-…) di catatan."*
3. **Harga**:
   - Bila form produk Lynk menyediakan **harga ditentukan pembeli / harga minimal**, aktifkan, supaya peserta membayar tepat sesuai total tagihannya.
   - Bila tidak ada, buat produk dengan harga **per atlet** (mis. Rp150.000). Pastikan nominal yang dibayar = total tagihan.
4. Bila ada **pertanyaan tambahan / catatan pembeli**, aktifkan dengan label **"Kode tagihan (REG-…)"**.
5. Simpan, lalu salin tautan produk (mis. `https://lynk.id/penggerakolahraga/xxxx`).

### E4. Hubungkan ke aplikasi
1. Panel admin → **Pembayaran Lynk.id**:
   - Centang **Aktifkan pembayaran via Lynk.id**.
   - **Tautan halaman/produk Lynk.id** = tautan dari E3.
   - **Setelah notifikasi cocok**:
     - *Langsung LUNAS + kwitansi* (disarankan), atau
     - *Masuk antrean verifikasi bendahara* (lebih hati-hati).
   - Isi **Petunjuk untuk peserta** bila perlu → **Simpan pengaturan**.
2. Salin **Alamat webhook** (tombol 📋). Bentuknya `https://script.google.com/macros/s/…/exec?lynk=TOKEN`.
   **Rahasia** — jangan dibagikan. Bila bocor, klik **Ganti token webhook** lalu perbarui di Lynk.
3. Lynk.id → **Settings → Integrations → Webhook** (`lynk.id/admin/settings/integrations/webhook`) → tempel alamat → **Save URL**.
   - Tombol **Test URL** di Lynk bisa saja menampilkan gagal karena Google mengalihkan (302) setelah memproses. Ini wajar. Hasil yang sebenarnya terlihat di daftar notifikasi aplikasi.

### E5. Uji sungguhan (wajib)
1. Buat akun peserta uji → daftarkan 1 atlet ke event berbiaya kecil (atau buat event uji Rp10.000).
2. Di **Akun Saya → Tagihan**, centang tagihan → kotak **Bayar via Lynk.id** menampilkan total, email, dan kode. Klik **Buka Lynk.id** → bayar dengan **email yang sama** dan tulis kode di catatan.
3. Dalam ±1 menit, panel **Pembayaran Lynk.id** menampilkan notifikasi:
   - **Lunas**: berhasil. Tagihan lunas, kwitansi terbit, pendaftaran sah (bila berkas OK).
   - **Perlu dicocokkan**: klik ikon `</>` untuk melihat data mentah, lalu **Cocokkan** ke tagihan yang benar. Kirim data mentah itu ke pengembang bila pencocokan otomatis perlu disesuaikan.
4. Tombol **Kirim uji** di panel hanya mensimulasikan pencocokan (tagihan tidak berubah).

### E6. Cara kerja pencocokan
1. **Kode tagihan / ID tagihan / no. pengajuan** ditemukan di isi notifikasi → tagihan milik akun itu.
2. Bila tidak ada kode: **email pembeli = email akun** dan nominal = satu tagihan, atau nominal ≥ total semua tagihan aktif akun itu.
3. Nominal kurang, email tidak dikenal, atau tagihan sudah dibayar → status **Perlu dicocokkan** dan email ke `email_notifikasi`. Bendahara mencocokkan manual.
4. Notifikasi ganda (ref sama) tidak diproses dua kali. Notifikasi gagal/batal diabaikan.
5. Kelebihan bayar dicatat di pembayaran terakhir.

### E7. Batasan & keamanan
- Apps Script tidak bisa membaca header HTTP, sehingga tanda tangan `X-Lynk-Signature` tidak bisa diperiksa. Keamanan dijaga **token rahasia di alamat webhook** (disimpan di Script Properties), pencocokan nominal, dan log seluruh notifikasi.
- Uang masuk ke saldo Lynk.id, bukan langsung ke rekening panitia. Tarik saldo secara berkala.
- Transfer bank + unggah bukti tetap tersedia sebagai cara bayar alternatif.

---

## F. Jika ada masalah

| Gejala | Penyebab & solusi |
|--------|-------------------|
| `relation "Acara" does not exist` / dashboard Supabase galat `gas_ukuran` | Langkah 1 belum dijalankan → jalankan ulang `SETUP_SUPABASE.sql` v5.2 |
| `Sheet "Acara" tidak ditemukan` | Jalankan `setupAppEnvironment` sekali lagi |
| Menu baru tidak muncul | Frontend belum ter-push / cache browser → Ctrl+Shift+R |
| `ping` masih 5.1.0 | Lupa **Versi baru** saat deploy |
| Peserta tidak bisa daftar: "lengkapi NISN & No. HP" | Atlet lama → **Akun → Atlet → Ubah**, isi NISN & HP |
| Template ditolak "resolusi terlalu kecil" | Ekspor ulang desain minimal 1000 × 700 (disarankan 3508 × 2480) |
| Sertifikat gepeng | Rasio desain bukan A4 |
| Logo tidak tampil di dokumen | Belum **Simpan pengaturan logo**, atau logo tidak dicentang untuk dokumen itu |
| Notifikasi Lynk tidak masuk | Alamat webhook salah/terpotong, integrasi belum diaktifkan, atau token diganti tanpa memperbarui Lynk |
| Akun tidak bisa mengubah atlet: "Gunakan tombol Ajukan perubahan" | Atlet sudah disahkan → ajukan perubahan; panitia menyetujui di menu Perubahan Biodata |
| Lynk "Perlu dicocokkan" terus | Pembeli memakai email lain / tidak menulis kode → cocokkan manual; minta peserta memakai email akun |

---

## G. Pembaruan v5.2.1 — Pengajuan penambahan / perubahan biodata

Semua akun peserta (**sekolah, klub/dojo, mandiri**) bisa mengajukan **penambahan** (melengkapi isian kosong, mis. NISN/No. HP) atau **perubahan** biodata atlet yang **sudah disahkan panitia**.

**Alur**
1. Akun → **Atlet**. Atlet yang sudah disahkan berlabel 🔒 **Disahkan** dan tombolnya berubah menjadi **Ajukan perubahan**.
   Atlet yang belum disahkan tetap diubah langsung lewat **Ubah / berkas**.
2. Ubah atau lengkapi isian. Termasuk foto & berkas: unggah berkas baru bila perlu. Tulis **alasan** → **Kirim pengajuan**.
   Data lama tetap berlaku sampai disetujui. Satu atlet hanya boleh punya satu pengajuan yang menunggu, dan pengajuan itu bisa **dibatalkan**.
3. Panitia (**Super Admin / Verifikator Berkas**) → menu **Perubahan Biodata** (ada lencana jumlah yang menunggu):
   - tabel *Sebelumnya → Diajukan* untuk setiap isian, dengan berkas baru bisa dibuka;
   - **Setujui & terapkan** → biodata diganti dan **ID card ikut diperbarui**;
   - **Tolak** → wajib menulis alasan.
4. Akun menerima email hasilnya; riwayat & catatan panitia tampil di tab **Atlet**.

Data baru tetap divalidasi: NISN 10 digit, NIK 16 digit, No. HP, dan NIK/NISN tidak boleh dipakai atlet lain.

**Cara update dari 5.2.0 ke 5.2.1**
1. Supabase (bila dipakai): jalankan ulang `SETUP_SUPABASE.sql` v5.2.1 (menambah tabel `UbahData`).
2. Apps Script: ganti isi **`Kode.gs`, `Rest.gs`, `Migrasi.gs`, `Fitur52.gs`**.
3. Jalankan **`setupAppEnvironment`** sekali (menambah sheet `UbahData`).
4. **Terapkan → Kelola deployment → ✏ → Versi baru**. Cek `?action=ping` → `"versi":"5.2.1"`.
5. Frontend: timpa **`index.html`** dan **`js/app.js`** → `git add .` → `git commit -m "v5.2.1"` → `git push` → Ctrl+Shift+R.

Masih di v5.1? Ikuti langkah C memakai berkas v5.2.1. Semuanya sudah termasuk; langkah G tidak perlu diulang.

---

## H. v5.2.2 — "Kolom No. HP tidak ada di form atlet"

**Penyebab:** yang terbuka masih **tampilan lama (v5.1)**. Kolom No. HP atlet/orang tua sudah ada sejak v5.2.0, letaknya di bawah baris NISN dalam kotak "Kontak". Tanda tampilan lama:
- kolom NISN bertuliskan *"10 digit (dianjurkan)"* (di v5.2 menjadi **NISN \*** wajib);
- tidak ada kotak **Kontak — isi minimal satu nomor HP**.

Artinya berkas frontend di GitHub belum diganti, atau browser/HP masih memakai salinan lama.

**Yang baru di v5.2.2:** penanda versi otomatis. Bila tampilan di browser lebih lama dari server, muncul pita **"Tampilan versi lama — Muat ulang sekarang"**. Satu klik mengambil berkas terbaru. Bila tampilan lebih baru tetapi Apps Script belum diperbarui, Super Admin melihat pita oranye **"Backend Apps Script masih v…"**.
Pita ini baru bekerja setelah v5.2.2 terpasang. Untuk keluar dari versi 5.1, ikuti langkah berikut sekali.

### Langkah update ke v5.2.2

**1. Backend (Apps Script)** — pastikan sudah v5.2.x:
1. Buka `URL_EXEC?action=ping` di browser.
   - Bila `"versi"` masih `5.1.0`: kerjakan dulu **Bagian C** (SQL Supabase → berkas .gs → `setupAppEnvironment` → Deploy versi baru) memakai berkas dari paket v5.2.2.
   - Bila sudah 5.2.x: cukup ganti isi **`Rest.gs`** → **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**.
2. Buka lagi `?action=ping` → harus `"versi":"5.2.2"`.

**2. Frontend (GitHub)** — ganti **3 berkas** di folder repo:
- `index.html`
- `js/app.js`
- `css/style.css`

Jangan menimpa `js/config.js`. Lalu di terminal:
```bash
git add .
git commit -m "Update v5.2.2"
git push
```
Cara cek sudah terkirim: buka repo di github.com → tab **Actions** → tunggu centang hijau *pages build and deployment* (1–3 menit). Buka `https://USERNAME.github.io/NAMA-REPO/index.html` → klik kanan → *Lihat sumber* → harus ada `app.js?v=5.2.2`.

**3. Buang salinan lama di perangkat**
- Laptop: buka situs → **Ctrl+Shift+R** (Mac: **Cmd+Shift+R**).
- HP Android (Chrome): ⋮ → **Setelan → Privasi → Hapus data penjelajahan → Gambar & file dalam cache**, atau buka di tab Samaran.
- iPhone (Safari): **Pengaturan → Safari → Hapus Riwayat & Data Situs Web**, atau pakai Tab Pribadi.
- Bila aplikasi dipasang ke layar utama (ikon), tutup aplikasi dari daftar aplikasi terbuka lalu buka lagi.

**4. Cek hasilnya**
Akun peserta → **Atlet** → **Tambah atlet** atau **Ubah / berkas**. Harus tampil:
- **NISN \***;
- kotak **Kontak** berisi **No. HP atlet**, **Nama orang tua / wali**, **No. HP orang tua / wali**.

Untuk atlet yang sudah **disahkan**, nomor HP ditambahkan lewat **Ajukan perubahan**, lalu disetujui panitia di menu **Perubahan Biodata**.

Minta seluruh peserta (sekolah/dojo/mandiri) memuat ulang halaman sekali setelah update.

Sumber info Lynk.id: [Tutorial webhook Lynk.id (BalesOtomatis)](https://docs.balesotomatis.id/integrations/lynk.id-integration/tutorial-integrasi-waba-dengan-follow-up-lynk.id-via-webhook) · [Cara daftar Lynk.id (Linkreator)](https://blog.linkreator.id/cara-daftar-lynk-id/) · [Biaya Lynk.id (Linkreator)](https://blog.linkreator.id/apa-itu-lynk-id/)

---

## I. v5.2.3 — Aturan nomor berpasangan & beregu

Nomor **berpasangan** dan **beregu** (semua nomor dengan anggota lebih dari 1) kini bisa didaftarkan oleh **akun sekolah, klub/dojo, maupun mandiri**, dengan dua syarat yang dicek otomatis di wizard pendaftaran dan di server:

1. **Semua anggota dari 1 sekolah yang sama.** Dicocokkan lewat ID sekolah, atau nama sekolah (huruf besar/kecil dan spasi ganda diabaikan).
2. **Semua anggota dari 1 kelompok umur yang sama** (berdasarkan kelas) — **kecuali nomor bertanda "mix kelompok"**. Nomor mix tetap mewajibkan 1 sekolah, tetapi kelompok umur boleh campur.

Kelompok umur bawaan: **kelas 1–2 · 3–4 · 5–6 · 7–9 · 10–12**. Contoh: atlet kelas 4 dan kelas 5 **tidak bisa** berpasangan di nomor biasa (3–4 ≠ 5–6), tetapi bisa di nomor mix kelompok. Atlet kelas 5 dan 6 bisa.

### Cara kerja per jenis akun

| Akun | Perilaku |
|------|----------|
| **Sekolah** | Pilih atlet sekolah sendiri → beri huruf Tim yang sama. Kolom **Sekolah** dan **Kelompok** tampil di tabel; galat merah muncul langsung bila aturan dilanggar dan tombol **Lanjut** tertahan. |
| **Klub / dojo** | Sama seperti sekolah, tetapi **semua atlet dalam 1 tim harus bersekolah di sekolah yang sama**, walau akun dojo menaungi atlet dari banyak sekolah. |
| **Mandiri** | Akun mandiri hanya punya 1 atlet. Anggota lain diisi **nama lengkap + kelas** (satu baris per anggota), lalu centang pernyataan bahwa mereka dari **sekolah yang sama dengan atlet Anda**. Tersimpan di kolom Tim sebagai `Luar [SEKOLAH]: Nama (Kls N)` dan diverifikasi panitia. |

### Menandai nomor sebagai "mix kelompok" (admin)
1. Panel admin → **Event, Cabor & Nomor** → tab **Nomor** → **Ubah** nomor berpasangan/beregu.
2. Isian **Nomor tim: anggota boleh beda kelompok umur (mix)?** → pilih **Ya — mix kelompok (tetap 1 sekolah)** → **Simpan**. Pilihan bawaan: *Tidak — 1 sekolah & 1 kelompok umur*.
3. Di daftar nomor muncul label **mix kelompok**; di halaman event, aturan tim tampil di bawah ukuran tim.

Semua nomor yang sudah ada **bawaannya "Tidak"** (satu kelompok umur). Ubah hanya nomor yang memang dibuka untuk campur.

### Mengubah rentang kelompok umur
Panel admin → **Pengaturan** → isian **Kelompok umur untuk tim** → isi rentang kelas dipisah koma, mis. `1-2,3-4,5-6,7-9,10-12`. Bila dikosongkan dipakai nilai bawaan itu. Kelas yang tidak masuk rentang mana pun dianggap kelompok tersendiri.

### Yang berubah dibanding sebelumnya
- Tim klub/dojo yang **mencampur atlet beda sekolah kini ditolak**. Pendaftaran lama yang sudah tersimpan tidak diubah.
- Akun mandiri tidak lagi mengetik teman satu tim sebagai teks bebas; formulir sekarang terstruktur (nama + kelas + pernyataan).
- Tab browser lama yang belum dimuat ulang akan mengirim format lama; server menjawab **"muat ulang halaman (Ctrl+Shift+R)"**. Minta peserta memuat ulang sekali.

### Langkah update dari v5.2.2 ke v5.2.3
1. **Supabase** (bila dipakai): jalankan ulang `supabase/SETUP_SUPABASE.sql` v5.2.3 di **SQL Editor** (menambah kolom `MixKelompok` pada tabel `Kategori`; data tidak disentuh).
2. **Apps Script**: ganti seluruh isi **`Kode.gs`**, **`Fitur52.gs`**, **`Rest.gs`** → **Ctrl+S**.
3. Jalankan **`setupAppEnvironment`** sekali (menambah kolom `MixKelompok` di sheet Kategori; data tidak ditimpa).
4. **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**. Cek `?action=ping` → `"versi":"5.2.3"`.
5. **Frontend**: timpa **`index.html`** dan **`js/app.js`** (jangan timpa `js/config.js`) → `git add .` → `git commit -m "v5.2.3"` → `git push` → tunggu *pages build and deployment* hijau → **Ctrl+Shift+R**.
6. Uji cepat: akun sekolah → Daftar Event → pilih 2 atlet beda kelompok di nomor berpasangan biasa → langkah 3 harus menampilkan galat merah; ulangi di nomor mix → harus lolos.

### Jika ada masalah (v5.2.3)

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Pita *"Tampilan versi lama"* atau *"Backend masih v…"* | Salah satu sisi belum diperbarui → ulangi langkah 2–4 (backend) atau 5 (frontend) |
| "Anggota harus dari 1 sekolah yang sama" padahal sekolahnya sama | Nama sekolah di biodata atlet berbeda tulisan (mis. "SMPN 9" vs "SMP Negeri 9") → samakan lewat **Ubah / berkas** atau pilih sekolah dari daftar |
| "Kelompok umur" salah untuk atlet | Kelas atlet kosong/salah → perbaiki kelas di biodata (atlet disahkan: **Ajukan perubahan**) |
| Opsi *mix kelompok* tidak ada di form nomor | Frontend belum diperbarui → langkah 5 |
| Kolom `MixKelompok` tidak ada di Supabase | Langkah 1 belum dijalankan |
| Mandiri: "beda kelompok umur dengan …" | Kelas anggota yang diketik berbeda kelompok dengan atlet → perbaiki kelas, atau minta admin menandai nomor itu sebagai mix |

---

## J. v5.2.4 — Undian & urutan bisa diatur manual

**Siapa:** **Super Admin** dan **Operator Skor**. Menu: **Skor Lapangan (FOP)** → pilih event dan nomor → tombol **Atur … manual** di samping tombol undi otomatis. **Tidak ada perubahan backend** selain nomor versi: izin simpan sudah dimiliki kedua peran.

| Jenis nomor | Tombol | Yang bisa diatur |
|-------------|--------|------------------|
| Sistem gugur (Randori, bulutangkis, dst.) | **Atur bagan manual** | Siapa melawan siapa di babak pertama. Pilih peserta di setiap sudut; memilih peserta yang sudah ada di partai lain akan **menukar** posisi keduanya. Kosongkan satu sisi untuk **BYE**. |
| Terukur dengan lintasan (renang, lari) | **Atur manual** | Nomor **seri** dan **lintasan** tiap peserta. Seri + lintasan yang sama dipakai dua peserta ditolak. |
| Terukur tanpa lintasan / nilai juri (Embu) | **Atur urutan manual** | Urutan tampil: tombol panah naik/turun atau ketik nomor urut. |
| Liga / grup (futsal, basket) | **Atur grup manual** | Grup tiap tim (1–8 grup, minimal 2 tim per grup). Jadwal round robin dibuat otomatis dari susunan grup. |

Catatan:
- Layar manual terbuka dengan susunan yang sedang berlaku (atau acak bila belum ada). Tombol **Acak ulang** mengacak kembali di dalam layar itu, **belum menyimpan** apa pun.
- Hasil/nilai yang sudah terisi pada start list dan urutan tampil **tetap tersimpan** saat urutan diubah.
- Bagan manual dan grup manual **mengganti semua partai** nomor itu. Bila sudah ada partai selesai/berlangsung, muncul konfirmasi dulu.
- Semua perubahan tercatat di **Log** seperti undian otomatis, dan langsung tampil di halaman publik.

**Update dari 5.2.3:** ganti `Rest.gs` (hanya nomor versi) → **Deploy versi baru** → timpa `index.html` dan `js/app.js` di GitHub → `git push` → Ctrl+Shift+R. Supabase tidak berubah.

---

## K. v5.3.0 — Portofolio penyelenggara, arsip event selesai, riwayat kurasi

### Halaman publik "Portofolio"
Alamat: menu **Lainnya → Portofolio** (juga di footer). Isinya:
- **Hero branding**: judul, ringkasan, tombol cetak & WhatsApp.
- **Angka**: event terselenggara, total atlet, kontingen, cabang olahraga, tahun pengalaman, jumlah dan rata-rata nilai kurasi (dihitung otomatis), ditambah **angka sorotan** buatan Anda.
- **Tentang kami & legalitas**, serta **layanan** yang ditawarkan.
- **Event yang telah dilaksanakan**: gabungan event di aplikasi berstatus *selesai* dan **arsip** yang Anda isi sendiri; ada filter tahun & cabor, lencana *Unggulan*, dan tombol detail/dokumentasi.
- **Riwayat nilai kurasi**: tabel tahun, penilaian, lembaga, nilai, predikat, catatan, dan bukti; grafik perkembangan nilai bila ada dua nilai angka atau lebih.

### Pengaturan oleh Super Admin
Panel admin → **Portofolio & Profil** (tiga tab):

| Tab | Isi |
|-----|-----|
| **Profil & branding** | Tampilkan/sembunyikan halaman, judul, ringkasan, gambar sampul, angka sorotan (`Angka\|Label` satu per baris), layanan (`Judul\|Penjelasan` satu per baris), ajakan akhir halaman, profil, visi-misi, legalitas, tahun berdiri |
| **Event selesai (arsip)** | Modul untuk menambah event yang sudah selesai, termasuk yang dulu **tidak** dikelola lewat aplikasi: nama, cabor, tanggal, tempat, peran, tingkat, pemberi mandat, jumlah peserta/kontingen/nomor, sorotan, ringkasan, poster, tautan dokumentasi, status *Tampil/Draf*, dan *Unggulkan* |
| **Riwayat kurasi** | Tahun, lembaga penilai, jenis (kurasi/akreditasi/penghargaan/rekomendasi/penilaian), judul, event, **nilai & skala** (mis. 88,5 dari 100, atau huruf A), predikat, catatan penilai, bukti PDF/tautan, status |

Catatan:
- Event di aplikasi yang diubah menjadi **Selesai** (menu *Event, Cabor & Nomor*) otomatis masuk portofolio, tidak perlu diisi ulang di arsip.
- Entri berstatus **Draf** tidak tampil di publik.
- Grafik nilai memakai nilai ÷ skala × 100. Nilai huruf tetap tampil di tabel, tetapi tidak masuk grafik dan rata-rata.
- Perubahan langsung tampil di situs.

### Cara update dari 5.2.4
1. **Supabase** (bila dipakai): jalankan ulang `SETUP_SUPABASE.sql` v5.3.0 (menambah tabel `ArsipEvent` dan `RiwayatKurasi`). **Kerjakan sebelum langkah 2.**
2. **Apps Script**: ganti isi **`Kode.gs`**, **`Skala.gs`**, **`Cabor.gs`**, **`Migrasi.gs`**, **`Rest.gs`**.
3. Jalankan **`setupAppEnvironment`** sekali (membuat sheet `ArsipEvent` dan `RiwayatKurasi`).
4. **Terapkan → Kelola deployment → ✏ → Versi baru**; `?action=ping` harus `"versi":"5.3.0"`.
5. **Frontend**: jalankan skrip `update-frontend` (atau timpa `index.html` dan `js/app.js`, lalu `git push`) → Ctrl+Shift+R.
6. Isi dulu tab **Profil & branding**, lalu tambahkan arsip event dan riwayat kurasi.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Menu *Portofolio & Profil* tidak ada | Frontend belum diperbarui → langkah 5 |
| "Sheet ArsipEvent tidak ditemukan" saat menyimpan | `setupAppEnvironment` belum dijalankan (langkah 3) |
| Event di aplikasi tidak muncul di portofolio | Statusnya belum **Selesai** |
| Entri arsip tidak tampil | Statusnya masih **Draf** |
| Rata-rata nilai kosong | Nilai bukan angka, atau skala tidak diisi sedangkan nilai di atas 100 |

---

## L. v5.3.1 — Akun peserta tetap bisa masuk setelah pendaftaran ditutup (mode terbatas) + Portofolio di beranda

### 1. Mode terbatas
Setelah pendaftaran ditutup, peserta **tetap bisa login**, tetapi akunnya masuk **mode terbatas**. Pembatasan dijalankan **di server**, jadi tidak bisa ditembus dengan mengubah tampilan browser.

**Kapan akun dianggap terbatas (mode Otomatis):** ada event yang sudah terbit (bukan draf), tetapi **tidak satu pun** yang pendaftarannya terbuka. Pendaftaran event dianggap terbuka bila statusnya bukan draf/selesai, saklar **Pendaftaran** menyala, dan batas tanggal pendaftaran belum lewat. Begitu ada event yang dibuka, semua akun otomatis kembali normal.

| Yang tetap bisa | Yang ditutup |
|-----------------|--------------|
| Masuk, melihat ringkasan, status pengajuan, dan tagihan | Menambah atlet baru, impor Excel, menghapus atlet |
| **Mengunduh ID card**, kwitansi, surat pernyataan, buku acara, dan handbook (menu Unduhan) | Mendaftarkan nomor baru |
| **Mengajukan perubahan data atlet** (untuk semua atlet, bukan hanya yang sudah disahkan), melihat dan membatalkan pengajuan | Mengubah atlet secara langsung |
| Memperbaiki berkas atlet yang **diminta direvisi panitia**, lalu mengirim revisi | Menambah, mengubah, atau menghapus official |
| Membayar atau mengunggah bukti untuk **tagihan yang sudah terbit** | Mengubah profil akun (nama, wilayah, alamat) |
| Mengganti kata sandi dan email login, serta menghapus akun (hanya bila tidak punya pengajuan aktif) | |

Pengajuan perubahan data diperiksa panitia di menu **Perubahan Biodata**. Data atlet dan ID card berubah setelah disetujui.

Catatan keputusan:
- Pelunasan tagihan tetap dibuka agar pendaftaran yang sudah masuk tidak macet. Tagihan baru tidak terbit lagi karena pendaftaran baru ditutup.
- Perubahan official setelah pendaftaran ditutup dilakukan lewat panitia.

### 2. Pilihan mode (Super Admin)
Panel admin → **Pengaturan** → **Akun peserta setelah pendaftaran ditutup**:

| Pilihan | Artinya |
|---------|---------|
| **Otomatis** (bawaan) | Terbatas saat semua pendaftaran ditutup, normal saat ada event yang dibuka |
| **Selalu normal** | Tidak ada pembatasan, mis. memberi peserta waktu tambahan melengkapi data |
| **Selalu terbatas** | Dibatasi walau ada pendaftaran terbuka, mis. saat pengundian atau hari pertandingan |

Yang peserta lihat: pita **"Pendaftaran sudah ditutup — akun dalam mode terbatas"** di halaman Akun Saya, tombol tambah/ubah/hapus yang ditutup disembunyikan, tombol **Ubah / berkas** berganti menjadi **Ajukan perubahan**, dan halaman masuk memuat penjelasan bahwa peserta lama tetap bisa masuk. Akun baru tetap bisa dibuat, tetapi belum bisa dipakai mendaftar sampai ada event yang dibuka.

### 3. Portofolio di beranda
Halaman utama kini memuat blok **Portofolio**: angka ringkas, **tiga event unggulan atau terbaru**, nilai kurasi terakhir, dan tombol **Lihat portofolio lengkap**. Blok memakai data yang sama dengan halaman Portofolio (menu **Portofolio & Profil**). Bila pada tab **Profil & branding** pilihan **Halaman Portofolio di situs** diubah ke *Sembunyikan*, blok di beranda ikut hilang. Bila belum ada data apa pun, blok tidak tampil.

### 4. Cara update dari 5.3.0
1. **Supabase** (bila dipakai): jalankan ulang `SETUP_SUPABASE.sql` v5.3.1. Perubahannya hanya daftar pengaturan yang boleh dibaca publik (`akun_mode`). **Kerjakan sebelum langkah 2.**
2. **Apps Script**: ganti isi **`Kode.gs`**, **`Fitur52.gs`**, **`Rest.gs`**.
3. `setupAppEnvironment` **tidak perlu** dijalankan (tidak ada sheet atau kolom baru).
4. **Terapkan → Kelola deployment → ✏ → Versi baru**; `?action=ping` harus `"versi":"5.3.1"`.
5. **Frontend**: jalankan skrip `update-frontend` (atau timpa `index.html` dan `js/app.js`, lalu `git push`) → Ctrl+Shift+R.
6. Uji: tutup pendaftaran semua event (atau pilih mode *Selalu terbatas*), masuk sebagai akun peserta, lalu pastikan pita muncul dan tombol **Tambah atlet** hilang. Kembalikan setelah selesai menguji.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Peserta masih bisa menambah atlet padahal pendaftaran ditutup | Masih ada event lain yang pendaftarannya terbuka (mode Otomatis), atau pilihan mode **Selalu normal**. Cek tab Event atau pilih **Selalu terbatas** |
| Peserta terbatas padahal ada event yang dibuka | Batas tanggal pendaftaran event itu sudah lewat atau saklarnya mati, atau mode diset **Selalu terbatas** |
| Peserta melihat pesan "Pendaftaran sudah ditutup…" saat menyimpan | Pembatasan bekerja. Arahkan peserta memakai tombol **Ajukan perubahan** |
| Berkas yang diminta revisi tidak bisa diperbaiki | Pastikan statusnya **Revisi** di menu Verifikasi Berkas, lalu minta peserta memuat ulang halaman (Ctrl+Shift+R) |
| Pilihan mode tidak ada di Pengaturan | Frontend belum diperbarui → langkah 5 |
| Blok Portofolio tidak tampil di beranda | Halaman disembunyikan di pengaturan, atau belum ada event selesai, arsip, maupun kurasi |


---

## M. v5.3.2 — Excel keuangan & tagihan memuat tautan bukti transfer

### 1. Yang berubah
Tombol **Excel** di **Keuangan & Tagihan** (dan kartu **Rekap keuangan** di **Laporan & Ekspor**) kini menghasilkan tiga lembar:

| Lembar | Isi | Kolom baru |
|--------|-----|------------|
| **Tagihan** | Satu baris per tagihan (jumlah asal, potongan, status, jatuh tempo, tanggal lunas) | **Status Bukti**, **Tgl Bukti**, **Jumlah Bukti**, **Link Bukti Transfer** |
| **Pembayaran** | Satu baris per pembayaran (grup, kwitansi, metode, status, verifikator) | **Link Bukti Transfer** |
| **Catatan** | Event yang diekspor, jumlah baris, waktu unduh, dan penjelasan kolom tautan | — |

Kolom **Link Bukti Transfer** berisi alamat berkas yang diunggah peserta di Google Drive. Sel tautan **bisa diklik** di Excel/LibreOffice (di Excel: klik, atau Ctrl+klik), dan alamatnya juga bisa disalin.

### 2. Cara membaca
- **Tagihan yang pernah ditolak lalu diunggah ulang** menampilkan bukti **terbaru yang masih berlaku** (terverifikasi → menunggu → ditolak). **Jumlah Bukti** menunjukkan berapa berkas berbeda yang pernah diunggah. Tiap berkas, termasuk yang ditolak, tetap punya baris sendiri dengan tautannya di lembar **Pembayaran**.
- **Satu bukti untuk beberapa tagihan** (peserta melunasi sekaligus): tautan yang sama muncul di semua tagihan itu. Kolom **Grup** di lembar Pembayaran menunjukkan tagihan mana yang satu bukti.
- **Tautan kosong** berarti memang tidak ada berkas: tagihan belum dibayar (**Status Bukti**: *Belum ada pembayaran*), atau dilunasi **manual** oleh Super Admin / lewat **Lynk.id** (**Status Bukti**: *Terverifikasi (tanpa berkas bukti — Manual)*).
- Filter **event** dipakai: dari halaman Keuangan, mengikuti pilihan event di sana; dari halaman Laporan & Ekspor, mengikuti pilihan event di halaman itu.

### 3. Siapa yang bisa membuka tautan
Folder Drive **Bukti_Pembayaran** sengaja **tidak dipublikasikan** (berisi bukti transfer, nama, dan nomor rekening peserta). Karena itu tautan hanya terbuka untuk **akun Google yang punya akses ke folder itu**, yaitu pemilik Drive aplikasi.

Bila Admin Keuangan memakai akun Google lain dan muncul halaman *"Perlu izin"*:
1. Buka Google Drive pemilik aplikasi → folder **Penggerak_Olahraga_Indonesia** → **Bukti_Pembayaran**.
2. Klik kanan → **Bagikan** → masukkan email Google Admin Keuangan → peran **Pelihat** → **Kirim**.
3. Tautan di Excel langsung bisa dibuka. Cabut aksesnya dengan cara yang sama bila orang tersebut tidak lagi bertugas.

Jangan mengubah folder itu menjadi *"Siapa saja yang memiliki link"*; itu membuka bukti transfer semua peserta. Tanpa akses Drive, bukti tetap bisa dilihat di panel admin (**Keuangan & Tagihan → Antrean verifikasi / Riwayat pembayaran → ikon gambar**).

Hati-hati saat membagikan berkas Excel-nya: tautan tidak membuka berkas bagi orang tanpa izin Drive, tetapi isinya memuat nama akun, nominal, dan nomor referensi.

### 4. Cara update dari 5.3.1
1. **Supabase**: tidak ada perubahan SQL.
2. **Apps Script**: ganti isi **`Rest.gs`** saja (hanya nomor versi), lalu **Terapkan → Kelola deployment → ✏ → Versi baru**. `?action=ping` harus `"versi":"5.3.2"`.
3. **Frontend**: jalankan skrip `update-frontend` (atau timpa `index.html` dan `js/app.js`, lalu `git push`) → **Ctrl+Shift+R**. Perubahan fiturnya ada di frontend.
4. Uji: **Keuangan & Tagihan → Excel**, buka berkas, lembar **Tagihan** → geser ke kolom paling kanan → klik satu **Link Bukti Transfer**.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Kolom **Link Bukti Transfer** tidak ada | Frontend belum diperbarui → langkah 3, lalu Ctrl+Shift+R |
| Tautan membuka halaman **"Perlu izin"** | Akun Google yang dipakai belum punya akses ke folder **Bukti_Pembayaran** → bagian 3 |
| Tautan kosong untuk tagihan yang sudah lunas | Dilunasi manual / lewat Lynk.id, jadi memang tanpa berkas (lihat **Status Bukti**) |
| Berkas bukti tidak ditemukan (*"File not found"*) | Berkas dihapus dari Drive, atau folder dipindahkan ke akun lain. ID berkas tetap tercatat di lembar Pembayaran |
| Tautan tampil sebagai teks biasa | Aplikasi tabel yang dipakai tidak mendukung tautan sel; salin alamatnya ke peramban |


---

## N. v5.3.3 — Super Admin bisa melihat semua atlet & berkas per akun peserta

### 1. Yang berubah
Di **Akun Peserta** (khusus **Super Admin**) kini ada:

| Bagian | Fungsi |
|--------|--------|
| Kartu **Sudah mendaftar** | Jumlah akun yang sudah punya pengajuan atau pendaftaran nomor pertandingan |
| Filter **Semua pendaftaran** | Pilih **Sudah mendaftar** / **Belum mendaftar** (digabung dengan pencarian, jenis, dan status akun) |
| Kolom **Berkas** | Jumlah berkas unik yang diunggah akun itu (foto & dokumen atlet, foto official, bukti transfer) |
| Tombol **Atlet & berkas** | Membuka halaman rincian satu akun |

Halaman rincian akun punya tiga tab:

- **Atlet** — satu kartu per atlet: nama, jenis kelamin, tempat & tanggal lahir (beserta umur), NIK, NISN, NIK kenshi, No. KTA, tingkat/kelas, sabuk, sekolah, dojo, wilayah, No. WhatsApp, orang tua/wali, event & jumlah nomor yang didaftarkan, status verifikasi, serta penanda **Berkas lengkap** / **Kurang N berkas**. Klik **Lihat berkas** untuk memuat pas foto, akta, KK, rapor, surat pernyataan, dan dokumen lain. Klik satu berkas untuk membukanya layar penuh (panah kiri/kanan untuk berpindah, **Unduh asli**, **Buka di tab baru**). Tombol **Buka semua berkas** membuka seluruh berkas atlet yang tampil dalam satu penampil berurutan, termasuk kartu yang belum dibuka. Ada kolom cari (nama, NIK, NISN, No. KTA, sekolah/dojo) dan filter **Berkas lengkap / belum lengkap**.
- **Official** — nama, jabatan, WhatsApp, dan foto official.
- **Pengajuan & pembayaran** — pengajuan pendaftaran (event, jumlah atlet, nominal, status berkas & bayar, bukti), tagihan, dan pembayaran lengkap dengan tombol **Lihat bukti**.

Tombol yang sama juga ada di jendela **Kelola** akun (**Lihat semua atlet & berkas akun ini**).

### 2. Cara memakai
1. Masuk sebagai Super Admin → **Akun Peserta**.
2. Pilih filter **Sudah mendaftar** bila hanya ingin akun yang sudah mendaftar.
3. Klik **Atlet & berkas** pada akun yang dituju.
4. Cari atlet, klik **Lihat berkas**, lalu klik berkas untuk memeriksanya. Bila ada **Kurang N berkas**, hubungi akun lewat WhatsApp/email di bagian atas halaman.
5. **Akun peserta** (di atas halaman) membawa Anda kembali ke daftar.

### 3. Hal yang perlu diketahui
- Datanya **lengkap walau panel dibatasi per event**: halaman ini membaca langsung seluruh data akun itu, bukan data panel yang sedang dimuat.
- **Hanya Super Admin.** Verifikator, Operator Skor, dan Admin Keuangan tidak bisa membuka halaman ini (server menolak, bukan sekadar menyembunyikan tombol). Mereka tetap memeriksa berkas lewat **Verifikasi Berkas**.
- **Setiap pembukaan dicatat** di **Log** ("lihat atlet & berkas …" beserta nama akun). Halaman ini menampilkan data pribadi (NIK, NISN, kontak orang tua); buka seperlunya.
- Berkas **tetap privat di Google Drive**. Pratinjau dan unduhan lewat aplikasi, tanpa membuat tautan publik.
- Kata sandi akun tidak pernah ikut dikirim ke halaman ini.
- Jumlah **Berkas** menghitung berkas unik. Satu bukti transfer yang dipakai beberapa tagihan dihitung satu.
- Pratinjau berkas baru dimuat saat Anda membuka kartu atlet, jadi halaman tetap ringan walau satu akun memiliki puluhan atlet.

### 4. Cara update dari 5.3.2
1. **Supabase**: tidak ada perubahan SQL.
2. **Apps Script**: ganti isi tiga berkas — **`Kode.gs`**, **`Fitur52.gs`**, **`Rest.gs`** — lalu **Terapkan → Kelola deployment → ✏ → Versi baru**. `?action=ping` harus `"versi":"5.3.3"`.
3. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, dan `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
4. Uji: **Akun Peserta** → klik **Atlet & berkas** pada akun yang sudah mendaftar → buka satu kartu atlet dan klik salah satu berkas.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Tidak ada tombol **Atlet & berkas** / kartu **Sudah mendaftar** | Frontend belum diperbarui → langkah 3, lalu Ctrl+Shift+R |
| Halaman rincian menampilkan *"Aksi tidak dikenal"* atau *"Gagal memuat"* | Backend belum diperbarui (cek ketiga berkas di langkah 2 dan **Versi baru** pada deployment) |
| Kolom **Berkas** menampilkan **…** terus | Backend lama belum mengenal `akun.rekap`; daftar tetap bisa dipakai. Perbarui backend |
| Pratinjau berkas kosong / ikon dokumen | Berkas PDF atau baru diunggah: Drive butuh beberapa menit membuat pratinjau. Pakai **Buka di tab baru** atau **Unduh asli** |
| Atlet muncul tapi berkasnya **Kurang N berkas** | Akun belum mengunggah dokumen wajib (daftar berkas wajib diatur di **Pengaturan** → kolom **Berkas wajib atlet**) |

---

## O. v5.3.4 — Template sertifikat otomatis: unggah desain, nama · nomor sertifikat · QR langsung terisi

### 1. Yang berubah
Dulu setelah mengunggah desain, admin harus menyeret nama, predikat, dan QR satu per satu lalu menyimpan. Sekarang cukup **unggah gambar desain**:

| Yang terjadi | Penjelasan |
|--------------|------------|
| **Area kosong dicari otomatis** | Sistem membaca desain di browser Anda (gambar tidak dikirim ke pihak lain) dan menemukan bagian yang polos, jauh dari judul, bingkai, logo, dan tanda tangan |
| **Isian ditata otomatis** | **Nama penerima**, **Predikat** (Juara … / Peserta), **Nomor / cabang olahraga**, dan **Sekolah / instansi** disusun ke bawah di area kosong itu |
| **Garis nama dikenali** | Jika desain punya garis di bawah tempat nama, nama diletakkan tepat di atas garis itu |
| **QR + nomor sertifikat otomatis** | QR verifikasi ditaruh di sudut paling lapang (biasanya kiri bawah, ±3,7 cm), dan **nomor sertifikat** (format `SRT-KODEEVENT-00001`) tepat di bawahnya |
| **Warna teks menyesuaikan** | Latar terang → teks gelap, predikat senada dengan warna desain. Latar gelap (mis. biru tua) → teks putih dan emas |
| **Langsung tersimpan** | Tanpa klik **Simpan template**, selama gambar memenuhi syarat (lihat bagian 3) |
| **Terisi sendiri tiap atlet** | Nama, predikat, nomor pertandingan, sekolah, nomor sertifikat, dan QR milik tiap atlet masuk otomatis saat sertifikat dibuat/diunduh — sama seperti sebelumnya |
| **Pratinjau data asli** | Di atas pratinjau, pilih **Asli: nama atlet — juara …** untuk melihat sertifikat sungguhan (nama, nomor, dan QR yang benar-benar terbit), selain **Contoh: juara/peserta** |

Kartu hijau **Ditata otomatis** di bawah pratinjau menjelaskan apa yang dikerjakan sistem (area isian, garis nama, posisi QR, warna).

### 2. Cara memakai
1. **Template Sertifikat** (Super Admin) → pilih **Kejuaraan** dan **Dipakai untuk** (atau biarkan *Semua kejuaraan* dan *Semua jenis*).
2. Klik **Pilih JPG / PNG — langsung ditata otomatis** dan pilih gambar desain (A4 mendatar 3508 × 2480 px disarankan).
3. Tunggu sebentar. Muncul pemberitahuan **Template terpasang & disimpan otomatis** dan pratinjau menampilkan nama contoh + QR di tempatnya.
4. Pilih **Asli: …** pada daftar contoh untuk memeriksa dengan data atlet sungguhan, lalu **Uji PDF**.
5. Selesai. Bila ada isian yang kurang pas, seret di pratinjau atau ubah angkanya di panel kanan, lalu klik **Simpan template**.
6. Tombol **Atur otomatis** (di atas) menata ulang semua isian dari awal — berguna setelah terlalu banyak geseran manual. Sistem meminta konfirmasi bila ada penyesuaian manual yang akan diganti.

### 3. Kapan TIDAK disimpan otomatis
Sistem tetap menata dan menampilkan pratinjau, tetapi menunggu Anda memeriksa lalu klik **Simpan template**, bila:

| Kondisi | Alasan |
|---------|--------|
| **Rasio gambar bukan A4** (mis. 4:3 atau persegi) | PDF akan tampak gepeng. Ganti gambar yang berukuran A4 |
| **Desain terlalu ramai** (tidak ada area kosong yang cukup, mis. foto/pola memenuhi halaman) | Letak standar dipakai dan ada peringatan **Periksa letak isian**. Geser isian ke tempat yang tepat |
| **Tidak ada tempat kosong untuk QR** | Letakkan QR secara manual |
| Resolusi di bawah 1000 × 700 px | Gambar ditolak; pakai gambar yang lebih besar |

### 4. Hal yang perlu diketahui
- **Isian lain tetap mati secara otomatis**: *Nama kejuaraan*, *Tempat & tanggal kejuaraan*, *Kota & tanggal terbit*, *Logo*, dan *Teks bebas* — karena desain umumnya sudah mencetak judul, nama kejuaraan, logo, dan tanda tangan. Centang bila desain Anda belum mencantumkannya.
- **Mengganti gambar** pada template yang sudah ada menata ulang semuanya dan menimpa letak lama (termasuk geseran manual). Sertifikat yang sudah terbit ikut tampil dengan desain baru saat diunduh, karena PDF dibuat saat itu.
- Analisis desain dikerjakan di browser admin, tanpa mengirim gambar ke layanan luar. Satu gambar selesai dianalisis dalam kurang dari satu detik.
- Penataan otomatis adalah perkiraan terbaik atas gambar Anda. Desain dengan hiasan tipis atau tulisan sangat samar bisa meleset sedikit — periksa pratinjau, lalu geser seperlunya.
- Nomor sertifikat dibuat saat sertifikat terbit (**E-Sertifikat → Terbitkan**). Pratinjau memakai contoh `SRT-KODEEVENT-00001` atau nomor asli bila Anda memilih **Asli: …**.
- Tidak ada perubahan pada Google Sheets maupun SQL Supabase.

### 5. Cara update dari 5.3.3
1. **Supabase**: tidak ada perubahan SQL.
2. **Apps Script**: ganti isi **`Rest.gs`** saja (hanya angka versi), lalu **Terapkan → Kelola deployment → ✏ → Versi baru**. `?action=ping` harus `"versi":"5.3.4"`.
3. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, dan `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
4. Uji: **Template Sertifikat** → **Pilih JPG / PNG** dengan desain Anda → pastikan muncul **Template terpasang & disimpan otomatis** → pilih **Asli: …** → **Uji PDF**.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Tidak ada tombol **Atur otomatis** / kartu **Ditata otomatis** | Frontend belum diperbarui → langkah 3, lalu Ctrl+Shift+R |
| Isian tertata tetapi tidak tersimpan, tombol **Simpan template** aktif | Gambar bukan A4 atau desain terlalu ramai (bagian 3). Periksa pratinjau lalu klik **Simpan template** |
| Nama tepat menimpa tulisan di desain | Tulisan itu terlalu samar untuk terdeteksi. Seret nama ke tempat yang benar atau klik **Atur otomatis** setelah menghapus tulisan samar dari desain |
| QR berupa kotak kosong di pratinjau | Pustaka QR belum selesai dimuat (butuh internet). Tunggu beberapa detik; pratinjau digambar ulang sendiri |
| Daftar **Asli: …** tidak ada | Belum ada e-sertifikat terbit untuk kejuaraan itu → **E-Sertifikat → Terbitkan** dulu |
| Teks tidak terbaca di latar bergambar | Ubah **Warna** isian di panel kanan, atau pakai desain dengan area teks yang polos |

---

## P. v5.3.5 — Layar Tayang (hanya skor & hasil, tanpa tampilan admin) + perbaikan galat "undefined" di wizard pendaftaran

### 1. Layar Tayang untuk TV / proyektor

**Untuk apa:** menampilkan skor dan hasil pertandingan yang sedang berlangsung di TV atau proyektor, **tanpa menu admin, tombol, atau isian apa pun**. Yang tampil hanya nama event, skor, dan hasil. Operator tetap mengisi skor di jendela admin; layar TV ikut berubah.

**Siapa:** **Super Admin** dan **Operator Skor**. Menu: **Skor Lapangan (FOP)** → tombol **Tayangkan ke layar** (di kepala halaman). Di dalam satu nomor ada juga tombol **Tayangkan nomor ini**.

**Pilihan tayangan**

| Pilihan | Yang tampil |
|---------|-------------|
| **Otomatis — semua partai yang sedang Live** (bawaan) | Kartu partai yang berstatus Live (merah di sisi Aka, biru di sisi Shiro, skor besar, babak, arena). Bila tidak ada yang berlangsung, layar menampilkan **Berikutnya** dan **Hasil terbaru**. |
| **Satu nomor pertandingan** | Bagan/liga: partai nomor itu (liga menampilkan klasemen grup). Waktu/jarak/penilaian juri: **tabel hasil** yang naik peringkat saat nilai dimasukkan (emas/perak/perunggu, penanda **MR** untuk rekor). |
| **Satu arena / tatami** | Hanya partai yang dijadwalkan di arena itu. Cocok untuk **satu layar per arena**. |

Pengaturan lain: **Tema** (*Gelap* disarankan untuk TV, *Terang* untuk ruangan sangat terang), **Ganti halaman tiap** 8/12/20/30 detik bila partai atau baris tidak muat satu layar, **Tampilkan nama sekolah / klub**, dan **Tampilkan "Berikutnya" dan hasil terbaru**. Ukuran huruf menyesuaikan jumlah kartu: satu partai tampil sangat besar, dua sampai enam partai dibagi rata. Rasio layar 16:9 maupun 4:3 didukung.

**Cara memasang di TV**
1. Colok kabel HDMI ke TV. Di Windows tekan **Windows + P** → **Perluas** (Mac: **Pengaturan Layar → Gunakan sebagai tampilan terpisah**).
2. Di panel admin: **Skor Lapangan (FOP)** → **Tayangkan ke layar** → pilih event dan pilihan tayangan → **Buka layar tayang**. Satu jendela baru terbuka.
3. **Seret jendela itu ke layar TV**, lalu tekan **F** (atau klik dua kali) untuk layar penuh.
4. Biarkan jendela admin di laptop dipakai mengisi skor. Layar TV berubah seketika (jendela yang sama dalam satu browser) atau dalam 5–10 detik (perangkat lain).

**TV memakai komputer/browser sendiri?** Di jendela **Tayangkan ke layar**, salin **Tautan layar** lalu buka di perangkat itu. Tautan tidak memerlukan login.

**Tombol di layar tayang:** gerakkan mouse, maka tombol **layar penuh**, **terang/gelap**, dan **muat ulang** muncul 3 detik lalu menghilang sendiri.

| Tombol keyboard | Fungsi |
|-----------------|--------|
| **F** | Layar penuh |
| **T** | Ganti tema terang/gelap |
| **R** | Muat ulang data sekarang |
| **←** / **→** | Halaman sebelumnya / berikutnya |

**Bentuk tautan** (bisa dibuat sendiri): `https://USERNAME.github.io/NAMA-REPO/?tayang=1&ev=ID_EVENT&mode=auto&tema=gelap`

| Parameter | Nilai |
|-----------|-------|
| `ev` | ID event (wajib untuk event tertentu) |
| `mode` | `auto` · `nomor` · `arena` |
| `kat` | ID nomor (untuk `mode=nomor`) |
| `arena` | nama arena persis seperti di jadwal (untuk `mode=arena`) |
| `tema` | `gelap` · `terang` |
| `rot` | detik ganti halaman, 5–120 |
| `inst` / `next` | `0` atau `1` (nama sekolah / "Berikutnya") |

**Hal yang perlu diketahui**
- **Hanya data publik.** Layar tayang membaca data yang sama dengan halaman publik, jadi **tidak pernah memuat kata sandi, NIK, atau berkas pribadi**. Siapa pun yang memegang tautannya bisa membuka layar yang sama, tetapi tidak bisa mengubah apa pun.
- Layar memperbarui diri tiap **5 detik** (Supabase) atau **10 detik** (Google Sheets) dan hanya mengunduh data bila ada perubahan. Untuk jumlah banyak layar sekaligus, pakai Supabase.
- Layar tidak padam selama ditayangkan (bila browser mendukung). **Jangan diminimalkan** dan jangan membiarkan komputer masuk mode tidur.
- Titik hijau di pojok kanan atas menandakan data segar; abu-abu berarti sambungan terputus (layar tetap menampilkan data terakhir lalu mencoba lagi).
- Pengaturan terakhir tersimpan di browser admin, jadi Anda tidak perlu memilih ulang tiap kali.
- Bila browser memblokir jendela baru, muncul pemberitahuan. Izinkan *pop-up* untuk situs ini, atau salin **Tautan layar** dan buka manual.
- Tidak ada perubahan pada Google Sheets maupun SQL Supabase.

### 2. Perbaikan: "undefined: No. KTA federasi wajib untuk … Putra" padahal atletnya Putri

**Gejala:** di wizard pendaftaran, tombol **Lanjut** gagal dengan pesan seperti *"undefined: No. KTA federasi wajib untuk Embu Tandoku Putra Kyu 6."*, padahal kartu atlet yang terlihat dan datanya sudah **Putri**.

**Penyebab:** wizard menyimpan **draf pilihan** di browser supaya tidak hilang bila halaman tertutup. Draf lama ternyata masih menyimpan **atlet yang sudah tidak ada** di akun (dihapus, diganti, atau didaftarkan ulang) beserta nomor Putra miliknya. Atlet seperti itu tidak punya kartu, jadi tidak terlihat, tetapi tetap ikut diperiksa saat **Lanjut**. Karena namanya tidak ditemukan, pesan galat menulis **"undefined"**. Pesan KTA muncul karena nomor Putra itu mewajibkan No. KTA federasi.

**Perbaikan (v5.3.5):** sebelum wizard dibuka dan sebelum setiap pemeriksaan, draf **dibersihkan otomatis**. Yang dibuang dari pilihan: atlet yang tidak ada lagi, atlet yang sudah terdaftar di event itu, atlet yang belum memenuhi syarat, nomor yang tidak sesuai jenis kelamin/umur, serta tim dan official yang sudah tidak berlaku. Bila ada yang dibuang, muncul pemberitahuan *"N atlet dari draf lama dibuang dari pilihan…"* — **periksa kembali pilihan atlet Anda**. Pilihan yang benar tetap dipertahankan. Pesan galat tidak lagi memuat kata "undefined".

**Bila pesan itu masih muncul di perangkat peserta:** minta muat ulang (**Ctrl+Shift+R**), lalu buka lagi **Daftar Event**. Draf lama dibersihkan sendiri pada saat itu.

### 3. Cara update dari 5.3.4
1. **Supabase**: tidak ada perubahan SQL.
2. **Apps Script**: ganti isi **`Rest.gs`** saja (hanya angka versi), lalu **Terapkan → Kelola deployment → ✏ → Versi baru**. `?action=ping` harus `"versi":"5.3.5"`.
3. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, dan `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
4. Uji: **Skor Lapangan (FOP)** → **Tayangkan ke layar** → **Buka layar tayang**. Pastikan tidak ada menu admin di jendela baru. Mulai satu partai (Live) dan isi skornya di jendela admin, lalu lihat skor berubah di jendela tayang.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Tidak ada tombol **Tayangkan ke layar** | Frontend belum diperbarui → langkah 3, lalu Ctrl+Shift+R. Tombol hanya untuk Super Admin dan Operator Skor |
| Jendela tayang tidak terbuka | Pop-up diblokir browser → izinkan pop-up, atau salin **Tautan layar** dan buka manual |
| Layar tayang menampilkan "Belum ada pertandingan" | Tidak ada partai Live dan tidak ada jadwal; periksa **Jadwal Partai** dan status partai. Pilih mode **Satu nomor** untuk melihat hasil yang sudah ada |
| Mode **Satu arena** tidak menampilkan apa-apa | Nama arena pada tautan tidak sama dengan nama di jadwal (mis. "Tatami 1" vs "Tatami1") → pilih dari daftar di jendela **Tayangkan ke layar** |
| Skor di TV terlambat | Perangkat lain memperbarui tiap 5–10 detik. Tekan **R** untuk memuat ulang sekarang. Titik abu-abu = sambungan internet TV terputus |
| Layar TV menampilkan tema terang padahal diatur gelap | Tombol **T** ditekan; tema diatur ulang lewat tautan (`tema=gelap`) |
| Layar jadi gelap/tidur sendiri | Pengaturan daya komputer/TV → matikan mode tidur layar selama acara |
| Galat "undefined: No. KTA …" masih muncul | Tampilan masih versi lama → langkah 3, lalu Ctrl+Shift+R di perangkat peserta |


---

## Q. v5.3.6 — Impor Hasil Resmi (SIMPERKEMI "Detail Peraih Medali")

### 1. Untuk apa
Hasil resmi dari panitia (PDF **GMS SIMPERKEMI — Detail Peraih Medali**) biasanya sudah jadi sebelum atau sesudah acara. Mengetik ulang 300 baris ke podium satu per satu rawan salah. Menu **Impor Hasil Resmi** memasukkan semuanya sekaligus: **podium emas/perak/perunggu, peringkat, nilai (Babak 1 / Final / Nilai Akhir), dan klasemen medali** (per atlet, dojo, dan sekolah) terhitung ulang otomatis.

**Siapa:** **Super Admin** dan **Operator Skor**. Menu: **Impor Hasil Resmi** (di bawah **Jadwal Partai**).

> **Data Kejuaraan Shorinji Kempo Pelajar se-Jabodetabek 2026 sudah disiapkan.** PDF "Detail Peraih Medali" (53 nomor, 302 baris) sudah dibaca dan disimpan sebagai berkas **`hasil-jbd26-simperkemi.csv`** (juga `.json`) yang ikut di paket update. Jumlah medalinya sama dengan PDF: **53 emas, 52 perak, 52 perunggu**. Anda tinggal mengunggahnya di menu ini.

### 2. Langkah memakai
1. Buka **Impor Hasil Resmi**. Pilih **Event tujuan** (mis. *Kejuaraan Shorinji Kempo Pelajar se-Jabodetabek 2026*).
2. **Berkas hasil** → pilih `hasil-jbd26-simperkemi.csv`. Muncul tanda **302 baris • 53 nomor**.
3. Pilih apakah atlet yang belum ada di event boleh **dibuat otomatis**:
   - **Dicentang** (disarankan bila peserta event ini belum dimasukkan ke sistem): atlet yang tidak ditemukan dibuat sebagai atlet baru, **otomatis terdaftar (disetujui)** pada nomornya, lengkap dengan sekolahnya.
   - **Tidak dicentang**: hanya atlet yang sudah terdaftar yang dipasangkan; sisanya **dilewati**.
4. Klik **Pindai (belum menulis apa pun)**. Sistem hanya menghitung rencana dan menampilkan:
   - **Nomor** — berapa yang cocok dengan nomor yang sudah ada dan berapa yang akan dibuat sebagai nomor baru;
   - **Atlet cocok / Perlu dicek / Atlet baru / Dilewati**.
5. Buka tab **Perlu dicek** dan periksa nomor yang ditandai. Untuk tiap nama tersedia pilihan:
   - **Otomatis** (pilihan sistem), atau salah satu **kandidat** atlet yang mirip (lengkap dengan sekolah dan persen kemiripan),
   - **Lewati** (jangan dimasukkan), atau **Buat atlet baru**.
   Di tiap nomor juga ada pilihan **Masukkan ke nomor** bila pencocokan nomor otomatis salah.
6. Klik **Terapkan ke event** → baca ringkasannya → **Ya, terapkan**. Selesai: muncul rekap emas/perak/perunggu, jumlah hasil lengkap, atlet baru, dan nomor baru. Tombol **Lihat klasemen medali** membuka halaman publik.

**Aman diulang.** Menerapkan berkas yang sama dua kali **tidak menggandakan** apa pun: hasil dan skor pada nomor yang sama diganti, atlet/sekolah/nomor yang sudah dibuat dikenali lagi.

### 3. Aturan yang dipakai (harap dibaca)

| Hal | Perlakuan |
|-----|-----------|
| **Medali** | Hanya dari kolom *Keterangan* berbunyi **MEDALI EMAS / PERAK / PERUNGGU**. Baris **"PERINGKAT 3"** (tanpa kata medali) tetap tersimpan sebagai peringkat tetapi **tidak masuk klasemen medali**, sesuai PDF. |
| **Podium nomor** | Hanya peraih medali yang masuk **Podium**. Peringkat 4 dan seterusnya tersimpan di **Skor** (halaman nomor publik menampilkan peringkat, Babak 1, Final, dan nilai akhir). |
| **Nomor Randori** | Hanya podium (tidak ada skor), sesuai PDF. |
| **Tim (Embu Berpasangan / Beregu)** | Semua anggota tim mendapat medali yang sama; di klasemen medali dihitung **satu medali per tim**. Nama anggota di berkas dipisah ` / `. |
| **Pencocokan nomor** | Berdasarkan jenis, putra/putri, kelompok (Kelas 1–2 SD, 3–4 SD, 5–6 SD, SMP, SMA), kyu, dan kelas berat. Nomor PDF yang menggabungkan beberapa kelompok (mis. *Embu Beregu Kelas 3–6 SD*) atau kyu yang tidak ada di sistem dibuat sebagai **nomor baru** dengan kode `KAT-<kode event>-H<nomor>`. |
| **Pencocokan atlet** | Nama dibandingkan tanpa tanda kurung/sabuk, huruf besar-kecil, dan urutan kata; nama sekolah disamakan (**SDN** = **SD Negeri**, dst.). **Cocok** = sama persis; **Mirip** = hampir sama (mis. *Muhamad* ↔ *Muhammad*) → sistem memilihkan tetapi **periksa**; **Nama kembar** = nama & sekolah sama pada dua atlet → **tidak ditebak**, harus Anda pilih (bila dibiarkan, entri dilewati dan muncul peringatan). |
| **Podium yang sudah ada** | Podium nomor yang ikut diimpor **diganti** hasil impor. Nomor yang tidak ada di berkas tidak disentuh. |
| **Nilai** | Disimpan apa adanya (mis. `258/152/86`, `260/158/86/54 (W)`); angka pertama dipakai untuk peringkat. Bila Anda membuka lagi nomor itu di FOP dan menyimpan ulang, peringkat dihitung ulang dari nilai oleh sistem. |

### 4. Format berkas (bila membuat sendiri)
CSV (pemisah `;` `,` atau Tab; boleh ber-BOM dan berkutip) atau JSON dengan kolom:

| Kolom | Isi |
|-------|-----|
| `No` | nomor urut pertandingan di berkas (angka) |
| `Jenis` | `Embu` atau `Randori` |
| `Nomor` | nama nomor, mis. `Embu Tandoku Putra Kyu 8 - Kyu 6 (Kelas 1 - 2 SD)` |
| `Kontingen` | sekolah/klub |
| `Nama` | nama atlet (tim: nama dipisah ` / `); tanda kurung `(6 KYU)` / `(Minarai)` dibaca sebagai sabuk |
| `Babak1` · `Final` · `NilaiAkhir` | nilai (boleh kosong) |
| `Keterangan` | mis. `MEDALI EMAS (JUARA 1)`, `PERINGKAT 4` |
| `Peringkat` | angka |

Tombol **Unduh contoh format** memberi berkas contoh. Maksimal 2.000 baris per impor.

### 5. Hal yang perlu diketahui
- **Impor ini berjalan di panel admin Anda**, bukan di server pembuat paket. Hasil baru masuk ke sistem **setelah Anda menjalankan langkah 2 di atas** pada situs Anda sendiri.
- **Pindai tidak menulis apa pun.** Bila ragu, pindai dulu dan periksa.
- Nama atlet yang salah ketik parah (kemiripan di bawah ±88%) tidak dianggap mirip → muncul sebagai **Tidak ditemukan**; pilih **Buat atlet baru** atau **Lewati**.
- Atlet yang dibuat otomatis hanya memuat **nama, sekolah, sabuk, dan jenjang**. Lengkapi NIK/NISN/tanggal lahir di **Data Master** bila diperlukan (mis. untuk sertifikat).
- Setelah impor, **E-Sertifikat → Terbitkan** dapat langsung dipakai untuk peraih medali.
- Tidak ada perubahan pada Google Sheets (struktur) maupun SQL Supabase; sheet dan kolom yang dipakai sudah ada.

### 6. Cara update dari 5.3.5
1. **Supabase**: tidak ada perubahan SQL.
2. **Apps Script**: ganti isi **`Kode.gs`**, **`Fitur52.gs`**, dan **`Rest.gs`** (folder `update-backend`), lalu **Terapkan → Kelola deployment → ✏ → Versi baru**. `?action=ping` harus `"versi":"5.3.6"`.
3. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, dan `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
4. Uji: buka **Impor Hasil Resmi** → pilih event → unggah `hasil-jbd26-simperkemi.csv` → **Pindai**. Harus muncul **53 nomor** dan **302 baris**. Lanjutkan ke **Terapkan** bila rencananya sudah benar.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Menu **Impor Hasil Resmi** tidak ada | Frontend belum diperbarui → langkah 3, lalu Ctrl+Shift+R. Menu hanya untuk Super Admin dan Operator Skor |
| "Aksi tidak dikenal" saat **Pindai** | Backend belum diperbarui → ganti `Kode.gs` dan `Fitur52.gs`, lalu **Versi baru** |
| "Kolom wajib tidak ditemukan" | Judul kolom tidak memuat `No`, `Nomor`, dan `Nama`. Pakai berkas contoh |
| Tombol **Pindai** tidak bisa diklik | Event belum dipilih atau berkas belum dibaca |
| Banyak nama **Tidak ditemukan** | Peserta event belum dimasukkan ke sistem → centang **Buat atlet baru bila tidak ditemukan**, atau impor biodata dulu |
| Satu nama muncul **Nama kembar** | Dua atlet bernama sama di sekolah sama → pilih yang benar di daftar, atau **Lewati** |
| Medali berlebih/kurang dibanding PDF | Periksa baris dengan keterangan **PERINGKAT 3** (bukan medali) dan entri yang **dilewati** di rekap hasil |
| Podium lama hilang | Disengaja: podium nomor yang diimpor diganti. Impor ulang berkas yang benar untuk mengembalikannya |

---

## R. v5.3.7 — Kelola Sertifikat: ubah isi, hapus satu, hapus terpilih, hapus semua

### 1. Untuk apa
Sertifikat yang sudah terbit kadang perlu **direvisi**: nama atlet salah ketik, nama sekolah kurang tepat, juaranya tertukar, atau tanggal terbit keliru. Sebelumnya sertifikat hanya bisa dihapus satu per satu. Kini daftar **Sertifikat terbit** di menu **E-Sertifikat** punya:

| Aksi | Cara | Siapa |
|------|------|-------|
| **Cari & saring** | Pilih **Event**, **Jenis** (prestasi/partisipasi), **Bentuk** (digital/berkas), atau ketik nama / nomor sertifikat | Super Admin, Operator Skor |
| **Ubah isi** | Ikon pensil di baris sertifikat → ubah → **Simpan perubahan** | Super Admin, Operator Skor |
| **Hapus satu** | Ikon tempat sampah di baris → konfirmasi | Super Admin, Operator Skor |
| **Hapus terpilih** | Centang beberapa baris (atau **Pilih semua hasil**) → **Hapus terpilih** (maks. 500 sekali hapus) | Super Admin, Operator Skor |
| **Hapus semua…** | Pilih event/jenis/bentuk → ketik **HAPUS** → **Hapus semua** | **Hanya Super Admin** |

### 2. Yang bisa diubah
**Sertifikat digital (ber-QR):**
- **Nama di sertifikat** dan **Sekolah/instansi di sertifikat** — hanya mengubah tulisan di sertifikat itu. **Data atlet tidak ikut berubah.** Dikosongkan = kembali mengikuti data atlet. Bila ejaan salah di banyak tempat, perbaiki di **Data Master** saja: semua sertifikat digitalnya otomatis ikut benar.
- **Jenis** (prestasi/partisipasi), **Peringkat** (Juara 1–3), **Nomor lomba**, **Tanggal terbit**, **Nomor sertifikat**.
- **Pratinjau PDF** menampilkan hasil sebelum disimpan.

**Sertifikat berkas (unggahan):** jenis, tanggal, nomor, dan **Ganti berkas** (berkas lama otomatis dibuang dari Google Drive). Nama di berkas tidak bisa diedit karena sudah berupa gambar; unggah berkas yang sudah benar.

Centang **Kabari atlet lewat email** bila atlet perlu diberi tahu (terkirim hanya jika atlet punya email).

### 3. Aturan yang dijaga sistem
- **Nomor sertifikat harus unik** (huruf besar/kecil dianggap sama), 3–60 karakter: huruf, angka, minus (-), garis bawah (_), tanpa spasi dan titik.
- **Mengubah nomor** membuat kode QR dihitung ulang. QR dan salinan cetak dengan **nomor lama tidak lagi sah** saat dipindai — cocok untuk revisi, tetapi jangan dilakukan bila sertifikat lama sudah dibagikan dan masih dipakai.
- Sertifikat yang pernah direvisi menampilkan lencana **Rev. N**, dan halaman verifikasi QR publik menambahkan baris **Revisi ke-N · diperbarui tanggal …**. Nama yang tampil di verifikasi adalah nama hasil revisi.
- Prestasi wajib punya **peringkat 1–3** dan **nomor lomba**. Atlet tidak boleh punya dua sertifikat yang sama (jenis + nomor lomba yang sama).
- **Nomor otomatis tidak dipakai ulang.** Sertifikat yang dihapus tidak membuat nomor lamanya diberikan ke orang lain; penerbitan berikutnya melanjutkan nomor tertinggi. Pada **Hapus semua** ada pilihan **Mulai penomoran dari 00001 lagi** — pakai hanya bila belum ada sertifikat yang dicetak atau dibagikan.
- Semua perubahan dan penghapusan tercatat di **log aktivitas** (siapa, kapan, apa yang berubah).
- Setelah menghapus sertifikat digital, tombol **Terbitkan** dapat membuat sertifikat baru (dengan nomor baru) selama data hasil/pendaftarannya masih ada. Mengubah **jenis**, **peringkat**, atau **nomor lomba** pada sertifikat membuat **Terbitkan** menganggap kombinasi semula belum punya sertifikat dan menerbitkan yang baru; jika tidak diinginkan, ubah juga datanya di **Hasil**.

### 4. Hal yang perlu diketahui
- **Hapus semua tidak bisa dibatalkan.** Cadangkan dulu bila ragu (**Pengaturan → Pemeliharaan → Cadangkan database**).
- Sertifikat berkas yang dihapus ikut membuang berkasnya dari Google Drive (maksimal beberapa detik per hapusan; bila banyak sekali, berkas yang belum sempat dibuang diberitahukan pada pesan hasil dan bisa dihapus manual dari folder sertifikat — tidak mengganggu sistem).
- Pembaruan ini **menambah 4 kolom** di sheet **Sertifikat** (`NamaCetak`, `InstansiCetak`, `Revisi`, `Diubah`). Isi lama tidak berubah.

### 5. Cara update dari 5.3.6
1. **Supabase** (hanya bila memakai Supabase): jalankan ulang **`SETUP_SUPABASE.sql`** (folder `update-supabase`) di **SQL Editor → Run**. Aman diulang; ini menambah 4 kolom di tabel `Sertifikat`.
2. **Apps Script**: ganti isi **`Kode.gs`**, **`Cabor.gs`**, **`Fitur52.gs`**, dan **`Rest.gs`** (folder `update-backend`).
3. Pilih fungsi **`setupAppEnvironment`** → **▷ Jalankan** (menambah 4 kolom di sheet `Sertifikat`; data dan rahasia **tidak** ditimpa). Tunggu log `✅ Setup selesai.`
4. **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**. `?action=ping` harus `"versi":"5.3.7"`.
5. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
6. Uji: buka **E-Sertifikat** → gulir ke **Sertifikat terbit** → klik ikon pensil pada satu sertifikat → ubah **Nama di sertifikat** → **Simpan perubahan**. Baris itu harus menampilkan lencana **ejaan diubah** dan **Rev. 1**.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Daftar sertifikat tidak punya ikon pensil, kotak centang, atau penyaring | Frontend belum diperbarui → langkah 5, lalu Ctrl+Shift+R |
| "Aksi tidak dikenal" saat Simpan / Hapus terpilih / Hapus semua | Backend belum diperbarui → ganti 4 berkas lalu **Versi baru** (langkah 2–4) |
| Perubahan nama tersimpan tetapi hilang / kolom `Revisi` tidak ada di sheet | `setupAppEnvironment` belum dijalankan → langkah 3 |
| Mode Supabase: galat *column "NamaCetak" does not exist* | `SETUP_SUPABASE.sql` belum dijalankan ulang → langkah 1 |
| Tombol **Hapus semua…** tidak tampil | Hanya Super Admin yang boleh. Operator Skor tetap bisa Ubah, Hapus satu, dan Hapus terpilih |
| "Nomor … sudah dipakai sertifikat lain" | Pilih nomor lain; nomor harus unik |
| "Atlet ini sudah punya sertifikat …" | Ubahan membuat dua sertifikat yang sama untuk satu atlet; hapus yang lain dulu atau pilih jenis/nomor lomba berbeda |
| QR sertifikat cetak lama menyatakan "tidak terdaftar" | Nomor sertifikatnya diubah → cetak ulang dari versi terbaru |
| Hapus berkas: pesan "n berkas di Google Drive belum terbuang" | Tidak memengaruhi sistem; hapus manual dari folder sertifikat di Drive bila perlu |

---

## S. v5.3.8 — Sertifikat Petugas: panitia, wasit, juri, dan tim medis

### 1. Untuk apa
Sampai v5.3.7 sertifikat hanya untuk **atlet**. Kini orang yang bekerja di balik pertandingan juga bisa mendapat sertifikat resmi ber-nomor dan ber-QR, dengan tulisan **"sebagai PANITIA / WASIT / JURI / TIM MEDIS"** dan peran/jabatan masing-masing (mis. *Wasit Lapangan*, *Dokter Pertandingan*, *Ketua Pelaksana*).

### 2. Cara menerbitkan
Buka **E-Sertifikat** → kartu **Sertifikat panitia, wasit, juri & tim medis** (di bawah kartu *E-sertifikat digital ber-QR*) → pilih **event**. Ada dua cara:

| Cara | Langkah | Cocok untuk |
|------|---------|-------------|
| **Dari ID Card** | Klik **Terbitkan dari ID Card**. Sistem mengambil semua ID Card **aktif** berkategori **Panitia, Wasit, Juri, Medis** pada event itu. Jabatan di kartu menjadi peran di sertifikat. Kartu berkategori Media, Keamanan, Tamu, dan kartu yang dibatalkan **tidak** ikut. | Petugas yang sudah dibuatkan ID Card |
| **Tempel daftar nama** | Klik **Tempel daftar nama…** → pilih **Jenis** → tempel daftar (satu orang per baris) → cek pratinjau → **Terbitkan**. | Petugas yang belum punya ID Card, atau daftar dari Excel |

**Format daftar tempel.** Bisa langsung disalin dari Excel (kolom *Nama · Peran · Instansi*). Pemisah antar kolom: tab, `|` atau `;`. Peran dan instansi boleh kosong; isi **Peran bawaan** / **Instansi bawaan** di atas daftar bila semua orang sama. Nomor urut di depan nama (`1.` `2.`) dan baris judul (*Nama, Peran, Instansi* / *No, Nama, …*) diabaikan otomatis.

Contoh:
```
Bambang Susilo | Wasit Lapangan | PB PERKEMI DKI
Dewi Anggraini
dr. Hendra, Sp.OT | Dokter Pertandingan
```

### 3. Aturan yang dijaga sistem
- **Tidak ada dobel.** Menekan tombol dua kali, atau menempel daftar yang sama lagi, tidak menerbitkan ulang: orang + jenis + peran yang sudah punya sertifikat dilewati, dan hasilnya dilaporkan ("n baru, n dilewati"). Pratinjau pada jendela tempel menandai nama yang akan dilewati.
- **Maksimal 500 nama** sekali terbit.
- Nomor otomatis **`SRT-KODEEVENT-00001`** (urutan yang sama dengan sertifikat atlet; nomor yang pernah dipakai **tidak dipakai ulang**). Setiap sertifikat punya **QR** yang membuka halaman keaslian publik: nama, instansi, event, jenis (*Sertifikat Wasit*, dst.), peran, dan tanggal terbit.
- Sertifikat petugas selalu **digital** (dibuat di browser, tidak memakai kuota Google Drive) dan **tidak mengirim email** — bagikan lewat PDF atau cetak.
- Semua penerbitan, perubahan, dan penghapusan tercatat di **log aktivitas**.

### 4. Mengubah, menghapus, dan mengunduh
Semuanya lewat daftar **Sertifikat terbit** yang sama dengan sertifikat atlet:
- **Saring** pada kotak *Jenis*: *Semua petugas*, *Panitia*, *Wasit*, *Juri*, *Tim Medis* (atau *Semua atlet*). Kotak cari juga mencari **peran**.
- **Ubah** (ikon pensil): nama penerima, instansi, **peran/jabatan**, jenis (antar-peran petugas), tanggal, nomor. Menjadikan seseorang kembar dengan sertifikat lain (nama + peran + jenis sama) ditolak. Mengubah nomor membuat QR/cetak lama tidak sah — sama seperti sertifikat atlet.
- **Hapus satu**, **Hapus terpilih**, dan **Hapus semua…** (khusus Super Admin; pilih *Semua petugas* agar sertifikat atlet aman).
- **PDF**: tombol **PDF** di tiap baris untuk satu sertifikat; atau centang beberapa (**Pilih semua hasil**) → **Unduh PDF terpilih** menghasilkan **satu berkas PDF berisi semua halaman**, siap dicetak sekaligus. Bila lebih dari 25 sertifikat, otomatis dipecah menjadi beberapa berkas (izinkan unduhan berganda bila browser bertanya).

### 5. Desain sertifikat
Tanpa pengaturan apa pun, sistem memakai **desain standar** (judul *SERTIFIKAT*, "diberikan kepada", nama, "sebagai WASIT", peran, instansi, event, tanggal, nomor, QR). Untuk desain sendiri, Super Admin membuka **Template Sertifikat**, memilih kejuaraan, lalu pada **Dipakai untuk** memilih:

| Pilihan | Dipakai oleh |
|---------|--------------|
| **Semua petugas** | panitia, wasit, juri, dan tim medis sekaligus |
| **Panitia / Wasit / Juri / Tim Medis** | hanya jenis itu (mengalahkan *Semua petugas*) |
| **Semua jenis (atlet & petugas)** | juga dipakai petugas bila tidak ada template petugas |

Urutan pemilihan: template **kejuaraan + jenis** → **kejuaraan + Semua petugas** → **kejuaraan + Semua jenis** → pengaturan **bawaan (semua kejuaraan)** dengan urutan yang sama → desain standar. Pada kotak pratinjau tersedia contoh data petugas; tersedia juga isian **{peran}** dan **{jenis}**.

### 6. Hal yang perlu diketahui
- Pembaruan ini **menambah 2 kolom** di sheet **Sertifikat** (`Peran`, `KartuID`). Isi lama tidak berubah; sertifikat atlet berjalan seperti biasa.
- Template **"Semua jenis"** yang sudah dibuat untuk atlet **ikut dipakai petugas** sampai Anda membuat template petugas. Bila tidak ingin itu, buat template **Semua petugas**.
- Nama **Cabor** pada sertifikat petugas diisi hanya bila event memiliki satu cabor; untuk event multi-cabor tidak ditampilkan agar tidak keliru.
- Pada daftar tempel, dua orang **bernama sama tetapi peran berbeda** (mis. *Wasit Lapangan* dan *Wasit Garis*) dianggap dua sertifikat.

### 7. Cara update dari 5.3.7
1. **Supabase** (hanya bila memakai Supabase): jalankan ulang **`SETUP_SUPABASE.sql`** (folder `update-supabase`) di **SQL Editor → Run**. Aman diulang; menambah 2 kolom di tabel `Sertifikat`.
2. **Apps Script**: ganti isi **`Kode.gs`**, **`Cabor.gs`**, **`Fitur52.gs`**, dan **`Rest.gs`** (folder `update-backend`).
3. Pilih fungsi **`setupAppEnvironment`** → **▷ Jalankan** (menambah kolom `Peran` dan `KartuID`; data dan rahasia **tidak** ditimpa). Tunggu log `✅ Setup selesai.`
4. **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**. `?action=ping` harus `"versi":"5.3.9"`.
5. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
6. Uji: buka **E-Sertifikat** → kartu **Sertifikat panitia, wasit, juri & tim medis** → klik **Tempel daftar nama…**, pilih *Wasit*, ketik satu nama → **Terbitkan**. Sertifikatnya muncul di daftar **Sertifikat terbit** dengan lencana **Wasit**; klik **PDF** untuk melihat hasilnya.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Kartu "Sertifikat panitia, wasit, juri & tim medis" tidak ada | Frontend belum diperbarui → langkah 5, lalu Ctrl+Shift+R |
| "Aksi tidak dikenal" saat menerbitkan | Backend belum diperbarui → ganti 4 berkas lalu **Versi baru** (langkah 2–4) |
| Nama terbit tetapi peran kosong / kolom `Peran` tidak ada di sheet | `setupAppEnvironment` belum dijalankan → langkah 3 |
| Mode Supabase: galat *column "Peran" does not exist* | `SETUP_SUPABASE.sql` belum dijalankan ulang → langkah 1 |
| Ringkasan menulis "belum ada kartu petugas di event ini" | Belum ada ID Card aktif berkategori Panitia/Wasit/Juri/Medis pada event itu → buat di menu **ID Card**, atau pakai **Tempel daftar nama…** |
| "Tidak ada sertifikat baru: semua … sudah punya sertifikat" | Memang sudah terbit semua (tidak dobel). Untuk menerbitkan lagi, hapus yang lama atau ubah perannya |
| Tombol Terbitkan pada jendela tempel nonaktif | Daftar kosong, melebihi 500 nama, atau semua nama sudah punya sertifikat jenis itu |
| Sertifikat petugas memakai desain atlet | Ada template **Semua jenis** → buat template **Semua petugas** (atau per peran) di **Template Sertifikat** |
| Petugas tidak menerima email | Memang tidak dikirim — unduh PDF (satuan atau gabungan) lalu bagikan/cetak |

---

## T. v5.3.9 — Rekap & Daftar Juara untuk kroscek

### 1. Untuk apa
Sebelum klasemen medali diumumkan dan sertifikat prestasi dicetak, panitia perlu memastikan **siapa juara tiap nomor** sudah benar. Menu **Rekap & Daftar Juara** mengumpulkan semuanya di satu tempat dan **memeriksa sendiri** hal-hal yang biasanya terlewat. Menu ini **hanya membaca** data; tidak mengubah podium, skor, atau klasemen (kecuali tombol *Hitung ulang klasemen medali* milik Super Admin).

Buka **Rekap & Daftar Juara** (di bawah *Jadwal Partai*) → pilih **event**. Dapat dibuka oleh **Super Admin, Operator Skor, dan Verifikator Berkas**.

### 2. Tiga tab
| Tab | Isi |
|-----|-----|
| **Daftar juara** | Satu baris per nomor: **Juara 1, 2, 3** beserta sekolah, dojo, nilai, status pendaftaran, dan status sertifikat tiap juara; status nomor (*Bersih / Periksa / Perbaiki / Juara belum ditetapkan / Belum ada pendaftar*); dan tombol **Tandai** sudah dikroscek. Dapat dicari (nomor, nama atlet, sekolah) dan disaring per cabor atau status. |
| **Rekap medali** | Klasemen **sekolah**, **dojo**, **atlet**, dan **per cabor** (emas, perak, perunggu, total, poin). Dihitung dengan cara yang **sama persis** dengan klasemen di situs publik. |
| **Temuan kroscek** | Daftar semua hal yang perlu dicek, berurut dari yang terpenting. Tombol **Lihat nomor** membuka nomor terkait lengkap dengan rinciannya. |

Di bagian atas ada ringkasan: nomor yang sudah ada juara, medali yang dibagikan, jumlah temuan, dan jumlah nomor yang sudah dikroscek. Tombol **Cetak** (dengan kolom tanda tangan *Dikroscek oleh / Disahkan oleh*) dan **Unduh Excel** (6 lembar: daftar juara, rekap sekolah, dojo, atlet, cabor, temuan) tersedia di kanan atas.

### 3. Yang diperiksa otomatis
| Tingkat | Temuan | Artinya |
|---------|--------|---------|
| **Perbaiki** | Juara tanpa pendaftaran | Atlet tercatat juara di nomor yang tidak ia daftar (salah pilih atlet?) |
| | Juara dengan pendaftaran ditolak | Pendaftarannya ditolak tetapi ia tercatat juara |
| | Jenis kelamin tidak sesuai nomor | Atlet putra di nomor putri atau sebaliknya |
| | Podium bolong | Juara 3 terisi padahal Juara 2 kosong, dst. |
| | Atlet di dua peringkat · Peringkat di luar 1–3 · Atlet tidak ada di data · Hasil tanpa nomor yang cocok | Salah input atau data yang sudah terhapus |
| | Klasemen medali tidak sinkron | Klasemen di situs berbeda dengan podium (lihat bagian 5) |
| **Periksa** | Juara belum ditetapkan | Sudah ada pendaftar atau skor, podium belum diisi |
| | Podium belum lengkap | Peserta cukup banyak, tetapi juara yang tercatat lebih sedikit |
| | Lebih dari satu juara di satu peringkat | Wajar bila seri atau dua perunggu; pastikan bukan salah input |
| | Pendaftaran juara belum disetujui · Data atlet belum lengkap (NISN, tgl lahir, sekolah, jenis kelamin) | Selesaikan sebelum sertifikat dicetak |
| | Podium berbeda dengan peringkat skor · Peringkat sertifikat tidak sama · Sertifikat prestasi tanpa podium | Dua sumber saling bertentangan; tentukan mana yang benar |
| **Info** | Sertifikat prestasi belum terbit | Pengingat saja |

Daftar lengkap beserta saran perbaikan ada di tab **Temuan kroscek** → **Arti setiap temuan**. Nomor beregu/berpasangan dihitung **satu entri per tim**, sehingga dua anggota satu tim tidak dianggap dua juara.

### 4. Menandai "sudah dikroscek"
- Klik **Tandai** pada baris nomor (atau centang beberapa nomor → **Tandai sudah dikroscek**). Isi **catatan** bila perlu (mis. *cocok dengan berita acara*). Nama penanda dan waktunya tercatat.
- Bila nomor masih punya temuan **Perbaiki**, sistem mengingatkan, tetapi tanda tetap boleh diberikan.
- **Tanda dicabut otomatis bila podium berubah.** Jika sesudah ditandai podium nomor itu diganti, statusnya menjadi **Podium berubah** dan masuk ke ringkasan, sehingga tidak ada nomor yang lolos tanpa dicek ulang. Klik **Tandai ulang** setelah memeriksa podium yang baru.
- **Batalkan** menghapus tanda. Tanda tersimpan di server per event, sehingga terlihat oleh semua admin yang berwenang, dan tercatat di **Log Aktivitas** (*JuaraCek*).

### 5. Klasemen belum sinkron
Klasemen medali di situs disimpan terpisah dari podium dan diperbarui setiap podium disimpan lewat Skor Lapangan atau Impor Hasil Resmi. Bila data diubah dengan cara lain (mis. langsung di Google Sheets) klasemen bisa tertinggal. Tab **Rekap medali** akan menampilkan peringatan merah *"Klasemen di situs belum sinkron dengan podium"*. **Super Admin** menekan **Hitung ulang klasemen medali** untuk memperbaikinya; Operator Skor dan Verifikator diminta menghubungi Super Admin.

### 6. Hal yang perlu diketahui
- **Tidak ada kolom, sheet, atau tabel baru** dan tidak ada langkah SQL. Tanda kroscek disimpan di pengaturan event (`juara_cek_<ID event>`), tidak dikirim ke browser pengunjung.
- Rekap dihitung di server setiap kali halaman dibuka atau **Segarkan** ditekan. Event dengan ratusan nomor tetap cepat, tetapi hasilnya adalah foto keadaan saat itu; tekan **Segarkan** setelah ada perubahan skor.
- Temuan **Periksa/Perbaiki** hanyalah petunjuk, bukan kesalahan pasti. Contoh: nomor yang sengaja memiliki dua juara 1 (seri), atau atlet yang didaftarkan lewat jalur lain, akan muncul sebagai temuan dan cukup ditandai **sudah dikroscek** setelah diperiksa.
- Hasil impor resmi (SIMPERKEMI) yang menulis **"PERINGKAT 3" tanpa medali** akan muncul sebagai *Podium berbeda dengan peringkat skor* — memang demikian karena peringkat 3 tersebut tidak masuk klasemen medali.
- Kriteria penilaian resmi PERKEMI **tidak** diperiksa menu ini; ia hanya mencocokkan data yang sudah ada di sistem.

### 7. Cara update dari 5.3.8
1. **Supabase**: tidak perlu menjalankan SQL (tidak ada kolom baru).
2. **Apps Script**: ganti isi **`Kode.gs`**, **`Fitur52.gs`**, dan **`Rest.gs`** (folder `update-backend`; `Cabor.gs` tidak berubah tetapi disertakan agar set berkas konsisten).
3. **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**. `?action=ping` harus `"versi":"5.3.9"`. (Tidak perlu menjalankan `setupAppEnvironment`.)
4. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
5. Uji: buka **Rekap & Daftar Juara** → pilih event → tab **Daftar juara** menampilkan nomor yang sudah ada juaranya; tab **Temuan kroscek** menampilkan hal yang perlu dicek.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Menu "Rekap & Daftar Juara" tidak ada | Frontend belum diperbarui → langkah 4, lalu Ctrl+Shift+R. Admin Keuangan memang tidak melihat menu ini |
| "Aksi tidak dikenal: juara.rekap" | Backend belum diperbarui → ganti 3 berkas lalu **Versi baru** (langkah 2–3) |
| Daftar kosong padahal pertandingan sudah selesai | Filter bawaan *Sudah ada juara* menyembunyikan nomor tanpa podium; ubah **Tampilkan** menjadi *Semua nomor*. Podium belum diisi → isi di Skor Lapangan atau Impor Hasil Resmi |
| Temuan "Juara tanpa pendaftaran" muncul untuk hasil impor | Atlet hasil impor dibuat tanpa pendaftaran di nomor itu. Bila memang benar, tandai sudah dikroscek; bila tidak, perbaiki podium |
| "Klasemen di situs belum sinkron dengan podium" | Super Admin menekan **Hitung ulang klasemen medali** di tab Rekap medali |
| Tanda berubah menjadi "Podium berubah" | Podium diubah setelah ditandai — periksa podium baru lalu **Tandai ulang** |

---

## U. v5.4.0 — Cek Peserta: nama, total peserta, dan edit data peserta

### 1. Untuk apa
Menu **Cek Peserta** menjawab tiga pertanyaan panitia: **siapa saja pesertanya** (daftar nama), **berapa totalnya** (per status, putra/putri, sekolah, dojo, nomor), dan **bagaimana memperbaiki data yang salah ketik** (nama, NIK, NISN, tanggal lahir, sekolah, dojo, dan seterusnya) tanpa harus membuka Google Sheets.

Buka **Cek Peserta** (di bawah *Data Master*) → pilih **event** (atau *Semua event*). Dapat dibuka oleh **Super Admin, Operator Skor, dan Verifikator Berkas**. Admin Keuangan tidak melihat menu ini karena tidak membutuhkan biodata.

### 2. Ringkasan angka (lima kartu di bagian atas)
| Kartu | Isi |
|-------|-----|
| **Atlet terdaftar** | Total atlet yang mendaftar di event itu (**disetujui + menunggu**, ditolak ditampilkan terpisah), jumlah **belum daftar** dari seluruh data induk, dan **kuota event** beserta sisanya (merah bila melebihi) |
| **Putra / Putri** | Jumlah atlet putra dan putri; bila ada yang jenis kelaminnya belum diisi, jumlahnya ditampilkan merah |
| **Entri nomor** | Jumlah pendaftaran nomor (satu atlet bisa mengikuti beberapa nomor) beserta rata-rata nomor per atlet |
| **Kontingen** | Jumlah kontingen, sekolah, dojo, dan official yang terlibat |
| **Kelengkapan data** | Berapa atlet yang **biodata dan berkasnya lengkap**. Di bawahnya ada tautan **biodata kurang**, **berkas kurang**, **mungkin ganda**, dan **pengajuan ubah** — klik salah satunya untuk langsung menyaring daftar |

### 3. Dua tab
**Daftar peserta** — satu baris per atlet: nama dan ID, jenis kelamin dan umur (plus tingkat, kelas, sabuk), sekolah dan dojo, kontingen, nomor yang diikuti, status pendaftaran, dan lencana kondisi data (*Biodata kurang*, *Berkas kurang*, *Mungkin ganda*, *Pengajuan ubah*). Tombol **Lihat / ubah** di ujung kanan membuka data atlet. Yang dapat dilakukan:
- **Cari** berdasarkan nama, ID, NIK, NISN, No. KTA, sekolah, dojo, wilayah, atau nama kontingen (ketik beberapa kata; semuanya harus cocok).
- **Saring** berdasarkan status (*Terdaftar, Disetujui, Menunggu, Ditolak, Belum mendaftar, Semua data induk*), jenis kelamin, **kondisi data**, nomor, dan cabor; **urutkan** menurut nama, sekolah, status, atau yang terbaru ditambahkan.
- Pilih **25 / 50 / 100 / 200 per halaman**. Penyaringan dan pembagian halaman dikerjakan di server, sehingga tetap ringan untuk puluhan ribu atlet.
- Daftar **tidak menampilkan NIK dan nomor HP**; keduanya hanya terlihat saat Anda membuka data seorang peserta (NIK dan NISN tetap bisa dipakai untuk mencari).

**Rekap** — jumlah peserta yang **dikelompokkan** menurut **Sekolah, Dojo, Kontingen, Nomor, Cabor, Wilayah, Tingkat**, atau **Jenis kelamin** (putra, putri, entri, disetujui, menunggu, biodata kurang, berkas kurang, dan baris jumlah di bawah). Tombol **Lihat atlet** pada tiap baris langsung membuka daftar atlet untuk baris itu; chip penyaring di atas daftar dapat dilepas dengan satu klik.

Tombol **Cetak** menghasilkan lembar berisi ringkasan angka dan tabel dari tab yang sedang dibuka. **Unduh Excel** menghasilkan lembar **Daftar peserta** (semua atlet sesuai saringan, bukan hanya satu halaman) atau **Rekap** menurut pengelompokan yang dipilih, ditambah lembar **Ringkasan**. Excel dan cetakan **tidak memuat NIK dan nomor HP**.

### 4. Mengubah data peserta
1. Klik **Lihat / ubah** pada baris atlet → jendela **Cek & ubah data**. Bagian atas menunjukkan **ID**, akun pendaftar, status *sudah disahkan / belum*, jumlah **ID card, hasil pertandingan, dan sertifikat** milik atlet, serta **riwayat pendaftaran** per event beserta nomornya.
2. Ubah isian yang salah. Yang dapat diubah: **Identitas** (nama, NIK, NISN, No. KTA/ID anggota federasi, tempat & tanggal lahir, jenis kelamin), **Sekolah & klub** (tingkat, kelas, nama sekolah, wilayah, dojo, tingkatan/sabuk, berat badan), dan **Kontak** (No. HP atlet, nama & HP orang tua/wali, email).
3. Klik **Periksa perubahan**. Sistem **belum menyimpan apa pun**; ia menampilkan tabel *Sebelum → Sesudah* dan **dampak perubahan**.
4. Bila ada peringatan (kotak kuning), centang **"Saya sudah membaca peringatan…"** lalu klik **Simpan perubahan**. Bila tidak ada dampak, tombol simpan langsung aktif. Klik **Kembali ubah** untuk memperbaiki lagi.

**Aturan isian** (hanya isian yang Anda ubah yang diperiksa, sehingga atlet lama dengan data yang belum lengkap tetap bisa diperbaiki sebagian):
| Isian | Aturan |
|-------|--------|
| NIK | 16 digit angka, **tidak boleh sama** dengan atlet lain |
| NISN | 10 digit angka, **tidak boleh sama** dengan atlet lain |
| No. KTA / ID anggota | Tidak boleh sama dengan atlet lain (huruf besar/kecil dianggap sama) |
| No. HP | Nomor Indonesia yang valid; ditulis `0812…`, `+62812…`, atau `62812…` dirapikan menjadi `0812…`. Teks yang bukan nomor ditolak |
| Tanggal lahir | Tanggal yang valid dan bukan di masa depan; umur di luar 4–20 tahun memunculkan **peringatan** (bukan larangan) |
| Jenis kelamin | Putra (L) atau Putri (P) |
| Tingkat & kelas | SD / SMP / SMA; kelas 1–12 dan **harus sesuai tingkatnya** (SD 1–6, SMP 7–9, SMA 10–12) |
| Tingkatan/sabuk | Format seperti *Kyu 5* atau *Dan 1*; dirapikan otomatis |
| Berat badan | 0–200 kg |
| Email | Format email yang benar |
| Nama sekolah / dojo | Bila **sudah ada** di Data Master, nama ditulis sesuai master (huruf besar/kecil dirapikan, tidak dobel). Bila **belum ada**, dibuat otomatis sebagai sekolah/dojo baru |

### 5. Dampak yang dihitung sebelum menyimpan
| Perubahan | Yang diperiksa dan dilaporkan |
|-----------|-------------------------------|
| Jenis kelamin, tanggal lahir, tingkat, kelas, berat, sabuk | Apakah atlet **masih memenuhi syarat** setiap nomor yang diikutinya (peringatan kuning bila tidak lagi memenuhi) |
| Sekolah atau kelas | Nomor **beregu/berpasangan**: apakah **aturan tim** masih terpenuhi (semua anggota **satu sekolah** dan **satu kelompok umur**, kecuali nomor *mix*); nomor tim akun mandiri yang labelnya masih memuat nama sekolah lama |
| Nama, sekolah, atau dojo | **ID card aktif** atlet diperbarui otomatis (nomor kartu tetap) |
| Nama dan data atlet lain | **Sertifikat digital** ikut menampilkan data baru saat dibuka/diunduh. **Sertifikat yang sudah dicetak tidak berubah** — terbitkan ulang bila perlu |
| Sekolah atau dojo (atlet sudah punya hasil podium) | **Klasemen medali dihitung ulang** — medali berpindah ke sekolah/dojo yang baru |
| Umum | Pengajuan perubahan biodata dari akun yang **masih menunggu** (lihat menu **Perubahan Biodata**) — periksa dulu agar tidak saling menimpa; atlet yang **sudah disahkan**; dan **nama + tanggal lahir yang sama** dengan atlet lain (kemungkinan data ganda) |

### 6. Hal yang perlu diketahui
- **Tidak ada kolom, sheet, atau tabel baru** dan **tidak ada langkah SQL**. Perubahan menulis ke sheet **Peserta** yang sudah ada.
- Semua perubahan **dicatat di Log Aktivitas atas nama Anda** (siapa, kapan, atlet siapa, isian apa saja). Untuk isian pribadi — **NIK, NISN, nomor HP, tanggal lahir** — yang dicatat hanya **nama isiannya**, bukan nilainya.
- Foto dan dokumen berkas **tidak diubah dari sini**; berkas diunggah oleh akun pendaftar atau lewat **Verifikasi Berkas**.
- Menu ini **tidak menghapus peserta**. Untuk data ganda: perbaiki salah satunya, atau hapus lewat **Data Master** (hanya Super Admin).
- Operator Skor dan Verifikator Berkas **dapat mengubah** data, karena itu bagian tugas mereka. Bila ingin pembatasan lebih ketat, jangan beri akun panitia peran tersebut.
- Hasil hitungan adalah **foto keadaan saat dibuka**; tekan **Segarkan** setelah ada pendaftaran atau perubahan baru dari akun lain.
- Kriteria kelayakan resmi PERKEMI **tidak** ditambahkan oleh menu ini; peringatan "tidak memenuhi syarat" hanya memakai **syarat nomor yang Anda atur sendiri** di *Event, Cabor & Nomor*.

### 7. Cara update dari 5.3.9
1. **Supabase**: tidak perlu menjalankan SQL (tidak ada kolom baru).
2. **Apps Script**: ganti isi **`Kode.gs`**, **`Fitur52.gs`**, dan **`Rest.gs`** (folder `update-backend`; `Cabor.gs` tidak berubah tetapi disertakan agar set berkas konsisten).
3. **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**. `?action=ping` harus `"versi":"5.4.0"`. (Tidak perlu menjalankan `setupAppEnvironment`.)
4. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
5. Uji: buka **Cek Peserta** → pilih event → kartu ringkasan dan daftar nama tampil. Buka satu atlet → ubah **Berat badan** → **Periksa perubahan** → **Simpan perubahan**; perubahan itu muncul di **Log Aktivitas** (*peserta.ubah*).

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Menu "Cek Peserta" tidak ada | Frontend belum diperbarui → langkah 4, lalu Ctrl+Shift+R. Admin Keuangan memang tidak melihat menu ini |
| "Aksi tidak dikenal: peserta.cek" | Backend belum diperbarui → ganti 3 berkas lalu **Versi baru** (langkah 2–3) |
| Spanduk "Backend Apps Script masih v5.3.9" | Berkas `.gs` sudah diganti tetapi **Versi baru** belum diterapkan → langkah 3 |
| Daftar kosong padahal ada atlet | Filter bawaan *Terdaftar* menyembunyikan atlet yang belum mendaftar; ubah **Status** menjadi *Semua data induk*. Periksa juga pilihan **Event** |
| "NIK sudah dipakai atlet lain" / "NISN sudah dipakai…" | Ada atlet lain dengan nomor yang sama — mungkin data ganda. Buka atlet yang disebut, bandingkan, lalu perbaiki salah satunya |
| "Kelas … tidak sesuai tingkat …" | Kelas harus cocok dengan tingkat (SD 1–6, SMP 7–9, SMA 10–12); ubah tingkat atau kelasnya |
| Tombol **Simpan perubahan** nonaktif | Ada peringatan dampak → centang kotak *"Saya sudah membaca peringatan…"* |
| Peringatan "Tidak memenuhi syarat nomor …" | Perubahan membuat atlet di luar syarat nomor itu. Simpan bila data baru memang benar, lalu putuskan apakah pendaftarannya di nomor tersebut tetap diterima |
| Medali masih di sekolah lama | Atlet itu belum punya hasil podium, jadi tidak ada medali yang berpindah. Bila punya podium, klasemen dihitung ulang otomatis saat disimpan — muat ulang halaman klasemen (Ctrl+Shift+R) |
| Sertifikat cetak lama masih memuat nama lama | Yang tercetak tidak berubah otomatis → terbitkan ulang di **E-Sertifikat** |

---

## V. v5.4.1 — Hasil resmi lengkap: semua nama jadi hasil, semua nama bisa bersertifikat

### 1. Untuk apa
Sebelumnya **Impor Hasil Resmi** (v5.3.6) hanya memasukkan **peraih medali** sebagai hasil di web; peringkat 4 dan seterusnya hanya tersimpan sebagai skor, nama yang belum terdaftar dilewati, dan sertifikat prestasi hanya terbit untuk juara 1–3. Mulai v5.4.1 **setiap nama di berkas hasil resmi** menjadi hasil di web — **walau data atletnya belum lengkap** — dan setiap nama dapat diberi **e-sertifikat sesuai peringkatnya masing-masing**. Anggota tim atau pasangan (Embu Beregu, Embu Berpasangan, Tandoku Beregu) dihitung **satu nama satu baris hasil dan satu sertifikat**.

### 2. Bagaimana tiap jenis nama diperlakukan
| Di berkas resmi | Menjadi di web | Sertifikat | Klasemen medali |
|-----------------|----------------|-----------|-----------------|
| **Medali emas / perak / perunggu** (juara 1–3) | Podium nomor itu | *Juara 1 / 2 / 3* | **Dihitung** |
| **"PERINGKAT 3" tanpa medali** | Juara 3, ditandai **tanpa medali** (🏅 di halaman nomor; pil *tanpa medali* di Rekap Juara) | *Juara 3* | **Tidak dihitung** (sesuai berkas resmi) |
| **Peringkat 4 dst.** | Daftar **Peringkat 4–N** di bawah podium (lipat-buka), dan di Rekap & Daftar Juara | *Peringkat N* | Tidak dihitung |
| Nama **belum ada** di data atlet | Atlet dibuat otomatis (nama, jenis kelamin dari nomor, sekolah dari kolom kontingen, sabuk dari tanda *(6 KYU)*), **terdaftar & disetujui** di nomornya tanpa tagihan. Lengkapi NIK, NISN, tanggal lahir di **Cek Peserta** | Ikut | — |
| **Nama kembar** (nama dan sekolah sama dengan dua atlet) | Atlet usulan sistem dipakai, ditandai di **Perlu perhatian**; periksa di **Cek Peserta** | Ikut | — |
| **Nomor yang belum terdaftar** di sistem | Nomor dibuat otomatis (seperti sebelumnya) dan terisi hasilnya | Ikut | — |

### 3. Cara memakai
1. **Impor Hasil Resmi** → pilih **event** → unggah berkas hasil (`hasil-jbd26-simperkemi.csv` untuk Kejuaraan Shorinji Kempo Pelajar se-Jabodetabek 2026).
2. Biarkan kotak **Masukkan semua nama ke hasil resmi (disarankan)** menyala (bawaan). Kotak *Buat atlet baru* ikut menyala dan terkunci. Klik **Pindai**.
3. Ringkasan menampilkan, mis., *157 bermedali • 6 tanpa medali • 139 peringkat 4+*. Periksa nomor bertanda **Mirip** atau **Nama kembar** bila perlu, lalu **Terapkan ke event**.
4. Hasil penerapan menampilkan **Emas / Perak / Perunggu** (harus sama dengan berkas resmi: **53 / 52 / 52**), **Tanpa medali**, **Peringkat 4+**, **Atlet baru**, dan **Nomor baru**.
5. Klik **Terbitkan e-sertifikat semua nama** (atau buka **E-Sertifikat**) → pilih event → **Prestasi saja** (atau *Partisipasi + prestasi*) → pastikan **Termasuk peringkat 4 dst.** menyala → **Terbitkan**. Sertifikat yang sudah terbit **tidak digandakan**; yang belum, ditambahkan.

**Memperbaiki impor yang sudah dilakukan dengan v5.3.6:** cukup **impor ulang berkas yang sama** dengan v5.4.1. Hasil nomor yang sama **diganti**, atlet yang sudah ada **dikenali** (tidak dobel), dan nama yang dulu terlewat ditambahkan.

Pilihan lama tetap ada: **matikan** kotak *Masukkan semua nama* bila Anda ingin hanya memasukkan peraih medali dan mencocokkan nama satu per satu.

### 4. Yang berubah di layar
- **Halaman nomor (publik)**: podium memuat juara 1–3 (🏅 + *tanpa medali* untuk juara 3 tanpa medali) dan bagian lipat-buka **Peringkat 4–N (n peserta)**.
- **Rekap & Daftar Juara**: pil **tanpa medali**, baris **+ n peringkat 4–N** di bawah nama nomor, kolom **Medali** (ya/tidak) di Excel, dan peringkat 4 dst. ikut terekspor. Temuan **Peringkat tidak wajar** kini hanya untuk peringkat yang bukan bilangan bulat; hasil resmi **tidak** lagi ditandai *tanpa pendaftaran* atau *data kurang* (sah menurut berkas resmi).
- **Kelola Sertifikat**: peringkat boleh **1–99** (label *Juara 1–3*, lalu *Peringkat 4, 5, …*). Teks bawaan sertifikat menjadi **"sebagai JUARA 1"** atau **"sebagai PERINGKAT 4"**; pada **Template**, `{juara}` tetap berisi angkanya saja, sehingga Anda dapat menulis istilah sendiri (mis. *Juara Harapan {juara}*).
- **Tetapkan podium** (manual) tidak menghapus **peringkat 4 dst.** dan tidak mengubah juara 3 tanpa medali menjadi bermedali.

### 5. Hal yang perlu diketahui
- **Tidak ada kolom, sheet, atau tabel baru** dan **tidak ada langkah SQL**. Penanda *tanpa medali* disimpan di kolom **Catatan** sheet Hasil (`SIMPERKEMI:TM`).
- **Klasemen medali tetap resmi**: hanya medali emas, perak, dan perunggu yang tertulis di berkas. Juara 3 tanpa medali dan peringkat 4 dst. **tidak** menambah medali sekolah, dojo, atau atlet.
- Atlet yang dibuat otomatis **belum punya NIK, NISN, tanggal lahir, dan berkas**. Hasilnya sah, tetapi **periksa ejaan nama dan sekolah** di **Cek Peserta** sebelum mencetak sertifikat; sertifikat digital mengikuti data atlet saat dibuka.
- Istilah **"Peringkat N"** untuk posisi 4 dst. adalah pilihan tampilan, bukan aturan resmi PERKEMI. Bila panitia memakai istilah lain, ubah lewat **Template** sertifikat.
- Impor tidak membuat tagihan atau pembayaran untuk atlet baru (biaya `0`).

### 6. Cara update dari 5.4.0
1. **Supabase**: tidak perlu menjalankan SQL.
2. **Apps Script**: ganti isi **`Kode.gs`**, **`Cabor.gs`**, **`Fitur52.gs`**, dan **`Rest.gs`** (folder `update-backend`).
3. **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**. `?action=ping` harus `"versi":"5.4.1"`. (Tidak perlu menjalankan `setupAppEnvironment`.)
4. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**.
5. Uji: **Impor Hasil Resmi** → event → unggah CSV → **Pindai** (harus muncul *53 nomor*, *302 entri*, *157 bermedali • 6 tanpa medali • 139 peringkat 4+*) → **Terapkan** → medali **53 / 52 / 52**. Lalu **E-Sertifikat** → **Terbitkan** (prestasi) → jumlah sertifikat sama dengan jumlah nama di hasil (**358** untuk berkas Jabodetabek 2026).

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Kotak "Masukkan semua nama…" tidak ada | Frontend belum diperbarui → langkah 4, lalu Ctrl+Shift+R |
| Hasil hanya memuat peraih medali (peringkat 4 tidak tampil) | Impor dilakukan dengan versi lama atau kotak *Masukkan semua nama* mati → **impor ulang** berkas yang sama dengan v5.4.1 |
| Spanduk "Backend Apps Script masih v5.4.0" | Berkas `.gs` sudah diganti tetapi **Versi baru** belum diterapkan → langkah 3 |
| "Peringkat harus bilangan bulat 1–99" saat mengubah sertifikat | Isi peringkat dengan angka 1–99 |
| Sertifikat peringkat 4 dst. tidak terbit | Kotak **Termasuk peringkat 4 dst.** di E-Sertifikat dimatikan → nyalakan lalu **Terbitkan** lagi |
| Muncul peringatan "nama kembar di data atlet — dipilih otomatis" | Ada dua atlet dengan nama dan sekolah sama; sistem memakai salah satunya. Buka **Cek Peserta**, cari nama itu, dan gabungkan/perbaiki data ganda |
| Klasemen medali tidak sama dengan berkas resmi | Seharusnya sama (53 / 52 / 52). Periksa **Rekap & Daftar Juara** → temuan *Klasemen medali tidak sinkron*; Super Admin dapat menekan **Hitung ulang klasemen medali**, lalu muat ulang halaman klasemen (Ctrl+Shift+R) |
| Sertifikat Juara 3 muncul untuk nomor tanpa medali perunggu | Benar: juara 3 tanpa medali tetap juara 3 dan bersertifikat; ia hanya tidak dihitung di klasemen medali |

---

## W. v5.4.2 — Rekap keabsahan pelajar memuat link bukti transfer (Google Drive) per atlet

### 1. Untuk apa
Panitia keuangan dan verifikasi sering perlu mencocokkan **nama atlet** dengan **bukti transfer** yang diunggah akun pendaftarnya. Sebelumnya Excel **Rekap keabsahan pelajar** hanya memuat status pembayaran (belum bayar / menunggu / lunas). Kini setiap baris atlet juga memuat tautan langsung ke berkas bukti di Google Drive.

### 2. Cara memakai
1. **Laporan & Ekspor** → pilih **event** → kartu **Rekap keabsahan pelajar** → **Excel**.
2. Buka berkas `Keabsahan_<kode event>.xlsx`, lembar **Keabsahan**. Satu baris = satu atlet (nama di kolom **Atlet**). Kolom baru, tepat setelah **Status bayar**:

| Kolom | Isi |
|-------|-----|
| **ID Tagihan** | Nomor tagihan pengajuan atlet itu (sama dengan di Excel Keuangan) |
| **Status Bukti** | *Terverifikasi*, *Menunggu*, *Ditolak*, *Belum ada pembayaran*, *Terverifikasi (tanpa berkas bukti — Manual / Lynk.id)*, atau *Bukti diunggah* (pendaftaran alur lama) |
| **Tgl Bukti** | Waktu pembayaran yang dipakai |
| **Link Bukti Transfer** | Tautan Google Drive ke berkas bukti. Sel **bisa diklik** di Excel (klik, atau Ctrl+klik) |

3. Baris judul sudah dipasangi **filter**: ketik atau urutkan kolom **Atlet** untuk mencari nama tertentu. Lembar **Catatan** menjelaskan arti kolom di atas.

### 3. Aturan yang dipakai
- **Satu transfer = satu pengajuan.** Peserta membayar per pengajuan (satu akun, satu tagihan), jadi **semua atlet dalam pengajuan yang sama memakai tautan bukti yang sama**. Saring kolom **Pengajuan** atau **Akun** untuk melihat kelompoknya.
- **Bukti yang dipakai** (urutan): pembayaran pada tagihan pengajuan itu (*terverifikasi* lebih dulu, lalu *menunggu*, lalu *ditolak*; bila sama, yang terbaru) → berkas bukti yang tercatat di pengajuan → berkas bukti di pendaftaran (alur lama tanpa akun). Tagihan yang sudah **dibatalkan** dilewati bila ada tagihan penggantinya.
- **Kosong?** Tagihan belum dibayar, atau dilunasi manual / lewat Lynk.id tanpa berkas bukti (lihat **Status Bukti**).
- Bila peserta mengunggah ulang karena ditolak, tautan menunjuk bukti terbaik yang masih berlaku. Seluruh riwayat unggahan ada di Excel **Keuangan**, lembar **Pembayaran**.

### 4. Siapa yang melihat tautan
- Kolom bukti hanya ada untuk **Super Admin** dan **Admin Keuangan**. **Verifikator Berkas** tetap bisa mengunduh rekap keabsahan, tetapi **tanpa** empat kolom bukti (sama seperti detail pengajuan di Verifikasi Berkas, yang juga tidak menampilkan berkas bukti transfer kepadanya). Lembar **Catatan** menyebutkan hal ini.
- Folder Drive **Bukti_Pembayaran** sengaja **tidak dipublikasikan** (berisi nama dan nomor rekening peserta). Tautan hanya terbuka untuk **akun Google yang punya akses ke folder itu**. Admin Keuangan dengan akun Google lain perlu diberi akses **Pelihat**: Google Drive pemilik aplikasi → folder **Penggerak_Olahraga_Indonesia** → **Bukti_Pembayaran** → klik kanan → **Bagikan** → email → peran **Pelihat**. Jangan mengubahnya menjadi *"Siapa saja yang memiliki link"*.
- Hati-hati membagikan berkas Excel-nya: tautan tidak membuka berkas bagi orang tanpa izin Drive, tetapi isinya memuat NIK, NISN, dan nama akun.

### 5. Hal yang perlu diketahui
- **Tidak ada kolom, sheet, atau tabel baru** dan **tidak ada langkah SQL**. Data yang dipakai sudah ada: pengajuan, tagihan, dan pembayaran.
- Lembar dan kolom lama **tidak berubah urutannya**; empat kolom bukti disisipkan setelah **Status bayar**. Bila Anda memiliki rumus atau tabel pivot yang merujuk nomor kolom setelah **Status bayar**, perbarui rujukannya.
- Rekap membaca data yang sedang dimuat panel admin. Bila ada pembayaran baru dari akun lain, muat ulang halaman (Ctrl+Shift+R) sebelum mengunduh.

### 6. Cara update dari 5.4.1
1. **Supabase**: tidak perlu menjalankan SQL.
2. **Apps Script**: ganti isi **`Rest.gs`** saja (hanya angka versi), lalu **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**. `?action=ping` harus `"versi":"5.4.2"`. (Tidak perlu menjalankan `setupAppEnvironment`.)
3. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**. Perubahan fiturnya ada di frontend.
4. Uji: **Laporan & Ekspor** → pilih event yang sudah punya pembayaran → **Rekap keabsahan pelajar → Excel**. Di lembar **Keabsahan**, gulir ke kolom **Link Bukti Transfer** → klik satu tautan (harus membuka berkas bukti bila akun Google Anda punya akses ke folder).

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Kolom **Link Bukti Transfer** tidak ada | Frontend belum diperbarui → langkah 3, lalu Ctrl+Shift+R. Atau Anda masuk sebagai **Verifikator Berkas** (tidak menerima kolom ini) |
| Tautan membuka halaman **"Perlu izin"** | Akun Google yang dipakai belum punya akses ke folder **Bukti_Pembayaran** → bagian 4 |
| Tautan kosong untuk atlet yang sudah lunas | Dilunasi manual / lewat Lynk.id, jadi memang tanpa berkas (lihat **Status Bukti**) |
| Tautan kosong dan **Status Bukti** = *Belum ada pembayaran* | Akun belum membayar atau belum mengunggah bukti; atau tagihan belum terbit |
| Dua atlet berbeda memiliki tautan yang sama | Benar: keduanya satu pengajuan, satu transfer (bagian 3) |
| Berkas bukti tidak ditemukan (*"File not found"*) | Berkas dihapus dari Drive, atau folder dipindahkan ke akun lain. ID berkas tetap tercatat di lembar **Pembayaran** Excel Keuangan |
| Spanduk "Backend Apps Script masih v5.4.1" | Berkas `Rest.gs` sudah diganti tetapi **Versi baru** belum diterapkan → langkah 2 |


---

## X. v5.4.3 — Unduh ZIP sertifikat: satu PDF per sertifikat, diberi nama atlet dan nomor lomba

### 1. Untuk apa
Sebelumnya sertifikat hanya bisa diunduh **satu per satu** (berkas bernama nomor sertifikat, mis. `SRT-JBD26-00012.pdf`) atau digabung menjadi **satu PDF panjang** untuk dicetak. Kini ada pilihan ketiga: **satu ZIP berisi satu PDF per sertifikat**, dan nama setiap PDF berisi **nama penerima dan nomor lomba**, sehingga mudah dicari, disortir per nama, dan dibagikan ke sekolah, dojo, atau atlet.

### 2. Cara memakai (panitia)
1. Buka **E-Sertifikat** → gulir ke daftar **Sertifikat terbit**.
2. Saring dengan **Event**, **Jenis** (prestasi / partisipasi / petugas), atau ketik nama/nomor di kolom cari.
3. Centang sertifikat yang diinginkan, atau **Pilih semua hasil** untuk seluruh hasil penyaringan.
4. Klik **Unduh ZIP terpilih (n)**. Kemajuan tampil di tombol (*Menyusun 12 / 150…*). Biarkan tab tetap terbuka sampai selesai.
5. Browser mengunduh berkas ZIP. Ekstrak (di Windows: klik kanan → **Ekstrak semua** (*Extract All*); di HP: buka lewat aplikasi *Files*).

Tombol **Unduh PDF terpilih** (satu PDF gabungan untuk dicetak sekaligus) tetap ada dan tidak berubah.

### 3. Aturan nama berkas

| Jenis sertifikat | Nama berkas di dalam ZIP |
|------------------|--------------------------|
| Prestasi (juara / peringkat) | `Nama Penerima - Nomor Lomba.pdf` — mis. `Muhammad Rizky Al-Fatih - Embu Tandoku Putra Kyu 6 - Kelas 1 - 2 SD.pdf` |
| Partisipasi (tidak terkait nomor) | `Nama Penerima - Peserta.pdf` |
| Panitia, wasit, juri, tim medis | `Nama Penerima - Peran.pdf` — mis. `Bambang Susilo - Wasit Lapangan.pdf` (bila peran kosong: `… - Wasit.pdf`) |

- **Nomor lomba** diambil dari nomor pertandingan sertifikat itu, sama dengan yang tertulis di sertifikat. Tanda pemisah panjang ( — ) diganti ` - `.
- **Karakter yang tidak boleh dipakai di nama berkas** (`\ / : * ? " < > |`) diganti spasi; spasi ganda dirapikan. Huruf beraksen dan aksara non-Latin tetap dipertahankan.
- **Nama kembar** (nama dan nomor lomba sama, mis. dua atlet bernama sama dari sekolah berbeda) diberi nomor: `… .pdf`, `… (2).pdf`, `… (3).pdf`, agar tidak saling menimpa. Cek **nomor sertifikat** dan **QR** di dalam PDF bila perlu memastikan siapa pemilik masing-masing.
- Nama atlet dipotong di 70 karakter dan nomor lomba di 110 karakter agar aman di Windows.
- **Nama berkas ZIP**: `Sertifikat_<kode event>_<jenis>.zip` — mis. `Sertifikat_JBD26_Prestasi.zip`. Bila yang dicentang campuran jenis, kata terakhirnya `terpilih` (mis. `Sertifikat_JBD26_terpilih.zip`); bila campuran event, kode event dihilangkan (mis. `Sertifikat_Prestasi.zip` atau `Sertifikat_terpilih.zip`).

### 4. Sertifikat banyak: dipecah otomatis
Setiap berkas ZIP memuat **maksimal 60 sertifikat** supaya memori browser aman. Bila lebih, unduhan dipecah menjadi `…_bagian-1-dari-3.zip`, `…_bagian-2-dari-3.zip`, dst., dengan jeda singkat di antaranya. **Bila browser meminta, izinkan unduhan berganda** untuk situs ini. Nama berkas di semua bagian dijamin tidak kembar, jadi semua bagian aman diekstrak ke satu folder. Contoh: 358 sertifikat menjadi 6 berkas ZIP.

### 5. Untuk atlet dan orang tua
Di halaman publik **Sertifikat** (Cari & unduh sertifikat), setelah data pemilik cocok dan ditemukan **dua sertifikat atau lebih**, muncul tombol **Unduh semua (ZIP)**. Isinya semua sertifikat atas nama atlet itu, dengan aturan nama berkas yang sama (`Nama - Nomor Lomba.pdf`). Sertifikat berkas unggahan ikut dimasukkan apa adanya (nama: `Nama - Nama Event`). Tombol **Pratinjau** dan **Unduh** per sertifikat tetap ada.

### 6. Yang perlu diketahui
- **Dikerjakan di browser**, tanpa memakai kuota Apps Script. ZIP dibuat tanpa kompresi karena PDF sudah terkompresi; ukuran ZIP kira-kira jumlah sertifikat × ukuran PDF (±0,25 MB per sertifikat untuk desain standar; desain template berukuran besar bisa lebih). Pilih lebih sedikit sertifikat bila perangkat lambat.
- **Sertifikat berkas unggahan** (bukan digital) **tidak ikut** di ZIP panitia, sama seperti PDF gabungan; jumlahnya disebut di pemberitahuan. Sertifikat digital selalu dibuat dari data terbaru dan template yang sedang berlaku.
- Bila satu-dua sertifikat gagal disusun, sisanya tetap dikemas dan nama yang gagal disebut di pemberitahuan (tiga nama pertama).
- Nama file mengikuti data **saat ini**: bila ejaan nama diubah lewat **Kelola Sertifikat** atau **Cek Peserta**, ZIP berikutnya memakai ejaan baru.
- Windows membatasi panjang jalur lengkap berkas (±260 karakter). Bila ekstraksi ditolak karena nama terlalu panjang, ekstrak ke folder yang pendek, mis. `C:\Sertifikat`.
- **Tidak ada kolom, sheet, atau tabel baru** dan **tidak ada langkah SQL**. Backend hanya naik nomor versi.

### 7. Cara update dari 5.4.2
1. **Supabase**: tidak perlu menjalankan SQL.
2. **Apps Script**: ganti isi **`Rest.gs`** saja (hanya angka versi), lalu **Terapkan → Kelola deployment → ✏ → Versi baru → Terapkan**. `?action=ping` harus `"versi":"5.4.3"`. (Tidak perlu menjalankan `setupAppEnvironment`.)
3. **Frontend**: jalankan skrip `update-frontend` (menyalin `index.html`, `js/app.js`, `css/style.css`; `js/config.js` Anda tidak disentuh), atau timpa ketiga berkas itu lalu `git push` → **Ctrl+Shift+R**. Fitur ZIP ada di frontend.
4. Uji: **E-Sertifikat** → **Sertifikat terbit** → centang 2–3 sertifikat → **Unduh ZIP terpilih** → ekstrak, pastikan nama berkas berbentuk `Nama - Nomor Lomba.pdf` dan PDF terbuka.

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Tombol **Unduh ZIP terpilih** tidak ada | Frontend belum diperbarui → langkah 3, lalu Ctrl+Shift+R |
| Tombol abu-abu (tidak bisa diklik) | Belum ada sertifikat **digital** yang dicentang (berkas unggahan tidak ikut ZIP) |
| Hanya sebagian ZIP yang terunduh | Browser memblokir unduhan berganda → izinkan **Unduhan otomatis / Multiple downloads** untuk situs ini, lalu ulangi atau persempit pilihan |
| Nama berkas ber-akhiran `(2)`, `(3)` | Ada nama dan nomor lomba yang sama (nama kembar) → bukan galat; bedakan lewat nomor sertifikat di dalam PDF |
| Nama berkas berbunyi `… - Peserta.pdf` atau `… - Prestasi.pdf` | Sertifikat itu tidak terhubung ke nomor lomba → tetapkan nomor di **Kelola Sertifikat → Ubah** lalu unduh ulang |
| Pesan "n gagal disusun" | Sertifikat tersebut gagal dibuat (mis. template gambar belum termuat) → coba lagi; bila berulang, periksa **Template Sertifikat** |
| ZIP tidak bisa diekstrak di Windows | Jalur terlalu panjang (bagian 6) → ekstrak ke `C:\Sertifikat`; atau coba 7-Zip |
| Spanduk "Backend Apps Script masih v5.4.2" | `Rest.gs` sudah diganti tetapi **Versi baru** belum diterapkan → langkah 2 |
