/**
 * ============================================================
 * PENGGERAK OLAHRAGA INDONESIA — Backend REST API (Kode.gs) v5
 * Google Apps Script sebagai API JSON murni (tanpa HtmlService):
 *   • Frontend statis di GitHub Pages memanggil doGet/doPost (Rest.gs)
 *   • Basis data: Google Sheets ATAU Supabase (Script Property DB_BACKEND)
 *   • Cache berlapis per tabel + versi (Turbo.gs), tulis batch, antrean email
 *   • Semua rahasia hanya di Script Properties (lihat Rahasia.gs)
 * ============================================================
 */

// ── Konstanta ──
const APP_NAME = 'Penggerak Olahraga Indonesia';
const TZ = 'Asia/Jakarta';
const SS_NAME = 'DB_Penggerak_Olahraga_Indonesia_v5';
const FOLDER_NAME = 'Penggerak_Olahraga_Indonesia';
const SESI_JAM = 12;
const PUB_TTL = 900;                       // detik, cache data publik
const MAKS_B64 = 8 * 1024 * 1024;          // ±6 MB berkas
const ROLES = ['super', 'pengecek', 'pengisi', 'keuangan'];   // Super Admin · Verifikator Berkas · Operator Skor (FOP) · Admin Keuangan
const SEMUA = ROLES;
const PANITIA = ['super', 'pengecek', 'pengisi'];

// ── Skema sheet (kolom pertama = kunci unik) ──
const SKEMA = {
  Event: ['ID','Kode','Nama','Seri','Tingkat','TglMulai','TglSelesai','Lokasi','Alamat','Lat','Lng','Status','DaftarBuka','DaftarSampai','Kuota','MaksNomor','Deskripsi','Pedoman','Poster','BiayaAtlet','CaborIDs','Jenjang','BayarSampai','TglTM','UsiaMin','UsiaMax','WajibJenis','Penyelenggara'],
  Kategori: ['ID','EventID','Kode','Nama','Jenis','Gender','Kelas','Biaya','Kuota','Anggota','Syarat','KelasMin','KelasMax','KyuMin','KyuMax','Urut','Grup','CaborID','Format','Satuan','Arah','UsiaMin','UsiaMax','BeratMin','BeratMax','Juri','Buang','Komponen','Lintasan','MixKelompok'],
  Peserta: ['ID','NoKTA','NISN','Nama','TglLahir','JK','SekolahID','DojoID','Sabuk','Berat','Foto','Bio','Email','Telp','Dibuat','AkunID','NIK','NIKKenshi','TempatLahir','Tingkat','Kelas','Dok','SekolahNama','Wilayah','DojoNama','NamaOrtu','TelpOrtu'],
  Sekolah: ['ID','Nama','Kota','Jenjang'],
  Dojo: ['ID','Nama','Kota','Pelatih'],
  Pendaftaran: ['ID','EventID','PesertaID','KategoriIDs','Status','Total','Waktu','Bukti','Email','Catatan','Pasangan','AkunID','PengajuanID','Tim','Berat','Entry','Roster'],
  Pertandingan: ['ID','EventID','KategoriID','No','Hari','Tanggal','Jam','Tatami','Babak','AkaID','ShiroID','AkaLabel','ShiroLabel','Status','SkorAka','SkorShiro','PemenangID','Catatan','Grup','Ronde','Slot','Detail'],
  Hasil: ['ID','EventID','KategoriID','PesertaID','TimID','Peringkat','Nilai','Catatan'],
  Medali: ['Kunci','EventID','Tipe','RefID','Nama','Emas','Perak','Perunggu','Poin','Diperbarui'],
  Sertifikat: ['ID','PesertaID','EventID','Jenis','NoSertifikat','FileID','NamaFile','Terbit','KategoriID','Peringkat','Kode','NamaCetak','InstansiCetak','Revisi','Diubah','Peran','KartuID'],
  Dokumentasi: ['ID','EventID','Judul','Deskripsi','Tanggal','Tipe','FileID','Url'],
  Berita: ['ID','Judul','Kategori','Ringkasan','Isi','Tanggal','Penulis','Status','Gambar','Sematkan'],
  Admin: ['Email','Nama','Peran','Status'],
  Log: ['Waktu','Email','Aksi','Entitas','Detail'],
  Pengaturan: ['Key','Value'],
  Pesan: ['ID','Waktu','Nama','Email','Telp','Kategori','Pesan','Status'],
  Antrean: ['ID','Waktu','Kepada','Subjek','Html','Status'],
  Akun: ['ID','Tipe','Nama','Email','Hash','Salt','Telp','Wilayah','Tingkat','Alamat','Status','Dibuat'],
  Official: ['ID','AkunID','Nama','WA','Jabatan','Foto'],
  Pengajuan: ['ID','EventID','AkunID','JumlahAtlet','Tagihan','Nominal','Bukti','OfficialIDs','Status','Waktu','Catatan','StatusBerkas','StatusBayar','TagihanID','DiperiksaOleh','DiperiksaPada'],
  IDCard: ['ID','EventID','No','Kategori','RefTipe','RefID','Nama','Jabatan','Instansi','Sub','Foto','Status','Dibuat','Oleh','Kode','FotoPos'],
  // ── Multi-cabor (Penggerak Olahraga Indonesia) ──
  Cabor: ['ID','Nama','Ikon','Tipe','Satuan','Arah','Federasi','Tingkatan','Atribut','Juri','Buang','Komponen','Warna','Urut','Aktif','Deskripsi'],
  Skor: ['ID','EventID','KategoriID','PesertaID','Tim','Fase','Seri','Lintasan','Entry','Nilai','Hasil','HasilNum','Status','Rank','Rekor','Catatan','Diperbarui'],
  Rekor: ['ID','Kunci','CaborID','Nomor','Grup','Gender','Hasil','HasilNum','Atlet','PesertaID','Instansi','EventID','Tanggal','Status','Sebelumnya'],
  Unduhan: ['ID','EventID','Judul','Jenis','FileID','Url','Tanggal','Deskripsi','Urut'],
  Sponsor: ['ID','Nama','Tier','Logo','Url','Urut','Aktif','Deskripsi'],
  // ── Tagihan & pembayaran (skill gas-tagihan-pembayaran) ──
  Tagihan: ['ID','SubjekID','EventID','PengajuanID','Jenis','KodeTagihan','NamaTagihan','Rincian','JumlahAsal','Potongan','Jumlah','AlasanPotongan','Status','TanggalTerbit','JatuhTempo','TanggalLunas','DiterbitkanOleh','Keterangan'],
  Pembayaran: ['ID','TagihanID','SubjekID','Jumlah','Metode','NoReferensi','BuktiID','Status','TanggalBayar','VerifiedBy','VerifiedAt','Catatan','GrupBayar','NoKwitansi'],
  // ── v5.2: susunan acara / buku acara & pembayaran Lynk.id ──
  Acara: ['ID','EventID','Tanggal','Mulai','Selesai','Arena','Kegiatan','KategoriID','Jenis','Keterangan','PJ','Urut','Publik'],
  UbahData: ['ID','AkunID','PesertaID','Jenis','Data','Alasan','Status','Waktu','DiperiksaOleh','DiperiksaPada','Catatan'],
  Lynk: ['ID','Waktu','RefID','Email','Telp','Nama','Jumlah','Produk','Status','TagihanIDs','GrupBayar','Catatan','Raw'],
  ReminderLog: ['ID','Kunci','Jenis','SubjekID','TagihanID','Nama','Jumlah','JatuhTempo','Mode','Status','Oleh','Tanggal'],
  // ── v5.3: portofolio penyelenggara (arsip event selesai & riwayat kurasi) ──
  ArsipEvent: ['ID','Nama','Cabor','TglMulai','TglSelesai','Lokasi','Kota','Peran','Tingkat','Pemberi','Peserta','Kontingen','Nomor','Sorotan','Ringkasan','Poster','Url','Status','Sematkan','Urut'],
  RiwayatKurasi: ['ID','Tahun','Lembaga','Jenis','Judul','Event','Nilai','Skala','Predikat','Catatan','FileID','Url','Status','Urut']
};
// Siapa boleh menulis ke sheet lewat crud.save
const IZIN_TULIS = {
  Event: ['super'], Kategori: ['super'], Berita: ['super'], Admin: ['super'],
  Peserta: PANITIA, Sekolah: PANITIA, Dojo: PANITIA,
  Pertandingan: ['super', 'pengisi'], Dokumentasi: ['super', 'pengisi'], Akun: ['super'],
  Cabor: ['super'], Unduhan: ['super'], Sponsor: ['super'], Rekor: ['super'], Skor: ['super', 'pengisi'], Acara: ['super', 'pengisi'],
  ArsipEvent: ['super'], RiwayatKurasi: ['super']
};
const WAJIB = {
  Event: ['Nama', 'TglMulai', 'Lokasi'], Kategori: ['EventID', 'Nama', 'Jenis'], Peserta: ['Nama'],
  Sekolah: ['Nama'], Dojo: ['Nama'], Berita: ['Judul', 'Status'], Admin: ['Email', 'Peran'],
  Pertandingan: ['EventID', 'KategoriID'], Dokumentasi: ['Judul'],
  Cabor: ['Nama', 'Tipe'], Unduhan: ['Judul'], Sponsor: ['Nama', 'Tier'], Rekor: ['Nomor', 'Hasil'], Skor: ['EventID', 'KategoriID'], Acara: ['EventID', 'Tanggal', 'Kegiatan'],
  ArsipEvent: ['Nama', 'TglMulai'], RiwayatKurasi: ['Lembaga', 'Tahun']
};
const KOLOM_PANJANG = ['Isi', 'Bio', 'Deskripsi', 'Pedoman', 'Syarat', 'Catatan', 'Keterangan', 'Raw', 'Pesan', 'Ringkasan', 'Rincian', 'Detail'];
const KOLOM_URL = ['Foto', 'Gambar', 'Poster', 'Url', 'Logo'];
const SETTING_PUBLIK = ['info_rekening','dok_wajib','kelompok_kelas','wilayah_list','nama_situs','tagline','logo_url','kontak_email','kontak_wa','kontak_telp','alamat_sekretariat','jam_layanan','teks_transportasi','faq_json','poin_emas','poin_perak','poin_perunggu','poin_partisipasi','footer_teks','instagram','youtube','pengumuman','tentang_teks','visi_misi','legalitas','kontak_kerjasama','url_verifikasi','ttd_nama','ttd_jabatan','ttd_kota','tiktok','tahun_berdiri',
  'logo_cfg','sert_tpl','idcard_foto','lynk_aktif','lynk_url','lynk_info',
  'porto_aktif','porto_judul','porto_ringkas','porto_layanan','porto_sorotan','porto_cover','porto_cta','akun_mode'];
const SETTING_ADMIN = SETTING_PUBLIK.concat(['email_nama_pengirim', 'email_notifikasi', 'lynk_mode', 'sb_batas_mb']);

// ════════════════════════════════════════════════════════
// SCRIPT PROPERTIES — satu pintu (skill gas-rahasia-script-properties)
// ════════════════════════════════════════════════════════
const PROPS = PropertiesService.getScriptProperties();
let _PROP_MEMO = null;
function prop_(key, def) {
  if (!_PROP_MEMO) _PROP_MEMO = PROPS.getProperties();
  const v = _PROP_MEMO[key];
  return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v;
}
function setProp_(key, val) { PROPS.setProperty(key, String(val)); if (_PROP_MEMO) _PROP_MEMO[key] = String(val); }
function setProps_(obj) { PROPS.setProperties(obj); if (_PROP_MEMO) Object.keys(obj).forEach(function (k) { _PROP_MEMO[k] = String(obj[k]); }); }
function delProp_(key) { PROPS.deleteProperty(key); if (_PROP_MEMO) delete _PROP_MEMO[key]; }

function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { const s = acak_(n || 16); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }
function hashPass_(pass, salt) {
  let h = String(pass);
  for (let i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function secret_() {
  let s = prop_('SESSION_SECRET');
  if (!s) { s = acak_(64); setProp_('SESSION_SECRET', s); }
  return s;
}
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function signToken_(p) { const body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function buatSesi_(email, role, nama, darurat) {
  const now = Date.now();
  return signToken_({ e: email, r: role, n: nama || '', i: now, x: now + SESI_JAM * 3600e3, d: darurat ? 1 : 0 });
}
function verifyToken_(t) {
  try {
    const parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    let b = parts[0]; while (b.length % 4) b += '=';
    const p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    const rev = Number(CacheService.getScriptCache().get('rev_' + p.e) || prop_('REV_' + p.e) || 0);
    if (p.i < rev) return null;
    return { email: p.e, role: p.r, nama: p.n || '', exp: p.x, darurat: !!p.d };
  } catch (e) { return null; }
}
function revokeAll_(email) { const t = String(Date.now()); setProp_('REV_' + email, t); CacheService.getScriptCache().put('rev_' + email, t, 21600); }
function rotasiSecretSesi() { setProp_('SESSION_SECRET', acak_(64)); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi berakhir.'); }

const POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin|b64)/i;
function redaksi_(o, d) {
  d = d || 0;
  if (o === null || typeof o !== 'object' || d > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, d + 1); });
  const out = {};
  Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], d + 1); });
  return out;
}
function ringkas_(d) { try { const s = JSON.stringify(redaksi_(d || {})); return s.length > 300 ? s.slice(0, 297) + '…' : s; } catch (e) { return ''; } }

// ── Helper umum ──
function ok_(data, message) { return { success: true, data: data === undefined ? null : data, message: message || 'OK' }; }
function fail_(message, extra) { const r = { success: false, data: null, message: message || 'Terjadi kesalahan.' }; if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); return r; }
function pesanAman_(e) { const m = String((e && e.message) || e); return m.length > 220 ? m.slice(0, 220) : m; }
function uid_(prefix) { return prefix + '-' + acak_(8, 'abcdefghjkmnpqrstuvwxyz23456789'); }
function nowStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function todayStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function clean_(v, max) { return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 300); }
function cleanMulti_(v, max) { return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max || 20000); }
function normNama_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function rateLimit_(key, maks, ttl) {
  const c = CacheService.getScriptCache(), n = Number(c.get('rl_' + key) || 0);
  if (n >= maks) return false;
  c.put('rl_' + key, String(n + 1), ttl); return true;
}
function hitungUmur_(tgl) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(tgl || '')); if (!m) return '';
  const n = new Date(), lahir = new Date(+m[1], +m[2] - 1, +m[3]);
  let u = n.getFullYear() - lahir.getFullYear();
  if (n < new Date(n.getFullYear(), lahir.getMonth(), lahir.getDate())) u--;
  return u;
}
function maskKTA_(k) { k = String(k || ''); return k.length <= 4 ? k : '••••' + k.slice(-4); }

// ════════════════════════════════════════════════════════
// AKSES SHEETS (batch, memo per eksekusi)
// ════════════════════════════════════════════════════════
let _MEMO = {};
let _TOUCH = {};                             // tabel yang ditulis di eksekusi ini (cache tabel dilewati)
function dbMode_() { return prop_('DB_BACKEND', 'sheets') === 'supabase' ? 'supabase' : 'sheets'; }
function ss_() {
  if (!_MEMO.ss) {
    const id = prop_('SPREADSHEET_ID');
    if (!id) throw new Error('Aplikasi belum disiapkan. Jalankan setupAppEnvironment() di editor Apps Script.');
    _MEMO.ss = SpreadsheetApp.openById(id);
  }
  return _MEMO.ss;
}
function sheet_(name) {
  const s = ss_().getSheetByName(name);
  if (!s) throw new Error('Sheet "' + name + '" tidak ditemukan. Jalankan setupAppEnvironment().');
  return s;
}
function norm_(v) {
  if (v instanceof Date) {
    const t = Utilities.formatDate(v, TZ, 'HH:mm');
    return Utilities.formatDate(v, TZ, t === '00:00' ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm");
  }
  return v === null || v === undefined ? '' : String(v);
}

// ════════════════════════════════════════════════════════
// LAPISAN DATA — satu pintu untuk Sheets & Supabase
//   L1 memo per eksekusi → L2 CacheService per tabel (kunci = versi tabel)
//   → L3 Google Sheets / Supabase. Logika bisnis tidak perlu tahu sumbernya.
// ════════════════════════════════════════════════════════
/** Baca langsung dari Google Sheets (dipakai mode sheets & alat migrasi). */
function bacaSheetLangsung_(name) {
  const sh = sheet_(name), H = SKEMA[name], lc = H.length, lr = sh.getLastRow(), out = [];
  if (lr > 1) {
    sh.getRange(2, 1, lr - 1, lc).getValues().forEach(function (r) {
      if (r[0] === '') return;
      const o = {}; for (let i = 0; i < lc; i++) o[H[i]] = norm_(r[i]);
      out.push(o);
    });
  }
  return out;
}
function readSheet_(name) {
  if (_MEMO['r_' + name]) return _MEMO['r_' + name];
  let rows;
  if (_RAW[name]) rows = bukaTabel_(name, _RAW[name]);                  // salinan terkini di eksekusi ini
  else {
    const packed = bacaCacheTabel_(name);
    if (packed) { rows = bukaTabel_(name, packed); _RAW[name] = packed; }
    else {
      rows = dbMode_() === 'supabase' ? sbRead_(name) : bacaSheetLangsung_(name);
      if (!TANPA_CACHE[name]) { const pk = kemasTabel_(name, rows); _RAW[name] = pk; simpanCacheTabel_(name, pk); }
    }
  }
  _MEMO['r_' + name] = rows;
  return rows;
}
/** Ambil banyak tabel sekaligus: 1× getAll cache, sisanya 1× RPC Supabase. */
function prefetch_(names) {
  const perlu = names.filter(function (n) { return SKEMA[n] && !_MEMO['r_' + n] && !_RAW[n]; });
  if (!perlu.length) return;
  const hit = bacaCacheTabelBanyak_(perlu), sisa = [];
  perlu.forEach(function (n) { if (hit[n]) { _RAW[n] = hit[n]; _MEMO['r_' + n] = bukaTabel_(n, hit[n]); } else sisa.push(n); });
  if (!sisa.length || dbMode_() !== 'supabase') return;          // mode sheets: dibaca saat diperlukan
  const m = sbReadMany_(sisa);
  sisa.forEach(function (n) { const rows = m[n] || []; _MEMO['r_' + n] = rows; if (!TANPA_CACHE[n]) { const pk = kemasTabel_(n, rows); _RAW[n] = pk; simpanCacheTabel_(n, pk); } });
}
/** N baris terakhir (Log, Pesan) tanpa membaca seluruh tabel. Urutan lama → baru. */
function readTail_(name, n) {
  if (_MEMO['r_' + name]) return _MEMO['r_' + name].slice(-n);
  if (dbMode_() === 'supabase') return sbTail_(name, n);
  const sh = sheet_(name), H = SKEMA[name], lc = H.length, lr = sh.getLastRow();
  if (lr < 2) return [];
  const mulai = Math.max(2, lr - n + 1), out = [];
  sh.getRange(mulai, 1, lr - mulai + 1, lc).getValues().forEach(function (r) {
    if (r[0] === '') return;
    const o = {}; for (let i = 0; i < lc; i++) o[H[i]] = norm_(r[i]);
    out.push(o);
  });
  return out;
}
function lupaMemo_(name) { delete _MEMO['r_' + name]; }
function pastikanBaris_(sh, butuh) {
  const maks = sh.getMaxRows();
  if (butuh > maks) sh.insertRowsAfter(maks, butuh - maks + 200);
}
/** Mode Sheets: tulis selalu di dalam kunci skrip agar baris tidak saling timpa. */
function dalamKunci_(fn) {
  if (_LOCKED || dbMode_() === 'supabase') return fn();
  const k = kunciScript_(); k.waitLock(20000);
  try { return fn(); } finally { k.releaseLock(); }
}
/** Upsert batch: satu baca + satu tulis. Saat _BUF aktif (impor massal), tulisan ditampung di memori lalu ditulis sekali. */
let _BUF = null;
function upsertRows_(name, recs) {
  if (_BUF && _BUF[name]) {
    const arr = readSheet_(name), key = SKEMA[name][0];
    recs.forEach(function (rec) { const o = {}; SKEMA[name].forEach(function (h) { o[h] = rec[h] === undefined || rec[h] === null ? '' : String(rec[h]); }); let i = -1; for (let j = 0; j < arr.length; j++) if (arr[j][key] === o[key]) { i = j; break; } if (i >= 0) arr[i] = o; else arr.push(o); _BUF[name][o[key]] = o; });
    return;
  }
  if (!recs.length) return;
  const baris = recs.map(function (r) { return toRow_(name, r); });
  baris.forEach(function (r) { if (r[0] === '') throw new Error('Kunci data kosong.'); });
  dalamKunci_(function () {
    const lama = _LOCKED && _RAW[name] ? JSON.parse(_RAW[name]) : null;
    if (dbMode_() === 'supabase') sbUpsert_(name, recs); else tulisUpsertSheet_(name, baris);
    tandaiTabel_(name);                                  // versi baru SETELAH data tertulis
    const baku = baris.map(function (r) { return barisBaku_(name, r); });
    if (lama) rawUbah_(name, function (arr) {
      const pos = {}; arr.forEach(function (r, i) { if (pos[r[0]] === undefined) pos[r[0]] = i; });
      baku.forEach(function (r) { if (pos[r[0]] !== undefined) arr[pos[r[0]]] = r; else { pos[r[0]] = arr.length; arr.push(r); } });
      return arr;
    }); else delete _RAW[name];
    catatTulis_(name, lama, baku, 'upsert');
  });
  lupaMemo_(name);
}
/** Sheets: cari baris lewat kolom kunci saja, lalu tulis HANYA baris yang berubah (blok berurutan) + tambahan di akhir. */
function tulisUpsertSheet_(name, baris) {
  const sh = sheet_(name), lc = SKEMA[name].length, lr = sh.getLastRow();
  const idx = {};
  if (lr > 1) sh.getRange(2, 1, lr - 1, 1).getValues().forEach(function (r, i) { const k = String(r[0]); if (idx[k] === undefined) idx[k] = i; });
  const ubah = {}, baru = [], posBaru = {};
  baris.forEach(function (row) {
    const k = row[0];
    if (idx[k] !== undefined) ubah[idx[k]] = row;
    else if (posBaru[k] !== undefined) baru[posBaru[k]] = row;
    else { posBaru[k] = baru.length; baru.push(row); }
  });
  const pos = Object.keys(ubah).map(Number).sort(function (a, b) { return a - b; });
  const blok = [];
  pos.forEach(function (p) { const t = blok[blok.length - 1]; if (t && p === t.akhir + 1) { t.akhir = p; t.rows.push(ubah[p]); } else blok.push({ awal: p, akhir: p, rows: [ubah[p]] }); });
  if (blok.length <= 25) blok.forEach(function (t) { sh.getRange(2 + t.awal, 1, t.rows.length, lc).setValues(t.rows); });
  else {                                                 // banyak baris tersebar → satu rentang min..maks (baris lain dipertahankan)
    const a = pos[0], b = pos[pos.length - 1], v = sh.getRange(2 + a, 1, b - a + 1, lc).getValues();
    pos.forEach(function (p) { v[p - a] = ubah[p]; });
    sh.getRange(2 + a, 1, v.length, lc).setValues(v);
  }
  if (baru.length) { pastikanBaris_(sh, lr + baru.length); sh.getRange(Math.max(lr, 1) + 1, 1, baru.length, lc).setValues(baru); }
}
function appendRows_(name, rows) {
  if (!rows.length) return;
  dalamKunci_(function () {
    const lama = _LOCKED && _RAW[name] ? true : null;
    if (dbMode_() === 'supabase') sbAppend_(name, rows);
    else { const sh = sheet_(name), lc = SKEMA[name].length, lr = sh.getLastRow(); pastikanBaris_(sh, lr + rows.length); sh.getRange(lr + 1, 1, rows.length, lc).setValues(rows); }
    tandaiTabel_(name);
    const baku = rows.map(function (r) { return barisBaku_(name, r); });
    if (lama) rawUbah_(name, function (arr) { return arr.concat(baku); }); else delete _RAW[name];
    catatTulis_(name, null, baku, 'append');
  });
  lupaMemo_(name);
}
function rewrite_(name, rows) {
  dalamKunci_(function () {
    const lama = _LOCKED && _RAW[name] ? JSON.parse(_RAW[name]) : null;
    if (dbMode_() === 'supabase') sbRewrite_(name, rows);
    else {
      const sh = sheet_(name), lc = SKEMA[name].length, lr = sh.getLastRow();
      if (lr > 1) sh.getRange(2, 1, lr - 1, lc).clearContent();
      if (rows.length) { pastikanBaris_(sh, rows.length + 1); sh.getRange(2, 1, rows.length, lc).setValues(rows); }
    }
    tandaiTabel_(name);
    const baku = rows.map(function (r) { return barisBaku_(name, r); });
    if (_LOCKED && !TANPA_CACHE[name]) { _RAW[name] = JSON.stringify(baku); _WT[name] = 1; } else delete _RAW[name];
    catatTulis_(name, lama, baku, 'rewrite');
  });
  lupaMemo_(name);
}
function toRow_(name, o) { return SKEMA[name].map(function (h) { return o[h] === undefined || o[h] === null ? '' : String(o[h]); }); }
function deleteRow_(name, key) {
  return dalamKunci_(function () {
    const lama = _LOCKED && _RAW[name] ? JSON.parse(_RAW[name]) : null;
    let ok = false;
    if (dbMode_() === 'supabase') ok = sbDelete_(name, key) > 0;
    else {
      const sh = sheet_(name), lr = sh.getLastRow();
      if (lr > 1) { const keys = sh.getRange(2, 1, lr - 1, 1).getValues(); for (let i = 0; i < keys.length; i++) if (String(keys[i][0]) === String(key)) { sh.deleteRow(i + 2); ok = true; break; } }
    }
    if (!ok) return false;
    tandaiTabel_(name);
    const hilang = lama ? lama.filter(function (r) { return String(r[0]) === String(key); }) : null;
    if (lama) rawUbah_(name, function (arr) { let sudah = false; return arr.filter(function (r) { if (!sudah && String(r[0]) === String(key)) { sudah = true; return false; } return true; }); }); else delete _RAW[name];
    if (TABEL_EVENT[name]) tandaiEvent_(hilang && hilang.length ? [hilang[0][SKEMA[name].indexOf('EventID')]] : ['*']);
    else if (name === 'Peserta' || name === 'Akun') { const kol = name === 'Peserta' ? 'PesertaID' : 'AkunID', ev = {}; readSheet_('Pendaftaran').forEach(function (p) { if (p[kol] === String(key)) ev[p.EventID] = 1; }); tandaiEvent_(Object.keys(ev)); }
    lupaMemo_(name);
    return true;
  });
}
function byId_(arr, key) { const m = {}; arr.forEach(function (r) { m[r[key || 'ID']] = r; }); return m; }
function settingsMap_() { const m = {}; readSheet_('Pengaturan').forEach(function (r) { m[r.Key] = r.Value; }); return m; }

// ════════════════════════════════════════════════════════
// CACHE BERVERSI (chunk — batas 100 KB per entri)
// ════════════════════════════════════════════════════════
const CHUNK = 32000;
/** Nilai besar → CacheService (dipotong & dikompresi gzip bila > 30 KB; lihat Skala.gs). */
function cachePutBig_(key, str, ttl) { if (!zPut_(key, str, ttl)) Logger.log('Cache dilewati (terlalu besar): ' + key); }
function cacheGetBig_(key) { return zGet_(key); }
function bumpVer_() { const v = String(Date.now()); setProp_('VER_PUB', v); _VER_BUMPED = true; return v; }
function verSekarang_() { return prop_('VER_PUB', '0'); }

// ════════════════════════════════════════════════════════
// DATA PUBLIK (bootstrap)
// ════════════════════════════════════════════════════════
function buildBoot_() { return bangunBootInti_(); }
/** (v4) Boot lengkap tanpa pemecahan — disimpan untuk rujukan, tidak dipakai lagi. */
function buildBootLengkap_() {
  prefetch_(['Pengaturan', 'Event', 'Kategori', 'Peserta', 'Pendaftaran', 'Sertifikat', 'Sekolah', 'Dojo', 'Pertandingan', 'Hasil', 'Berita', 'Dokumentasi', 'Akun', 'Cabor', 'Skor', 'Rekor', 'Unduhan', 'Sponsor', 'ArsipEvent', 'RiwayatKurasi']);
  const set = {}, sm = settingsMap_();
  SETTING_PUBLIK.forEach(function (k) { if (sm[k] !== undefined) set[k] = sm[k]; });
  const event = readSheet_('Event').filter(function (e) { return e.Status !== 'draft'; });
  const ev = byId_(event);
  const kategori = readSheet_('Kategori').filter(function (k) { return ev[k.EventID]; });
  const peserta = readSheet_('Peserta').map(function (p) {
    return { ID: p.ID, KTAm: maskKTA_(p.NoKTA), Nama: p.Nama, JK: p.JK, Umur: hitungUmur_(p.TglLahir), SekolahID: p.SekolahID, DojoID: p.DojoID, Sabuk: p.Sabuk, Foto: p.Foto, Bio: p.Bio, Tk: p.Tingkat, Wil: p.Wilayah };
  });
  const reg = {}, regKat = {}, wilKat = {}, pesFull = byId_(readSheet_('Peserta'));
  readSheet_('Pendaftaran').forEach(function (r) {
    if (r.Status === 'ditolak') return;
    reg[r.EventID] = (reg[r.EventID] || 0) + 1;
    const w = (pesFull[r.PesertaID] || {}).Wilayah || '';
    String(r.KategoriIDs).split(',').forEach(function (k) { if (!k) return; regKat[k] = (regKat[k] || 0) + 1; if (w) (wilKat[k] = wilKat[k] || {})[w] = 1; });
  });
  const katWil = {}; Object.keys(wilKat).forEach(function (k) { katWil[k] = Object.keys(wilKat[k]).length; });
  const sert = {};
  readSheet_('Sertifikat').forEach(function (s) { sert[s.PesertaID] = (sert[s.PesertaID] || 0) + 1; });
  const multi = bootMulti_(ev, pesFull);
  return Object.assign(multi, {
    waktu: Date.now(), set: set, event: event, kategori: kategori,
    sekolah: readSheet_('Sekolah'), dojo: readSheet_('Dojo'), peserta: peserta,
    pertandingan: readSheet_('Pertandingan').filter(function (m) { return ev[m.EventID]; }),
    hasil: readSheet_('Hasil'),
    berita: readSheet_('Berita').filter(function (b) { return b.Status === 'publish'; }),
    dokumentasi: readSheet_('Dokumentasi'), reg: reg, regKat: regKat, katWil: katWil, sert: sert, sb: sbPublik_()
  });
}
function getBootJson_() {
  const ver = verSekarang_(), key = 'boot_' + ver;
  let s = cacheGetBig_(key);
  if (s) return s;
  const b = buildBoot_(); b.ver = ver; s = JSON.stringify(kemasData_(b));
  cachePutBig_(key, s, PUB_TTL);
  return s;
}
/** Dipanggil klien: kembalikan {unchanged} bila versi sama (payload kecil). */
function getBootstrap(knownVer) {
  try {
    const ver = verSekarang_();
    if (String(knownVer) === String(ver)) return ok_({ unchanged: true, ver: ver });
    return ok_({ json: getBootJson_(), ver: ver });
  } catch (e) { return fail_(pesanAman_(e)); }
}

// ════════════════════════════════════════════════════════
// EMAIL (antrean — hormati kuota harian)
// ════════════════════════════════════════════════════════
function emailHtml_(judul, isi) {
  const nama = String(settingsMap_().nama_situs || APP_NAME);
  return '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #E4E0D8;border-radius:12px;overflow:hidden">' +
    '<div style="background:#1F4A3A;color:#fff;padding:16px 20px;font-size:16px;font-weight:bold;border-bottom:4px solid #FEBD01">' + nama + '</div>' +
    '<div style="padding:20px;color:#1A1A1A;font-size:14px;line-height:1.6"><h2 style="margin:0 0 12px;color:#1F4A3A;font-size:18px">' + judul + '</h2>' + isi + '</div>' +
    '<div style="background:#F1EEE8;color:#5B6470;padding:12px 20px;font-size:12px">Email otomatis — mohon tidak membalas langsung.</div></div>';
}
function esc_(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function enqueueMail_(to, subjek, html) {
  if (!to) return;
  appendRows_('Antrean', [[uid_('MAIL'), nowStr_(), to, subjek, html, 'menunggu']]);
}
// kirimAntrean_() & prosesAntrean() → Turbo.gs (klaim singkat di dalam kunci, kirim di luar kunci)

// ════════════════════════════════════════════════════════
// AUTENTIKASI — kode verifikasi ke email Google terdaftar + akses darurat
// ════════════════════════════════════════════════════════
function getAdmins_() {
  const c = CacheService.getScriptCache(), s = c.get('admins');
  if (s) { try { return JSON.parse(s); } catch (e) {} }
  const m = {}; readSheet_('Admin').forEach(function (a) { m[String(a.Email).toLowerCase()] = a; });
  c.put('admins', JSON.stringify(m), 300);
  return m;
}
function hashKode_(email, kode) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email + '|' + kode + '|' + secret_()));
}
function authRequestCode(email) {
  try {
    email = clean_(email, 120).toLowerCase();
    const umum = ok_(null, 'Jika email terdaftar sebagai admin, kode verifikasi 6 digit telah dikirim.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail_('Alamat email tidak valid.');
    if (!rateLimit_('otpq_' + email, 3, 600)) return fail_('Terlalu sering meminta kode. Coba lagi dalam 10 menit.');
    const a = getAdmins_()[email];
    if (!a || a.Status !== 'aktif') { Utilities.sleep(400); return umum; }
    const kode = acak_(6, '0123456789');
    CacheService.getScriptCache().put('otp_' + email, JSON.stringify({ h: hashKode_(email, kode), n: 0 }), 600);
    MailApp.sendEmail({ to: email, subject: 'Kode masuk panel panitia: ' + kode, name: APP_NAME,
      htmlBody: emailHtml_('Kode verifikasi masuk', '<p>Gunakan kode berikut (berlaku 10 menit):</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold;color:#C8102E">' + kode + '</p><p>Abaikan email ini jika Anda tidak meminta kode.</p>') });
    return umum;
  } catch (e) { return fail_(pesanAman_(e)); }
}
function authVerifyCode(email, kode) {
  const logs = [];
  try {
    email = clean_(email, 120).toLowerCase(); kode = clean_(kode, 10);
    const c = CacheService.getScriptCache(), raw = c.get('otp_' + email);
    if (!raw) return fail_('Kode kedaluwarsa. Minta kode baru.');
    const o = JSON.parse(raw);
    if (o.n >= 5) { c.remove('otp_' + email); return fail_('Terlalu banyak percobaan. Minta kode baru.'); }
    if (!samaAman_(hashKode_(email, kode), o.h)) {
      o.n++; c.put('otp_' + email, JSON.stringify(o), 600); Utilities.sleep(500);
      return fail_('Kode salah. Sisa percobaan: ' + (5 - o.n) + '.');
    }
    c.remove('otp_' + email);
    const a = getAdmins_()[email]; if (!a || a.Status !== 'aktif') return fail_('Akun tidak aktif.');
    appendRows_('Log', [[nowStr_(), email, 'LOGIN', 'Keamanan', 'Masuk dengan kode email']]);
    const me = { email: email, role: a.Peran, nama: a.Nama || email, darurat: false };
    return ok_({ token: buatSesi_(email, a.Peran, me.nama, false), me: me });
  } catch (e) { return fail_(pesanAman_(e)); }
}
function authDarurat(username, password) {
  try {
    const c = CacheService.getScriptCache(), kunci = Number(prop_('DARURAT_KUNCI_SAMPAI') || 0);
    if (kunci > Date.now()) return fail_('Akses darurat dikunci sementara. Coba lagi ' + Math.ceil((kunci - Date.now()) / 60000) + ' menit lagi.');
    const user = prop_('EMERGENCY_USER'), hash = prop_('EMERGENCY_PASS_HASH'), salt = prop_('EMERGENCY_SALT');
    if (!user || !hash || !salt) return fail_('Akses darurat belum dikonfigurasi.');
    const oke = samaAman_(String(username || ''), user) && samaAman_(hashPass_(String(password || ''), salt), hash);
    if (!oke) {
      const n = Number(c.get('darurat_gagal') || 0) + 1; c.put('darurat_gagal', String(n), 900);
      if (n >= 5) { setProp_('DARURAT_KUNCI_SAMPAI', String(Date.now() + 15 * 60000)); c.remove('darurat_gagal'); }
      appendRows_('Log', [[nowStr_(), 'darurat', 'LOGIN_DARURAT_GAGAL', 'Keamanan', 'Percobaan ke-' + n]]);
      Utilities.sleep(600);
      return fail_('Nama pengguna atau kata sandi salah.');
    }
    c.remove('darurat_gagal');
    appendRows_('Log', [[nowStr_(), 'darurat', 'LOGIN_DARURAT', 'Keamanan', 'Akses darurat dipakai']]);
    const me = { email: 'darurat', role: 'super', nama: 'Akses Darurat', darurat: true };
    return ok_({ token: buatSesi_('darurat', 'super', me.nama, true), me: me });
  } catch (e) { return fail_(pesanAman_(e)); }
}
function authorize_(token) {
  const s = verifyToken_(token); if (!s || s.role === 'akun') return null;
  if (s.darurat) return { email: 'darurat', role: 'super', nama: 'Akses Darurat', darurat: true };
  const a = getAdmins_()[s.email];
  if (!a || a.Status !== 'aktif') return null;
  return { email: s.email, role: a.Peran, nama: a.Nama || s.email, darurat: false };
}

// ════════════════════════════════════════════════════════
// DISPATCHER ADMIN — satu pintu: api(action, token, data)
// ════════════════════════════════════════════════════════
const API = {
  'auth.me':       { roles: SEMUA, fn: function (c) { return ok_({ me: c.me, ver: verSekarang_() }); } },
  'auth.logout':   { roles: SEMUA, fn: function (c) { revokeAll_(c.me.email); return ok_(null, 'Keluar.'); } },
  'admin.ver':     { roles: SEMUA, fn: function () { return ok_({ ver: verSekarang_() }); } },
  'admin.load':    { roles: SEMUA, fn: apiAdminLoad_ },
  'crud.save':     { roles: SEMUA, fn: apiCrudSave_, write: true, audit: true },
  'crud.delete':   { roles: ['super'], fn: apiCrudDelete_, write: true, audit: true },
  'reg.status':    { roles: ['super', 'pengecek'], fn: apiRegStatus_, write: true, audit: true },
  'peng.status':   { roles: ['super', 'pengecek'], fn: apiPengStatus_, write: true, audit: true },
  'idcard.sync':   { roles: PANITIA, fn: apiIdSync_, write: true, audit: true },
  'idcard.save':   { roles: PANITIA, fn: apiIdSave_, write: true, audit: true },
  'idcard.delete': { roles: PANITIA, fn: apiIdDelete_, write: true, audit: true },
  'idcard.photos': { roles: PANITIA, fn: apiIdPhotos_ },
  'podium.save':   { roles: ['super', 'pengisi'], fn: apiPodiumSave_, write: true, audit: true },
  'hasil.imporPindai': { roles: ['super', 'pengisi'], fn: function (c, d) { return apiHasilImporPindai_(c, d); } },
  'hasil.imporTerap':  { roles: ['super', 'pengisi'], fn: function (c, d) { return apiHasilImporTerap_(c, d); }, write: true, audit: true },
  'file.upload':   { roles: SEMUA, fn: apiFileUpload_ },
  'file.get':      { roles: ['super', 'pengecek', 'keuangan'], fn: apiFileGet_ },
  'file.thumbs':   { roles: ['super', 'pengecek', 'keuangan'], fn: apiFileThumbs_ },
  'akun.info':     { roles: ['super'], fn: apiAkunInfo_ },
  'akun.rekap':    { roles: ['super'], fn: function (c, d) { return apiAkunRekap_(c, d); } },
  'akun.berkas':   { roles: ['super'], fn: function (c, d) { return apiAkunBerkas_(c, d); }, audit: true },
  'akun.save':     { roles: ['super'], fn: apiAkunSave_, write: true, audit: true },
  'akun.reset':    { roles: ['super'], fn: apiAkunReset_, write: true, audit: true },
  'akun.delete':   { roles: ['super'], fn: apiAkunDelete_, write: true, audit: true },
  'cert.save':     { roles: ['super', 'pengisi'], fn: apiCertSave_, write: true, audit: true },
  'cert.delete':   { roles: ['super', 'pengisi'], fn: apiCertDelete_, write: true, audit: true },
  'settings.save': { roles: ['super'], fn: apiSettingsSave_, write: true, audit: true },
  'darurat.rotate':{ roles: ['super'], fn: apiDaruratRotate_, write: true, audit: true },
  'maint.run':     { roles: ['super'], fn: apiMaint_, write: true, audit: true },
  // ── multi-cabor ──
  'crud.bulk':     { roles: ['super', 'pengisi'], fn: apiCrudBulk_, write: true, audit: true },
  'skor.save':     { roles: ['super', 'pengisi'], fn: apiSkorSave_, write: true, audit: true },
  'skor.clear':    { roles: ['super', 'pengisi'], fn: apiSkorClear_, write: true, audit: true },
  'match.bulk':    { roles: ['super', 'pengisi'], fn: apiMatchBulk_, write: true, audit: true },
  'cert.issue':    { roles: ['super', 'pengisi'], fn: apiCertIssue_, write: true, audit: true },
  'cert.update':   { roles: ['super', 'pengisi'], fn: apiCertUpdate_, write: true, audit: true },
  'cert.issueStaff': { roles: ['super', 'pengisi'], fn: apiCertIssueStaff_, write: true, audit: true },
  'cert.deleteMany': { roles: ['super', 'pengisi'], fn: apiCertDeleteMany_, write: true, audit: true },
  'cert.deleteAll':  { roles: ['super'], fn: apiCertDeleteAll_, write: true, audit: true },
  'juara.rekap':    { roles: PANITIA, fn: function (c, d) { return apiJuaraRekap_(c, d); } },
  'juara.tandai':   { roles: PANITIA, fn: function (c, d) { return apiJuaraTandai_(c, d); }, write: true, audit: true },
  'peserta.cek':     { roles: PANITIA, fn: function (c, d) { return apiPesertaCek_(c, d); } },
  'peserta.rekap':   { roles: PANITIA, fn: function (c, d) { return apiPesertaRekap_(c, d); } },
  'peserta.detail':  { roles: PANITIA, fn: function (c, d) { return apiPesertaDetail_(c, d); } },
  'peserta.periksa': { roles: PANITIA, fn: function (c, d) { return apiPesertaPeriksa_(c, d); } },
  'peserta.ubah':    { roles: PANITIA, fn: function (c, d) { return apiPesertaUbah_(c, d); }, write: true, audit: true },
  'doc.upload':    { roles: ['super'], fn: apiDocUpload_ },
  // ── verifikasi berkas & keuangan ──
  'berkas.status': { roles: ['super', 'pengecek'], fn: apiBerkasStatus_, write: true, audit: true },
  'bayar.verify':  { roles: ['super', 'keuangan'], fn: apiBayarVerify_, write: true, audit: true },
  'tagihan.ubah':  { roles: ['super', 'keuangan'], fn: apiTagihanUbah_, write: true, audit: true },
  'tagihan.batal': { roles: ['super', 'keuangan'], fn: apiTagihanBatal_, write: true, audit: true },
  'tagihan.terbit':{ roles: ['super', 'keuangan'], fn: apiTagihanTerbit_, write: true, audit: true },
  'kwitansi.data': { roles: ['super', 'keuangan'], fn: apiKwitansiData_ },
  'reminder.run':  { roles: ['super', 'keuangan'], fn: apiReminderRun_, write: true, audit: true },
  // ── v5: sistem, database (Sheets ⇄ Supabase), rahasia, migrasi app lama ──
  'sistem.status':    { roles: ['super'], fn: apiSistemStatus_ },
  'sistem.salin':     { roles: ['super'], fn: apiSistemSalin_, audit: true },
  'sistem.cek':       { roles: ['super'], fn: apiSistemCek_ },
  'sistem.mode':      { roles: ['super'], fn: apiSistemMode_, write: true, audit: true },
  'rahasia.status':   { roles: ['super'], fn: apiRahasiaStatus_ },
  'rahasia.simpan':   { roles: ['super'], fn: apiRahasiaSimpan_, write: true, audit: true },
  'migrasi.pindai':   { roles: ['super'], fn: function (c, d) { d.dryRun = true; return apiMigrasi_(c, d); } },
  'migrasi.jalankan': { roles: ['super'], fn: function (c, d) { d.dryRun = false; return apiMigrasi_(c, d); }, write: true, audit: true },
  // ── v5.2 (Fitur52.gs) — dibungkus fungsi agar urutan berkas .gs tidak berpengaruh ──
  'ekspor.biodata':   { roles: ['super', 'pengecek'], fn: function (c, d) { return apiEksporBiodata_(c, d); }, audit: true },
  'logo.simpan':      { roles: ['super'], fn: function (c, d) { return apiLogoSimpan_(c, d); }, write: true, audit: true },
  'tpl.simpan':       { roles: ['super'], fn: function (c, d) { return apiTplSimpan_(c, d); }, write: true, audit: true },
  'tpl.hapus':        { roles: ['super'], fn: function (c, d) { return apiTplHapus_(c, d); }, write: true, audit: true },
  'idcard.fotopos':   { roles: PANITIA, fn: function (c, d) { return apiIdFotoPos_(c, d); }, write: true, audit: true },
  'acara.ganti':      { roles: ['super', 'pengisi'], fn: function (c, d) { return apiAcaraGanti_(c, d); }, write: true, audit: true },
  'lynk.list':        { roles: ['super', 'keuangan'], fn: function (c, d) { return apiLynkList_(c, d); } },
  'lynk.atur':        { roles: ['super'], fn: function (c, d) { return apiLynkAtur_(c, d); }, write: true, audit: true },
  'lynk.cocok':       { roles: ['super', 'keuangan'], fn: function (c, d) { return apiLynkCocokManual_(c, d); }, write: true, audit: true },
  'lynk.uji':         { roles: ['super'], fn: function (c, d) { return apiLynkUji_(c, d); }, write: true },
  'sistem.ukuran':    { roles: ['super'], fn: function (c, d) { return apiPenyimpanan_(c, d); } },
  'ubah.status':      { roles: ['super', 'pengecek'], fn: function (c, d) { return apiUbahStatus_(c, d); }, write: true, audit: true }
};
function api(action, token, data) {
  try {
    const rute = API[action]; if (!rute) return fail_('Aksi tidak dikenal.');
    _MEMO = {}; _TOUCH = {}; _RAW = {};
    const me = authorize_(token);
    if (!me) return fail_('Sesi berakhir. Silakan masuk kembali.', { code: 'AUTH' });
    if (rute.roles.indexOf(me.role) < 0) return fail_('Anda tidak memiliki izin untuk aksi ini.', { code: 'FORBIDDEN' });
    const ctx = { me: me, log: null };
    // Isi data rahasia tidak pernah masuk log, walau handler lupa memanggil catat_()
    const audit = function () { const l = ctx.log || {}; appendRows_('Log', [[nowStr_(), me.email, action, l.entitas || '', l.detail || (/^rahasia\./.test(action) ? '' : ringkas_(data))]]); };
    let res;
    if (rute.write) {
      const lock = kunciScript_(); lock.waitLock(20000);
      try {
        res = rute.fn(ctx, data || {});
        if (res && res.success) { res.ver = bumpVer_(); if (rute.audit) audit(); }   // audit di dalam kunci
      } finally { lock.releaseLock(); }
    } else {
      res = rute.fn(ctx, data || {});
      if (rute.audit && res && res.success) audit();
    }
    tulisTertunda_();                                   // cache tabel diperbarui di luar kunci
    return res;
  } catch (e) { return fail_(pesanAman_(e)); }
}
function catat_(ctx, entitas, detail) { ctx.log = { entitas: entitas, detail: detail }; }

// Tabel yang dimuat panel admin. Klien mengirim peta versi tabel (tv) yang sudah dimilikinya;
// server hanya mengirim tabel yang versinya berubah → muat ulang setelah simpan jauh lebih ringan.
const ADM_TABEL = ['Event', 'Kategori', 'Peserta', 'Sekolah', 'Dojo', 'Pendaftaran', 'Pertandingan', 'Hasil', 'Sertifikat', 'Dokumentasi', 'Berita', 'Akun', 'Official', 'Pengajuan', 'IDCard', 'Cabor', 'Skor', 'Rekor', 'Unduhan', 'Sponsor', 'Tagihan', 'Pembayaran', 'Acara', 'UbahData', 'ArsipEvent', 'RiwayatKurasi'];
const ADM_SUPER = ['Admin', 'Pengaturan', 'Log', 'Pesan'];
function apiAdminLoad_(ctx, d) {
  d = d || {};
  const tabel = ADM_TABEL.concat(ctx.me.role === 'super' ? ADM_SUPER : []);
  const ring = ringkasLingkup_();
  // Lingkup: daftar ID event, null = semua event, 'auto' = per event bila data besar
  let scope = Array.isArray(d.scope) ? d.scope.map(String).filter(Boolean) : d.scope === 'auto' ? ring.saran : null;
  if (scope && !scope.length) scope = null;
  const kunciSc = scope ? scope.slice().sort().join(',') : '*';
  const tv = {}; tabel.forEach(function (n) { tv[n] = tvTabel_(n); });
  const punya = d.tv && typeof d.tv === 'object' && (d.tvScope || '*') === kunciSc ? d.tv : null;   // ganti lingkup → muat penuh
  const perlu = tabel.filter(function (n) { return !punya || punya[n] !== tv[n]; });
  if (scope && perlu.some(function (n) { return ['Pendaftaran', 'Skor', 'Pertandingan', 'Hasil', 'Tagihan'].indexOf(n) >= 0; })) {
    ['Peserta', 'Pembayaran'].forEach(function (n) { if (perlu.indexOf(n) < 0) perlu.push(n); });   // isi lingkup ikut berubah
  }
  prefetch_(perlu.filter(function (n) { return n !== 'Log' && n !== 'Pesan'; }));
  const L = bangunLingkup_(scope);
  const o = { me: ctx.me, ver: verSekarang_(), tv: tv, tvScope: kunciSc, delta: !!punya, scope: scope, lingkup: { per: ring.per, total: ring.total },
    appUrl: urlVerifikasi_(), sisaEmail: MailApp.getRemainingDailyQuota() };
  perlu.forEach(function (n) {
    if (n === 'Akun') o.Akun = readSheet_('Akun').map(function (a) { return { ID: a.ID, Tipe: a.Tipe, Nama: a.Nama, Email: a.Email, Telp: a.Telp, Wilayah: a.Wilayah, Tingkat: a.Tingkat, Alamat: a.Alamat, Status: a.Status, Dibuat: a.Dibuat }; });
    else if (n === 'Pengaturan') o.Settings = settingsMap_();
    else if (n === 'Log') o.Log = readTail_('Log', 400).reverse();
    else if (n === 'Pesan') o.Pesan = readTail_('Pesan', 100).reverse();
    else o[n] = saringLingkup_(n, readSheet_(n), L);
  });
  return ok_(kemasData_(o));
}

function sanitRec_(sheet, rec) {
  const o = {};
  SKEMA[sheet].forEach(function (h) {
    let v = rec[h]; if (v === undefined || v === null) v = '';
    if (KOLOM_PANJANG.indexOf(h) >= 0) o[h] = cleanMulti_(v, h === 'Isi' || h === 'Pedoman' ? 30000 : 8000);
    else if (KOLOM_URL.indexOf(h) >= 0) o[h] = clean_(v, 600);
    else o[h] = clean_(v, 300);
  });
  return o;
}
function apiCrudSave_(ctx, d) {
  const sheet = String(d.sheet || ''), izin = IZIN_TULIS[sheet];
  if (!izin) return fail_('Sheet tidak diizinkan.');
  if (izin.indexOf(ctx.me.role) < 0) return fail_('Anda tidak memiliki izin untuk mengubah data ini.');
  const rec = sanitRec_(sheet, d.rec || {}), key = SKEMA[sheet][0];
  if (sheet === 'Admin') rec.Email = rec.Email.toLowerCase();
  if (!rec[key]) { if (sheet === 'Admin') return fail_('Email wajib diisi.'); rec[key] = uid_(sheet.slice(0, 3).toUpperCase()); }
  if (!/^[A-Za-z0-9_.@+-]{3,80}$/.test(rec[key])) return fail_('Format ID/kunci tidak valid.');
  const kosong = (WAJIB[sheet] || []).filter(function (k) { return !rec[k]; });
  if (kosong.length) return fail_('Kolom wajib belum diisi: ' + kosong.join(', ') + '.');
  const ada = readSheet_(sheet).filter(function (r) { return String(r[key]).toLowerCase() === String(rec[key]).toLowerCase(); })[0];
  if (sheet === 'Peserta') {
    const dup = readSheet_('Peserta').filter(function (p) {
      return p.ID !== rec.ID && ((rec.NoKTA && p.NoKTA && p.NoKTA.toLowerCase() === rec.NoKTA.toLowerCase()) || (rec.NISN && p.NISN && p.NISN === rec.NISN));
    })[0];
    if (dup) return fail_('Potensi duplikat: No. KTA/NISN sama dengan ' + dup.Nama + ' (' + dup.ID + ').');
    const galatBio = cekBiodata_(rec); if (galatBio) return fail_(galatBio);
    if (!ada) rec.Dibuat = todayStr_(); else rec.Dibuat = ada.Dibuat;
  }
  if (sheet === 'Event') {
    if (['draft', 'akan_datang', 'berlangsung', 'selesai'].indexOf(rec.Status) < 0) rec.Status = 'draft';
    rec.DaftarBuka = rec.DaftarBuka === 'TRUE' ? 'TRUE' : 'FALSE';
  }
  if (sheet === 'Akun') {
    if (!ada) return fail_('Akun peserta dibuat oleh peserta sendiri.');
    rec.Hash = ada.Hash; rec.Salt = ada.Salt; rec.Email = ada.Email; rec.Dibuat = ada.Dibuat;
    rec.Status = rec.Status === 'nonaktif' ? 'nonaktif' : 'aktif';
    if (rec.Status === 'nonaktif') revokeAll_(rec.ID);
  }
  if (sheet === 'Berita' && ['draft', 'publish'].indexOf(rec.Status) < 0) rec.Status = 'draft';
  if (sheet === 'Berita' && !rec.Tanggal) rec.Tanggal = todayStr_();
  if (sheet === 'Admin') {
    if (ROLES.indexOf(rec.Peran) < 0) return fail_('Peran tidak valid.');
    rec.Status = rec.Status === 'nonaktif' ? 'nonaktif' : 'aktif';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rec.Email)) return fail_('Email tidak valid.');
    const lain = readSheet_('Admin').filter(function (a) { return a.Email.toLowerCase() !== rec.Email && a.Peran === 'super' && a.Status === 'aktif'; });
    if ((rec.Peran !== 'super' || rec.Status !== 'aktif') && !lain.length) return fail_('Harus tersisa minimal satu Super Admin aktif.');
    if (rec.Email === ctx.me.email && (rec.Peran !== 'super' || rec.Status !== 'aktif')) return fail_('Anda tidak dapat menurunkan/menonaktifkan akun Anda sendiri.');
    CacheService.getScriptCache().remove('admins');
    if (rec.Status === 'nonaktif') revokeAll_(rec.Email);
  }
  upsertRows_(sheet, [rec]);
  catat_(ctx, sheet + ':' + rec[key], (ada ? 'ubah ' : 'tambah ') + (rec.Nama || rec.Judul || rec.Email || rec[key]));
  return ok_({ rec: rec }, 'Tersimpan.');
}
function apiCrudDelete_(ctx, d) {
  const sheet = String(d.sheet || '');
  if (!IZIN_TULIS[sheet] && ['Pesan', 'Hasil'].indexOf(sheet) < 0) return fail_('Sheet tidak diizinkan.');
  const id = String(d.id || '');
  if (sheet === 'Admin') {
    if (id.toLowerCase() === ctx.me.email) return fail_('Anda tidak dapat menghapus akun sendiri.');
    const sisa = readSheet_('Admin').filter(function (a) { return a.Email.toLowerCase() !== id.toLowerCase() && a.Peran === 'super' && a.Status === 'aktif'; });
    if (!sisa.length) return fail_('Harus tersisa minimal satu Super Admin aktif.');
    CacheService.getScriptCache().remove('admins'); revokeAll_(id.toLowerCase());
  }
  if (!deleteRow_(sheet, id)) return fail_('Data tidak ditemukan.');
  if (sheet === 'Event' || sheet === 'Kategori') { /* data turunan dibiarkan; admin diperingatkan di UI */ }
  catat_(ctx, sheet + ':' + id, 'hapus');
  return ok_(null, 'Data dihapus.');
}

// ── Pendaftaran: status massal ──
function apiRegStatus_(ctx, d) {
  const ids = (d.ids || []).map(String), st = String(d.status || '');
  if (['menunggu', 'disetujui', 'ditolak'].indexOf(st) < 0) return fail_('Status tidak valid.');
  const mapId = {}; ids.forEach(function (i) { mapId[i] = 1; });
  const ev = byId_(readSheet_('Event')), peserta = byId_(readSheet_('Peserta')), ubah = [];
  readSheet_('Pendaftaran').forEach(function (r) {
    if (!mapId[r.ID] || r.Status === st) return;
    r.Status = st; if (d.catatan) r.Catatan = clean_(d.catatan, 300);
    ubah.push(r);
  });
  if (!ubah.length) return ok_({ n: 0 }, 'Tidak ada perubahan.');
  upsertRows_('Pendaftaran', ubah);
  const evSync = {}; ubah.forEach(function (r) { evSync[r.EventID] = 1; }); Object.keys(evSync).forEach(function (e) { try { syncIdCards_(e, ctx.me.email); } catch (x) { Logger.log('ID card: ' + x.message); } });
  const mails = ubah.filter(function (r) { return st !== 'menunggu' && r.Email; }).map(function (r) {
    const e = ev[r.EventID] || {}, p = peserta[r.PesertaID] || {};
    const isi = st === 'disetujui'
      ? '<p>Halo <b>' + esc_(p.Nama) + '</b>, pendaftaran Anda untuk <b>' + esc_(e.Nama) + '</b> telah <b style="color:#166534">DISETUJUI</b>.</p><p>Nomor pendaftaran: <b>' + esc_(r.ID) + '</b>. Sampai jumpa di arena!</p>'
      : '<p>Halo <b>' + esc_(p.Nama) + '</b>, mohon maaf, pendaftaran Anda untuk <b>' + esc_(e.Nama) + '</b> <b style="color:#991B1B">DITOLAK</b>.</p>' + (r.Catatan ? '<p>Catatan panitia: ' + esc_(r.Catatan) + '</p>' : '') + '<p>Hubungi panitia untuk informasi lebih lanjut.</p>';
    return [uid_('MAIL'), nowStr_(), r.Email, 'Status pendaftaran: ' + (st === 'disetujui' ? 'Disetujui' : 'Ditolak'), emailHtml_('Status pendaftaran', isi), 'menunggu'];
  });
  appendRows_('Antrean', mails);
  try { kirimAntrean_(5); } catch (e) {}
  catat_(ctx, 'Pendaftaran', ubah.length + ' pendaftaran → ' + st);
  return ok_({ n: ubah.length }, ubah.length + ' pendaftaran ' + st + '.');
}

// ── Podium & medali ──
/** v5.4.1 — penanda hasil resmi: juara 3 TANPA medali (mis. "PERINGKAT 3" di SIMPERKEMI). Tetap tercatat sebagai juara 3 & boleh bersertifikat, tetapi tidak masuk klasemen medali. */
const HASIL_TM = 'SIMPERKEMI:TM';
/** Juara 1–3 (podium), termasuk juara 3 tanpa medali. Peringkat 4 dst. hanya hasil, bukan podium. */
function hasilPodium_(h) { const pr = Number(h.Peringkat); return pr >= 1 && pr <= 3; }
/** Dihitung sebagai medali di klasemen: juara 1–3 kecuali yang bertanda tanpa-medali. */
function hasilMedali_(h) { return hasilPodium_(h) && String(h.Catatan || '') !== HASIL_TM; }
function apiPodiumSave_(ctx, d) {
  const eventId = String(d.eventId || ''), katId = String(d.kategoriId || '');
  if (!eventId || !katId) return fail_('Event dan kategori wajib.');
  const peserta = byId_(readSheet_('Peserta')), baru = [];
  (d.places || []).forEach(function (pl) {
    const pr = Number(pl.peringkat); if ([1, 2, 3].indexOf(pr) < 0) return;
    const ids = (pl.pesertaIds || []).filter(function (i) { return peserta[i]; });
    if (!ids.length) return;
    const tim = ids.length > 1 ? uid_('TIM') : '';
    ids.forEach(function (pid) { baru.push([uid_('HSL'), eventId, katId, pid, tim, String(pr), clean_(pl.nilai, 20), '']); });
  });
  // peringkat 4 dst. (hasil resmi) bukan bagian podium: tidak ikut diganti. Juara 3 tanpa medali tetap bertanda bila atletnya tidak berubah.
  const lama = readSheet_('Hasil'), tm = {}; lama.forEach(function (h) { if (h.KategoriID === katId && String(h.Peringkat) === '3' && String(h.Catatan || '') === HASIL_TM) tm[h.PesertaID] = 1; });
  baru.forEach(function (r) { if (r[5] === '3' && tm[r[3]]) r[7] = HASIL_TM; });
  const sisa = lama.filter(function (h) { return h.KategoriID !== katId || Number(h.Peringkat) > 3; }).map(function (h) { return toRow_('Hasil', h); });
  rewrite_('Hasil', sisa.concat(baru));
  rebuildMedali_();
  catat_(ctx, 'Hasil:' + katId, 'podium ' + baru.length + ' entri');
  return ok_({ n: baru.length }, 'Podium tersimpan & medali dihitung ulang.');
}
function hitungMedali_() {
  const peserta = byId_(readSheet_('Peserta')), dojo = byId_(readSheet_('Dojo')), sekolah = byId_(readSheet_('Sekolah'));
  const sm = settingsMap_(), pe = Number(sm.poin_emas || 100), pp = Number(sm.poin_perak || 60), pb = Number(sm.poin_perunggu || 30);
  const agg = {}, seen = {};
  function tambah(ev, tipe, ref, nama, pr) {
    if (!ref) return;
    [ev, '*'].forEach(function (e) {
      const k = e + '|' + tipe + '|' + ref;
      const o = agg[k] || (agg[k] = { EventID: e, Tipe: tipe, RefID: ref, Nama: nama, E: 0, P: 0, B: 0 });
      if (pr === 1) o.E++; else if (pr === 2) o.P++; else o.B++;
    });
  }
  readSheet_('Hasil').forEach(function (h) {
    const pr = Number(h.Peringkat), p = peserta[h.PesertaID]; if (!p || !hasilMedali_(h)) return;
    tambah(h.EventID, 'peserta', p.ID, p.Nama, pr);
    const u = [h.EventID, h.KategoriID, pr, h.TimID || h.PesertaID].join('|');
    if (seen[u]) return; seen[u] = 1;
    if (dojo[p.DojoID]) tambah(h.EventID, 'dojo', p.DojoID, dojo[p.DojoID].Nama, pr);
    if (sekolah[p.SekolahID]) tambah(h.EventID, 'sekolah', p.SekolahID, sekolah[p.SekolahID].Nama, pr);
  });
  const t = nowStr_();
  return Object.keys(agg).map(function (k) {
    const o = agg[k];
    return [k, o.EventID, o.Tipe, o.RefID, o.Nama, o.E, o.P, o.B, o.E * pe + o.P * pp + o.B * pb, t].map(String);
  });
}
function rebuildMedali_() { rewrite_('Medali', hitungMedali_()); }

// ── Upload berkas ──
function folderUtama_(kunci) {
  const id = prop_('FOLDER_' + String(kunci).toUpperCase());
  if (!id) throw new Error('Folder belum disiapkan. Jalankan setupAppEnvironment().');
  return DriveApp.getFolderById(id);
}
function simpanBerkas_(kunci, nama, mime, b64) {
  const MIME_OK = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (MIME_OK.indexOf(mime) < 0) throw new Error('Tipe berkas tidak didukung (JPG, PNG, WEBP, PDF).');
  if (!b64 || String(b64).length > MAKS_B64) throw new Error('Ukuran berkas terlalu besar (maks ±6 MB).');
  const aman = clean_(nama, 80).replace(/[^\w.\- ]+/g, '_') || 'berkas';
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, aman);
  return folderUtama_(kunci).createFile(blob);
}
function apiFileUpload_(ctx, d) {
  const k = String(d.folder || '');
  if (['foto', 'dokumentasi', 'sertifikat'].indexOf(k) < 0) return fail_('Folder tidak valid.');
  if (k === 'sertifikat' && ctx.me.role === 'pengecek') return fail_('Tidak diizinkan.');
  const f = simpanBerkas_(k, d.name, d.mime, d.b64);
  return ok_({ fileId: f.getId() }, 'Berkas terunggah.');
}
/** Semua fileId yang merupakan berkas pendaftaran (boleh dibuka admin pengecek / super). */
function berkasBoleh_() {
  const ok = {};
  readSheet_('Pendaftaran').forEach(function (r) { if (r.Bukti) ok[r.Bukti] = 1; });
  readSheet_('Pengajuan').forEach(function (r) { if (r.Bukti) ok[r.Bukti] = 1; });
  readSheet_('Pembayaran').forEach(function (r) { if (r.BuktiID) ok[r.BuktiID] = 1; });
  readSheet_('Official').forEach(function (r) { if (r.Foto) ok[r.Foto] = 1; });
  readSheet_('Peserta').forEach(function (p) {
    if (p.Foto) ok[p.Foto] = 1;
    try { const d = JSON.parse(p.Dok || '{}'); Object.keys(d).forEach(function (k) { if (d[k]) ok[d[k]] = 1; }); } catch (e) {}
  });
  ubahBerkas_().forEach(function (id) { ok[id] = 1; });
  return ok;
}
function apiFileGet_(ctx, d) {
  const id = String(d.fileId || ''); if (!/^[\w-]{10,80}$/.test(id)) return fail_('ID berkas tidak valid.');
  if (!(ctx.me.role === 'keuangan' ? buktiBoleh_() : berkasBoleh_())[id]) return fail_('Berkas bukan bagian dari data pendaftaran.');
  const f = DriveApp.getFileById(id), b = f.getBlob();
  if (b.getBytes().length > 12 * 1024 * 1024) return fail_('Berkas terlalu besar untuk dibuka di sini.');
  return ok_({ name: f.getName(), mime: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) });
}
/** Thumbnail berkas pendaftaran untuk pratinjau langsung (gambar & halaman pertama PDF). */
function apiFileThumbs_(ctx, d) {
  const ok = ctx.me.role === 'keuangan' ? buktiBoleh_() : berkasBoleh_(), sz = Math.max(200, Math.min(1600, Number(d.sz) || 400));
  const ids = (d.ids || []).map(String).filter(function (i) { return ok[i]; }).slice(0, sz > 600 ? 3 : 15);
  return ok_(thumbsMeta_(ids, sz));
}

// ── Sertifikat (admin) ──
function apiCertSave_(ctx, d) {
  const p = byId_(readSheet_('Peserta'))[d.pesertaId], ev = byId_(readSheet_('Event'))[d.eventId];
  if (!p || !ev) return fail_('Peserta atau event tidak ditemukan.');
  const jenis = d.jenis === 'prestasi' ? 'prestasi' : 'partisipasi';
  let fileId = clean_(d.fileId, 80);
  if (!fileId && d.file) fileId = simpanBerkas_('sertifikat', d.file.name, d.file.mime, d.file.b64).getId();
  if (!fileId) return fail_('Berkas sertifikat wajib.');
  const no = clean_(d.noSertifikat, 60) || ('CERT-' + (ev.Kode || 'EVT') + '-' + acak_(5, '0123456789'));
  const dup = readSheet_('Sertifikat').filter(function (s) { return s.PesertaID === p.ID && s.EventID === ev.ID && s.Jenis === jenis; })[0];
  const rec = Object.assign({}, dup || {}, { ID: dup ? dup.ID : uid_('SRT'), PesertaID: p.ID, EventID: ev.ID, Jenis: jenis, NoSertifikat: no, FileID: fileId, NamaFile: clean_(d.file && d.file.name || d.namaFile, 80), Terbit: todayStr_() });
  upsertRows_('Sertifikat', [rec]);
  if (p.Email) enqueueMail_(p.Email, 'Sertifikat Anda sudah dapat diunduh', emailHtml_('Sertifikat tersedia', '<p>Halo <b>' + esc_(p.Nama) + '</b>, sertifikat <b>' + esc_(jenis) + '</b> untuk <b>' + esc_(ev.Nama) + '</b> sudah dapat diunduh melalui menu <b>Sertifikat Saya</b> di website kejuaraan.</p>'));
  try { kirimAntrean_(3); } catch (e) {}
  catat_(ctx, 'Sertifikat:' + rec.ID, p.Nama + ' / ' + ev.Nama);
  return ok_({ rec: rec }, 'Sertifikat tersimpan.');
}
function apiCertDelete_(ctx, d) {
  const s = readSheet_('Sertifikat').filter(function (x) { return x.ID === d.id; })[0];
  if (!s) return fail_('Data tidak ditemukan.');
  sertSeqCatat_([s]);
  deleteRow_('Sertifikat', s.ID);
  if (s.FileID) try { DriveApp.getFileById(s.FileID).setTrashed(true); } catch (e) {}
  catat_(ctx, 'Sertifikat:' + s.ID, 'hapus ' + s.NoSertifikat);
  return ok_(null, 'Sertifikat dihapus.');
}

// ── Pengaturan, darurat, pemeliharaan ──
function apiSettingsSave_(ctx, d) {
  const pairs = d.pairs || {}, set = settingsMap_(), rows = [];
  Object.keys(pairs).forEach(function (k) { if (SETTING_ADMIN.indexOf(k) >= 0) set[k] = cleanMulti_(pairs[k], 4000); });
  Object.keys(set).forEach(function (k) { rows.push([k, set[k]]); });
  rewrite_('Pengaturan', rows);
  catat_(ctx, 'Pengaturan', Object.keys(pairs).join(', '));
  return ok_(null, 'Pengaturan disimpan.');
}
function apiDaruratRotate_(ctx, d) {
  const baru = String(d.password || '');
  if (baru.length < 12 || !/\d/.test(baru) || !/[A-Za-z]/.test(baru)) return fail_('Kata sandi minimal 12 karakter, kombinasi huruf & angka.');
  const salt = Utilities.getUuid();
  setProps_({ EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(baru, salt) });
  revokeAll_('darurat');
  catat_(ctx, 'Keamanan', 'kredensial darurat dirotasi');
  return ok_(null, 'Kata sandi darurat diperbarui.');
}
function apiMaint_(ctx, d) {
  const op = String(d.op || '');
  if (op === 'medali') { rebuildMedali_(); catat_(ctx, 'Medali', 'hitung ulang'); return ok_(null, 'Medali dihitung ulang.'); }
  if (op === 'purge') { segarkanSemuaCache_(); catat_(ctx, 'Cache', 'purge'); return ok_(null, 'Semua cache disegarkan.'); }
  if (op === 'antrean') { const n = readSheet_('Antrean').filter(function (r) { return antreanSiap_(r); }).length; _NQ += Math.min(n, 10); catat_(ctx, 'Email', 'antrean ' + n); return ok_({ n: n }, n ? n + ' email diproses di latar (10 per tarikan, sisanya otomatis tiap 5 menit).' : 'Antrean email kosong.'); }
  if (op === 'backup') { const n = backupDatabase_(); catat_(ctx, 'Backup', n); return ok_({ nama: n }, 'Cadangan dibuat: ' + n); }
  return fail_('Operasi tidak dikenal.');
}
function backupDatabase_() {
  const root = folderUtama_('root'); let f = root.getFoldersByName('Backup');
  const dir = f.hasNext() ? f.next() : root.createFolder('Backup');
  const nama = 'Backup_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd_HHmm');
  if (dbMode_() === 'supabase') {
    const isi = sbReadMany_(Object.keys(SKEMA));
    dir.createFile(Utilities.gzip(Utilities.newBlob(JSON.stringify({ versi: APP_VERSION, waktu: nowStr_(), skema: SKEMA, data: isi }), 'application/json', nama + '.json'), nama + '.json.gz'));
  } else DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy(nama, dir);
  const fl = []; const it = dir.getFiles(); while (it.hasNext()) fl.push(it.next());
  fl.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  fl.slice(10).forEach(function (x) { x.setTrashed(true); });
  return nama;
}
function backupHarian() { try { backupDatabase_(); } catch (e) { Logger.log('Backup: ' + e.message); } }

// ════════════════════════════════════════════════════════
// FUNGSI PUBLIK (tanpa login)
// ════════════════════════════════════════════════════════
function submitRegistration(p) {
  try {
    _MEMO = {}; _TOUCH = {}; _RAW = {}; p = p || {};
    if (p.website) return ok_({ id: '-' }, 'Terkirim.');
    const pe = p.peserta || {}, nama = clean_(pe.nama, 100), kta = clean_(pe.noKTA, 40), email = clean_(pe.email, 120).toLowerCase();
    if (!nama || !kta) return fail_('Nama dan No. KTA wajib diisi.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail_('Alamat email tidak valid.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(pe.tglLahir || ''))) return fail_('Tanggal lahir wajib diisi.');
    if (!rateLimit_('reg_' + kta.toLowerCase(), 6, 600)) return fail_('Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
    const katIds = (p.kategoriIds || []).map(String);
    if (!katIds.length) return fail_('Pilih minimal satu nomor pertandingan.');
    if (p.bukti && String(p.bukti.b64 || '').length > 5.6 * 1024 * 1024) return fail_('Ukuran berkas bukti maksimal 4 MB.');
    const lock = kunciScript_(); lock.waitLock(25000);
    let hasil;
    try { _MEMO = { ss: _MEMO.ss }; hasil = daftarDalamKunci_(p, pe, nama, kta, email, katIds); if (hasil.success) hasil.ver = bumpVer_(); }
    finally { lock.releaseLock(); }
    if (hasil.success) { try { kirimAntrean_(3); } catch (e) {} }
    return hasil;
  } catch (e) { return fail_(pesanAman_(e)); }
}
function daftarDalamKunci_(p, pe, nama, kta, email, katIds) {
  const ev = byId_(readSheet_('Event'))[p.eventId];
  if (!ev || ev.Status === 'draft' || ev.Status === 'selesai' || ev.DaftarBuka !== 'TRUE') return fail_('Pendaftaran event ini sedang ditutup.');
  if (ev.DaftarSampai && todayStr_() > ev.DaftarSampai) return fail_('Batas waktu pendaftaran telah berakhir.');
  const kats = readSheet_('Kategori').filter(function (k) { return k.EventID === ev.ID; }), katMap = byId_(kats);
  const maks = Number(ev.MaksNomor || 2);
  if (katIds.length > maks) return fail_('Maksimal ' + maks + ' nomor pertandingan per atlet.');
  for (let i = 0; i < katIds.length; i++) if (!katMap[katIds[i]]) return fail_('Nomor pertandingan tidak valid.');
  const regs = readSheet_('Pendaftaran').filter(function (r) { return r.EventID === ev.ID && r.Status !== 'ditolak'; });
  const pesertaAll = readSheet_('Peserta');
  let ps = pesertaAll.filter(function (x) { return x.NoKTA && x.NoKTA.toLowerCase() === kta.toLowerCase(); })[0];
  if (ps && normNama_(ps.Nama) !== normNama_(nama)) return fail_('No. KTA sudah terdaftar atas nama lain. Periksa kembali data Anda.');
  if (ps && regs.some(function (r) { return r.PesertaID === ps.ID; })) return fail_('Atlet ini sudah terdaftar pada event ini.');
  const kuota = Number(ev.Kuota || 0);
  if (kuota > 0 && regs.length >= kuota) return fail_('Kuota event sudah penuh.');
  for (let i = 0; i < katIds.length; i++) {
    const k = katMap[katIds[i]], kk = Number(k.Kuota || 0);
    if (kk > 0 && regs.filter(function (r) { return String(r.KategoriIDs).split(',').indexOf(k.ID) >= 0; }).length >= kk) return fail_('Kuota nomor "' + k.Nama + '" sudah penuh.');
  }
  const pasangan = {};
  Object.keys(p.pasangan || {}).forEach(function (kid) {
    if (katIds.indexOf(kid) >= 0 && pesertaAll.some(function (x) { return x.ID === p.pasangan[kid]; })) pasangan[kid] = String(p.pasangan[kid]);
  });
  // data master baru
  let sekolahId = clean_(pe.sekolahId, 40), dojoId = clean_(pe.dojoId, 40);
  const sekolah = readSheet_('Sekolah'), dojo = readSheet_('Dojo');
  if (!sekolah.some(function (s) { return s.ID === sekolahId; })) {
    const nm = clean_(pe.sekolahBaru, 120); sekolahId = '';
    if (nm) { const ex = sekolah.filter(function (s) { return normNama_(s.Nama) === normNama_(nm); })[0]; sekolahId = ex ? ex.ID : uid_('SKL'); if (!ex) upsertRows_('Sekolah', [{ ID: sekolahId, Nama: nm, Kota: clean_(pe.kota, 80), Jenjang: '' }]); }
  }
  if (!dojo.some(function (s) { return s.ID === dojoId; })) {
    const nm = clean_(pe.dojoBaru, 120); dojoId = '';
    if (nm) { const ex = dojo.filter(function (s) { return normNama_(s.Nama) === normNama_(nm); })[0]; dojoId = ex ? ex.ID : uid_('DJO'); if (!ex) upsertRows_('Dojo', [{ ID: dojoId, Nama: nm, Kota: clean_(pe.kota, 80), Pelatih: '' }]); }
  }
  if (!ps) {
    ps = { ID: uid_('PSR'), NoKTA: kta, NISN: clean_(pe.nisn, 20), Nama: nama, TglLahir: pe.tglLahir, JK: pe.jk === 'P' ? 'P' : 'L', SekolahID: sekolahId, DojoID: dojoId, Sabuk: clean_(pe.sabuk, 30), Berat: clean_(pe.berat, 6), Foto: '', Bio: '', Email: email, Telp: clean_(pe.telp, 20), Dibuat: todayStr_() };
    upsertRows_('Peserta', [ps]);
  }
  let buktiId = '';
  if (p.bukti && p.bukti.b64) buktiId = simpanBerkas_('bukti', p.bukti.name, p.bukti.mime, p.bukti.b64).getId();
  const total = katIds.reduce(function (t, id) { return t + Number(katMap[id].Biaya || 0); }, 0);
  const reg = { ID: uid_('REG'), EventID: ev.ID, PesertaID: ps.ID, KategoriIDs: katIds.join(','), Status: 'menunggu', Total: String(total), Waktu: nowStr_(), Bukti: buktiId, Email: email, Catatan: '', Pasangan: JSON.stringify(pasangan) };
  upsertRows_('Pendaftaran', [reg]);
  const nmKat = katIds.map(function (id) { return katMap[id].Nama; });
  enqueueMail_(email, 'Konfirmasi pendaftaran ' + ev.Nama, emailHtml_('Pendaftaran diterima',
    '<p>Halo <b>' + esc_(nama) + '</b>, pendaftaran Anda untuk <b>' + esc_(ev.Nama) + '</b> telah kami terima dengan status <b>menunggu verifikasi</b>.</p>' +
    '<p>Nomor pendaftaran: <b>' + reg.ID + '</b><br>Nomor pertandingan: ' + esc_(nmKat.join(', ')) + '<br>Total biaya: <b>Rp ' + total.toLocaleString('id-ID') + '</b></p><p>Anda akan menerima email setelah panitia memeriksa pendaftaran.</p>'));
  return ok_({ id: reg.ID, total: total, status: 'menunggu', event: ev.Nama, kategori: nmKat }, 'Pendaftaran berhasil dikirim.');
}

function cocokPeserta_(q) {
  const kta = clean_(q.kta, 40).toLowerCase(), nm = normNama_(q.nama), tgl = clean_(q.tglLahir, 10);
  if (!kta || !nm || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return null;
  return readSheet_('Peserta').filter(function (p) {
    return (p.NoKTA.toLowerCase() === kta || p.ID.toLowerCase() === kta) && normNama_(p.Nama) === nm && String(p.TglLahir).slice(0, 10) === tgl;
  })[0] || null;
}
function findCertificates(q) {
  try {
    _MEMO = {}; _TOUCH = {}; _RAW = {}; q = q || {};
    if (!rateLimit_('cf_' + normNama_(q.nama) + clean_(q.kta, 40), 8, 600)) return fail_('Terlalu banyak percobaan. Coba lagi dalam beberapa menit.');
    const p = cocokPeserta_(q);
    if (!p) { Utilities.sleep(500); return fail_('Data tidak cocok. Periksa nama, No. KTA/ID peserta, dan tanggal lahir.'); }
    const ev = byId_(readSheet_('Event'));
    const list = readSheet_('Sertifikat').filter(function (s) { return s.PesertaID === p.ID && (!q.eventId || s.EventID === q.eventId); }).map(function (s) {
      return { id: s.ID, jenis: s.Jenis, no: s.NoSertifikat, event: (ev[s.EventID] || {}).Nama || '', terbit: s.Terbit, nama: s.NamaCetak || p.Nama, gen: !s.FileID };
    });
    return ok_({ nama: p.Nama, list: list });
  } catch (e) { return fail_(pesanAman_(e)); }
}
function getCertificateFile(sertId, q) {
  try {
    _MEMO = {}; _TOUCH = {}; _RAW = {};
    if (!rateLimit_('cd_' + String(sertId), 10, 600)) return fail_('Terlalu banyak percobaan unduh.');
    const p = cocokPeserta_(q || {}); if (!p) return fail_('Data tidak cocok.');
    const s = readSheet_('Sertifikat').filter(function (x) { return x.ID === sertId && x.PesertaID === p.ID; })[0];
    if (!s) return fail_('Sertifikat tidak ditemukan.');
    if (!s.FileID) return ok_({ gen: dataSertifikat_(s, p) });
    const b = DriveApp.getFileById(s.FileID).getBlob();
    return ok_({ name: s.NoSertifikat + (b.getContentType() === 'application/pdf' ? '.pdf' : '.jpg'), mime: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) });
  } catch (e) { return fail_(pesanAman_(e)); }
}
function sendContactMessage(p) {
  try {
    _MEMO = {}; _TOUCH = {}; _RAW = {}; p = p || {}; if (p.website) return ok_(null, 'Terkirim.');
    const nama = clean_(p.nama, 100), email = clean_(p.email, 120), pesan = cleanMulti_(p.pesan, 3000);
    if (!nama || !pesan || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail_('Nama, email valid, dan pesan wajib diisi.');
    if (!rateLimit_('msg_' + email.toLowerCase(), 3, 900)) return fail_('Terlalu banyak pesan. Coba lagi nanti.');
    appendRows_('Pesan', [[uid_('MSG'), nowStr_(), nama, email, clean_(p.telp, 20), clean_(p.kategori, 60), pesan, 'baru']]);
    const tujuan = settingsMap_().email_notifikasi || settingsMap_().kontak_email;
    if (tujuan) { enqueueMail_(tujuan, 'Pesan baru dari website: ' + clean_(p.kategori, 60), emailHtml_('Pesan baru', '<p><b>' + esc_(nama) + '</b> (' + esc_(email) + ')</p><p>' + esc_(pesan).replace(/\n/g, '<br>') + '</p>')); try { kirimAntrean_(2); } catch (e) {} }
    return ok_(null, 'Pesan terkirim. Panitia akan menghubungi Anda.');
  } catch (e) { return fail_(pesanAman_(e)); }
}

// ════════════════════════════════════════════════════════
// SETUP OTOMATIS — idempoten (jalankan sekali dari editor)
// ════════════════════════════════════════════════════════
function setupRahasia_() {
  secret_();
  if (!prop_('EMERGENCY_PASS_HASH')) {
    const sandi = sandiAcak_(16), salt = Utilities.getUuid();
    setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) });
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali, rotasi setelah login pertama)');
    Logger.log('   Nama pengguna : darurat');
    Logger.log('   Kata sandi    : ' + sandi);
  }
}
function resetAksesDarurat() {
  const p = sandiAcak_(16), salt = Utilities.getUuid();
  setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) });
  delProp_('DARURAT_KUNCI_SAMPAI'); revokeAll_('darurat');
  Logger.log('🔐 Akses darurat baru → darurat / ' + p);
}
function subFolder_(induk, nama) { const it = induk.getFoldersByName(nama); return it.hasNext() ? it.next() : induk.createFolder(nama); }

function setupAppEnvironment() {
  try {
    // 1. Folder Drive
    let root;
    if (prop_('FOLDER_ROOT')) { try { root = DriveApp.getFolderById(prop_('FOLDER_ROOT')); } catch (e) {} }
    if (!root) { const it = DriveApp.getFoldersByName(FOLDER_NAME); root = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME); }
    const f = { ROOT: root, FOTO: subFolder_(root, 'Foto_Profil'), DOKUMEN: subFolder_(root, 'Dokumen_Atlet'), DOKUMENTASI: subFolder_(root, 'Dokumentasi'), BUKTI: subFolder_(root, 'Bukti_Pembayaran'), SERTIFIKAT: subFolder_(root, 'Sertifikat'), UNDUHAN: subFolder_(root, 'Pusat_Unduhan') };
    ['FOTO', 'DOKUMENTASI', 'UNDUHAN'].forEach(function (k) { try { f[k].setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { Logger.log('Sharing ' + k + ': ' + e.message); } });
    const idp = {}; Object.keys(f).forEach(function (k) { idp['FOLDER_' + k] = f[k].getId(); });
    setProps_(idp);
    // 2. Spreadsheet
    let ss;
    if (prop_('SPREADSHEET_ID')) { try { ss = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); } catch (e) {} }
    if (!ss) {
      const it = root.getFilesByName(SS_NAME);
      if (it.hasNext()) ss = SpreadsheetApp.open(it.next());
      else { ss = SpreadsheetApp.create(SS_NAME); DriveApp.getFileById(ss.getId()).moveTo(root); }
    }
    setProp_('SPREADSHEET_ID', ss.getId()); _MEMO = {}; _TOUCH = {}; _RAW = {};
    ss.setSpreadsheetTimeZone(TZ);
    // 3. Sheet + header (format teks agar tanggal/angka tidak diubah otomatis)
    let baru = false;
    Object.keys(SKEMA).forEach(function (n) {
      let sh = ss.getSheetByName(n);
      if (!sh) {
        sh = ss.insertSheet(n); if (n === 'Event') baru = true;
        const H = SKEMA[n];
        sh.getRange(1, 1, sh.getMaxRows(), H.length).setNumberFormat('@');
        sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold').setBackground('#1F4A3A').setFontColor('#ffffff');
        sh.setFrozenRows(1);
      } else {
        const H = SKEMA[n], lc = Math.max(sh.getLastColumn(), 1);
        if (lc < H.length) {
          sh.getRange(1, lc + 1, sh.getMaxRows(), H.length - lc).setNumberFormat('@');
          sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold').setBackground('#1F4A3A').setFontColor('#ffffff');
        }
      }
    });
    const d = ss.getSheetByName('Sheet1'); if (d && ss.getSheets().length > 1) ss.deleteSheet(d);
    // 4. Rahasia + admin awal + data contoh
    setupRahasia_(); setupRahasiaV5_();
    const owner = (Session.getEffectiveUser().getEmail() || '').toLowerCase();
    if (owner && !readSheet_('Admin').some(function (a) { return a.Email.toLowerCase() === owner; })) {
      upsertRows_('Admin', [{ Email: owner, Nama: 'Pemilik Proyek', Peran: 'super', Status: 'aktif' }]);
    }
    if (baru) seedData_();
    bumpVer_();
    // 5. Trigger (antrean email & backup harian)
    const ada = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
    if (ada.indexOf('prosesAntrean') < 0) ScriptApp.newTrigger('prosesAntrean').timeBased().everyMinutes(5).create();
    if (ada.indexOf('backupHarian') < 0) ScriptApp.newTrigger('backupHarian').timeBased().atHour(2).everyDays(1).create();
    if (ada.indexOf('pengingatTagihan') < 0) ScriptApp.newTrigger('pengingatTagihan').timeBased().atHour(7).everyDays(1).create();
    if (ada.indexOf('pemanasan') < 0) ScriptApp.newTrigger('pemanasan').timeBased().everyMinutes(10).create();
    if (ada.indexOf('saatSheetDiedit') < 0) { try { ScriptApp.newTrigger('saatSheetDiedit').forSpreadsheet(ss).onEdit().create(); } catch (e) { Logger.log('Trigger edit: ' + e.message); } }
    _MEMO = {}; _TOUCH = {}; _RAW = {}; pastikanCabor_();
    if (baru) { _MEMO = {}; _TOUCH = {}; _RAW = {}; normalisasiMultiCabor_(); }      // data contoh langsung bermodel multi-cabor
    Logger.log('✅ Setup selesai.');
    Logger.log('📊 Spreadsheet: ' + ss.getUrl());
    Logger.log('📁 Folder: ' + root.getUrl());
    Logger.log('👤 Super Admin awal: ' + (owner || '(isi manual di sheet Admin)'));
    Logger.log('🌐 URL frontend (FRONTEND_URL): ' + (prop_('FRONTEND_URL') || '(belum diisi — isi di Script Properties atau Panel → Sistem)'));
    return ok_({ spreadsheet: ss.getUrl(), folder: root.getUrl() }, 'Setup berhasil!');
  } catch (e) { Logger.log('❌ Setup gagal: ' + e.message); return fail_(e.message); }
}

/** Data contoh (aman dihapus: jalankan hapusDataContoh()). */
/** Nilai bawaan Pengaturan (dipakai data contoh & migrasi: nilai bawaan dianggap 'belum diisi'). */
function pengaturanBawaan_() {
  return {
    nama_situs: 'Penggerak Olahraga Indonesia', tagline: 'Saatnya Pelajar Beraksi, Saatnya Prestasi Menginspirasi. Pusat kalender, pendaftaran, hasil, dan rekam jejak prestasi kejuaraan olahraga pelajar.',
    kontak_email: 'panitia@contoh.id', kontak_wa: '6281234567890', kontak_telp: '+62 21 5790 4421', alamat_sekretariat: 'GOR Otista, Jl. Otto Iskandar Dinata, Jatinegara, Jakarta Timur',
    jam_layanan: 'Senin – Sabtu 08.30 – 17.00 WIB', teks_transportasi: 'GOR Otista berada di Jl. Otto Iskandar Dinata, Jatinegara, Jakarta Timur. Gunakan tombol rute untuk petunjuk dari lokasi Anda; konfirmasi area parkir bus kontingen kepada panitia.',
    poin_emas: '15', poin_perak: '12', poin_perunggu: '9', poin_partisipasi: '0', footer_teks: 'Yayasan Penggerak Olahraga Indonesia. Hak cipta dilindungi.',
    pengumuman: 'Pendaftaran Seri IV dibuka — pastikan data atlet lengkap sebelum batas waktu.',
    faq_json: JSON.stringify([
      { q: 'Berapa batas toleransi berat badan saat timbang?', a: 'Sesuai ketentuan Buku Panduan Teknis; periksa halaman event.' },
      { q: 'Kapan sertifikat dapat diunduh?', a: 'Setelah panitia mengunggahnya; Anda akan menerima email pemberitahuan.' },
      { q: 'Bagaimana jika ada salah ejaan nama?', a: 'Hubungi panitia melalui formulir kontak sebelum sertifikat diterbitkan.' }
    ])
  };
}
function seedData_() {
  const R = function (n, arr) { if (arr.length) upsertRows_(n, arr); };
  const set = pengaturanBawaan_();
  rewrite_('Pengaturan', Object.keys(set).map(function (k) { return [k, set[k]]; }));
  R('Sekolah', [
    { ID: 'SKL-01', Nama: 'SMAN 8 Jakarta', Kota: 'Jakarta Selatan', Jenjang: 'SMA' }, { ID: 'SKL-02', Nama: 'SMPN 115 Jakarta', Kota: 'Jakarta Selatan', Jenjang: 'SMP' },
    { ID: 'SKL-03', Nama: 'SMAN 1 Bogor', Kota: 'Bogor', Jenjang: 'SMA' }, { ID: 'SKL-04', Nama: 'SMAN 3 Depok', Kota: 'Depok', Jenjang: 'SMA' },
    { ID: 'SKL-05', Nama: 'SMP Taruna Depok', Kota: 'Depok', Jenjang: 'SMP' }, { ID: 'SKL-06', Nama: 'SMAN 1 Cibinong', Kota: 'Bogor', Jenjang: 'SMA' }]);
  R('Dojo', [
    { ID: 'DJO-01', Nama: 'Dojo Tebet', Kota: 'Jakarta Selatan', Pelatih: 'Sensei Hendra' }, { ID: 'DJO-02', Nama: 'Dojo Pajajaran', Kota: 'Bogor', Pelatih: 'Sensei Rina' },
    { ID: 'DJO-03', Nama: 'Dojo Margonda', Kota: 'Depok', Pelatih: 'Sensei Yusuf' }, { ID: 'DJO-04', Nama: 'Dojo Cibubur', Kota: 'Jakarta Timur', Pelatih: 'Sensei Dewi' }]);
  const P = function (i, kta, nama, tgl, jk, s, d, sabuk, kg) { return { ID: 'PSR-' + i, NoKTA: 'KTA-2026-' + kta, NISN: '', Nama: nama, TglLahir: tgl, JK: jk, SekolahID: s, DojoID: d, Sabuk: sabuk, Berat: kg, Foto: '', Bio: '', Email: '', Telp: '', Dibuat: '2026-01-10' }; };
  R('Peserta', [
    P('01', '0101', 'Raka Pratama', '2008-05-14', 'L', 'SKL-01', 'DJO-01', 'Kyu I', '52.4'), P('02', '0102', 'Dimas Arya Nugraha', '2009-01-23', 'L', 'SKL-06', 'DJO-04', 'Kyu II', '53.0'),
    P('03', '0103', 'Nadia Syahrani', '2009-09-02', 'P', 'SKL-02', 'DJO-01', 'Kyu II', '47.5'), P('04', '0104', 'Siti Rahmawati', '2010-03-30', 'P', 'SKL-03', 'DJO-02', 'Kyu I', '48.2'),
    P('05', '0105', 'Bagas Dananjaya', '2008-11-20', 'L', 'SKL-04', 'DJO-03', 'Kyu I', '54.1'), P('06', '0106', 'Rizky Aditya', '2008-07-19', 'L', 'SKL-03', 'DJO-02', 'Kyu I', '51.0'),
    P('07', '0107', 'Amanda Safitri', '2010-05-23', 'P', 'SKL-05', 'DJO-03', 'Kyu III', '46.0'), P('08', '0108', 'Kevin Wijaya', '2009-12-01', 'L', 'SKL-05', 'DJO-03', 'Kyu II', '55.0')]);
  const E = function (id, kode, nama, seri, tgl1, tgl2, lok, alamat, lat, lng, st, buka, sampai, kuota) {
    return { ID: id, Kode: kode, Nama: nama, Seri: seri, Tingkat: 'Nasional', TglMulai: tgl1, TglSelesai: tgl2, Lokasi: lok, Alamat: alamat, Lat: lat, Lng: lng, Status: st, DaftarBuka: buka, DaftarSampai: sampai, Kuota: kuota, MaksNomor: '2',
      Deskripsi: 'Kejuaraan resmi tingkat pelajar. Informasi lengkap mengikuti Buku Panduan Teknis.', Pedoman: 'Timbang badan resmi H-1 pukul 08.00–12.00 WIB.\nBatas usia dan verifikasi dokumen pelajar wajib dibawa.\nRandori 3 menit; Embu dinilai sesuai standar penilaian resmi.\nPerlengkapan keamanan wajib: gumshield, groin guard, pelindung tulang kering, do/dada.', Poster: '' };
  };
  R('Event', [
    E('EVT-III26', 'III26', 'Kejurda Pelajar DKI Jakarta Seri III 2026', 'Seri III', '2026-03-14', '2026-03-16', 'GOR Ragunan', 'GOR Ragunan, Jakarta Selatan', '-6.3000', '106.8200', 'selesai', 'FALSE', '2026-03-08', '200')]);
  const K = function (id, ev, kode, nama, jenis, g, kelas, biaya, kuota, ang) { return { ID: id, EventID: ev, Kode: kode, Nama: nama, Jenis: jenis, Gender: g, Kelas: kelas, Biaya: biaya, Kuota: kuota, Anggota: ang, Syarat: '' }; };
  R('Kategori', [
    K('KAT-III-R1', 'EVT-III26', 'RD-PA-55', 'Randori Putra Remaja 50–55 kg', 'Randori', 'L', '50-55', '150000', '16', '1'),
    K('KAT-III-R2', 'EVT-III26', 'RD-PI-50', 'Randori Putri Remaja 45–50 kg', 'Randori', 'P', '45-50', '150000', '16', '1'),
    K('KAT-III-E1', 'EVT-III26', 'EB-PA-KYU1', 'Embu Berpasangan Kyu I', 'Embu Berpasangan', 'L', 'Kyu I', '150000', '12', '2')]);
  const M = function (id, kat, no, hari, tgl, jam, tat, babak, aka, shiro, la, ls, st, sa, ss, pem) { return { ID: id, EventID: 'EVT-III26', KategoriID: kat, No: no, Hari: hari, Tanggal: tgl, Jam: jam, Tatami: tat, Babak: babak, AkaID: aka, ShiroID: shiro, AkaLabel: la, ShiroLabel: ls, Status: st, SkorAka: sa, SkorShiro: ss, PemenangID: pem, Catatan: '' }; };
  R('Pertandingan', [
    M('MCH-01', 'KAT-III-R1', '1', '1', '2026-03-14', '09:00', '1', 'Semifinal', 'PSR-01', 'PSR-06', '', '', 'selesai', '4', '2', 'PSR-01'),
    M('MCH-02', 'KAT-III-R1', '2', '1', '2026-03-14', '09:20', '1', 'Semifinal', 'PSR-05', 'PSR-02', '', '', 'selesai', '1', '3', 'PSR-02'),
    M('MCH-03', 'KAT-III-R1', '3', '3', '2026-03-16', '13:00', '1', 'Final', 'PSR-01', 'PSR-02', '', '', 'selesai', '3', '1', 'PSR-01'),
    M('MCH-04', 'KAT-III-R2', '4', '3', '2026-03-16', '13:30', '2', 'Final', 'PSR-03', 'PSR-04', '', '', 'selesai', '2', '2', 'PSR-03'),
    M('MCH-05', 'KAT-III-E1', '5', '3', '2026-03-16', '14:00', '3', 'Final', '', '', 'Raka Pratama & Rizky Aditya', 'Bagas Dananjaya & Kevin Wijaya', 'selesai', '268.5', '264.0', 'PSR-01')]);
  const H = function (i, kat, pid, tim, pr) { return { ID: 'HSL-' + i, EventID: 'EVT-III26', KategoriID: kat, PesertaID: pid, TimID: tim, Peringkat: pr, Nilai: '', Catatan: '' }; };
  R('Hasil', [H('1', 'KAT-III-R1', 'PSR-01', '', '1'), H('2', 'KAT-III-R1', 'PSR-02', '', '2'), H('3', 'KAT-III-R1', 'PSR-06', '', '3'),
    H('4', 'KAT-III-R2', 'PSR-03', '', '1'), H('5', 'KAT-III-R2', 'PSR-04', '', '2'),
    H('6', 'KAT-III-E1', 'PSR-01', 'TIM-A', '1'), H('7', 'KAT-III-E1', 'PSR-06', 'TIM-A', '1'), H('8', 'KAT-III-E1', 'PSR-05', 'TIM-B', '2'), H('9', 'KAT-III-E1', 'PSR-08', 'TIM-B', '2')]);
  R('Berita', [
    { ID: 'BRT-01', Judul: 'Buku Petunjuk Teknis Seri IV 2026 diterbitkan', Kategori: 'Pengumuman', Ringkasan: 'Panitia menerbitkan THB resmi berisi jadwal timbang, regulasi penilaian, dan daftar dokumen wajib.', Isi: 'Panitia pelaksana menerbitkan Buku Petunjuk Teknis (THB) Seri IV 2026.\n\nSeluruh kontingen wajib membaca bagian timbang badan, ketentuan usia, dan perlengkapan keamanan sebelum mendaftar.', Tanggal: '2026-10-28', Penulis: 'Sekretariat', Status: 'publish', Gambar: '', Sematkan: 'TRUE' },
    { ID: 'BRT-02', Judul: 'Hasil Kejurda DKI Seri III: Raka Pratama juara Randori putra', Kategori: 'Hasil', Ringkasan: 'Final randori putra 50–55 kg berakhir 3–1 untuk Raka Pratama.', Isi: 'Final randori putra 50–55 kg Seri III berlangsung ketat dan berakhir 3–1.', Tanggal: '2026-03-16', Penulis: 'Tim Liputan', Status: 'publish', Gambar: '', Sematkan: 'FALSE' },
    { ID: 'BRT-03', Judul: 'Jadwal timbang badan resmi Seri IV', Kategori: 'Regulasi', Ringkasan: 'Timbang badan digelar H-1 pertandingan pukul 08.00–12.00 WIB.', Isi: 'Atlet wajib membawa kartu pelajar dan KTA saat timbang badan.', Tanggal: '2026-10-26', Penulis: 'Komisi Perwasitan', Status: 'publish', Gambar: '', Sematkan: 'FALSE' }]);
  rebuildMedali_();
  pasangEvent_();
}
// ID data contoh bawaan (seed). Data asli selalu ber-ID acak (mis. PSR-ab12cd34), jadi tidak pernah cocok pola ini.
const POLA_CONTOH = {
  Sekolah: /^SKL-0[1-6]$/, Dojo: /^DJO-0[1-4]$/, Peserta: /^PSR-0[1-8]$/, Event: /^EVT-(III26|IV26|V26)$/,
  Kategori: /^KAT-(III|IV)-[A-Z]\d$/, Pertandingan: /^MCH-0[1-5]$/, Hasil: /^HSL-\d$/, Pendaftaran: /^REG-0[1-3]$/, Berita: /^BRT-0[1-3]$/
};
function isContoh_(sheet, id) { const r = POLA_CONTOH[sheet]; return !!(r && r.test(String(id || ''))); }
/** Hapus HANYA data contoh bawaan. Data asli & sekolah/dojo contoh yang sudah dipakai atlet asli tetap aman. */
function hapusDataContoh() {
  _MEMO = {}; _TOUCH = {}; _RAW = {};
  const lock = kunciScript_(); lock.waitLock(30000);
  try {
    const bk = backupDatabase_(); Logger.log('💾 Cadangan dibuat dulu: ' + bk);
    const ringkas = hapusContohInti_();
    Logger.log('🧹 Data contoh dihapus. ' + (ringkas.join(', ') || 'Tidak ada data contoh tersisa.'));
  } finally { lock.releaseLock(); }
}
/** Hapus baris data contoh (dipanggil di dalam kunci). Mengembalikan ringkasan per sheet. */
function hapusContohInti_() {
  {
    const pesAsli = readSheet_('Peserta').filter(function (p) { return !isContoh_('Peserta', p.ID); });
    const dipakai = { Sekolah: {}, Dojo: {} };
    pesAsli.forEach(function (p) { dipakai.Sekolah[p.SekolahID] = 1; dipakai.Dojo[p.DojoID] = 1; });
    const ringkas = [];
    Object.keys(POLA_CONTOH).forEach(function (n) {
      const rows = readSheet_(n), sisa = rows.filter(function (r) { return !isContoh_(n, r.ID) || (dipakai[n] && dipakai[n][r.ID]); });
      if (sisa.length !== rows.length) { rewrite_(n, sisa.map(function (r) { return toRow_(n, r); })); ringkas.push(n + ': -' + (rows.length - sisa.length)); }
    });
    ['Sertifikat', 'Dokumentasi'].forEach(function (n) {
      const rows = readSheet_(n), sisa = rows.filter(function (r) { return !isContoh_('Peserta', r.PesertaID) && !isContoh_('Event', r.EventID); });
      if (sisa.length !== rows.length) { rewrite_(n, sisa.map(function (r) { return toRow_(n, r); })); ringkas.push(n + ': -' + (rows.length - sisa.length)); }
    });
    if (ringkas.length) { rebuildMedali_(); bumpVer_(); }
    return ringkas;
  }
}

// ════════════════════════════════════════════════════════
// PEMULIHAN DATA dari salinan spreadsheet (cadangan / riwayat versi)
// ════════════════════════════════════════════════════════
/**
 * Tempel URL atau ID spreadsheet sumber di SUMBER, lalu Run.
 * Bila dikosongkan, dipakai cadangan terbaru di folder Backup.
 * Hanya MENAMBAHKAN baris yang hilang (berdasarkan ID); data yang sudah ada sekarang tidak ditimpa.
 */
function pulihkanData() {
  const SUMBER = '';           // ← tempel URL / ID spreadsheet hasil "Buat salinan" dari Riwayat versi, atau biarkan kosong
  const LEWATI_CONTOH = true;  // true = data contoh bawaan tidak ikut dipulihkan
  _MEMO = {}; _TOUCH = {}; _RAW = {};
  let src;
  if (SUMBER) {
    const id = (/\/d\/([\w-]{20,})/.exec(SUMBER) || [])[1] || SUMBER.trim();
    src = SpreadsheetApp.openById(id);
  } else {
    const dir = folderUtama_('root').getFoldersByName('Backup');
    if (!dir.hasNext()) throw new Error('Folder Backup belum ada. Isi SUMBER dengan salinan dari Riwayat versi.');
    const fl = []; const it = dir.next().getFiles(); while (it.hasNext()) fl.push(it.next());
    if (!fl.length) throw new Error('Belum ada file cadangan. Isi SUMBER dengan salinan dari Riwayat versi.');
    fl.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
    src = SpreadsheetApp.open(fl[0]);
  }
  if (src.getId() === prop_('SPREADSHEET_ID')) throw new Error('SUMBER tidak boleh spreadsheet database yang sedang dipakai.');
  Logger.log('📂 Sumber pemulihan: ' + src.getName() + ' — ' + src.getUrl());
  const r = pulihkanDari_(src, LEWATI_CONTOH);
  Logger.log('✅ Pemulihan selesai. ' + (r.join(', ') || 'Tidak ada baris yang hilang — data sudah lengkap.'));
}
function pulihkanDari_(src, lewatiContoh) {
  const URUT = ['Sekolah', 'Dojo', 'Event', 'Kategori', 'Akun', 'Official', 'Peserta', 'Pengajuan', 'Pendaftaran', 'Pertandingan', 'Hasil', 'Sertifikat', 'Dokumentasi', 'Berita', 'IDCard', 'Admin', 'Pesan'];
  const lock = kunciScript_(); lock.waitLock(30000);
  const hasil = [], dipakai = { Sekolah: {}, Dojo: {} };
  try {
    const sp = src.getSheetByName('Peserta');
    if (sp && sp.getLastRow() > 1) {
      const v = sp.getRange(1, 1, sp.getLastRow(), sp.getLastColumn()).getValues(), h = v[0].map(String), iI = h.indexOf('ID'), iS = h.indexOf('SekolahID'), iD = h.indexOf('DojoID');
      v.slice(1).forEach(function (r) { if (isContoh_('Peserta', r[iI])) return; if (iS >= 0) dipakai.Sekolah[String(r[iS])] = 1; if (iD >= 0) dipakai.Dojo[String(r[iD])] = 1; });
    }
    readSheet_('Peserta').forEach(function (p) { if (!isContoh_('Peserta', p.ID)) { dipakai.Sekolah[p.SekolahID] = 1; dipakai.Dojo[p.DojoID] = 1; } });
    URUT.forEach(function (n) {
      const sh = src.getSheetByName(n); if (!sh || sh.getLastRow() < 2) return;
      const vals = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), head = vals[0].map(String);
      const H = SKEMA[n], key = H[0], ada = {};
      readSheet_(n).forEach(function (x) { ada[String(x[key]).toLowerCase()] = 1; });
      const tambah = [];
      vals.slice(1).forEach(function (row) {
        const o = {}; head.forEach(function (h, i) { if (H.indexOf(h) >= 0) o[h] = norm_(row[i]); });
        const k = String(o[key] || ''); if (!k || ada[k.toLowerCase()]) return;
        if (lewatiContoh && isContoh_(n, k) && !(dipakai[n] && dipakai[n][k])) return;
        ada[k.toLowerCase()] = 1; tambah.push(toRow_(n, o));
      });
      if (tambah.length) { appendRows_(n, tambah); hasil.push(n + ': +' + tambah.length); }
    });
    // Pengaturan: hanya kunci yang hilang
    const ps = src.getSheetByName('Pengaturan');
    if (ps && ps.getLastRow() > 1) {
      const sm = settingsMap_(), add = [];
      ps.getRange(2, 1, ps.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0] && sm[r[0]] === undefined) add.push([String(r[0]), norm_(r[1])]); });
      if (add.length) { appendRows_('Pengaturan', add); hasil.push('Pengaturan: +' + add.length); }
    }
    CacheService.getScriptCache().remove('admins');
  } finally { lock.releaseLock(); }
  rebuildMedali_();
  readSheet_('Event').forEach(function (e) { try { syncIdCards_(e.ID, 'pemulihan'); } catch (x) {} });
  bumpVer_();
  return hasil;
}

// ════════════════════════════════════════════════════════
// EVENT RESMI: Kejuaraan Shorinji Kempo Pelajar se-Jabodetabek 2026
// Sumber: Pedoman Kejuaraan (Rekomendasi PB PERKEMI No. 220/PB-KU/VIII/2026)
// ════════════════════════════════════════════════════════
const EVENT_JBD = 'EVT-JBD26';
const WILAYAH_JBD = ['Jakarta Pusat','Jakarta Utara','Jakarta Barat','Jakarta Selatan','Jakarta Timur','Kepulauan Seribu','Kota Bogor','Kabupaten Bogor','Kota Depok','Kota Tangerang','Kabupaten Tangerang','Kota Tangerang Selatan','Kota Bekasi','Kabupaten Bekasi'];
const DOK_DEF = { foto: 'Pas foto atlet', akte: 'Akta kelahiran', kk: 'KK / KIA', raport: 'Rapor / surat keterangan sekolah', kartu: 'Kartu pelajar', sehat: 'Surat keterangan sehat dokter', tingkatan: 'Bukti tingkatan / KTA federasi', bpjs: 'Kartu BPJS / asuransi', pernyataan: 'Surat pernyataan & pembebasan (bermaterai)' };
const DOK_WAJIB_DEFAULT = 'foto,akte,kk,raport,pernyataan';

/** 69 nomor pertandingan sesuai Pasal 7 pedoman. */
function daftarNomorPedoman_() {
  const G = [
    { g: 'Kelas 1–2 SD', t: 'SD', k1: 1, k2: 2, ta: [[8, 6], [5, 5], [4, 4]], tb: 1, ps: [], br: 0, kyu: [4, 8] },
    { g: 'Kelas 3–4 SD', t: 'SD', k1: 3, k2: 4, ta: [[6, 6], [5, 5], [4, 4], [3, 3]], tb: 0, ps: [['C', 6, 5], ['C', 4, 3]], br: 1, kyu: [3, 6] },
    { g: 'Kelas 5–6 SD', t: 'SD', k1: 5, k2: 6, ta: [[6, 6], [5, 5], [4, 4], [3, 3], [2, 2]], tb: 0, ps: [['C', 6, 4], ['C', 3, 2]], br: 1, kyu: [2, 6] },
    { g: 'Kelas 7–9 SMP', t: 'SMP', k1: 7, k2: 9, ta: [[6, 6], [5, 5], [4, 4], [3, 3], [2, 2], [1, 1]], tb: 0, ps: [['L', 6, 6], ['C', 5, 4], ['C', 3, 2], ['C', 1, 1]], br: 1, kyu: [1, 6] },
    { g: 'Kelas 10–12 SMA', t: 'SMA', k1: 10, k2: 12, ta: [[4, 4], [3, 3], [2, 2], [1, 1]], tb: 0, ps: [['C', 4, 3], ['C', 2, 1]], br: 1, kyu: [1, 4], rd: true }
  ];
  const kyuTxt = function (a, b) { return a === b ? 'Kyu ' + a : 'Kyu ' + a + ' – Kyu ' + b; };
  const out = []; let n = 0;
  const add = function (grp, nama, jenis, gender, hi, lo, anggota, kelas) {
    n++;
    out.push({ ID: 'KAT-JBD-' + ('0' + n).slice(-2), EventID: EVENT_JBD, Kode: 'N' + ('0' + n).slice(-2), Nama: grp.g + ' · ' + nama, Jenis: jenis, Gender: gender,
      Kelas: kelas || '', Biaya: '0', Kuota: '0', Anggota: anggota, Syarat: '', KelasMin: String(grp.k1), KelasMax: String(grp.k2), KyuMin: String(lo), KyuMax: String(hi), Urut: String(n), Grup: grp.g });
  };
  G.forEach(function (grp) {
    ['L', 'P'].forEach(function (jk) {
      grp.ta.forEach(function (r) { add(grp, 'Embu Tandoku ' + (jk === 'L' ? 'Putra ' : 'Putri ') + kyuTxt(r[0], r[1]), 'Embu Tandoku', jk, r[0], r[1], '1'); });
    });
    if (grp.tb) add(grp, 'Embu Tandoku Beregu', 'Embu Tandoku Beregu', 'C', grp.kyu[1], grp.kyu[0], '3,4,5');
    grp.ps.forEach(function (r) { add(grp, 'Embu Berpasangan ' + (r[0] === 'L' ? 'Putra ' : '') + kyuTxt(r[1], r[2]), 'Embu Berpasangan', r[0], r[1], r[2], '2'); });
    if (grp.br) add(grp, 'Embu Beregu', 'Embu Beregu', 'C', grp.kyu[1], grp.kyu[0], '4,6');
    if (grp.rd) {
      [50, 55, 60, 65, 70].forEach(function (kg) { add(grp, 'Randori Putra Kelas ' + kg + ' Kg', 'Randori', 'L', 4, 1, '1', kg + ' kg'); });
      [45, 50, 55, 60, 65].forEach(function (kg) { add(grp, 'Randori Putri Kelas ' + kg + ' Kg', 'Randori', 'P', 4, 1, '1', kg + ' kg'); });
    }
  });
  return out;
}
function pasangEvent_() {
  const ev = {
    ID: EVENT_JBD, Kode: 'JBD26', Nama: 'Kejuaraan Shorinji Kempo Pelajar se-Jabodetabek 2026', Seri: 'Jabodetabek 2026', Tingkat: 'Regional',
    TglMulai: '2026-11-28', TglSelesai: '2026-11-29', Lokasi: 'GOR Otista, Jakarta Timur', Alamat: 'Gelanggang Olahraga Otista, Jl. Otto Iskandar Dinata, Jatinegara, Jakarta Timur',
    Lat: '-6.2297', Lng: '106.8669', Status: 'akan_datang', DaftarBuka: 'TRUE', DaftarSampai: '2026-11-17', Kuota: '600', MaksNomor: '2', BiayaAtlet: '250000', Poster: '',
    Deskripsi: 'Tema: "Saatnya Pelajar Beraksi, Saatnya Prestasi Menginspirasi". Diselenggarakan Yayasan Penggerak Olahraga Indonesia bekerja sama dengan PB PERKEMI untuk kenshi pelajar SD, SMP, SMA/SMK sederajat se-Jabodetabek.',
    Pedoman: 'Peserta: kenshi pelajar SD–SMA/sederajat di wilayah Jabodetabek, usia 6–18 tahun, tingkatan Kyu 8 s.d. Kyu 1 (dibuktikan SIM PERKEMI).\n' +
      'Setiap atlet wajib mengikuti nomor Embu Tandoku dan maksimal mengikuti 2 nomor pertandingan.\n' +
      'Randori khusus kelas 10–12 SMA dengan tingkatan Kyu 4 – Kyu 1.\n' +
      'Kuota maksimal 600 atlet. Setiap sekolah wajib membawa 1–5 official.\n' +
      'Kontribusi Rp250.000 per atlet, dibayar paling lambat 20 November 2026 atau saat kuota terpenuhi. Kontribusi tidak dapat dikembalikan.\n' +
      'Batas pendaftaran: Selasa, 17 November 2026 pukul 23.59 WIB.\n' +
      'Undian & rapat teknis: 21 November 2026 (Zoom). Timbang badan: 27 November 2026 di GOR Otista.\n' +
      'Wajib surat pernyataan & pembebasan bermaterai. Kartu BPJS Ketenagakerjaan dapat diunggah bila ada (tidak wajib).\n' +
      'Poin juara umum: Juara 1 = 15, Juara 2 = 12, Juara 3 = 9. Nomor dengan < 5 peserta atau < 3 wilayah tidak dihitung.'
  };
  upsertRows_('Event', [ev]);
  const ada = byId_(readSheet_('Kategori'));
  const baru = daftarNomorPedoman_().filter(function (k) { return !ada[k.ID]; });
  if (baru.length) upsertRows_('Kategori', baru);
  const sm = settingsMap_();
  const def = { info_rekening: 'Bank Jakarta • a.n. Yayasan Penggerak Olahraga Indonesia • No. Rek 50011279470', dok_wajib: DOK_WAJIB_DEFAULT, wilayah_list: WILAYAH_JBD.join(',') };
  Object.keys(def).forEach(function (k) { if (!sm[k]) sm[k] = def[k]; });
  rewrite_('Pengaturan', Object.keys(sm).map(function (k) { return [k, sm[k]]; }));
  return baru.length;
}
/** Jalankan sekali di editor untuk aplikasi yang sudah terpasang sebelumnya. */
function pasangEventJabodetabek2026() {
  _MEMO = {}; _TOUCH = {}; _RAW = {}; setupAppEnvironment(); _MEMO = {}; _TOUCH = {}; _RAW = {};
  const n = pasangEvent_(); bumpVer_();
  Logger.log('✅ Event Jabodetabek 2026 terpasang. Nomor baru ditambahkan: ' + n + ' (total 69).');
}

// ════════════════════════════════════════════════════════
// AKUN PESERTA (sekolah / dojo / mandiri)
// ════════════════════════════════════════════════════════
const TIPE_AKUN = ['sekolah', 'dojo', 'mandiri'];
const KELAS_TINGKAT = { SD: [1, 6], SMP: [7, 9], SMA: [10, 12] };
/** Tingkatan sabuk → angka (Kyu/Geup/Kup N = N; Dan/Poom = 0; tidak dikenal = -1). */
function kyuNum_(s) { s = String(s || ''); const m = /(?:kyu|geup|kup|sabuk|tingkat)\s*(\d+)/i.exec(s); if (m) return Number(m[1]); return /\b(dan|poom)\b/i.test(s) ? 0 : -1; }
function normSabuk_(s) { s = clean_(s, 20); const m = /^(kyu|geup|kup|dan|poom|sabuk|tingkat)\s*(\d+)$/i.exec(s); return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() + ' ' + Number(m[2]) : s; }
function umurPada_(tgl, acuan) {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(tgl || ''), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(acuan || ''); if (!a || !b) return -1;
  let u = b[1] - a[1]; if (+b[2] < +a[2] || (+b[2] === +a[2] && +b[3] < +a[3])) u--; return u;
}
/** Ukuran tim: "2", "4,6", atau rentang roster "8-12". */
function ukuranTim_(k) {
  const out = [];
  String(k.Anggota || '1').split(',').forEach(function (x) { const m = /^(\d+)\s*-\s*(\d+)$/.exec(x.trim()); if (m) { for (let i = +m[1]; i <= +m[2] && i <= 60; i++) out.push(i); } else if (Number(x) > 0) out.push(Number(x)); });
  return out.length ? out : [1];
}
function isTim_(k) { const u = ukuranTim_(k); return u.length > 1 || u[0] > 1; }
/** Kelayakan atlet untuk satu nomor — sama dengan logika di klien. */
function layak_(k, p, ev, berat) {
  if (k.Gender && k.Gender !== 'C' && k.Gender !== p.JK) return 'jenis kelamin tidak sesuai';
  const kl = Number(p.Kelas || 0); if (kl < Number(k.KelasMin || 0) || kl > Number(k.KelasMax || 99)) return 'kelas sekolah tidak sesuai';
  if (String(k.KyuMin) !== '' || String(k.KyuMax) !== '') { const ky = kyuNum_(p.Sabuk); if (ky < 0 || ky < Number(k.KyuMin || 0) || ky > Number(k.KyuMax || 99)) return 'tingkatan sabuk tidak sesuai'; }
  if (ev && (k.UsiaMin || k.UsiaMax)) { const u = umurPada_(p.TglLahir, ev.TglMulai); if (u < Number(k.UsiaMin || 0) || u > Number(k.UsiaMax || 99)) return 'usia ' + u + ' th di luar kelompok umur ' + (k.UsiaMin || '…') + '–' + (k.UsiaMax || '…') + ' th'; }
  if (berat !== undefined && berat !== '' && (k.BeratMin || k.BeratMax)) { const b = Number(berat); if ((k.BeratMin && !(b > Number(k.BeratMin))) || (k.BeratMax && b > Number(k.BeratMax))) return 'berat ' + b + ' kg tidak sesuai kelas'; }
  return '';
}
/** Isian khusus per nomor (berat badan, KTA federasi, entry time). */
function syaratNomor_(k, cb) {
  const at = String((cb && cb.Atribut) || '');
  return { berat: !!(k.BeratMin || k.BeratMax || k.Jenis === 'Randori' || (k.Format === 'bracket' && /\bberat\b/.test(at))), kta: /\bkta\b/.test(at), entry: k.Format === 'terukur' };
}
function akunAman_(a) { return { ID: a.ID, Tipe: a.Tipe, Nama: a.Nama, Email: a.Email, Telp: a.Telp, Wilayah: a.Wilayah, Tingkat: a.Tingkat, Alamat: a.Alamat, Status: a.Status }; }
function dokWajib_() { return String(settingsMap_().dok_wajib || DOK_WAJIB_DEFAULT).split(',').map(function (x) { return x.trim(); }).filter(function (x) { return DOK_DEF[x]; }); }
function tandaiUnggahan_(fileId, akunId) { CacheService.getScriptCache().put('up_' + fileId, akunId, 21600); }
function milikAkun_(fileId, akunId, lama) { return !fileId || fileId === lama || CacheService.getScriptCache().get('up_' + fileId) === akunId; }

/** Pendaftaran satu event terbuka? Aturan sama dengan klien (regOpen): status, saklar, dan batas tanggal. */
function regTerbuka_(ev) { return !!ev && ev.Status !== 'draft' && ev.Status !== 'selesai' && ev.DaftarBuka === 'TRUE' && (!ev.DaftarSampai || todayStr_() <= String(ev.DaftarSampai).slice(0, 10)); }
/** Mode akun peserta setelah pendaftaran ditutup. 'otomatis' = terbatas bila ada event terbit tetapi tidak satu pun yang membuka pendaftaran. */
function akunTerbatas_() {
  const m = String(settingsMap_().akun_mode || 'otomatis');
  if (m === 'normal') return false; if (m === 'terbatas') return true;
  const ev = readSheet_('Event').filter(function (e) { return e.Status !== 'draft'; });
  return ev.length > 0 && !ev.some(regTerbuka_);
}
/** Aksi yang tetap boleh saat mode terbatas: unduh berkas/ID card/kwitansi, pengajuan perubahan data, pelunasan tagihan berjalan, dan keamanan akun. */
const AKSI_TERBATAS = ['load', 'upload', 'idcards', 'idphotos', 'tagihan', 'kwitansi', 'bayar', 'ubahAjukan', 'ubahBatal', 'revisiKirim', 'password', 'email', 'hapus', 'logout'];
/** Atlet yang berkasnya sedang diminta panitia untuk direvisi — boleh diperbaiki langsung agar verifikasi tidak macet. */
function atletRevisi_(akunId, pid) {
  const ids = {}; readSheet_('Pengajuan').forEach(function (g) { if (g.AkunID === akunId && (g.StatusBerkas === 'revisi' || g.Status === 'revisi')) ids[g.ID] = 1; });
  return Object.keys(ids).length > 0 && readSheet_('Pendaftaran').some(function (r) { return r.PesertaID === pid && ids[r.PengajuanID]; });
}
function gerbangTerbatas_(action, akun, d) {
  if (AKSI_TERBATAS.indexOf(action) >= 0) return null;
  if (action === 'atletSave' && d && d.ID && atletRevisi_(akun.ID, d.ID)) return null;
  const kunci = action === 'atletSave' && d && d.ID ? ' Untuk mengubah data atlet, gunakan tombol "Ajukan perubahan".' : '';
  return fail_('Pendaftaran sudah ditutup. Akun Anda dalam mode terbatas: hanya dapat mengunduh berkas, ID card, dan kwitansi, serta mengajukan perubahan data atlet.' + kunci, { code: 'TUTUP' });
}

function akunApi(action, token, data) {
  try {
    _MEMO = {}; _TOUCH = {}; _RAW = {}; data = data || {};
    const pub = { register: akRegister_, login: akLogin_, resetReq: akResetReq_, resetDo: akResetDo_ };
    if (pub[action]) return pub[action](data);
    const s = verifyToken_(token);
    if (!s || s.role !== 'akun') return fail_('Sesi berakhir. Silakan masuk kembali.', { code: 'AUTH' });
    const akun = readSheet_('Akun').filter(function (a) { return a.ID === s.email; })[0];
    if (!akun || akun.Status !== 'aktif') return fail_('Akun tidak aktif. Hubungi panitia.', { code: 'AUTH' });
    const R = { password: akPassword_, email: akEmail_, hapus: akHapus_, idcards: akIdCards_, idphotos: akIdPhotos_, load: akLoad_, profile: akProfile_, upload: akUpload_, atletSave: akAtletSave_, atletDel: akAtletDel_, offSave: akOffSave_, offDel: akOffDel_, submit: akSubmit_, tagihan: akTagihan_, bayar: akBayar_, kwitansi: akKwitansi_, atletBulk: akAtletBulk_, revisiKirim: akRevisiKirim_, ubahAjukan: function (a, x) { return akUbahAjukan_(a, x); }, ubahBatal: function (a, x) { return akUbahBatal_(a, x); }, logout: function () { revokeAll_(akun.ID); return ok_(null, 'Keluar.'); } };
    if (!R[action]) return fail_('Aksi tidak dikenal.');
    if (action !== 'load' && akunTerbatas_()) { const gal = gerbangTerbatas_(action, akun, data); if (gal) return gal; }
    if (['load', 'upload', 'logout', 'idphotos', 'tagihan', 'kwitansi'].indexOf(action) >= 0) return R[action](akun, data);
    const lock = kunciScript_(); lock.waitLock(25000);
    let res; try { res = R[action](akun, data); } finally { lock.releaseLock(); }
    tulisTertunda_();
    if (res && res.success && ['submit', 'bayar', 'revisiKirim'].indexOf(action) >= 0) { try { kirimAntrean_(3); } catch (e) {} }
    return res;
  } catch (e) { return fail_(pesanAman_(e)); }
}
function akRegister_(d) {
  if (d.website) return ok_(null, 'OK');
  const tipe = String(d.tipe || ''), nama = clean_(d.nama, 120), email = clean_(d.email, 120).toLowerCase(), pass = String(d.password || '');
  if (TIPE_AKUN.indexOf(tipe) < 0) return fail_('Pilih jenis akun.');
  if (!nama) return fail_('Nama ' + (tipe === 'mandiri' ? 'lengkap' : tipe) + ' wajib diisi.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail_('Email tidak valid.');
  if (pass.length < 8 || !/\d/.test(pass) || !/[A-Za-z]/.test(pass)) return fail_('Kata sandi minimal 8 karakter, kombinasi huruf & angka.');
  const telp = clean_(d.telp, 20).replace(/[^\d+]/g, ''); if (telp.length < 9) return fail_('No. WhatsApp tidak valid.');
  const wil = clean_(d.wilayah, 60); if (!wil) return fail_('Wilayah wajib dipilih.');
  const tingkat = clean_(d.tingkat, 5); if (tipe === 'sekolah' && !KELAS_TINGKAT[tingkat]) return fail_('Tingkat sekolah wajib dipilih.');
  const offNama = clean_(d.official, 100), offWa = clean_(d.officialWa, 20).replace(/[^\d+]/g, '');
  if (!offNama || offWa.length < 9) return fail_('Nama & No. WhatsApp official wajib diisi.');
  if (!rateLimit_('akreg_' + email, 4, 900)) return fail_('Terlalu banyak percobaan. Coba lagi nanti.');
  const lock = kunciScript_(); lock.waitLock(20000);
  try {
    if (readSheet_('Akun').some(function (a) { return a.Email.toLowerCase() === email; })) return fail_('Email sudah terdaftar. Silakan masuk atau gunakan "Lupa kata sandi".');
    const salt = Utilities.getUuid(), id = uid_('AKN');
    upsertRows_('Akun', [{ ID: id, Tipe: tipe, Nama: nama, Email: email, Hash: hashPass_(pass, salt), Salt: salt, Telp: telp, Wilayah: wil, Tingkat: tipe === 'sekolah' ? tingkat : '', Alamat: clean_(d.alamat, 200), Status: 'aktif', Dibuat: nowStr_() }]);
    upsertRows_('Official', [{ ID: uid_('OFF'), AkunID: id, Nama: offNama, WA: offWa, Jabatan: 'Official utama', Foto: '' }]);
    const a = readSheet_('Akun').filter(function (x) { return x.ID === id; })[0];
    return ok_({ token: buatSesi_(id, 'akun', nama, false), akun: akunAman_(a) }, 'Akun berhasil dibuat.');
  } finally { lock.releaseLock(); }
}
function akLogin_(d) {
  const email = clean_(d.email, 120).toLowerCase();
  if (!rateLimit_('aklog_' + email, 8, 600)) return fail_('Terlalu banyak percobaan. Coba lagi dalam 10 menit.');
  const a = readSheet_('Akun').filter(function (x) { return x.Email.toLowerCase() === email; })[0];
  if (!a || !samaAman_(hashPass_(String(d.password || ''), a.Salt), a.Hash)) { Utilities.sleep(500); return fail_('Email atau kata sandi salah.'); }
  if (a.Status !== 'aktif') return fail_('Akun dinonaktifkan. Hubungi panitia.');
  return ok_({ token: buatSesi_(a.ID, 'akun', a.Nama, false), akun: akunAman_(a) });
}
function akResetReq_(d) {
  const email = clean_(d.email, 120).toLowerCase(), umum = ok_(null, 'Jika email terdaftar, kode reset 6 digit telah dikirim.');
  if (!rateLimit_('akrr_' + email, 3, 900)) return fail_('Terlalu sering meminta kode. Coba lagi nanti.');
  const a = readSheet_('Akun').filter(function (x) { return x.Email.toLowerCase() === email; })[0];
  if (!a) { Utilities.sleep(400); return umum; }
  const kode = acak_(6, '0123456789');
  CacheService.getScriptCache().put('akotp_' + email, JSON.stringify({ h: hashKode_(email, kode), n: 0 }), 900);
  MailApp.sendEmail({ to: email, subject: 'Kode reset kata sandi: ' + kode, name: APP_NAME, htmlBody: emailHtml_('Reset kata sandi akun peserta', '<p>Kode reset (berlaku 15 menit):</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold;color:#C8102E">' + kode + '</p>') });
  return umum;
}
function akResetDo_(d) {
  const email = clean_(d.email, 120).toLowerCase(), c = CacheService.getScriptCache(), raw = c.get('akotp_' + email);
  if (!raw) return fail_('Kode kedaluwarsa. Minta kode baru.');
  const o = JSON.parse(raw);
  if (o.n >= 5) { c.remove('akotp_' + email); return fail_('Terlalu banyak percobaan.'); }
  if (!samaAman_(hashKode_(email, clean_(d.kode, 10)), o.h)) { o.n++; c.put('akotp_' + email, JSON.stringify(o), 900); return fail_('Kode salah.'); }
  const pass = String(d.password || ''); if (pass.length < 8 || !/\d/.test(pass) || !/[A-Za-z]/.test(pass)) return fail_('Kata sandi minimal 8 karakter, kombinasi huruf & angka.');
  const lock = kunciScript_(); lock.waitLock(20000);
  try {
    const a = readSheet_('Akun').filter(function (x) { return x.Email.toLowerCase() === email; })[0]; if (!a) return fail_('Akun tidak ditemukan.');
    a.Salt = Utilities.getUuid(); a.Hash = hashPass_(pass, a.Salt); upsertRows_('Akun', [a]); c.remove('akotp_' + email); revokeAll_(a.ID);
    return ok_(null, 'Kata sandi diperbarui. Silakan masuk.');
  } finally { lock.releaseLock(); }
}
function akLoad_(akun) {
  const atlet = readSheet_('Peserta').filter(function (p) { return p.AkunID === akun.ID; });
  return ok_({ akun: akunAman_(akun), atlet: atlet, official: readSheet_('Official').filter(function (o) { return o.AkunID === akun.ID; }),
    pengajuan: readSheet_('Pengajuan').filter(function (o) { return o.AkunID === akun.ID; }), pendaftaran: readSheet_('Pendaftaran').filter(function (o) { return o.AkunID === akun.ID; }), dokWajib: dokWajib_(),
    tagihan: readSheet_('Tagihan').filter(function (t) { return t.SubjekID === akun.ID; }), pembayaran: readSheet_('Pembayaran').filter(function (b) { return b.SubjekID === akun.ID; }),
    ubah: readSheet_('UbahData').filter(function (u) { return u.AkunID === akun.ID; }), batas: akunTerbatas_() });
}
function akProfile_(akun, d) {
  const namaLama = akun.Nama, wilLama = akun.Wilayah;
  akun.Nama = clean_(d.Nama, 120) || akun.Nama; akun.Telp = clean_(d.Telp, 20).replace(/[^\d+]/g, '') || akun.Telp;
  akun.Wilayah = clean_(d.Wilayah, 60) || akun.Wilayah; akun.Alamat = clean_(d.Alamat, 200);
  if (akun.Tipe === 'sekolah' && KELAS_TINGKAT[d.Tingkat]) akun.Tingkat = d.Tingkat;
  upsertRows_('Akun', [akun]);
  const n = samakanAtletAkun_(akun, namaLama, wilLama, akun.Email);
  return ok_({ akun: akunAman_(akun) }, 'Profil disimpan.' + (n ? ' Nama sekolah/dojo pada ' + n + ' atlet ikut diperbarui.' : ''));
}
function akUpload_(akun, d) {
  const kind = String(d.kind || ''), folder = { foto: 'foto', dok: 'dokumen', bukti: 'bukti', official: 'dokumen' }[kind];
  if (!folder) return fail_('Jenis berkas tidak valid.');
  if (String(d.b64 || '').length > 2.9 * 1024 * 1024) return fail_('Ukuran berkas maksimal 2 MB.');
  if (!rateLimit_('akup_' + akun.ID, 80, 3600)) return fail_('Terlalu banyak unggahan. Coba lagi nanti.');
  const f = simpanBerkas_(folder, akun.ID + '_' + (d.name || 'berkas'), d.mime, d.b64);
  tandaiUnggahan_(f.getId(), akun.ID);
  return ok_({ fileId: f.getId() }, 'Berkas terunggah.');
}
function cariAtauBuat_(sheet, prefix, nama, kota) {
  nama = clean_(nama, 120); if (!nama) return '';
  const ex = readSheet_(sheet).filter(function (s) { return normNama_(s.Nama) === normNama_(nama); })[0];
  if (ex) return ex.ID;
  const id = uid_(prefix), rec = { ID: id, Nama: nama, Kota: kota || '' }; if (sheet === 'Dojo') rec.Pelatih = '';
  upsertRows_(sheet, [rec]); return id;
}
function akAtletSave_(akun, d, opsi) {
  opsi = opsi || {};
  const semua = readSheet_('Peserta'), lama = d.ID ? semua.filter(function (p) { return p.ID === d.ID; })[0] : null;
  if (d.ID && (!lama || lama.AkunID !== akun.ID)) return fail_('Data atlet tidak ditemukan.');
  if (!lama && akun.Tipe === 'mandiri' && semua.some(function (p) { return p.AkunID === akun.ID; })) return fail_('Akun mandiri hanya untuk 1 atlet.');
  if (lama && !opsi.hanyaBangun && atletTerkunci_(lama.ID)) return fail_('Atlet sudah disahkan panitia. Gunakan tombol "Ajukan perubahan" — panitia akan memeriksa perubahan biodata.');
  const nik = clean_(d.NIK, 20).replace(/\D/g, '');
  if (nik.length !== 16) return fail_('NIK harus 16 digit angka.');
  const dup = semua.filter(function (p) { return p.NIK === nik && p.ID !== d.ID; })[0];
  if (dup) return fail_(dup.AkunID === akun.ID ? 'NIK sudah ada di daftar atlet Anda (' + dup.Nama + ').' : 'NIK sudah didaftarkan akun lain. Hubungi panitia.');
  const nama = clean_(d.Nama, 100), tl = clean_(d.TempatLahir, 60), tgl = clean_(d.TglLahir, 10), jk = d.JK === 'P' ? 'P' : d.JK === 'L' ? 'L' : '';
  let tingkat = clean_(d.Tingkat, 5); const kelas = Number(d.Kelas || 0), sabuk = clean_(d.Sabuk, 20), nikK = clean_(d.NIKKenshi, 40);
  if (akun.Tipe === 'sekolah') tingkat = akun.Tingkat;
  const miss = [];
  if (!nama) miss.push('nama'); if (!tl) miss.push('tempat lahir'); if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) miss.push('tanggal lahir'); if (!jk) miss.push('jenis kelamin');
  if (!KELAS_TINGKAT[tingkat]) miss.push('tingkat sekolah');
  if (miss.length) return fail_('Lengkapi: ' + miss.join(', ') + '.');
  const r = KELAS_TINGKAT[tingkat]; if (kelas < r[0] || kelas > r[1]) return fail_('Kelas ' + kelas + ' tidak sesuai tingkat ' + tingkat + '.');
  if (sabuk && !/^(kyu|geup|kup|sabuk|dan|poom|tingkat)\b/i.test(sabuk)) return fail_('Format tingkatan/sabuk tidak dikenal (contoh: Kyu 5, Geup 3, Dan 1).');
  const u = umurPada_(tgl, todayStr_()); if (u < 4 || u > 20) return fail_('Tanggal lahir tidak wajar untuk peserta pelajar.');
  if (nikK && semua.some(function (p) { return p.ID !== d.ID && p.NoKTA && p.NoKTA.toLowerCase() === nikK.toLowerCase(); })) return fail_('No. KTA/anggota federasi sudah dipakai atlet lain.');
  const nisn = clean_(d.NISN, 12).replace(/\D/g, '');
  if (nisn.length !== 10) return fail_('NISN wajib diisi 10 digit angka.');
  const kontak = { NISN: nisn, Telp: clean_(d.Telp, 20), TelpOrtu: clean_(d.TelpOrtu, 20), NamaOrtu: d.NamaOrtu };
  const galatBio = cekBiodata_(kontak); if (galatBio) return fail_(galatBio);
  if (nisn && semua.some(function (p) { return p.ID !== d.ID && p.NISN === nisn; })) return fail_('NISN sudah dipakai atlet lain.');
  // sekolah & dojo
  let sekNama = clean_(d.SekolahNama, 120), wil = clean_(d.Wilayah, 60), dojNama = clean_(d.DojoNama, 120);
  if (akun.Tipe === 'sekolah') { sekNama = akun.Nama; wil = akun.Wilayah; }
  if (akun.Tipe === 'dojo') dojNama = akun.Nama;
  if (!sekNama || !wil) return fail_('Nama sekolah dan wilayah sekolah wajib diisi.');
  // berkas: hanya file milik akun ini
  const dokLama = (function () { try { return JSON.parse((lama && lama.Dok) || '{}'); } catch (e) { return {}; } })(), dok = {};
  const dIn = d.Dok || {};
  for (const k in DOK_DEF) {
    if (k === 'foto') continue;
    const v = clean_(dIn[k], 80); if (!v) continue;
    if (!milikAkun_(v, akun.ID, dokLama[k])) return fail_('Berkas ' + DOK_DEF[k] + ' tidak valid. Unggah ulang.');
    dok[k] = v;
  }
  const foto = clean_(d.Foto, 80); if (!milikAkun_(foto, akun.ID, lama && lama.Foto)) return fail_('Foto tidak valid. Unggah ulang.');
  const rec = Object.assign({}, lama || {}, {
    ID: lama ? lama.ID : uid_('PSR'), NoKTA: nikK, NISN: nisn, Nama: nama, TglLahir: tgl, JK: jk, Sabuk: normSabuk_(sabuk), Berat: clean_(d.Berat, 6), Foto: foto,
    Email: clean_(d.Email, 120) || akun.Email, Telp: kontak.Telp, NamaOrtu: kontak.NamaOrtu, TelpOrtu: kontak.TelpOrtu, Dibuat: lama ? lama.Dibuat : todayStr_(),
    AkunID: akun.ID, NIK: nik, NIKKenshi: nikK, TempatLahir: tl, Tingkat: tingkat, Kelas: String(kelas), Dok: JSON.stringify(dok),
    SekolahNama: sekNama, Wilayah: wil, DojoNama: dojNama,
    SekolahID: opsi.hanyaBangun ? '' : cariAtauBuat_('Sekolah', 'SKL', sekNama, wil), DojoID: opsi.hanyaBangun || !dojNama ? '' : cariAtauBuat_('Dojo', 'DJO', dojNama, akun.Tipe === 'dojo' ? akun.Wilayah : '')
  });
  if (opsi.hanyaBangun) return ok_({ rec: rec });
  upsertRows_('Peserta', [rec]); bumpVer_();
  return ok_({ rec: rec }, lama ? 'Data atlet diperbarui.' : 'Atlet ditambahkan.');
}
/** Impor atlet massal dari Excel (SheetJS di browser) — tervalidasi per baris, ditulis sekali. */
function akAtletBulk_(akun, d) {
  if (akun.Tipe === 'mandiri') return fail_('Impor massal hanya untuk akun sekolah atau klub.');
  const rows = (d.rows || []).slice(0, 300), hasil = [];
  if (!rows.length) return fail_('Tidak ada baris untuk diimpor.');
  _BUF = { Peserta: {}, Sekolah: {}, Dojo: {} };
  try {
    rows.forEach(function (r, i) {
      const nik = String(r.NIK || '').replace(/\D/g, ''), lama = readSheet_('Peserta').filter(function (p) { return p.AkunID === akun.ID && nik && p.NIK === nik; })[0];
      const rec = Object.assign({}, r, lama ? { ID: lama.ID, Foto: lama.Foto, Dok: (function () { try { return JSON.parse(lama.Dok || '{}'); } catch (e) { return {}; } })() } : { ID: '', Foto: '', Dok: {} });
      let res; try { res = akAtletSave_(akun, rec); } catch (e) { res = fail_(pesanAman_(e)); }
      hasil.push({ baris: Number(r._baris || i + 2), ok: !!res.success, pesan: res.message, nama: clean_(r.Nama, 100), id: res.success ? res.data.rec.ID : '', baru: res.success && !lama });
    });
  } finally {
    const buf = _BUF; _BUF = null;
    Object.keys(buf).forEach(function (n) { const v = Object.keys(buf[n]).map(function (k) { return buf[n][k]; }); if (v.length) upsertRows_(n, v); });
  }
  bumpVer_();
  const ok = hasil.filter(function (h) { return h.ok; }).length;
  return ok_({ hasil: hasil, atlet: readSheet_('Peserta').filter(function (p) { return p.AkunID === akun.ID; }) }, ok + ' dari ' + hasil.length + ' baris berhasil diimpor.');
}
function akAtletDel_(akun, d) {
  const p = readSheet_('Peserta').filter(function (x) { return x.ID === d.id && x.AkunID === akun.ID; })[0];
  if (!p) return fail_('Data tidak ditemukan.');
  if (readSheet_('Pendaftaran').some(function (r) { return r.PesertaID === p.ID && r.Status !== 'ditolak'; })) return fail_('Atlet sudah terdaftar di event. Hubungi panitia untuk pembatalan.');
  deleteRow_('Peserta', p.ID); bumpVer_();
  return ok_(null, 'Atlet dihapus.');
}
function akOffSave_(akun, d) {
  const all = readSheet_('Official'), mine = all.filter(function (o) { return o.AkunID === akun.ID; });
  const lama = d.ID ? mine.filter(function (o) { return o.ID === d.ID; })[0] : null;
  if (d.ID && !lama) return fail_('Data tidak ditemukan.');
  if (!lama && mine.length >= 5) return fail_('Maksimal 5 official.');
  const nama = clean_(d.Nama, 100), wa = clean_(d.WA, 20).replace(/[^\d+]/g, ''), foto = clean_(d.Foto, 80);
  if (!nama || wa.length < 9) return fail_('Nama & No. WhatsApp official wajib diisi.');
  if (!milikAkun_(foto, akun.ID, lama && lama.Foto)) return fail_('Foto tidak valid. Unggah ulang.');
  const rec = { ID: lama ? lama.ID : uid_('OFF'), AkunID: akun.ID, Nama: nama, WA: wa, Jabatan: clean_(d.Jabatan, 60) || 'Official', Foto: foto };
  upsertRows_('Official', [rec]);
  return ok_({ rec: rec }, 'Official disimpan.');
}
function akOffDel_(akun, d) {
  const o = readSheet_('Official').filter(function (x) { return x.ID === d.id && x.AkunID === akun.ID; })[0]; if (!o) return fail_('Data tidak ditemukan.');
  if (readSheet_('Pengajuan').some(function (p) { return p.Status !== 'ditolak' && String(p.OfficialIDs).split(',').indexOf(o.ID) >= 0; })) return fail_('Official tercatat pada pengajuan aktif.');
  deleteRow_('Official', o.ID); return ok_(null, 'Official dihapus.');
}

/** Kirim pendaftaran multi-cabor: banyak atlet × banyak nomor dalam satu pengajuan. Tagihan terbit otomatis. */
function akSubmit_(akun, d) {
  if (d.website) return ok_({ id: '-' }, 'OK');
  const ev = byId_(readSheet_('Event'))[d.eventId];
  if (!ev || ev.Status === 'draft' || ev.Status === 'selesai' || ev.DaftarBuka !== 'TRUE') return fail_('Pendaftaran event ini sedang ditutup.');
  if (ev.DaftarSampai && todayStr_() > ev.DaftarSampai) return fail_('Batas waktu pendaftaran telah berakhir.');
  const items = (d.items || []).slice(0, 300); if (!items.length) return fail_('Pilih minimal 1 atlet.');
  if (akun.Tipe === 'mandiri' && items.length > 1) return fail_('Akun mandiri hanya untuk 1 atlet.');
  const kats = byId_(readSheet_('Kategori').filter(function (k) { return k.EventID === ev.ID; })), cabor = byId_(readSheet_('Cabor'));
  const pes = byId_(readSheet_('Peserta')), regs = readSheet_('Pendaftaran').filter(function (r) { return r.EventID === ev.ID && r.Status !== 'ditolak'; });
  const kuota = Number(ev.Kuota || 0);
  if (kuota && regs.length + items.length > kuota) return fail_('Kuota tersisa ' + Math.max(0, kuota - regs.length) + ' atlet.');
  const wajib = dokWajib_(), maks = Number(ev.MaksNomor || 2), wj = clean_(ev.WajibJenis, 60), uMin = Number(ev.UsiaMin || 6), uMax = Number(ev.UsiaMax || 18);
  const seen = {}, perKat = {}, errs = [];
  items.forEach(function (it) {
    const p = pes[it.pesertaId];
    if (!p || p.AkunID !== akun.ID) { errs.push('Atlet tidak valid.'); return; }
    if (seen[p.ID]) { errs.push(p.Nama + ' dipilih dua kali.'); return; } seen[p.ID] = 1;
    if (regs.some(function (r) { return r.PesertaID === p.ID; })) { errs.push(p.Nama + ' sudah terdaftar di event ini.'); return; }
    if (!p.NIK) errs.push(p.Nama + ': NIK belum diisi.');
    const bk = biodataKurang_(p); if (bk.length) errs.push(p.Nama + ': lengkapi ' + bk.join(' & ') + ' di data atlet.');
    const dok = (function () { try { return JSON.parse(p.Dok || '{}'); } catch (e) { return {}; } })();
    const kurang = wajib.filter(function (k) { return k === 'foto' ? !p.Foto : !dok[k]; });
    if (kurang.length) errs.push(p.Nama + ': berkas belum lengkap (' + kurang.map(function (k) { return DOK_DEF[k]; }).join(', ') + ').');
    const u = umurPada_(p.TglLahir, ev.TglMulai); if (u < uMin || u > uMax) errs.push(p.Nama + ': usia ' + u + ' tahun di luar batas ' + uMin + '–' + uMax + ' tahun.');
    const nomor = []; ((it.nomor && it.nomor.length) ? it.nomor : [it.lomba1, it.lomba2]).forEach(function (x) { x = clean_(x, 40); if (x && nomor.indexOf(x) < 0) nomor.push(x); });
    it._nomor = nomor; it.entry = it.entry || {}; it.beratNomor = it.beratNomor || {};
    if (!nomor.length) { errs.push(p.Nama + ': pilih minimal 1 nomor pertandingan.'); return; }
    if (nomor.length > maks) errs.push(p.Nama + ': maksimal ' + maks + ' nomor per atlet.');
    if (wj && nomor.filter(function (kid) { return (kats[kid] || {}).Jenis === wj; }).length !== 1) errs.push(p.Nama + ': wajib memilih tepat 1 nomor ' + wj + '.');
    nomor.forEach(function (kid) {
      const k = kats[kid]; if (!k) { errs.push(p.Nama + ': nomor pertandingan tidak valid.'); return; }
      const sy = syaratNomor_(k, cabor[k.CaborID]), brt = clean_(it.beratNomor[kid] || it.berat, 6);
      const why = layak_(k, p, ev, sy.berat ? brt : undefined); if (why) errs.push(p.Nama + ' tidak layak di "' + k.Nama + '": ' + why + '.');
      if (sy.berat && !(Number(brt) > 0)) errs.push(p.Nama + ': isi berat badan untuk "' + k.Nama + '".');
      if (sy.kta && !p.NIKKenshi && !p.NoKTA) errs.push(p.Nama + ': No. KTA/anggota ' + ((cabor[k.CaborID] || {}).Federasi || 'federasi') + ' wajib untuk "' + k.Nama + '".');
      if (sy.entry && it.entry[kid] && hasilNum_(it.entry[kid], k.Satuan || (cabor[k.CaborID] || {}).Satuan) === '') errs.push(p.Nama + ': format entry "' + it.entry[kid] + '" tidak valid untuk ' + k.Nama + ' (contoh 1:05.32 atau 5.42).');
      (perKat[kid] = perKat[kid] || []).push(p.ID);
    });
  });
  Object.keys(perKat).forEach(function (kid) {
    const k = kats[kid], kq = Number(k.Kuota || 0); if (!kq) return;
    const now = regs.filter(function (r) { return String(r.KategoriIDs).split(',').indexOf(kid) >= 0; }).length;
    if (now + perKat[kid].length > kq) errs.push('Kuota nomor "' + k.Nama + '" tidak mencukupi.');
  });
  // tim (berpasangan / beregu / permainan) + roster
  const timOf = {}, tim = d.tim || {}, luar = d.timLuar || {}, roster = d.roster || {};
  Object.keys(perKat).forEach(function (kid) {
    const k = kats[kid]; if (!isTim_(k)) return;
    const sizes = ukuranTim_(k), ids = perKat[kid];
    if (akun.Tipe === 'mandiri') { const c = cekAnggotaLuar_(k, pes[ids[0]] || {}, luar[kid], (d.timLuarSetuju || {})[kid]); c.errs.forEach(function (e) { errs.push(e); }); if (!c.errs.length) ids.forEach(function (pid) { timOf[pid + '|' + kid] = c.label; }); return; }
    const grp = {}; ids.forEach(function (pid) { const lb = clean_((tim[kid] || {})[pid], 10); if (!lb) errs.push((pes[pid] || {}).Nama + ': pilih tim untuk "' + k.Nama + '".'); else { (grp[lb] = grp[lb] || []).push(pid); timOf[pid + '|' + kid] = lb; } });
    Object.keys(grp).forEach(function (lb) {
      cekAnggotaTim_(k, grp[lb].map(function (pid) { return pes[pid]; }), lb).forEach(function (e) { errs.push(e); });
      if (sizes.indexOf(grp[lb].length) < 0) errs.push('"' + k.Nama + '" tim ' + lb + ' berisi ' + grp[lb].length + ' atlet; harus ' + teksUkuran_(sizes) + '.');
      const nos = {}; grp[lb].forEach(function (pid) { const r = (roster[kid] || {})[pid] || {}, no = clean_(r.no, 3); if (no) { if (nos[no]) errs.push('"' + k.Nama + '" tim ' + lb + ': nomor punggung ' + no + ' dipakai dua kali.'); nos[no] = 1; } });
    });
  });
  // official
  const offs = readSheet_('Official').filter(function (o) { return o.AkunID === akun.ID; }), offMap = byId_(offs);
  const offIds = (d.officialIds || []).map(String).filter(function (i) { return offMap[i]; });
  if (offIds.length < 1 || offIds.length > 10) errs.push('Pilih 1 sampai 10 official.');
  offIds.forEach(function (i) { if (!offMap[i].Foto) errs.push('Official ' + offMap[i].Nama + ' belum memiliki pas foto.'); });
  if (!d.setuju) errs.push('Centang pernyataan kebenaran data.');
  if (errs.length) return fail_(errs.slice(0, 6).join(' • ') + (errs.length > 6 ? ' (+' + (errs.length - 6) + ' lainnya)' : ''), { errors: errs });
  // tagihan (invoice) otomatis
  const rinci = hitungRincian_(ev, items, kats, timOf), pid = uid_('PGJ'), waktu = nowStr_();
  const pg = { ID: pid, EventID: ev.ID, AkunID: akun.ID, JumlahAtlet: String(items.length), Tagihan: String(rinci.total), Nominal: '', Bukti: '', OfficialIDs: offIds.join(','), Status: 'menunggu', Waktu: waktu, Catatan: '',
    StatusBerkas: 'menunggu', StatusBayar: rinci.total > 0 ? 'belum' : 'gratis', TagihanID: '', DiperiksaOleh: '', DiperiksaPada: '' };
  const tg = terbitTagihanPengajuan_(pg, ev, rinci, 'sistem'); pg.TagihanID = tg.ID;
  upsertRows_('Pengajuan', [pg]);
  const rows = items.map(function (it) {
    const t = {}, en = {}, ro = {}, brt = [];
    it._nomor.forEach(function (kid) {
      if (timOf[it.pesertaId + '|' + kid]) t[kid] = timOf[it.pesertaId + '|' + kid];
      if (it.entry[kid]) en[kid] = clean_(it.entry[kid], 12);
      const r = (roster[kid] || {})[it.pesertaId]; if (r && (r.p || r.no)) ro[kid] = { p: r.p === 'C' ? 'C' : 'U', no: clean_(r.no, 3) };
      const b = clean_(it.beratNomor[kid] || '', 6); if (b) brt.push(b);
    });
    const berat = clean_(it.berat, 6) || brt[0] || '';
    if (berat) { const p = pes[it.pesertaId]; p.Berat = berat; upsertRows_('Peserta', [p]); }
    return { ID: uid_('REG'), EventID: ev.ID, PesertaID: it.pesertaId, KategoriIDs: it._nomor.join(','), Status: 'menunggu', Total: String(Number(ev.BiayaAtlet || 0)), Waktu: waktu, Bukti: '', Email: akun.Email, Catatan: '', Pasangan: '{}', AkunID: akun.ID, PengajuanID: pid,
      Tim: JSON.stringify(t), Berat: berat, Entry: JSON.stringify(en), Roster: JSON.stringify(ro) };
  });
  upsertRows_('Pendaftaran', rows);
  // kompatibel klien lama: bukti bayar ikut dikirim bersama pendaftaran
  if (rinci.total > 0 && d.bukti && d.bukti.b64) { const rb = akBayar_(akun, { tagihanIds: [tg.ID], jumlah: d.nominal || rinci.total, bukti: d.bukti, metode: 'Transfer', diam: true }); if (!rb.success) Logger.log('Bayar awal: ' + rb.message); }
  const daftar = rows.map(function (r) { return '<li><b>' + esc_(pes[r.PesertaID].Nama) + '</b> — ' + r.KategoriIDs.split(',').map(function (k) { return esc_(kats[k].Nama); }).join(' + ') + '</li>'; }).join('');
  enqueueMail_(akun.Email, 'Pendaftaran diterima — ' + ev.Nama, emailHtml_('Pendaftaran diterima',
    '<p>Halo <b>' + esc_(akun.Nama) + '</b>, pengajuan <b>' + pid + '</b> untuk <b>' + esc_(ev.Nama) + '</b> sudah kami terima. Berkas akan diverifikasi panitia.</p><ul>' + daftar + '</ul>' +
    (rinci.total > 0 ? '<p>Tagihan <b>' + tg.ID + '</b>: <b>Rp ' + rinci.total.toLocaleString('id-ID') + '</b>, jatuh tempo <b>' + tg.JatuhTempo + '</b>. ' + esc_(settingsMap_().info_rekening || '') + '</p><p>Unggah bukti transfer di menu <b>Akun Saya → Tagihan</b>.</p>' : '<p>Event ini tanpa biaya pendaftaran.</p>') +
    '<p>Status dapat dipantau di menu <b>Akun Saya</b>.</p>'));
  bumpVer_();
  return ok_({ id: pid, jumlah: items.length, tagihan: rinci.total, tagihanId: tg.ID, jatuhTempo: tg.JatuhTempo }, 'Pendaftaran terkirim.');
}
function teksUkuran_(sz) { if (sz.length > 2 && sz[sz.length - 1] - sz[0] === sz.length - 1) return sz[0] + '–' + sz[sz.length - 1]; return sz.join(' atau '); }
/** Rincian biaya: kontribusi per atlet + biaya per entri nomor (tim dihitung sekali per tim). */
function hitungRincian_(ev, items, kats, timOf) {
  const lines = [], ba = Number(ev.BiayaAtlet || 0), per = {};
  if (ba) lines.push({ ket: 'Kontribusi peserta / atlet', qty: items.length, harga: ba, sub: ba * items.length });
  items.forEach(function (it) { (it._nomor || []).forEach(function (kid) { const k = kats[kid]; if (!k || !Number(k.Biaya || 0)) return; const key = isTim_(k) ? 'T|' + (timOf[it.pesertaId + '|' + kid] || it.pesertaId) : it.pesertaId; (per[kid] = per[kid] || {})[key] = 1; }); });
  Object.keys(per).forEach(function (kid) { const k = kats[kid], n = Object.keys(per[kid]).length, b = Number(k.Biaya); lines.push({ ket: (k.Kode ? k.Kode + ' · ' : '') + k.Nama + (isTim_(k) ? ' (per tim)' : ' (per entri)'), qty: n, harga: b, sub: n * b }); });
  return { lines: lines, total: lines.reduce(function (a, l) { return a + l.sub; }, 0) };
}

/** Admin (super): setujui/tolak penuh satu pengajuan — penggantian manual (berkas + pembayaran sekaligus). */
function apiPengStatus_(ctx, d) {
  const st = String(d.status || ''); if (['menunggu', 'disetujui', 'ditolak'].indexOf(st) < 0) return fail_('Status tidak valid.');
  const pg = readSheet_('Pengajuan').filter(function (x) { return x.ID === d.id; })[0]; if (!pg) return fail_('Pengajuan tidak ditemukan.');
  if (st === 'disetujui' && ctx.me.role !== 'super' && ['lunas', 'gratis'].indexOf(pg.StatusBayar || 'belum') < 0) return fail_('Pembayaran belum diverifikasi Admin Keuangan.');
  if (d.catatan) pg.Catatan = clean_(d.catatan, 300);
  pg.StatusBerkas = st === 'disetujui' ? 'ok' : st === 'ditolak' ? 'ditolak' : 'menunggu';
  if (st === 'disetujui' && ['lunas', 'gratis'].indexOf(pg.StatusBayar || 'belum') < 0) { pg.StatusBayar = 'lunas'; lunasManual_(pg, ctx.me.email); }
  if (st === 'ditolak') batalTagihanPengajuan_(pg, 'Pengajuan ditolak');
  pg.DiperiksaOleh = ctx.me.email; pg.DiperiksaPada = nowStr_();
  const n = terapkanStatus_([pg], ctx.me.email);
  catat_(ctx, 'Pengajuan:' + pg.ID, st + ' (' + n + ' atlet)');
  return ok_({ n: n }, 'Pengajuan ' + st + ' (' + n + ' atlet).');
}

// ════════════════════════════════════════════════════════
// ID CARD — atlet & official (otomatis) + personel manual
// ════════════════════════════════════════════════════════
const ID_KATEGORI = { ATLET: 'A', OFFICIAL: 'O', PANITIA: 'P', WASIT: 'W', JURI: 'J', MEDIS: 'M', MEDIA: 'L', KEAMANAN: 'K', TAMU: 'T' };
function nomorKartu_(kode, huruf, n) { return String(kode || 'EV').replace(/[^A-Za-z0-9]/g, '').toUpperCase() + '-' + huruf + ('000' + n).slice(-4); }
function urutKartu_(rows) {
  const seq = {};
  rows.forEach(function (c) { const m = /-([A-Z])(\d+)$/.exec(c.No || ''); if (m) seq[m[1]] = Math.max(seq[m[1]] || 0, Number(m[2])); });
  return seq;
}
/** Samakan kartu dengan pendaftaran & pengajuan yang disetujui. Nomor kartu tidak pernah berubah. */
function syncIdCards_(eventId, oleh) {
  const ev = byId_(readSheet_('Event'))[eventId]; if (!ev) throw new Error('Event tidak ditemukan.');
  const semua = readSheet_('IDCard'), mine = semua.filter(function (c) { return c.EventID === eventId; });
  const ada = {}; mine.forEach(function (c) { if (c.RefTipe !== 'manual') ada[c.RefTipe + '|' + c.RefID] = c; });
  const seq = urutKartu_(mine);
  const pes = byId_(readSheet_('Peserta')), sek = byId_(readSheet_('Sekolah')), doj = byId_(readSheet_('Dojo')), kat = byId_(readSheet_('Kategori'));
  const off = byId_(readSheet_('Official')), akun = byId_(readSheet_('Akun')), want = {};
  readSheet_('Pendaftaran').forEach(function (r) {
    if (r.EventID !== eventId || r.Status !== 'disetujui') return;
    const p = pes[r.PesertaID]; if (!p) return;
    const ks = String(r.KategoriIDs).split(',').map(function (k) { return kat[k]; }).filter(Boolean);
    const grup = ks.length && ks[0].Grup ? ks[0].Grup + ' · ' : '';
    want['peserta|' + p.ID] = { Kategori: 'ATLET', Nama: p.Nama, Jabatan: grup + ks.map(function (k) { return k.Kode || k.Nama; }).join(', '),
      Instansi: p.SekolahNama || (sek[p.SekolahID] || {}).Nama || '', Sub: p.DojoNama || (doj[p.DojoID] || {}).Nama || '', Foto: p.Foto || '' };
  });
  readSheet_('Pengajuan').forEach(function (g) {
    if (g.EventID !== eventId || g.Status !== 'disetujui') return;
    const a = akun[g.AkunID] || {};
    String(g.OfficialIDs).split(',').forEach(function (oid) {
      const o = off[oid]; if (!o) return;
      want['official|' + o.ID] = { Kategori: 'OFFICIAL', Nama: o.Nama, Jabatan: o.Jabatan || 'Official', Instansi: a.Nama || '', Sub: a.Wilayah || '', Foto: o.Foto || '' };
    });
  });
  const ubah = [], now = nowStr_(); let baru = 0, batal = 0;
  Object.keys(want).forEach(function (key) {
    const w = want[key], c = ada[key];
    if (c) {
      const beda = ['Nama', 'Jabatan', 'Instansi', 'Sub', 'Foto'].some(function (f) { return c[f] !== w[f]; }) || c.Status !== 'aktif';
      if (beda) { Object.assign(c, w, { Status: 'aktif' }); ubah.push(c); }
    } else {
      const h = ID_KATEGORI[w.Kategori]; seq[h] = (seq[h] || 0) + 1; baru++;
      ubah.push(Object.assign({ ID: uid_('IDC'), EventID: eventId, No: nomorKartu_(ev.Kode, h, seq[h]), RefTipe: key.split('|')[0], RefID: key.split('|')[1], Status: 'aktif', Dibuat: now, Oleh: oleh || 'sistem' }, w));
    }
  });
  Object.keys(ada).forEach(function (key) { const c = ada[key]; if (!want[key] && c.Status === 'aktif') { c.Status = 'batal'; ubah.push(c); batal++; } });
  ubah.forEach(function (c) { if (!c.Kode) c.Kode = qrSig_(c.No); });
  if (ubah.length) upsertRows_('IDCard', ubah);
  return { baru: baru, batal: batal, diperbarui: ubah.length - baru - batal };
}
function apiIdSync_(ctx, d) {
  const r = syncIdCards_(String(d.eventId || ''), ctx.me.email);
  catat_(ctx, 'IDCard:' + d.eventId, 'sinkron: ' + r.baru + ' baru, ' + r.diperbarui + ' diperbarui, ' + r.batal + ' dibatalkan');
  return ok_({ rows: readSheet_('IDCard'), hasil: r }, 'Sinkron selesai: ' + r.baru + ' kartu baru, ' + r.diperbarui + ' diperbarui, ' + r.batal + ' dibatalkan.');
}
function fotoDiFolder_(fileId) {
  if (!fileId) return true;
  if (!/^[\w-]{10,80}$/.test(fileId)) return false;
  try { const it = DriveApp.getFileById(fileId).getParents(); const ok = prop_('FOLDER_FOTO'); while (it.hasNext()) if (it.next().getId() === ok) return true; } catch (e) {}
  return false;
}
function apiIdSave_(ctx, d) {
  const ev = byId_(readSheet_('Event'))[d.EventID]; if (!ev) return fail_('Pilih event.');
  const kat = String(d.Kategori || '').toUpperCase(); if (!ID_KATEGORI[kat] || kat === 'ATLET') return fail_('Kategori tidak valid.');
  const nama = clean_(d.Nama, 80); if (!nama) return fail_('Nama wajib diisi.');
  const semua = readSheet_('IDCard'), lama = d.ID ? semua.filter(function (c) { return c.ID === d.ID; })[0] : null;
  if (lama && lama.RefTipe !== 'manual') return fail_('Kartu otomatis diubah lewat data atlet/official, bukan di sini.');
  const foto = clean_(d.Foto, 80);
  if (foto && foto !== (lama && lama.Foto) && !fotoDiFolder_(foto)) return fail_('Foto tidak valid. Unggah ulang.');
  let no = lama ? lama.No : '';
  if (!lama || lama.Kategori !== kat || lama.EventID !== ev.ID) {
    const seq = urutKartu_(semua.filter(function (c) { return c.EventID === ev.ID; })), h = ID_KATEGORI[kat];
    no = nomorKartu_(ev.Kode, h, (seq[h] || 0) + 1);
  }
  const idBaru = /^IDC-[\w-]{4,40}$/.test(String(d.ID || '')) ? String(d.ID) : uid_('IDC');
  const rec = { ID: lama ? lama.ID : idBaru, EventID: ev.ID, No: no, Kategori: kat, RefTipe: 'manual', RefID: '', Nama: nama,
    Jabatan: clean_(d.Jabatan, 80), Instansi: clean_(d.Instansi, 80), Sub: clean_(d.Sub, 60), Foto: foto, Status: 'aktif',
    Dibuat: lama ? lama.Dibuat : nowStr_(), Oleh: lama ? lama.Oleh : ctx.me.email };
  rec.Kode = qrSig_(rec.No);
  upsertRows_('IDCard', [rec]);
  catat_(ctx, 'IDCard:' + rec.No, (lama ? 'ubah ' : 'tambah ') + kat + ' ' + nama);
  return ok_({ rec: rec }, 'Kartu ' + rec.No + ' disimpan.');
}
function apiIdDelete_(ctx, d) {
  const c = readSheet_('IDCard').filter(function (x) { return x.ID === d.id; })[0];
  if (!c) return fail_('Kartu tidak ditemukan.');
  if (c.RefTipe !== 'manual') return fail_('Kartu otomatis tidak dapat dihapus. Ubah status pendaftarannya.');
  deleteRow_('IDCard', c.ID);
  catat_(ctx, 'IDCard:' + c.No, 'hapus ' + c.Nama);
  return ok_(null, 'Kartu dihapus.');
}
/** Thumbnail foto sebagai data URL (aman untuk canvas). Hanya foto yang terdaftar di kartu. */
function thumbs_(ids, sz) { return thumbsMeta_(ids, sz || 480).th; }
/**
 * Ambil thumbnail lewat Drive API (thumbnailLink, ukuran bisa diatur) secara paralel.
 * Cadangan: getThumbnail() / berkas gambar asli ≤1,5 MB. Mengembalikan { th: {id: dataURL}, meta: {id: {mime, name}} }.
 */
function thumbsMeta_(ids, sz) {
  sz = sz || 480;
  const c = CacheService.getScriptCache(), key = function (i) { return sz === 480 ? 'th_' + i : 'th' + sz + '_' + i; };
  const th = {}, meta = {}, need = [];
  const hit = c.getAll(ids.map(key));
  ids.forEach(function (i) { if (hit[key(i)]) th[i] = hit[key(i)]; else need.push(i); });
  if (!need.length) return { th: th, meta: meta };
  let info = [], img = [];
  try {
    const hd = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
    info = UrlFetchApp.fetchAll(need.map(function (i) { return { url: 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(i) + '?fields=thumbnailLink,mimeType,name&supportsAllDrives=true', headers: hd, muteHttpExceptions: true }; }))
      .map(function (r) { try { return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null; } catch (e) { return null; } });
    const req = [], idx = [];
    info.forEach(function (m, k) { if (m && m.thumbnailLink) { req.push({ url: m.thumbnailLink.replace(/=s\d+(-[a-z0-9-]+)?$/, '') + '=s' + sz, muteHttpExceptions: true }); idx.push(k); } });
    if (req.length) UrlFetchApp.fetchAll(req).forEach(function (r, n) { img[idx[n]] = r; });
  } catch (e) { info = []; img = []; }
  need.forEach(function (id, k) {
    const m = info[k] || null; let b = null;
    if (m) meta[id] = { mime: m.mimeType || '', name: m.name || '' };
    try { const r = img[k]; if (r && r.getResponseCode() === 200 && /^image\//.test(r.getBlob().getContentType())) b = r.getBlob(); } catch (e) {}
    if (!b) {
      try {
        const f = DriveApp.getFileById(id), mt = f.getMimeType ? f.getMimeType() : '';
        if (!meta[id]) meta[id] = { mime: mt, name: f.getName ? f.getName() : '' };
        b = f.getThumbnail();
        if (!b && /^image\//.test(mt || meta[id].mime) && f.getSize() < 1500000) b = f.getBlob();
      } catch (e) {}
    }
    if (!b || !/^image\//.test(b.getContentType() || '')) return;
    const s = 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
    th[id] = s; if (s.length < 95000) c.put(key(id), s, 21600);
  });
  return { th: th, meta: meta };
}
function logoId_() { const l = String(settingsMap_().logo_url || ''); return /^[\w-]{10,80}$/.test(l) ? l : ''; }
function apiIdPhotos_(ctx, d) {
  const boleh = {}; readSheet_('IDCard').forEach(function (c) { if (c.Foto) boleh[c.Foto] = 1; });
  const lg = logoId_(); if (lg) boleh[lg] = 1;
  logoCfg_().lib.forEach(function (l) { boleh[l.id] = 1; });
  const ids = (d.ids || []).map(String).filter(function (i) { return boleh[i]; }).slice(0, 15);
  return ok_(thumbs_(ids));
}
function kartuAkun_(akun) {
  const pes = {}, off = {};
  readSheet_('Peserta').forEach(function (p) { if (p.AkunID === akun.ID) pes[p.ID] = 1; });
  readSheet_('Official').forEach(function (o) { if (o.AkunID === akun.ID) off[o.ID] = 1; });
  return readSheet_('IDCard').filter(function (c) { return c.Status === 'aktif' && ((c.RefTipe === 'peserta' && pes[c.RefID]) || (c.RefTipe === 'official' && off[c.RefID])); });
}
function akIdCards_(akun, d) {
  let rows = kartuAkun_(akun);
  const evIds = {}; readSheet_('Pengajuan').forEach(function (g) { if (g.AkunID === akun.ID && g.Status === 'disetujui') evIds[g.EventID] = 1; });
  const kurang = Object.keys(evIds).filter(function (e) { return !rows.some(function (c) { return c.EventID === e; }); });
  if (kurang.length) { kurang.forEach(function (e) { syncIdCards_(e, 'sistem'); }); rows = kartuAkun_(akun); }
  if (d.eventId) rows = rows.filter(function (c) { return c.EventID === d.eventId; });
  return ok_({ rows: rows });
}
function akIdPhotos_(akun, d) {
  const boleh = {}; kartuAkun_(akun).forEach(function (c) { if (c.Foto) boleh[c.Foto] = 1; });
  const lg = logoId_(); if (lg) boleh[lg] = 1;
  logoCfg_().lib.forEach(function (l) { boleh[l.id] = 1; });
  return ok_(thumbs_((d.ids || []).map(String).filter(function (i) { return boleh[i]; }).slice(0, 15)));
}

/** Pembaruan v3 untuk aplikasi yang sudah terpasang: sheet IDCard, BPJS opsional, kartu untuk pendaftaran yang sudah disetujui. */
function perbaruiV3() {
  _MEMO = {}; _TOUCH = {}; _RAW = {}; setupAppEnvironment(); _MEMO = {}; _TOUCH = {}; _RAW = {};
  const sm = settingsMap_();
  if (sm.dok_wajib) sm.dok_wajib = sm.dok_wajib.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x && x !== 'bpjs'; }).join(',');
  rewrite_('Pengaturan', Object.keys(sm).map(function (k) { return [k, sm[k]]; }));
  const ev = byId_(readSheet_('Event'))[EVENT_JBD];
  if (ev && /Wajib BPJS/.test(ev.Pedoman)) { ev.Pedoman = ev.Pedoman.replace(/Wajib BPJS Ketenagakerjaan aktif dan surat pernyataan & pembebasan bermaterai\./, 'Wajib surat pernyataan & pembebasan bermaterai. Kartu BPJS Ketenagakerjaan dapat diunggah bila ada (tidak wajib).'); upsertRows_('Event', [ev]); }
  let n = 0; readSheet_('Event').forEach(function (e) { const r = syncIdCards_(e.ID, 'sistem'); n += r.baru; });
  bumpVer_();
  Logger.log('✅ v3 terpasang. Berkas wajib: ' + (sm.dok_wajib || DOK_WAJIB_DEFAULT) + '. Kartu ID baru: ' + n + '.');
}

// ════════════════════════════════════════════════════════
// PENGELOLAAN AKUN PESERTA — ubah, reset kata sandi, hapus
// ════════════════════════════════════════════════════════
function emailValid_(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }
function sandiKuat_(p) { return String(p).length >= 8 && /\d/.test(p) && /[A-Za-z]/.test(p); }
/** Ringkasan data milik akun: dipakai untuk konfirmasi hapus dan untuk proses hapus itu sendiri. */
function ringkasAkun_(akunId) {
  const pes = readSheet_('Peserta').filter(function (p) { return p.AkunID === akunId; });
  const off = readSheet_('Official').filter(function (o) { return o.AkunID === akunId; });
  const pg = readSheet_('Pengajuan').filter(function (g) { return g.AkunID === akunId; });
  const reg = readSheet_('Pendaftaran').filter(function (r) { return r.AkunID === akunId; });
  const punyaHasil = {};
  readSheet_('Hasil').forEach(function (h) { punyaHasil[h.PesertaID] = 1; });
  readSheet_('Pertandingan').forEach(function (m) { if (m.AkaID) punyaHasil[m.AkaID] = 1; if (m.ShiroID) punyaHasil[m.ShiroID] = 1; });
  const simpan = pes.filter(function (p) { return punyaHasil[p.ID]; }), hapus = pes.filter(function (p) { return !punyaHasil[p.ID]; });
  const idPes = {}, idOff = {}; pes.forEach(function (p) { idPes[p.ID] = 1; }); off.forEach(function (o) { idOff[o.ID] = 1; });
  const kartu = readSheet_('IDCard').filter(function (c) { return (c.RefTipe === 'peserta' && idPes[c.RefID]) || (c.RefTipe === 'official' && idOff[c.RefID]); });
  const berkas = {};
  hapus.forEach(function (p) { if (p.Foto) berkas[p.Foto] = 1; });
  pes.forEach(function (p) { try { const d = JSON.parse(p.Dok || '{}'); Object.keys(d).forEach(function (k) { if (d[k]) berkas[d[k]] = 1; }); } catch (e) {} });
  off.forEach(function (o) { if (o.Foto) berkas[o.Foto] = 1; });
  pg.forEach(function (g) { if (g.Bukti) berkas[g.Bukti] = 1; });
  const st = {}; pg.forEach(function (g) { st[g.Status] = (st[g.Status] || 0) + 1; });
  return { pes: pes, off: off, pg: pg, reg: reg, simpan: simpan, hapus: hapus, kartu: kartu, berkas: Object.keys(berkas), statusPengajuan: st };
}
function infoAkun_(r) {
  return { atlet: r.pes.length, atletDisimpan: r.simpan.map(function (p) { return p.Nama; }), official: r.off.length, pengajuan: r.pg.length,
    statusPengajuan: r.statusPengajuan, pendaftaran: r.reg.length, kartu: r.kartu.length, berkas: r.berkas.length };
}
function apiAkunInfo_(ctx, d) {
  const a = readSheet_('Akun').filter(function (x) { return x.ID === d.id; })[0]; if (!a) return fail_('Akun tidak ditemukan.');
  return ok_({ akun: akunAman_(a), info: infoAkun_(ringkasAkun_(a.ID)) });
}
/** Hapus akun beserta data turunannya. Atlet yang sudah punya hasil/jadwal pertandingan tetap disimpan (tanpa akun & dokumen). */
function hapusAkunData_(akunId) {
  const r = ringkasAkun_(akunId), idPes = {}, idHapus = {}, idOff = {}, idPg = {}, idKartu = {};
  r.pes.forEach(function (p) { idPes[p.ID] = 1; }); r.hapus.forEach(function (p) { idHapus[p.ID] = 1; });
  r.off.forEach(function (o) { idOff[o.ID] = 1; }); r.pg.forEach(function (g) { idPg[g.ID] = 1; }); r.kartu.forEach(function (c) { idKartu[c.ID] = 1; });
  const saring = function (n, buang) { const rows = readSheet_(n), sisa = rows.filter(function (x) { return !buang(x); }); if (sisa.length !== rows.length) rewrite_(n, sisa.map(function (x) { return toRow_(n, x); })); return rows.length - sisa.length; };
  saring('Akun', function (x) { return x.ID === akunId; });
  saring('Official', function (x) { return idOff[x.ID]; });
  saring('Pengajuan', function (x) { return idPg[x.ID]; });
  saring('Pendaftaran', function (x) { return x.AkunID === akunId || idPg[x.PengajuanID]; });
  saring('IDCard', function (x) { return idKartu[x.ID]; });
  saring('Sertifikat', function (x) { return idHapus[x.PesertaID]; });
  const pes = readSheet_('Peserta'), sisa = [];
  pes.forEach(function (p) {
    if (idHapus[p.ID]) return;
    if (idPes[p.ID]) { p.AkunID = ''; p.Dok = '{}'; p.Email = ''; p.Telp = ''; }
    sisa.push(toRow_('Peserta', p));
  });
  if (sisa.length !== pes.length || r.simpan.length) rewrite_('Peserta', sisa);
  let sampah = 0;
  r.berkas.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); sampah++; } catch (e) {} });
  revokeAll_(akunId);
  return { atletDihapus: r.hapus.length, atletDisimpan: r.simpan.length, official: r.off.length, pengajuan: r.pg.length, pendaftaran: r.reg.length, kartu: r.kartu.length, berkas: sampah };
}
function apiAkunSave_(ctx, d) {
  const semua = readSheet_('Akun'), a = semua.filter(function (x) { return x.ID === d.ID; })[0];
  if (!a) return fail_('Akun tidak ditemukan.');
  const tipe = String(d.Tipe || a.Tipe), nama = clean_(d.Nama, 120), email = clean_(d.Email, 120).toLowerCase();
  if (TIPE_AKUN.indexOf(tipe) < 0) return fail_('Jenis akun tidak valid.');
  if (!nama) return fail_('Nama akun wajib diisi.');
  if (!emailValid_(email)) return fail_('Email tidak valid.');
  if (semua.some(function (x) { return x.ID !== a.ID && String(x.Email).toLowerCase() === email; })) return fail_('Email sudah dipakai akun lain.');
  const tingkat = clean_(d.Tingkat, 5); if (tipe === 'sekolah' && !KELAS_TINGKAT[tingkat]) return fail_('Akun sekolah wajib punya tingkat (SD/SMP/SMA).');
  const atlet = readSheet_('Peserta').filter(function (p) { return p.AkunID === a.ID; });
  if (tipe === 'mandiri' && atlet.length > 1) return fail_('Akun ini punya ' + atlet.length + ' atlet; akun mandiri hanya boleh 1.');
  const lama = { nama: a.Nama, wil: a.Wilayah, tipe: a.Tipe, email: a.Email };
  Object.assign(a, { Tipe: tipe, Nama: nama, Email: email, Telp: clean_(d.Telp, 20).replace(/[^\d+]/g, '') || a.Telp, Wilayah: clean_(d.Wilayah, 60) || a.Wilayah,
    Tingkat: tipe === 'sekolah' ? tingkat : '', Alamat: clean_(d.Alamat, 200), Status: d.Status === 'nonaktif' ? 'nonaktif' : 'aktif' });
  upsertRows_('Akun', [a]);
  if (a.Status === 'nonaktif') revokeAll_(a.ID);
  const n = samakanAtletAkun_(a, lama.nama, lama.wil, ctx.me.email);
  if (lama.email !== email) enqueueMail_(email, 'Email akun peserta diperbarui', emailHtml_('Email login diperbarui', '<p>Email login akun <b>' + esc_(nama) + '</b> diganti oleh panitia menjadi <b>' + esc_(email) + '</b>. Gunakan email ini untuk masuk.</p>'));
  catat_(ctx, 'Akun:' + a.ID, 'ubah ' + nama + (lama.email !== email ? ' (email ' + lama.email + ' → ' + email + ')' : '') + (lama.tipe !== tipe ? ' (jenis ' + lama.tipe + ' → ' + tipe + ')' : '') + (n ? '; ' + n + ' atlet disesuaikan' : ''));
  return ok_({ akun: akunAman_(a), atletDisesuaikan: n }, 'Akun disimpan' + (n ? '; nama sekolah/dojo pada ' + n + ' atlet ikut diperbarui.' : '.'));
}
/** Nama/wilayah akun sekolah atau dojo diganti → ikut perbarui data atlet & ID card. */
function samakanAtletAkun_(a, namaLama, wilLama, oleh) {
  const sek = a.Tipe === 'sekolah' && (namaLama !== a.Nama || wilLama !== a.Wilayah), doj = a.Tipe === 'dojo' && namaLama !== a.Nama;
  if (!sek && !doj) return 0;
  const ubah = readSheet_('Peserta').filter(function (p) { return p.AkunID === a.ID; }).map(function (p) {
    if (sek) { p.SekolahNama = a.Nama; p.Wilayah = a.Wilayah; p.SekolahID = cariAtauBuat_('Sekolah', 'SKL', a.Nama, a.Wilayah); }
    else { p.DojoNama = a.Nama; p.DojoID = cariAtauBuat_('Dojo', 'DJO', a.Nama, a.Wilayah); }
    return p;
  });
  if (!ubah.length) return 0;
  upsertRows_('Peserta', ubah);
  const ev = {}; readSheet_('Pengajuan').forEach(function (g) { if (g.AkunID === a.ID && g.Status === 'disetujui') ev[g.EventID] = 1; });
  Object.keys(ev).forEach(function (e) { try { syncIdCards_(e, oleh); } catch (x) {} });
  bumpVer_();
  return ubah.length;
}
function apiAkunReset_(ctx, d) {
  const a = readSheet_('Akun').filter(function (x) { return x.ID === d.id; })[0]; if (!a) return fail_('Akun tidak ditemukan.');
  const sandi = sandiAcak_(10); a.Salt = Utilities.getUuid(); a.Hash = hashPass_(sandi, a.Salt);
  upsertRows_('Akun', [a]); revokeAll_(a.ID);
  enqueueMail_(a.Email, 'Kata sandi akun peserta direset', emailHtml_('Kata sandi baru', '<p>Panitia mereset kata sandi akun <b>' + esc_(a.Nama) + '</b>.</p><p>Kata sandi sementara: <b style="font-size:20px;letter-spacing:2px">' + sandi + '</b></p><p>Segera masuk lalu ganti kata sandi di menu <b>Akun Saya → Profil</b>.</p>'));
  try { kirimAntrean_(2); } catch (e) {}
  catat_(ctx, 'Akun:' + a.ID, 'reset kata sandi ' + a.Nama);
  return ok_({ sandi: sandi, email: a.Email }, 'Kata sandi direset dan dikirim ke ' + a.Email + '.');
}
function apiAkunDelete_(ctx, d) {
  const a = readSheet_('Akun').filter(function (x) { return x.ID === d.id; })[0]; if (!a) return fail_('Akun tidak ditemukan.');
  if (normNama_(d.konfirmasi) !== normNama_(a.Nama)) return fail_('Ketik nama akun persis untuk konfirmasi.');
  let bk = ''; try { bk = backupDatabase_(); } catch (e) {}
  const h = hapusAkunData_(a.ID);
  catat_(ctx, 'Akun:' + a.ID, 'hapus ' + a.Nama + ' (' + a.Email + '): ' + h.atletDihapus + ' atlet dihapus, ' + h.atletDisimpan + ' atlet disimpan, ' + h.pengajuan + ' pengajuan, ' + h.berkas + ' berkas ke Sampah' + (bk ? '; cadangan ' + bk : ''));
  return ok_({ hasil: h, cadangan: bk }, 'Akun ' + a.Nama + ' dihapus.');
}
// ── Oleh peserta sendiri ──
function akPassword_(akun, d) {
  if (!samaAman_(hashPass_(String(d.lama || ''), akun.Salt), akun.Hash)) { Utilities.sleep(400); return fail_('Kata sandi lama salah.'); }
  if (!sandiKuat_(d.baru)) return fail_('Kata sandi baru minimal 8 karakter, kombinasi huruf & angka.');
  akun.Salt = Utilities.getUuid(); akun.Hash = hashPass_(String(d.baru), akun.Salt); upsertRows_('Akun', [akun]);
  revokeAll_(akun.ID);
  return ok_({ token: buatSesi_(akun.ID, 'akun', akun.Nama, false) }, 'Kata sandi diganti. Sesi di perangkat lain otomatis keluar.');
}
function akEmail_(akun, d) {
  if (!samaAman_(hashPass_(String(d.password || ''), akun.Salt), akun.Hash)) { Utilities.sleep(400); return fail_('Kata sandi salah.'); }
  const email = clean_(d.email, 120).toLowerCase(); if (!emailValid_(email)) return fail_('Email tidak valid.');
  if (readSheet_('Akun').some(function (x) { return x.ID !== akun.ID && String(x.Email).toLowerCase() === email; })) return fail_('Email sudah dipakai akun lain.');
  const lama = akun.Email; akun.Email = email; upsertRows_('Akun', [akun]);
  enqueueMail_(lama, 'Email akun diganti', emailHtml_('Email login diganti', '<p>Email login akun <b>' + esc_(akun.Nama) + '</b> diganti menjadi <b>' + esc_(email) + '</b>. Bila bukan Anda, segera hubungi panitia.</p>'));
  return ok_({ akun: akunAman_(akun) }, 'Email login diganti menjadi ' + email + '.');
}
function akHapus_(akun, d) {
  if (!samaAman_(hashPass_(String(d.password || ''), akun.Salt), akun.Hash)) { Utilities.sleep(400); return fail_('Kata sandi salah.'); }
  if (String(d.konfirmasi || '').trim().toUpperCase() !== 'HAPUS') return fail_('Ketik HAPUS untuk konfirmasi.');
  const aktif = readSheet_('Pengajuan').filter(function (g) { return g.AkunID === akun.ID && ['menunggu', 'revisi', 'disetujui'].indexOf(g.Status) >= 0; });
  if (aktif.length) return fail_('Akun punya ' + aktif.length + ' pengajuan yang menunggu/disetujui. Hubungi panitia untuk pembatalan.');
  const h = hapusAkunData_(akun.ID);
  appendRows_('Log', [[nowStr_(), akun.Email, 'akun.hapus_sendiri', 'Akun:' + akun.ID, akun.Nama + ': ' + h.atletDihapus + ' atlet, ' + h.berkas + ' berkas']]);
  bumpVer_();
  return ok_(null, 'Akun dihapus.');
}
