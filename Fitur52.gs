/**
 * ============================================================
 * FITUR v5.2 — Penggerak Olahraga Indonesia
 *   1. Ekspor biodata ke Excel (semua atlet / per kejuaraan)
 *   2–3. Validasi biodata: NISN wajib, No. HP atlet / orang tua
 *   4. Template sertifikat per kejuaraan (gambar + tata letak isian)
 *   5. Posisi foto ID card (disimpan per kartu: FotoPos)
 *   6. Susunan acara & buku acara (sheet Acara)
 *   7. Pembayaran Lynk.id (webhook + pencocokan tagihan)
 *   8. Pengaturan logo per dokumen (ID card, sertifikat, invoice, buku)
 *   9. Dashboard penyimpanan (Supabase, Google Drive, Spreadsheet)
 * Semua rahasia (token webhook Lynk.id) hanya di Script Properties.
 * ============================================================
 */

// ════════════════════════════════════════════════════════
// 2–3. BIODATA: NISN wajib + No. HP atlet / orang tua
// ════════════════════════════════════════════════════════
/** 0812…, 62812…, +62 812… → 0812…; '' bila kosong; null bila tidak valid. */
function normHp_(v) {
  let s = String(v || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (!s) return '';
  if (/^62/.test(s)) s = '0' + s.slice(2);
  else if (/^8/.test(s)) s = '0' + s;
  return /^08\d{7,12}$/.test(s) ? s : null;
}
/** Menormalkan & memeriksa NISN dan nomor HP. Mengembalikan pesan galat atau ''. */
function cekBiodata_(rec) {
  rec.NISN = String(rec.NISN || '').replace(/\D/g, '');
  if (rec.NISN.length !== 10) return 'NISN wajib diisi 10 digit angka.';
  const hp = normHp_(rec.Telp), hpo = normHp_(rec.TelpOrtu);
  if (hp === null) return 'No. HP atlet tidak valid (contoh 081234567890).';
  if (hpo === null) return 'No. HP orang tua/wali tidak valid (contoh 081234567890).';
  if (!hp && !hpo) return 'Isi minimal satu: No. HP atlet atau No. HP orang tua/wali.';
  rec.Telp = hp; rec.TelpOrtu = hpo; rec.NamaOrtu = clean_(rec.NamaOrtu, 100);
  return '';
}
/** Atlet lama (sebelum v5.2) yang belum lengkap — dipakai saat mengirim pendaftaran. */
function biodataKurang_(p) {
  const k = [];
  if (String(p.NISN || '').replace(/\D/g, '').length !== 10) k.push('NISN');
  if (!normHp_(p.Telp) && !normHp_(p.TelpOrtu)) k.push('No. HP atlet / orang tua');
  return k;
}

// ════════════════════════════════════════════════════════
// Pengaturan berukuran besar (logo_cfg, sert_tpl) — ditulis langsung
// ════════════════════════════════════════════════════════
function setSetting_(k, v) {
  const set = settingsMap_(), rows = [];
  if (v === null || v === undefined) delete set[k]; else set[k] = String(v);
  Object.keys(set).forEach(function (x) { rows.push([x, set[x]]); });
  rewrite_('Pengaturan', rows);
}
function jsonSet_(k, def) { try { const v = JSON.parse(settingsMap_()[k] || ''); return v && typeof v === 'object' ? v : def; } catch (e) { return def; } }
const ID_OK = /^[\w-]{10,80}$/;

// ════════════════════════════════════════════════════════
// 8. LOGO per dokumen
// logo_cfg = { lib:[{id,nama}], pakai:{idcard:[],sertifikat:[],dokumen:[],buku:[]}, ev:{EVID:{idcard:[],sertifikat:[],buku:[]}} }
// ════════════════════════════════════════════════════════
const LOGO_JENIS = ['idcard', 'sertifikat', 'dokumen', 'buku'];
function logoCfg_() { const c = jsonSet_('logo_cfg', {}); c.lib = Array.isArray(c.lib) ? c.lib : []; c.pakai = c.pakai || {}; c.ev = c.ev || {}; return c; }
function apiLogoSimpan_(ctx, d) {
  const c = d.cfg || {}, lib = [], ada = {};
  (Array.isArray(c.lib) ? c.lib : []).slice(0, 24).forEach(function (l) {
    const id = clean_(l && l.id, 80); if (!ID_OK.test(id) || ada[id]) return; ada[id] = 1;
    lib.push({ id: id, nama: clean_(l.nama, 60) || 'Logo' });
  });
  const saring = function (arr) { return (Array.isArray(arr) ? arr : []).map(String).filter(function (i) { return ada[i]; }).slice(0, 6); };
  const pakai = {}; LOGO_JENIS.forEach(function (j) { if (c.pakai && Array.isArray(c.pakai[j])) pakai[j] = saring(c.pakai[j]); });
  const ev = {}, evAda = byId_(readSheet_('Event'));
  Object.keys(c.ev || {}).forEach(function (e) {
    if (!evAda[e]) return; const o = {};
    ['idcard', 'sertifikat', 'buku'].forEach(function (j) { if (Array.isArray(c.ev[e][j])) o[j] = saring(c.ev[e][j]); });
    if (Object.keys(o).length) ev[e] = o;
  });
  const cfg = { lib: lib, pakai: pakai, ev: ev };
  setSetting_('logo_cfg', JSON.stringify(cfg));
  catat_(ctx, 'Pengaturan:logo_cfg', lib.length + ' logo');
  return ok_({ cfg: cfg }, 'Pengaturan logo disimpan.');
}

// ════════════════════════════════════════════════════════
// 4. TEMPLATE SERTIFIKAT per kejuaraan
// sert_tpl = { '<EventID>' | '_': { umum|prestasi|partisipasi: { file, w, h, tata:{...} } } }
// ════════════════════════════════════════════════════════
// v5.3.8 — petugas non-atlet: jenis sertifikat panitia | wasit | juri | medis (disimpan di kolom Jenis)
const PETUGAS_JENIS = { panitia: 'Panitia', wasit: 'Wasit', juri: 'Juri', medis: 'Tim Medis' };
const PETUGAS_KARTU = { PANITIA: 'panitia', WASIT: 'wasit', JURI: 'juri', MEDIS: 'medis' };   // kategori ID Card → jenis sertifikat
function adaKunci_(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function sertPetugas_(s) { return adaKunci_(PETUGAS_JENIS, String((s && s.Jenis) || '')); }
const TPL_JENIS = ['umum', 'prestasi', 'partisipasi', 'petugas'].concat(Object.keys(PETUGAS_JENIS));
/** Template yang berlaku: event+jenis → event umum → semua event+jenis → semua event umum → null (desain bawaan).
 *  Petugas: event+jenis → event petugas → event umum → semua event+jenis → semua event petugas → semua event umum. */
function sertTpl_(evId, jenis) {
  const t = jsonSet_('sert_tpl', {}), stf = adaKunci_(PETUGAS_JENIS, String(jenis));
  const cari = stf ? [[evId, jenis], [evId, 'petugas'], [evId, 'umum'], ['_', jenis], ['_', 'petugas'], ['_', 'umum']] : [[evId, jenis], [evId, 'umum'], ['_', jenis], ['_', 'umum']];
  for (let i = 0; i < cari.length; i++) { const o = t[cari[i][0]] && t[cari[i][0]][cari[i][1]]; if (o && o.file) return o; }
  return null;
}
function tataBersih_(t) {
  const o = {};
  Object.keys(t || {}).slice(0, 20).forEach(function (k) {
    if (!/^[a-z]{2,12}$/.test(k)) return; const f = t[k] || {}, n = function (v, a, b, def) { v = Number(v); return isNaN(v) ? def : Math.max(a, Math.min(b, v)); };
    o[k] = { x: n(f.x, 0, 1, 0.5), y: n(f.y, 0, 1, 0.5), s: n(f.s, 0.005, 0.5, 0.04), c: /^#[0-9a-fA-F]{6}$/.test(f.c || '') ? f.c : '#1A1A1A',
      a: ['left', 'center', 'right'].indexOf(f.a) >= 0 ? f.a : 'center', b: f.b ? 1 : 0, on: f.on === 0 || f.on === false ? 0 : 1, f: f.f === 'serif' || f.f === 'judul' ? f.f : 'teks',
      w: n(f.w, 0.05, 1, 0.8), t: clean_(f.t, 160) };
  });
  return o;
}
function apiTplSimpan_(ctx, d) {
  const ev = String(d.eventId || '') || '_', jenis = TPL_JENIS.indexOf(d.jenis) >= 0 ? d.jenis : 'umum';
  if (ev !== '_' && !byId_(readSheet_('Event'))[ev]) return fail_('Event tidak ditemukan.');
  const all = jsonSet_('sert_tpl', {}), lama = (all[ev] || {})[jenis] || {};
  let file = lama.file || '', w = Number(d.w || lama.w || 0), h = Number(d.h || lama.h || 0);
  if (d.file && d.file.b64) {
    if (['image/jpeg', 'image/png'].indexOf(d.file.mime) < 0) return fail_('Template harus berupa gambar JPG atau PNG.');
    if (!(w >= 1000 && h >= 700)) return fail_('Resolusi template terlalu kecil. Minimal 1000 × 700 piksel (disarankan 3508 × 2480).');
    file = simpanBerkas_('sertifikat', 'template_' + (ev === '_' ? 'semua' : ev) + '_' + jenis + '.' + (d.file.mime === 'image/png' ? 'png' : 'jpg'), d.file.mime, d.file.b64).getId();
    if (lama.file && lama.file !== file) { try { DriveApp.getFileById(lama.file).setTrashed(true); } catch (e) {} }
  }
  if (!file) return fail_('Unggah gambar template terlebih dahulu.');
  all[ev] = all[ev] || {};
  all[ev][jenis] = { file: file, w: w, h: h, tata: tataBersih_(d.tata), diperbarui: nowStr_() };
  setSetting_('sert_tpl', JSON.stringify(all));
  catat_(ctx, 'TemplateSertifikat:' + ev + ':' + jenis, d.file ? 'unggah template baru' : 'ubah tata letak');
  return ok_({ tpl: all }, 'Template sertifikat disimpan.');
}
function apiTplHapus_(ctx, d) {
  const ev = String(d.eventId || '') || '_', jenis = String(d.jenis || ''), all = jsonSet_('sert_tpl', {}), o = (all[ev] || {})[jenis];
  if (!o) return fail_('Template tidak ditemukan.');
  try { DriveApp.getFileById(o.file).setTrashed(true); } catch (e) {}
  delete all[ev][jenis]; if (!Object.keys(all[ev]).length) delete all[ev];
  setSetting_('sert_tpl', JSON.stringify(all));
  catat_(ctx, 'TemplateSertifikat:' + ev + ':' + jenis, 'hapus');
  return ok_({ tpl: all }, 'Template dihapus. Sertifikat kembali memakai desain bawaan.');
}
/** Tambahan data sertifikat untuk dibuat di browser: template & logo yang berlaku. */
function sertExtra_(evId, jenis) {
  const c = logoCfg_(), ev = c.ev[evId] || {}, l = ev.sertifikat || c.pakai.sertifikat;
  return { tpl: sertTpl_(evId, jenis), logos: Array.isArray(l) ? l : null };
}

// ── Gambar (logo & template) untuk canvas: data URL, tanpa masalah CORS ──
function asetBoleh_() {
  const ok = {}, sm = settingsMap_(); if (ID_OK.test(sm.logo_url || '')) ok[sm.logo_url] = 1;
  logoCfg_().lib.forEach(function (l) { ok[l.id] = 1; });
  const t = jsonSet_('sert_tpl', {}); Object.keys(t).forEach(function (e) { Object.keys(t[e] || {}).forEach(function (j) { if (t[e][j] && t[e][j].file) ok[t[e][j].file] = 1; }); });
  return ok;
}
function asetData_(id) {
  const key = 'aset2_' + id; let s = zGet_(key); if (s) return s;
  const b = DriveApp.getFileById(id).getBlob(), by = b.getBytes();
  if (by.length > 4 * 1024 * 1024) throw new Error('Berkas gambar terlalu besar (maks 4 MB).');
  s = 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(by);
  zPut_(key, s, 21600);
  return s;
}
/** Publik (tanpa login): hanya berkas logo & template yang terdaftar. */
function asetGambar(ids) {
  try {
    _MEMO = {}; _TOUCH = {}; _RAW = {};
    if (!rateLimit_('aset', 600, 60)) return fail_('Terlalu banyak permintaan. Coba lagi sebentar.');
    const ok = asetBoleh_(), out = {};
    (Array.isArray(ids) ? ids : []).map(String).filter(function (i) { return ok[i]; }).slice(0, 8).forEach(function (i) {
      try { out[i] = asetData_(i); } catch (e) { console.warn('aset ' + i + ': ' + e.message); }
    });
    return ok_(out);
  } catch (e) { return fail_(pesanAman_(e)); }
}

// ════════════════════════════════════════════════════════
// 5. FOTO ID CARD — posisi/zoom per kartu ("x,y,z")
// ════════════════════════════════════════════════════════
function apiIdFotoPos_(ctx, d) {
  const c = readSheet_('IDCard').filter(function (x) { return x.ID === d.id; })[0]; if (!c) return fail_('Kartu tidak ditemukan.');
  let pos = '';
  if (d.pos) {
    const p = String(d.pos).split(',').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return fail_('Posisi tidak valid.');
    pos = [Math.max(0, Math.min(1, p[0])), Math.max(0, Math.min(1, p[1])), Math.max(1, Math.min(4, p[2]))].map(function (v) { return Math.round(v * 1000) / 1000; }).join(',');
  }
  c.FotoPos = pos; upsertRows_('IDCard', [c]);
  catat_(ctx, 'IDCard:' + c.ID, pos ? 'atur posisi foto ' + pos : 'posisi foto otomatis');
  return ok_({ rec: c }, pos ? 'Posisi foto disimpan.' : 'Posisi foto dikembalikan ke otomatis.');
}

// ════════════════════════════════════════════════════════
// 1. EKSPOR BIODATA (Excel dibuat di browser dengan SheetJS)
// ════════════════════════════════════════════════════════
function linkDrive_(id) { return id ? 'https://drive.google.com/file/d/' + id + '/view' : ''; }
function apiEksporBiodata_(ctx, d) {
  const evId = String(d.eventId || ''), sertaTolak = !!d.ditolak;
  prefetch_(['Event', 'Peserta', 'Akun', 'Pendaftaran', 'Pengajuan', 'Kategori', 'Cabor', 'Official', 'Tagihan']);
  const ev = byId_(readSheet_('Event')), e = evId ? ev[evId] : null;
  if (evId && !e) return fail_('Event tidak ditemukan.');
  const akun = byId_(readSheet_('Akun')), kat = byId_(readSheet_('Kategori')), cab = byId_(readSheet_('Cabor')), pgs = byId_(readSheet_('Pengajuan'));
  const dokKey = Object.keys(DOK_DEF).filter(function (k) { return k !== 'foto'; });
  const TIPE = { sekolah: 'Sekolah', dojo: 'Klub / dojo', mandiri: 'Mandiri / orang tua' };
  const dasar = ['ID atlet', 'Nama lengkap', 'NIK', 'NISN', 'Tempat lahir', 'Tanggal lahir', 'Usia', 'Jenis kelamin', 'Jenjang', 'Kelas', 'Nama sekolah', 'Wilayah', 'Klub / dojo', 'Tingkatan / sabuk', 'No. KTA federasi', 'Berat (kg)',
    'No. HP atlet', 'Nama orang tua / wali', 'No. HP orang tua / wali', 'Email', 'Kontingen (akun)', 'Jenis akun', 'Email akun', 'No. WA akun'];
  const ujung = ['Tanggal input', 'Foto (tautan)'].concat(dokKey.map(function (k) { return DOK_DEF[k] + ' (tautan)'; }));
  const baris = function (p, acuan) {
    const a = akun[p.AkunID] || {}, dok = (function () { try { return JSON.parse(p.Dok || '{}'); } catch (x) { return {}; } })();
    return { awal: [p.ID, p.Nama, p.NIK, p.NISN, p.TempatLahir, p.TglLahir, p.TglLahir ? umurPada_(p.TglLahir, acuan || todayStr_()) : '', p.JK === 'P' ? 'Putri' : p.JK === 'L' ? 'Putra' : '', p.Tingkat, p.Kelas, p.SekolahNama, p.Wilayah, p.DojoNama, p.Sabuk, p.NoKTA || p.NIKKenshi, p.Berat,
      p.Telp, p.NamaOrtu, p.TelpOrtu, p.Email, a.Nama || '', TIPE[a.Tipe] || a.Tipe || '', a.Email || '', a.Telp || ''],
      akhir: [p.Dibuat, linkDrive_(p.Foto)].concat(dokKey.map(function (k) { return linkDrive_(dok[k]); })) };
  };
  const pes = byId_(readSheet_('Peserta'));
  let kolom, rows = [], official = [], kontingen = [];
  if (e) {
    kolom = ['No'].concat(dasar, ['Cabang olahraga', 'Nomor pertandingan', 'Kode nomor', 'Status pendaftaran', 'Status berkas', 'Status bayar', 'No. pengajuan', 'Waktu daftar', 'Catatan verifikator'], ujung);
    const regs = readSheet_('Pendaftaran').filter(function (r) { return r.EventID === evId && (sertaTolak || r.Status !== 'ditolak'); });
    const perAkun = {};
    regs.forEach(function (r) {
      const p = pes[r.PesertaID]; if (!p) return; const b = baris(p, e.TglMulai), g = pgs[r.PengajuanID] || {};
      const ks = String(r.KategoriIDs || '').split(',').filter(Boolean).map(function (k) { return kat[k]; }).filter(Boolean);
      const cb = {}; ks.forEach(function (k) { const c = cab[k.CaborID]; if (c) cb[c.Nama] = 1; });
      rows.push([rows.length + 1].concat(b.awal, [Object.keys(cb).join(', '), ks.map(function (k) { return namaNomor_(k) + (k.Grup ? ' (' + k.Grup + ')' : ''); }).join('; '), ks.map(function (k) { return k.Kode; }).join('; '),
        r.Status, g.StatusBerkas || '', g.StatusBayar || '', r.PengajuanID, r.Waktu, g.Catatan || r.Catatan || ''], b.akhir));
      const ka = perAkun[r.AkunID] = perAkun[r.AkunID] || { atlet: 0, nomor: 0, sah: 0 }; ka.atlet++; ka.nomor += ks.length; if (r.Status === 'disetujui') ka.sah++;
    });
    const offAll = byId_(readSheet_('Official')), tg = readSheet_('Tagihan').filter(function (t) { return t.EventID === evId && t.Status !== 'Batal'; });
    readSheet_('Pengajuan').filter(function (g) { return g.EventID === evId && (sertaTolak || g.Status !== 'ditolak'); }).forEach(function (g) {
      const a = akun[g.AkunID] || {};
      String(g.OfficialIDs || '').split(',').filter(Boolean).forEach(function (oid) { const o = offAll[oid]; if (o) official.push([official.length + 1, o.Nama, o.Jabatan, o.WA, a.Nama || '', TIPE[a.Tipe] || '', a.Wilayah || '', g.ID, g.Status, linkDrive_(o.Foto)]); });
      const ka = perAkun[g.AkunID] || { atlet: 0, nomor: 0, sah: 0 }, t = tg.filter(function (x) { return x.PengajuanID === g.ID; });
      kontingen.push([kontingen.length + 1, a.Nama || g.AkunID, TIPE[a.Tipe] || '', a.Wilayah || '', a.Email || '', a.Telp || '', g.ID, ka.atlet, ka.sah, ka.nomor, String(g.OfficialIDs || '').split(',').filter(Boolean).length,
        g.StatusBerkas || '', g.StatusBayar || '', t.reduce(function (z, x) { return z + Number(x.Jumlah || 0); }, 0), t.map(function (x) { return x.Status; }).join(', ')]);
    });
  } else {
    kolom = ['No'].concat(dasar, ['Kejuaraan diikuti', 'Jumlah kejuaraan'], ujung);
    const ikut = {};
    readSheet_('Pendaftaran').forEach(function (r) { if (r.Status === 'ditolak' && !sertaTolak) return; const n = (ev[r.EventID] || {}).Nama; if (n) (ikut[r.PesertaID] = ikut[r.PesertaID] || {})[n] = 1; });
    readSheet_('Peserta').slice().sort(function (a, b) { return String(a.Nama).localeCompare(String(b.Nama)); }).forEach(function (p) {
      const b = baris(p, ''), k = Object.keys(ikut[p.ID] || {});
      rows.push([rows.length + 1].concat(b.awal, [k.join('; '), k.length], b.akhir));
    });
  }
  catat_(ctx, 'Ekspor:' + (evId || 'semua'), rows.length + ' atlet');
  return ok_({ judul: e ? e.Nama : 'Semua atlet', kode: e ? (e.Kode || e.ID) : 'SEMUA', kolom: kolom, atlet: rows,
    kolomOfficial: ['No', 'Nama', 'Jabatan', 'No. WA', 'Kontingen', 'Jenis akun', 'Wilayah', 'No. pengajuan', 'Status pengajuan', 'Foto (tautan)'], official: official,
    kolomKontingen: ['No', 'Kontingen', 'Jenis akun', 'Wilayah', 'Email', 'No. WA', 'No. pengajuan', 'Atlet didaftarkan', 'Atlet sah', 'Jumlah entri nomor', 'Official', 'Status berkas', 'Status bayar', 'Total tagihan (Rp)', 'Status tagihan'], kontingen: kontingen,
    dibuat: nowStr_() });
}

// ════════════════════════════════════════════════════════
// 6. SUSUNAN ACARA / BUKU ACARA — ganti semua baris satu event sekaligus
// ════════════════════════════════════════════════════════
function apiAcaraGanti_(ctx, d) {
  const evId = String(d.eventId || ''); if (!byId_(readSheet_('Event'))[evId]) return fail_('Event tidak ditemukan.');
  const kat = byId_(readSheet_('Kategori')), jam = /^([01]\d|2[0-3]):[0-5]\d$/;
  const baru = [], err = [];
  (Array.isArray(d.rows) ? d.rows : []).slice(0, 600).forEach(function (r, i) {
    const o = sanitRec_('Acara', r || {});
    o.ID = /^ACR-[\w-]{4,40}$/.test(o.ID) ? o.ID : uid_('ACR'); o.EventID = evId; o.Urut = String(i + 1);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.Tanggal)) err.push('Baris ' + (i + 1) + ': tanggal belum diisi.');
    if (o.Mulai && !jam.test(o.Mulai)) err.push('Baris ' + (i + 1) + ': jam mulai harus HH:MM.');
    if (o.Selesai && !jam.test(o.Selesai)) err.push('Baris ' + (i + 1) + ': jam selesai harus HH:MM.');
    if (!o.Kegiatan) err.push('Baris ' + (i + 1) + ': nama kegiatan kosong.');
    if (o.KategoriID && !kat[o.KategoriID]) o.KategoriID = '';
    o.Jenis = ['upacara', 'pertandingan', 'teknis', 'istirahat', 'lainnya'].indexOf(o.Jenis) >= 0 ? o.Jenis : 'lainnya';
    o.Publik = o.Publik === 'FALSE' ? 'FALSE' : 'TRUE';
    baru.push(o);
  });
  if (err.length) return fail_(err.slice(0, 5).join(' '));
  const lain = readSheet_('Acara').filter(function (x) { return x.EventID !== evId; });
  rewrite_('Acara', lain.concat(baru).map(function (o) { return SKEMA.Acara.map(function (h) { return o[h] === undefined ? '' : o[h]; }); }));
  catat_(ctx, 'Acara:' + evId, baru.length + ' baris susunan acara');
  return ok_({ rows: baru }, 'Susunan acara disimpan (' + baru.length + ' kegiatan).');
}

// ════════════════════════════════════════════════════════
// 7. LYNK.ID — webhook pembayaran
// Alamat webhook: <URL /exec>?lynk=<LYNK_TOKEN>. Apps Script tidak bisa membaca header HTTP,
// jadi keaslian dijaga token rahasia di alamat (Script Properties) + pencocokan nominal & tagihan.
// ════════════════════════════════════════════════════════
function lynkToken_(baru) {
  let t = prop_('LYNK_TOKEN');
  if (!t || baru) { t = acak_(40, 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'); setProp_('LYNK_TOKEN', t); }
  return t;
}
function lynkUrl_() { let u = ''; try { u = ScriptApp.getService().getUrl() || ''; } catch (e) {} return u ? u + '?lynk=' + lynkToken_() : ''; }
/** Ratakan objek bertingkat → { 'a.b.c': nilai } dan cari nilai pertama dari daftar nama kunci (tanpa peka huruf). */
function ratakan_(o, awal, out, d) {
  out = out || {}; d = d || 0; if (d > 6 || o === null || o === undefined) return out;
  if (typeof o !== 'object') { out[awal || '_'] = o; return out; }
  Object.keys(o).slice(0, 200).forEach(function (k) { ratakan_(o[k], awal ? awal + '.' + k : k, out, d + 1); });
  return out;
}
function ambil_(flat, nama, utama) {
  const ks = Object.keys(flat).sort(function (a, b) { return utama ? (utama.test(b) - utama.test(a)) : 0; });
  for (let i = 0; i < nama.length; i++) {
    const n = nama[i].toLowerCase();
    const k = ks.filter(function (x) { const ujung = x.split('.').pop().toLowerCase(); return ujung === n; })[0];
    if (k !== undefined && flat[k] !== '' && flat[k] !== null) return flat[k];
  }
  return '';
}
function angka_(v) { if (typeof v === 'number') return v; const s = String(v || '').replace(/[^\d,.-]/g, ''); const t = s.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'); const n = Number(t); return isNaN(n) ? 0 : n; }
function lynkUrai_(raw) {
  let o = {}; try { o = JSON.parse(raw); } catch (e) { raw.split('&').forEach(function (kv) { const p = kv.split('='); if (p[0]) o[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); }); }
  const f = ratakan_(o);
  const ev = String(ambil_(f, ['event', 'event_type', 'type']) || ''), st = String(ambil_(f, ['message_action', 'status', 'payment_status', 'transaction_status']) || '');
  const items = Object.keys(f).filter(function (k) { return /(^|\.)items?\.\d+\.(title|name|product_name)$/i.test(k); }).map(function (k) { return String(f[k]); });
  return { ev: ev, st: st,
    ref: String(ambil_(f, ['refId', 'ref_id', 'reference', 'order_id', 'orderId', 'invoice', 'transaction_id', 'id']) || ''),
    msg: String(ambil_(f, ['message_id', 'messageId']) || ''),
    email: String(ambil_(f, ['email', 'customer_email', 'buyer_email'], /customer|buyer|pembeli/i) || '').trim().toLowerCase(),
    telp: String(ambil_(f, ['phone', 'phone_number', 'customer_phone', 'whatsapp', 'no_hp'], /customer|buyer|pembeli/i) || ''),
    nama: String(ambil_(f, ['name', 'customer_name', 'buyer_name', 'full_name'], /customer|buyer|pembeli/i) || ''),
    jumlah: angka_(ambil_(f, ['grandTotal', 'grand_total', 'total', 'amount', 'total_price', 'price'], /total/i)),
    produk: items.join(', ') || String(ambil_(f, ['product_name', 'title']) || '') };
}
function lynkSukses_(u) {
  const s = (u.ev + ' ' + u.st).toLowerCase();
  if (/fail|gagal|cancel|batal|expire|refund|pending|unpaid/.test(s)) return false;
  return /payment|paid|success|sukses|settle|complete|lunas|received/.test(s) || (!u.ev && !u.st);
}
/** Cari tagihan: (1) kode/ID tagihan atau pengajuan tertulis di payload; (2) email akun + nominal. */
function lynkCocok_(u, raw) {
  if (!(u.jumlah > 0)) return { tg: [], alasan: 'Nominal pembayaran tidak terbaca dari notifikasi Lynk.id.' };
  const aktif = readSheet_('Tagihan').filter(function (t) { return TG_AKTIF.indexOf(t.Status) >= 0; });
  const teks = String(raw || '').toUpperCase();
  let hit = aktif.filter(function (t) { return (t.KodeTagihan && teks.indexOf(String(t.KodeTagihan).toUpperCase()) >= 0) || teks.indexOf(String(t.ID).toUpperCase()) >= 0 || (t.PengajuanID && teks.indexOf(String(t.PengajuanID).toUpperCase()) >= 0); });
  if (hit.length) { const s = hit[0].SubjekID; hit = hit.filter(function (t) { return t.SubjekID === s; }); }
  if (!hit.length && u.email) {
    const a = readSheet_('Akun').filter(function (x) { return String(x.Email).toLowerCase() === u.email; })[0];
    if (a) {
      const milik = aktif.filter(function (t) { return t.SubjekID === a.ID; }).sort(function (x, y) { return String(x.JatuhTempo).localeCompare(String(y.JatuhTempo)); });
      const satu = milik.filter(function (t) { return Number(t.Jumlah) === u.jumlah; });
      if (satu.length) hit = [satu[0]];
      else if (milik.length && milik.reduce(function (z, t) { return z + Number(t.Jumlah || 0); }, 0) <= u.jumlah) hit = milik;
    }
  }
  if (!hit.length) return { tg: [], alasan: 'Tidak ada tagihan aktif yang cocok (kode tagihan / email akun + nominal).' };
  const tot = hit.reduce(function (z, t) { return z + Number(t.Jumlah || 0); }, 0);
  if (u.jumlah && u.jumlah < tot) return { tg: [], alasan: 'Nominal Rp ' + u.jumlah.toLocaleString('id-ID') + ' kurang dari total tagihan Rp ' + tot.toLocaleString('id-ID') + '.' };
  return { tg: hit, alasan: '' };
}
/** Catat pembayaran Lynk ke tagihan; mode 'otomatis' langsung lunas + kwitansi, 'verifikasi' masuk antrean bendahara. */
function lynkTerapkan_(row, tg, oleh) {
  if (tg.some(function (t) { return TG_AKTIF.indexOf(t.Status) < 0; })) return fail_('Ada tagihan yang sudah dibayar / menunggu verifikasi.');
  if (readSheet_('Pembayaran').some(function (p) { return p.Status === 'Menunggu' && tg.some(function (t) { return t.ID === p.TagihanID; }); })) return fail_('Masih ada bukti yang menunggu verifikasi untuk tagihan ini.');
  const total = tg.reduce(function (z, t) { return z + Number(t.Jumlah || 0); }, 0), jumlah = Number(row.Jumlah || 0) || total, lebih = Math.max(0, jumlah - total);
  tg.sort(function (a, b) { return String(a.JatuhTempo).localeCompare(String(b.JatuhTempo)); });
  const grup = uid_('PBY'), now = nowStr_(), akunId = tg[0].SubjekID;
  const rows = tg.map(function (t, i) {
    const last = i === tg.length - 1;
    return { ID: i ? uid_('PBY') : grup, TagihanID: t.ID, SubjekID: akunId, Jumlah: String(Number(t.Jumlah) + (last ? lebih : 0)), Metode: 'Lynk.id', NoReferensi: clean_(row.RefID, 60), BuktiID: '', Status: 'Menunggu', TanggalBayar: now, VerifiedBy: '', VerifiedAt: '',
      Catatan: 'Lynk.id ' + clean_(row.RefID, 40) + (last && lebih > 0 ? ' • kelebihan Rp ' + lebih.toLocaleString('id-ID') : ''), GrupBayar: grup, NoKwitansi: '' };
  });
  upsertRows_('Pembayaran', rows);
  tg.forEach(function (t) { t.Status = 'Menunggu Verifikasi'; }); upsertRows_('Tagihan', tg);
  const pgIds = {}; tg.forEach(function (t) { if (t.PengajuanID) pgIds[t.PengajuanID] = 1; });
  const pgs = readSheet_('Pengajuan').filter(function (g) { return pgIds[g.ID]; }); pgs.forEach(function (g) { g.StatusBayar = 'menunggu'; });
  if (pgs.length) upsertRows_('Pengajuan', pgs);
  row.TagihanIDs = tg.map(function (t) { return t.ID; }).join(','); row.GrupBayar = grup;
  if ((settingsMap_().lynk_mode || 'otomatis') === 'otomatis') {
    const r = apiBayarVerify_({ me: { email: oleh || 'Lynk.id' }, log: null }, { grup: grup, aksi: 'terima' });
    row.Status = r.success ? 'lunas' : 'menunggu'; row.Catatan = r.success ? 'Lunas otomatis • ' + r.data.noKwitansi : 'Gagal verifikasi otomatis: ' + r.message;
  } else { row.Status = 'menunggu'; row.Catatan = 'Masuk antrean verifikasi bendahara'; }
  return ok_({ grup: grup });
}
/** Inti pemrosesan satu notifikasi (dipakai webhook & tombol "Kirim uji"). */
function lynkProses_(raw, uji) {
  const u = lynkUrai_(raw), ada = u.ref ? readSheet_('Lynk').filter(function (x) { return x.RefID === u.ref && x.Status !== 'uji'; })[0] : null;
  if (ada && !uji) return { status: ada.Status, id: ada.ID, ulang: true };
  const row = { ID: uid_('LYN'), Waktu: nowStr_(), RefID: u.ref, Email: u.email, Telp: u.telp, Nama: clean_(u.nama, 100), Jumlah: String(u.jumlah || 0), Produk: clean_(u.produk, 200), Status: '', TagihanIDs: '', GrupBayar: '', Catatan: '', Raw: String(raw).slice(0, 8000) };
  if (uji) { const c = lynkCocok_(u, raw); row.Status = 'uji'; row.Catatan = c.tg.length ? 'UJI: akan cocok ke ' + c.tg.map(function (t) { return t.ID; }).join(', ') : 'UJI: ' + c.alasan; }
  else if (!lynkSukses_(u)) { row.Status = 'diabaikan'; row.Catatan = 'Bukan notifikasi pembayaran berhasil (' + (u.ev || '-') + ' / ' + (u.st || '-') + ').'; }
  else {
    const c = lynkCocok_(u, raw);
    if (!c.tg.length) { row.Status = 'tak_cocok'; row.Catatan = c.alasan; }
    else { const r = lynkTerapkan_(row, c.tg, 'Lynk.id'); if (!r.success) { row.Status = 'tak_cocok'; row.Catatan = r.message; } }
  }
  upsertRows_('Lynk', [row]);
  if (row.Status === 'tak_cocok') { const n = settingsMap_().email_notifikasi; if (n) enqueueMail_(n, 'Pembayaran Lynk.id perlu dicocokkan', emailHtml_('Pembayaran Lynk.id belum cocok', '<p>Pembayaran <b>Rp ' + Number(row.Jumlah).toLocaleString('id-ID') + '</b> dari <b>' + esc_(row.Nama || row.Email) + '</b> (ref ' + esc_(row.RefID) + ') belum cocok dengan tagihan.</p><p>Alasan: ' + esc_(row.Catatan) + '</p><p>Buka panel admin → Keuangan & Tagihan → Lynk.id untuk mencocokkan manual.</p>')); }
  return { status: row.Status, id: row.ID };
}
/** Dipanggil dari doPost bila URL berisi ?lynk=… */
function lynkWebhook_(e) {
  const t0 = Date.now(); _IN_WEB = true; _NQ = 0; _VER_BUMPED = false; _RAW = {}; _WT = {}; _MEMO = {}; _TOUCH = {};
  try {
    const tok = String((e.parameter || {}).lynk || ''), benar = prop_('LYNK_TOKEN');
    if (!benar || !samaAman_(tok, benar)) { Utilities.sleep(300); return kirimJson_(fail_('Token webhook tidak valid.'), t0, 'lynk'); }
    if (settingsMap_().lynk_aktif !== 'TRUE') return kirimJson_(ok_({ status: 'nonaktif' }, 'Integrasi Lynk.id sedang nonaktif.'), t0, 'lynk');
    const raw = String((e.postData && e.postData.contents) || '');
    if (!raw) return kirimJson_(ok_({ status: 'kosong' }, 'OK'), t0, 'lynk');
    const lock = kunciScript_(); lock.waitLock(25000);
    let h; try { h = lynkProses_(raw, false); if (h.status === 'lunas' || h.status === 'menunggu') bumpVer_(); } finally { lock.releaseLock(); }
    tulisTertunda_(); try { kirimAntrean_(3); } catch (x) {}
    return kirimJson_(ok_(h, 'Diterima.'), t0, 'lynk');
  } catch (err) { console.error('lynk: ' + err.message); return kirimJson_(fail_(pesanAman_(err)), t0, 'lynk'); }
  finally { _IN_WEB = false; }
}
function apiLynkList_(ctx) {
  const rows = readTail_('Lynk', 300).reverse().map(function (r) { const o = Object.assign({}, r); o.Raw = String(r.Raw || '').slice(0, 1500); return o; });
  const sm = settingsMap_(), o = { rows: rows, aktif: sm.lynk_aktif === 'TRUE', mode: sm.lynk_mode || 'otomatis', url: sm.lynk_url || '', info: sm.lynk_info || '' };
  if (ctx.me.role === 'super') { o.webhook = lynkUrl_(); o.adaToken = !!prop_('LYNK_TOKEN'); }
  return ok_(o);
}
function apiLynkAtur_(ctx, d) {
  const set = {};
  if (d.aktif !== undefined) set.lynk_aktif = d.aktif ? 'TRUE' : 'FALSE';
  if (d.mode !== undefined) set.lynk_mode = d.mode === 'verifikasi' ? 'verifikasi' : 'otomatis';
  if (d.url !== undefined) { const u = clean_(d.url, 300); if (u && !/^https:\/\/(www\.)?lynk\.id\//i.test(u)) return fail_('Alamat harus berupa tautan https://lynk.id/…'); set.lynk_url = u; }
  if (d.info !== undefined) set.lynk_info = cleanMulti_(d.info, 1000);
  const sm = settingsMap_(), rows = []; Object.keys(set).forEach(function (k) { sm[k] = set[k]; });
  Object.keys(sm).forEach(function (k) { rows.push([k, sm[k]]); }); rewrite_('Pengaturan', rows);
  if (d.tokenBaru) lynkToken_(true); else lynkToken_(false);
  catat_(ctx, 'Lynk.id', Object.keys(set).join(', ') + (d.tokenBaru ? ' • token webhook diganti' : ''));
  return apiLynkList_(ctx);
}
function apiLynkCocokManual_(ctx, d) {
  const row = readSheet_('Lynk').filter(function (x) { return x.ID === d.id; })[0]; if (!row) return fail_('Data Lynk.id tidak ditemukan.');
  if (d.abaikan) { row.Status = 'diabaikan'; row.Catatan = 'Diabaikan oleh ' + ctx.me.email; upsertRows_('Lynk', [row]); catat_(ctx, 'Lynk:' + row.ID, 'abaikan'); return ok_({ rec: row }, 'Ditandai diabaikan.'); }
  if (['tak_cocok', 'diabaikan'].indexOf(row.Status) < 0) return fail_('Pembayaran ini sudah diproses.');
  const ids = (d.tagihanIds || []).map(String), tg = readSheet_('Tagihan').filter(function (t) { return ids.indexOf(t.ID) >= 0; });
  if (!tg.length || tg.length !== ids.length) return fail_('Pilih tagihan yang dibayar.');
  if (tg.some(function (t) { return t.SubjekID !== tg[0].SubjekID; })) return fail_('Tagihan harus milik akun yang sama.');
  const r = lynkTerapkan_(row, tg, ctx.me.email); if (!r.success) return r;
  row.Catatan = (row.Catatan || '') + ' • dicocokkan manual oleh ' + ctx.me.email; upsertRows_('Lynk', [row]);
  catat_(ctx, 'Lynk:' + row.ID, 'cocok manual → ' + ids.join(','));
  return ok_({ rec: row }, row.Status === 'lunas' ? 'Pembayaran dicocokkan & tagihan lunas.' : 'Pembayaran dicocokkan, menunggu verifikasi bendahara.');
}
function apiLynkUji_(ctx, d) {
  const contoh = { event: 'payment.received', data: { message_action: 'SUCCESS', message_id: 'UJI-' + Date.now(), message_data: { refId: 'UJI-' + acak_(6), totals: { grandTotal: Number(d.jumlah || 0) }, customer: { name: 'Uji Coba', email: String(d.email || ''), phone: '081200000000' }, items: [{ title: 'Pendaftaran ' + (d.kode || '') }] } } };
  const h = lynkProses_(JSON.stringify(contoh), true);
  const row = readSheet_('Lynk').filter(function (x) { return x.ID === h.id; })[0];
  return ok_({ rec: row }, row ? row.Catatan : 'Uji selesai.');
}

// ════════════════════════════════════════════════════════
// 9. DASHBOARD PENYIMPANAN
// ════════════════════════════════════════════════════════
function ukuranDrive_() {
  const c = CacheService.getScriptCache(), hit = c.get('ukuran_drive'); if (hit) return JSON.parse(hit);
  const o = { folder: [], terpakai: 0, batas: 0, dipotong: false };
  try { o.terpakai = DriveApp.getStorageUsed(); o.batas = DriveApp.getStorageLimit(); } catch (e) {}
  const t0 = Date.now(), NAMA = { FOTO: 'Foto profil', DOKUMEN: 'Dokumen atlet', DOKUMENTASI: 'Dokumentasi', BUKTI: 'Bukti pembayaran', SERTIFIKAT: 'Sertifikat & template', UNDUHAN: 'Pusat unduhan', BACKUP: 'Cadangan' };
  Object.keys(NAMA).forEach(function (k) {
    const id = prop_('FOLDER_' + k); if (!id) return;
    let n = 0, b = 0;
    try { const it = DriveApp.getFolderById(id).getFiles(); while (it.hasNext()) { if (n >= 4000 || Date.now() - t0 > 20000) { o.dipotong = true; break; } b += it.next().getSize(); n++; } } catch (e) {}
    o.folder.push({ nama: NAMA[k], berkas: n, byte: b });
  });
  c.put('ukuran_drive', JSON.stringify(o), 1800);
  return o;
}
function apiPenyimpanan_(ctx, d) {
  if (d.segarkan) CacheService.getScriptCache().remove('ukuran_drive');
  const sm = settingsMap_(), o = { mode: dbMode_(), batasDbMb: Number(sm.sb_batas_mb || 500), batasStorageMb: 1024, supabase: null, sheets: null, drive: null };
  if (prop_('SUPABASE_URL') && prop_('SUPABASE_SERVICE_KEY')) {
    try { o.supabase = SUPA.rpc('gas_ukuran', {}); }
    catch (e) { o.supabase = { galat: /gas_ukuran|PGRST202|does not exist/i.test(e.message) ? 'Fungsi gas_ukuran belum ada. Jalankan ulang SETUP_SUPABASE.sql v5.2 di SQL Editor.' : pesanAman_(e) }; }
  }
  try {
    const ss = ss_(), lembar = ss.getSheets().map(function (sh) { return { nama: sh.getName(), baris: Math.max(0, sh.getLastRow() - 1), sel: sh.getMaxRows() * sh.getMaxColumns() }; });
    o.sheets = { lembar: lembar.sort(function (a, b) { return b.sel - a.sel; }), sel: lembar.reduce(function (z, x) { return z + x.sel; }, 0), batas: 10000000 };
  } catch (e) { o.sheets = { galat: pesanAman_(e) }; }
  try { o.drive = ukuranDrive_(); } catch (e) { o.drive = { galat: pesanAman_(e) }; }
  return ok_(o);
}

// ════════════════════════════════════════════════════════
// v5.2.1 — PENGAJUAN PENAMBAHAN / PERUBAHAN BIODATA (akun sekolah, dojo, mandiri)
// Atlet yang sudah disahkan terkunci; perubahan diajukan → diperiksa Super Admin / Verifikator.
// ════════════════════════════════════════════════════════
const UBAH_KOLOM = ['Nama', 'NIK', 'NISN', 'TempatLahir', 'TglLahir', 'JK', 'Tingkat', 'Kelas', 'SekolahNama', 'Wilayah', 'DojoNama', 'Sabuk', 'NIKKenshi', 'Berat', 'Telp', 'NamaOrtu', 'TelpOrtu', 'Email', 'Foto'];
function atletTerkunci_(pid) { return readSheet_('Pendaftaran').some(function (r) { return r.PesertaID === pid && r.Status === 'disetujui'; }); }
function jsonAman_(s, def) { try { const v = JSON.parse(s || ''); return v && typeof v === 'object' ? v : def; } catch (e) { return def; } }
/** Semua fileId baru di pengajuan (agar Verifikator bisa membuka berkasnya). */
function ubahBerkas_() {
  const o = [];
  readSheet_('UbahData').forEach(function (u) { const d = jsonAman_(u.Data, {}).diff || {}; Object.keys(d).forEach(function (k) { if ((k === 'Foto' || /^Dok\./.test(k)) && d[k][1]) o.push(d[k][1]); }); });
  return o;
}
function akUbahAjukan_(akun, d) {
  const semua = readSheet_('Peserta'), lama = semua.filter(function (p) { return p.ID === d.pesertaId && p.AkunID === akun.ID; })[0];
  if (!lama) return fail_('Data atlet tidak ditemukan.');
  if (!atletTerkunci_(lama.ID) && !akunTerbatas_()) return fail_('Atlet ini belum disahkan — ubah langsung lewat tombol "Ubah / berkas".');
  if (readSheet_('UbahData').some(function (u) { return u.PesertaID === lama.ID && u.Status === 'menunggu'; })) return fail_('Masih ada pengajuan perubahan untuk atlet ini yang menunggu pemeriksaan panitia.');
  const alasan = cleanMulti_(d.alasan, 500); if (alasan.length < 5) return fail_('Tuliskan alasan / keterangan perubahan.');
  if (!rateLimit_('ubah_' + akun.ID, 20, 3600)) return fail_('Terlalu banyak pengajuan. Coba lagi nanti.');
  const masuk = Object.assign({}, d.data || {}, { ID: lama.ID });
  const r = akAtletSave_(akun, masuk, { hanyaBangun: true }); if (!r.success) return r;
  const baru = r.data.rec, diff = {};
  UBAH_KOLOM.forEach(function (k) { const a = String(lama[k] || ''), b = String(baru[k] || ''); if (a !== b) diff[k] = [a, b]; });
  const dl = jsonAman_(lama.Dok, {}), db = jsonAman_(baru.Dok, {});
  Object.keys(DOK_DEF).forEach(function (k) { if (k === 'foto') return; const a = dl[k] || '', b = db[k] || ''; if (a !== b && b) diff['Dok.' + k] = [a, b]; });
  const kunci = Object.keys(diff); if (!kunci.length) return fail_('Tidak ada data yang berubah.');
  const kosong = kunci.filter(function (k) { return !diff[k][0]; }).length;
  const jenis = kosong === kunci.length ? 'tambah' : kosong ? 'campuran' : 'ubah';
  const row = { ID: uid_('UBH'), AkunID: akun.ID, PesertaID: lama.ID, Jenis: jenis, Data: JSON.stringify({ diff: diff }), Alasan: alasan, Status: 'menunggu', Waktu: nowStr_(), DiperiksaOleh: '', DiperiksaPada: '', Catatan: '' };
  upsertRows_('UbahData', [row]);
  const n = settingsMap_().email_notifikasi;
  if (n) enqueueMail_(n, 'Pengajuan ' + (jenis === 'tambah' ? 'penambahan' : 'perubahan') + ' biodata — ' + lama.Nama, emailHtml_('Pengajuan biodata baru', '<p><b>' + esc_(akun.Nama) + '</b> mengajukan ' + (jenis === 'tambah' ? 'penambahan' : 'perubahan') + ' biodata atlet <b>' + esc_(lama.Nama) + '</b> (' + kunci.length + ' isian).</p><p>Alasan: ' + esc_(alasan) + '</p><p>Periksa di panel admin → <b>Perubahan Biodata</b>.</p>'));
  bumpVer_();
  return ok_({ rec: row }, 'Pengajuan terkirim (' + kunci.length + ' isian). Panitia akan memeriksa; data berubah setelah disetujui.');
}
function akUbahBatal_(akun, d) {
  const u = readSheet_('UbahData').filter(function (x) { return x.ID === d.id && x.AkunID === akun.ID; })[0];
  if (!u) return fail_('Pengajuan tidak ditemukan.'); if (u.Status !== 'menunggu') return fail_('Pengajuan sudah diperiksa.');
  u.Status = 'batal'; u.DiperiksaPada = nowStr_(); upsertRows_('UbahData', [u]); bumpVer_();
  return ok_({ rec: u }, 'Pengajuan dibatalkan.');
}
function apiUbahStatus_(ctx, d) {
  const u = readSheet_('UbahData').filter(function (x) { return x.ID === d.id; })[0];
  if (!u) return fail_('Pengajuan tidak ditemukan.'); if (u.Status !== 'menunggu') return fail_('Pengajuan sudah diperiksa (' + u.Status + ').');
  const cat = clean_(d.catatan, 300), akun = byId_(readSheet_('Akun'))[u.AkunID] || {}, semua = readSheet_('Peserta'), p = semua.filter(function (x) { return x.ID === u.PesertaID; })[0];
  if (!p) return fail_('Data atlet sudah tidak ada.');
  if (d.aksi === 'tolak') {
    if (!cat) return fail_('Tuliskan alasan penolakan.');
    u.Status = 'ditolak';
  } else {
    const diff = jsonAman_(u.Data, {}).diff || {}, dok = jsonAman_(p.Dok, {});
    Object.keys(diff).forEach(function (k) { const v = diff[k][1]; if (/^Dok\./.test(k)) dok[k.slice(4)] = v; else if (UBAH_KOLOM.indexOf(k) >= 0) p[k] = v; });
    p.Dok = JSON.stringify(dok); if (diff.NIKKenshi) p.NoKTA = p.NIKKenshi;
    const bentrok = semua.filter(function (x) { return x.ID !== p.ID && ((diff.NIK && x.NIK === p.NIK) || (diff.NISN && x.NISN === p.NISN)); })[0];
    if (bentrok) return fail_('Tidak bisa disetujui: NIK/NISN baru sudah dipakai atlet lain (' + bentrok.Nama + ').');
    if (diff.SekolahNama || diff.Wilayah) p.SekolahID = cariAtauBuat_('Sekolah', 'SKL', p.SekolahNama, p.Wilayah);
    if (diff.DojoNama) p.DojoID = p.DojoNama ? cariAtauBuat_('Dojo', 'DJO', p.DojoNama, '') : '';
    upsertRows_('Peserta', [p]);
    const evs = {}; readSheet_('Pendaftaran').forEach(function (r) { if (r.PesertaID === p.ID && r.Status === 'disetujui') evs[r.EventID] = 1; });
    Object.keys(evs).forEach(function (e) { try { syncIdCards_(e, ctx.me.email); } catch (x) { console.warn('ID card: ' + x.message); } });
    u.Status = 'disetujui';
  }
  u.DiperiksaOleh = ctx.me.email; u.DiperiksaPada = nowStr_(); u.Catatan = cat;
  upsertRows_('UbahData', [u]);
  if (akun.Email) enqueueMail_(akun.Email, 'Pengajuan biodata ' + (u.Status === 'disetujui' ? 'disetujui' : 'ditolak') + ' — ' + p.Nama, emailHtml_(u.Status === 'disetujui' ? 'Perubahan biodata disetujui' : 'Pengajuan biodata ditolak',
    '<p>Halo <b>' + esc_(akun.Nama) + '</b>, pengajuan ' + (u.Jenis === 'tambah' ? 'penambahan' : 'perubahan') + ' biodata atlet <b>' + esc_(p.Nama) + '</b> ' + (u.Status === 'disetujui' ? '<b style="color:#166534">disetujui</b> dan data sudah diperbarui.' : '<b style="color:#991B1B">ditolak</b>.') + '</p>' + (cat ? '<p>Catatan panitia: ' + esc_(cat) + '</p>' : '')));
  try { kirimAntrean_(2); } catch (e) {}
  catat_(ctx, 'UbahData:' + u.ID, u.Status + ' • ' + p.Nama + (cat ? ' • ' + cat : ''));
  return ok_({ rec: u, peserta: p }, u.Status === 'disetujui' ? 'Disetujui — biodata ' + p.Nama + ' diperbarui.' : 'Pengajuan ditolak.');
}

// ════════════════════════════════════════════════════════
// 8. ATURAN TIM (v5.2.3) — berpasangan / beregu / permainan
// Semua anggota tim wajib dari 1 sekolah yang sama dan 1 kelompok umur yang sama,
// kecuali nomor bertanda MixKelompok = TRUE (boleh campur kelompok umur).
// Berlaku untuk akun sekolah, klub/dojo, maupun mandiri.
// ════════════════════════════════════════════════════════
const KELOMPOK_KELAS_DEFAULT = '1-2,3-4,5-6,7-9,10-12';

/** Daftar rentang kelas sekolah yang dianggap 1 kelompok umur. Pengaturan: kelompok_kelas, mis. "1-2,3-4,5-6,7-9,10-12". */
function kelompokKelasList_() {
  const out = [];
  String(settingsMap_().kelompok_kelas || KELOMPOK_KELAS_DEFAULT).split(',').forEach(function (x) {
    const m = /^\s*(\d{1,2})\s*(?:-|–)\s*(\d{1,2})\s*$/.exec(x) || /^\s*(\d{1,2})\s*$/.exec(x);
    if (m) { const a = Number(m[1]), b = Number(m[2] || m[1]); out.push({ a: Math.min(a, b), b: Math.max(a, b), t: a === b ? 'Kelas ' + a : 'Kelas ' + Math.min(a, b) + '–' + Math.max(a, b) }); }
  });
  return out;
}
/** Label kelompok umur dari kelas sekolah ('' bila kelas kosong / di luar daftar). */
function kelompokUmur_(kelas) {
  const n = Number(kelas || 0); if (!(n > 0)) return '';
  const g = kelompokKelasList_().filter(function (r) { return n >= r.a && n <= r.b; })[0];
  return g ? g.t : 'Kelas ' + n;
}
/** Kunci sekolah untuk membandingkan anggota tim (ID bila ada, kalau tidak nama yang dinormalkan). */
function kunciSekolah_(p) { return p.SekolahID ? 'id:' + p.SekolahID : 'nm:' + normNama_(p.SekolahNama); }
function namaSekolah_(p) { return clean_(p.SekolahNama, 120) || p.SekolahID || 'tanpa sekolah'; }
function nomorMix_(k) { return String(k.MixKelompok || '').toUpperCase() === 'TRUE'; }

/** Periksa satu tim (daftar peserta) terhadap nomor k. Mengembalikan daftar pesan galat. */
function cekAnggotaTim_(k, anggota, labelTim) {
  const errs = [], tag = '"' + k.Nama + '"' + (labelTim ? ' tim ' + labelTim : '');
  const sek = {}; anggota.forEach(function (p) { (sek[kunciSekolah_(p)] = sek[kunciSekolah_(p)] || { n: namaSekolah_(p), l: [] }).l.push(p.Nama); });
  const ks = Object.keys(sek);
  if (ks.some(function (x) { return x === 'nm:'; })) errs.push(tag + ': nama sekolah anggota belum diisi di data atlet.');
  else if (ks.length > 1) errs.push(tag + ': semua anggota harus dari 1 sekolah yang sama (ditemukan ' + ks.map(function (x) { return sek[x].n + ' — ' + sek[x].l.join(', '); }).join('; ') + ').');
  if (!nomorMix_(k)) {
    const kel = {}; anggota.forEach(function (p) { const g = kelompokUmur_(p.Kelas) || 'tanpa kelas'; (kel[g] = kel[g] || []).push(p.Nama); });
    const kg = Object.keys(kel);
    if (kg.length > 1) errs.push(tag + ': semua anggota harus dari kelompok umur yang sama (ditemukan ' + kg.map(function (g) { return g + ' — ' + kel[g].join(', '); }).join('; ') + '). Nomor ini bukan nomor mix kelompok.');
  }
  return errs;
}

/**
 * Akun mandiri hanya punya 1 atlet; anggota lain ditulis terstruktur: [{ nama, kelas }].
 * Sekolah anggota lain dinyatakan sama dengan sekolah atlet (pernyataan wajib, dicek panitia).
 * Mengembalikan { errs: [], label: 'Luar [sekolah]: Nama (Kelas 8); …' }.
 */
function cekAnggotaLuar_(k, p, luar, setuju) {
  const errs = [], tag = '"' + k.Nama + '"', sizes = ukuranTim_(k);
  if (!Array.isArray(luar)) return { errs: [tag + ': format anggota tim sudah berubah — muat ulang halaman (Ctrl+Shift+R) lalu isi anggota tim lagi.'], label: '' };
  const lain = luar.map(function (x) { return { nama: clean_(x && x.nama, 80), kelas: Number(x && x.kelas) || 0 }; }).filter(function (x) { return x.nama || x.kelas; });
  if (sizes.indexOf(lain.length + 1) < 0) errs.push(tag + ': tim harus berisi ' + teksUkuran_(sizes) + ' atlet (termasuk atlet ini); anggota lain yang diisi baru ' + lain.length + '.');
  lain.forEach(function (x, i) {
    if (x.nama.length < 3) errs.push(tag + ': nama anggota ke-' + (i + 2) + ' belum diisi.');
    if (!(x.kelas >= 1 && x.kelas <= 12)) errs.push(tag + ': kelas anggota "' + (x.nama || i + 2) + '" harus 1–12.');
    else {
      if (x.kelas < Number(k.KelasMin || 0) || x.kelas > Number(k.KelasMax || 99)) errs.push(tag + ': "' + x.nama + '" kelas ' + x.kelas + ' di luar kelompok nomor (kelas ' + (k.KelasMin || 1) + '–' + (k.KelasMax || 12) + ').');
      if (!nomorMix_(k) && kelompokUmur_(x.kelas) !== kelompokUmur_(p.Kelas)) errs.push(tag + ': "' + x.nama + '" (' + kelompokUmur_(x.kelas) + ') beda kelompok umur dengan ' + p.Nama + ' (' + (kelompokUmur_(p.Kelas) || 'tanpa kelas') + '). Nomor ini bukan nomor mix kelompok.');
    }
  });
  if (!setuju) errs.push(tag + ': centang pernyataan bahwa semua anggota tim berasal dari sekolah yang sama (' + namaSekolah_(p) + ').');
  return { errs: errs, label: 'Luar [' + namaSekolah_(p) + ']: ' + lain.map(function (x) { return x.nama + ' (Kls ' + x.kelas + ')'; }).join('; ') };
}

// ════════════════════════════════════════════════════════
// v5.3.3 — Super Admin: semua atlet & berkas per akun peserta
// Dibaca langsung dari seluruh data, jadi lengkap walau panel admin sedang dibatasi per event.
// ════════════════════════════════════════════════════════
/** ID berkas Drive milik satu atlet: pas foto + semua dokumen di kolom Dok. */
function berkasPeserta_(p) {
  const out = []; if (p.Foto) out.push(p.Foto);
  try { const d = JSON.parse(p.Dok || '{}') || {}; Object.keys(d).forEach(function (k) { if (d[k] && out.indexOf(d[k]) < 0) out.push(d[k]); }); } catch (e) {}
  return out;
}
/** Hitungan per akun untuk daftar Akun Peserta: atlet, official, pengajuan, pendaftaran nomor, dan berkas terunggah. */
function apiAkunRekap_(ctx, d) {
  const r = {}, g = function (id) { return r[id] || (r[id] = { atlet: 0, official: 0, pengajuan: 0, menunggu: 0, disetujui: 0, ditolak: 0, pendaftaran: 0, bayar: 0, _b: {} }); };
  readSheet_('Peserta').forEach(function (p) { if (!p.AkunID) return; const x = g(p.AkunID); x.atlet++; berkasPeserta_(p).forEach(function (i) { x._b[i] = 1; }); });
  readSheet_('Official').forEach(function (o) { if (!o.AkunID) return; const x = g(o.AkunID); x.official++; if (o.Foto) x._b[o.Foto] = 1; });
  readSheet_('Pengajuan').forEach(function (q) { if (!q.AkunID) return; const x = g(q.AkunID); x.pengajuan++; if (q.Status === 'menunggu' || q.Status === 'disetujui' || q.Status === 'ditolak') x[q.Status]++; });
  readSheet_('Pendaftaran').forEach(function (q) { if (q.AkunID) g(q.AkunID).pendaftaran++; });
  readSheet_('Pembayaran').forEach(function (b) { if (!b.SubjekID) return; const x = g(b.SubjekID); x.bayar++; if (b.BuktiID) x._b[b.BuktiID] = 1; });
  let sudah = 0;
  Object.keys(r).forEach(function (id) { const x = r[id]; x.berkas = Object.keys(x._b).length; delete x._b; if (x.pengajuan > 0 || x.pendaftaran > 0) sudah++; });
  return ok_({ rekap: r, sudahDaftar: sudah });
}
/** Semua atlet, official, pendaftaran, tagihan, pembayaran, dan ID berkas milik satu akun. Dicatat di Log (berisi data pribadi). */
function apiAkunBerkas_(ctx, d) {
  const a = readSheet_('Akun').filter(function (x) { return x.ID === String(d.id || ''); })[0]; if (!a) return fail_('Akun tidak ditemukan.');
  const atlet = readSheet_('Peserta').filter(function (p) { return p.AkunID === a.ID; }).map(function (p) {
    return { ID: p.ID, Nama: p.Nama, JK: p.JK, TglLahir: p.TglLahir, TempatLahir: p.TempatLahir, NIK: p.NIK, NISN: p.NISN, NIKKenshi: p.NIKKenshi, NoKTA: p.NoKTA, Telp: p.Telp, NamaOrtu: p.NamaOrtu, TelpOrtu: p.TelpOrtu,
      Tingkat: p.Tingkat, Kelas: p.Kelas, Sabuk: p.Sabuk, SekolahNama: p.SekolahNama, DojoNama: p.DojoNama, Wilayah: p.Wilayah, Foto: p.Foto, Dok: p.Dok || '{}' };
  });
  const official = readSheet_('Official').filter(function (o) { return o.AkunID === a.ID; }).map(function (o) { return { ID: o.ID, Nama: o.Nama, WA: o.WA, Jabatan: o.Jabatan, Foto: o.Foto }; });
  const pengajuan = readSheet_('Pengajuan').filter(function (q) { return q.AkunID === a.ID; }).map(function (q) {
    return { ID: q.ID, EventID: q.EventID, JumlahAtlet: q.JumlahAtlet, Nominal: q.Nominal, Status: q.Status, StatusBerkas: q.StatusBerkas, StatusBayar: q.StatusBayar, Waktu: q.Waktu, Catatan: q.Catatan, OfficialIDs: q.OfficialIDs, Bukti: q.Bukti };
  });
  const pendaftaran = readSheet_('Pendaftaran').filter(function (q) { return q.AkunID === a.ID; }).map(function (q) { return { ID: q.ID, EventID: q.EventID, PesertaID: q.PesertaID, KategoriIDs: q.KategoriIDs, Status: q.Status, PengajuanID: q.PengajuanID }; });
  const tagihan = readSheet_('Tagihan').filter(function (t) { return t.SubjekID === a.ID; }).map(function (t) { return { ID: t.ID, EventID: t.EventID, NamaTagihan: t.NamaTagihan, Jumlah: t.Jumlah, Status: t.Status, JatuhTempo: t.JatuhTempo, PengajuanID: t.PengajuanID }; });
  const pembayaran = readSheet_('Pembayaran').filter(function (b) { return b.SubjekID === a.ID; }).map(function (b) {
    return { ID: b.ID, TagihanID: b.TagihanID, Jumlah: b.Jumlah, Metode: b.Metode, NoReferensi: b.NoReferensi, Status: b.Status, TanggalBayar: b.TanggalBayar, BuktiID: b.BuktiID, GrupBayar: b.GrupBayar, NoKwitansi: b.NoKwitansi, Catatan: b.Catatan };
  });
  const evId = {}; pengajuan.concat(pendaftaran, tagihan).forEach(function (x) { if (x.EventID) evId[x.EventID] = 1; });
  const event = {}; readSheet_('Event').forEach(function (e) { if (evId[e.ID]) event[e.ID] = { Nama: e.Nama, Kode: e.Kode }; });
  catat_(ctx, 'Akun:' + a.ID, 'lihat atlet & berkas ' + a.Nama + ' (' + atlet.length + ' atlet, ' + official.length + ' official)');
  return ok_({ akun: akunAman_(a), atlet: atlet, official: official, pengajuan: pengajuan, pendaftaran: pendaftaran, tagihan: tagihan, pembayaran: pembayaran, event: event });
}

// ════════════════════════════════════════════════════════════════════
// v5.3.6 — IMPOR HASIL RESMI (SIMPERKEMI / GMS): daftar peraih medali per nomor
//   Pindai (tanpa menulis) → periksa kecocokan nomor & atlet → Terapkan (podium Hasil + hasil lengkap Skor)
// ════════════════════════════════════════════════════════════════════
function ih_norm_(s) {
  s = String(s || '').replace(/\([^)]*\)/g, ' ');
  try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
  return s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function ih_lev_(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = [], cur = [], i, j;
  for (j = 0; j <= n; j++) prev[j] = j;
  for (i = 1; i <= m; i++) {
    cur[0] = i;
    for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    const t = prev; prev = cur; cur = t;
  }
  return prev[n];
}
/** Kemiripan 0..1: sama persis = 1, kata sama urutan beda = .98, selain itu rasio Levenshtein. */
function ih_sim_(a, b) {
  if (!a || !b) return 0; if (a === b) return 1;
  const A = a.split(' '), B = b.split(' ');
  if (A.slice().sort().join(' ') === B.slice().sort().join(' ')) return 0.98;
  if (Math.abs(a.length - b.length) > 0.35 * Math.max(a.length, b.length)) return 0;
  return Math.max(0, 1 - ih_lev_(a, b) / Math.max(a.length, b.length));
}
/** Nama sekolah/kontingen → bentuk baku (singkatan dikembangkan) agar "SDN Cipinang 08" ≈ "SD Negeri Cipinang 08". */
function ih_sek_(s) {
  s = ih_norm_(s);
  const peta = { sdn: 'sd negeri', smpn: 'smp negeri', sman: 'sma negeri', smkn: 'smk negeri', sdit: 'sd islam terpadu', sdi: 'sd islam', sdk: 'sd katolik', sds: 'sd swasta', smpit: 'smp islam terpadu', smait: 'sma islam terpadu', mtsn: 'mts negeri', min: 'mi negeri', man: 'ma negeri', sdnegeri: 'sd negeri' };
  return s.split(' ').map(function (w) { return peta[w] || w; }).join(' ').replace(/\bnegeri\b/g, 'n').replace(/\s+/g, ' ').trim();
}
function ih_polos_(s) { return String(s || '').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+/g, ' ').trim(); }
function ih_sabuk_(s) { const m = /\((\d+)\s*kyu\)/i.exec(String(s || '')); return m ? 'Kyu ' + m[1] : (/minarai/i.test(s) ? 'Minarai' : ''); }
function ih_grupNorm_(g) { return String(g || '').replace(/[–—\-]+/g, '-').replace(/\s+/g, '').toLowerCase(); }

/** "Embu Tandoku Putra Kyu 8 - Kyu 6 (Kelas 1 - 2 SD)" → ciri nomor. */
function ih_parseNomor_(nm, jenisPdf) {
  nm = String(nm || '').replace(/\s+/g, ' ').trim();
  let dasar = nm, grup = '';
  const m = /\((kelas\s*(\d+)\s*[-–]\s*(\d+)\s*(SD|SMP|SMA)|SD|SMP|SMA)\)\s*$/i.exec(nm);
  if (m) {
    dasar = nm.slice(0, m.index).trim();
    grup = m[2] ? 'Kelas ' + m[2] + '–' + m[3] + ' ' + m[4].toUpperCase() : ({ SMP: 'Kelas 7–9 SMP', SMA: 'Kelas 10–12 SMA', SD: 'SD' })[m[1].toUpperCase()];
  }
  const jenis = /^randori/i.test(dasar) ? 'Randori' : /embu\s+tandoku\s+beregu/i.test(dasar) ? 'Embu Tandoku Beregu' : /embu\s+tandoku/i.test(dasar) ? 'Embu Tandoku' : /embu\s+berpasangan/i.test(dasar) ? 'Embu Berpasangan' : /embu\s+beregu/i.test(dasar) ? 'Embu Beregu' : clean_(jenisPdf, 40) || 'Embu';
  const gender = /\bputra\b/i.test(dasar) ? 'L' : /\bputri\b/i.test(dasar) ? 'P' : 'C';
  let hi = null, lo = null, k;
  if ((k = /kyu\s*(\d+)\s*[-–]\s*kyu\s*(\d+)/i.exec(dasar))) { hi = Math.max(+k[1], +k[2]); lo = Math.min(+k[1], +k[2]); }
  else if ((k = /kyu\s*(\d+)/i.exec(dasar))) { hi = lo = +k[1]; }
  const kg = (k = /kelas\s*(\d+)\s*kg/i.exec(dasar)) ? k[1] + ' kg' : '';
  const g = /(\d+)\s*[-–]\s*(\d+)/.exec(grup);
  return { dasar: dasar.replace(/\s+-\s+/g, ' – '), grup: grup, jenis: jenis, gender: gender, kyuHi: hi, kyuLo: lo, kg: kg, kelasMin: g ? g[1] : '', kelasMax: g ? g[2] : '', format: jenis === 'Randori' ? 'bracket' : 'skor' };
}
/** Cari nomor sistem yang persis sama (jenis, gender, kelompok, kyu / berat). */
function ih_cocokNomor_(pn, kats) {
  return kats.filter(function (k) {
    if (String(k.Jenis) !== pn.jenis || String(k.Gender || 'C') !== pn.gender) return false;
    if (pn.grup && ih_grupNorm_(k.Grup) !== ih_grupNorm_(pn.grup)) return false;
    if (pn.jenis === 'Randori') return pn.kg && String(k.Kelas || '').toLowerCase().replace(/\s+/g, '') === pn.kg.replace(/\s+/g, '');
    if (pn.kyuHi !== null) return Number(k.KyuMax) === pn.kyuHi && Number(k.KyuMin) === pn.kyuLo;
    return true;
  });
}
function ih_medali_(ket) { return /MEDALI\s+EMAS/i.test(ket) ? 1 : /MEDALI\s+PERAK/i.test(ket) ? 2 : /MEDALI\s+PERUNGGU/i.test(ket) ? 3 : 0; }
function ih_cari_(nama, kont, pool) {
  const n = ih_norm_(nama), sk = ih_sek_(kont), sc = [];
  if (!n) return { status: 'kosong', pilih: '', kandidat: [] };
  const tok = n.split(' ').filter(function (w) { return w.length >= 3; });
  pool.forEach(function (p) {
    if (p.n !== n && tok.length && !tok.some(function (w) { return p.n.indexOf(w) >= 0; })) return;
    const s = ih_sim_(n, p.n); if (s < 0.6) return;
    const k2 = sk && p.sek ? ih_sim_(sk, p.sek) : 0;
    sc.push({ p: p, s: s, sk: k2, skor: s * 0.85 + k2 * 0.15 });
  });
  sc.sort(function (a, b) { return b.skor - a.skor; });
  const kand = sc.slice(0, 5).map(function (x) { return { id: x.p.id, nama: x.p.nama, sekolah: x.p.sekolah, s: Math.round(x.s * 100) }; });
  const sama = sc.filter(function (x) { return x.s >= 0.98; });
  if (sama.length === 1) return { status: 'ok', pilih: sama[0].p.id, kandidat: kand };
  if (sama.length > 1) { const sa = sama.filter(function (x) { return x.sk >= 0.8; }); return sa.length === 1 ? { status: 'ok', pilih: sa[0].p.id, kandidat: kand } : { status: 'ganda', pilih: sama[0].p.id, kandidat: kand }; }
  const dekat = sc.filter(function (x) { return x.s >= 0.88; });
  if (dekat.length && (dekat.length === 1 || dekat[0].sk >= 0.6)) return { status: 'mirip', pilih: dekat[0].p.id, kandidat: kand };
  return { status: 'kosong', pilih: '', kandidat: kand };
}

/** Inti: bangun rencana impor dari baris hasil. Tidak menulis apa pun. */
function ih_rencana_(d) {
  const ev = byId_(readSheet_('Event'))[String(d.eventId || '')]; if (!ev) throw new Error('Event tidak ditemukan.');
  const rows = (d.rows || []).slice(0, 2000), pilih = d.pilih || {}, pN = pilih.nomor || {}, pA = pilih.atlet || {}, lengkap = !!(d.opsi && d.opsi.lengkap), buatBaru = lengkap || !!(d.opsi && d.opsi.buatBaru);   // lengkap (v5.4.1): setiap nama masuk hasil — atlet yang belum ada dibuat, nama kembar memakai usulan
  if (!rows.length) throw new Error('Tidak ada baris hasil. Pilih berkas CSV/JSON hasil terlebih dulu.');
  const kats = readSheet_('Kategori').filter(function (k) { return k.EventID === ev.ID; }), katById = byId_(kats);
  const pes = byId_(readSheet_('Peserta')), sekById = byId_(readSheet_('Sekolah')), dojoById = byId_(readSheet_('Dojo'));
  const dalam = {}; readSheet_('Pendaftaran').forEach(function (r) { if (r.EventID === ev.ID && r.Status !== 'ditolak') dalam[r.PesertaID] = 1; });
  const pool = Object.keys(dalam).filter(function (id) { return pes[id]; }).map(function (id) {
    const p = pes[id], sekolah = p.SekolahNama || (sekById[p.SekolahID] || {}).Nama || p.DojoNama || (dojoById[p.DojoID] || {}).Nama || '';
    return { id: id, nama: p.Nama, n: ih_norm_(p.Nama), sek: ih_sek_(sekolah), sekolah: sekolah };
  });
  let maxUrut = 0; kats.forEach(function (k) { maxUrut = Math.max(maxUrut, Number(k.Urut) || 0); });
  const per = {}, urut = [];
  rows.forEach(function (r) { const no = String(r.no); if (!per[no]) { per[no] = { no: no, nama: String(r.nomor || ''), jenis: String(r.jenis || ''), rows: [] }; urut.push(no); } per[no].rows.push(r); });
  const nomor = [], rk = { nomor: urut.length, entri: 0, ok: 0, mirip: 0, ganda: 0, kosong: 0, nomorBaru: 0, nomorCocok: 0 };
  urut.sort(function (a, b) { return Number(a) - Number(b); }).forEach(function (no, ni) {
    const g = per[no], pn = ih_parseNomor_(g.nama, g.jenis), cocok = ih_cocokNomor_(pn, kats), ov = String(pN[no] || '');
    let target = null, cara = 'baru';
    if (ov && ov !== '+' && katById[ov]) { target = katById[ov]; cara = 'pilih'; }
    else if (ov !== '+' && cocok.length === 1) { target = cocok[0]; cara = 'persis'; }
    const kode = 'H' + ('0' + no).slice(-2), idBaru = 'KAT-' + (ev.Kode || ev.ID) + '-' + kode;
    if (cara === 'baru' && katById[idBaru]) { target = katById[idBaru]; cara = 'persis'; }
    if (target) rk.nomorCocok++; else rk.nomorBaru++;
    const entri = g.rows.map(function (r, i) {
      const nama = String(r.nama || ''), anggotaNm = nama.split(/\s+\/\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
      const anggota = anggotaNm.map(function (an, j) {
        const key = no + '.' + i + '.' + j, ov2 = String(pA[key] || ''), c = ih_cari_(an, r.kontingen, pool); let status = c.status, id = c.pilih;
        if (ov2 === '-') { status = 'lewati'; id = ''; }
        else if (ov2 === '+') { status = 'baru'; id = ''; }
        else if (ov2 && pes[ov2]) { status = 'manual'; id = ov2; }
        else if (status === 'kosong' && buatBaru) status = 'baru';
        const usulan = status === 'ganda' ? c.pilih : '';
        if (status === 'ganda') id = lengkap ? c.pilih : '';   // nama kembar tak terbedakan: biasa → minta dipilih manual; mode lengkap → pakai usulan (diberi peringatan)
        if (status === 'ok') rk.ok++; else if (status === 'mirip') rk.mirip++; else if (status === 'ganda') rk.ganda++; else if (status === 'kosong') rk.kosong++;
        return { key: key, nama: an, polos: ih_polos_(an), sabuk: ih_sabuk_(an), status: status, id: id, usulan: usulan, kandidat: c.kandidat };
      });
      rk.entri++;
      const rank = Number(r.peringkat) || 0, medali = ih_medali_(r.keterangan);
      return { i: i, rank: rank, medali: medali, kontingen: String(r.kontingen || ''), nama: nama, babak1: String(r.babak1 || ''), final: String(r.final || ''), akhir: String(r.akhir || ''), ket: String(r.keterangan || ''), anggota: anggota };
    });
    nomor.push({ no: no, nama: g.nama, pn: pn, cara: cara, kategoriId: target ? target.ID : (ov === '+' || !cocok.length ? idBaru : ''), kategoriNama: target ? target.Nama : '', idBaru: idBaru, kode: kode, urut: maxUrut + ni + 1,
      opsi: kats.filter(function (k) { return k.Jenis === pn.jenis; }).map(function (k) { return { id: k.ID, nama: k.Nama }; }), entri: entri });
  });
  rk.lengkap = lengkap;
  return { ev: ev, kats: kats, katById: katById, pes: pes, nomor: nomor, ringkas: rk, lengkap: lengkap };
}
function apiHasilImporPindai_(ctx, d) {
  const r = ih_rencana_(d);
  return ok_({ ringkas: r.ringkas, nomor: r.nomor, event: { ID: r.ev.ID, Nama: r.ev.Nama } }, 'Pindai selesai. Belum ada yang ditulis.');
}
function apiHasilImporTerap_(ctx, d) {
  const r = ih_rencana_(d), ev = r.ev, now = nowStr_(), lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const sekolah = readSheet_('Sekolah'), sekIdx = sekolah.map(function (s) { return { id: s.ID, n: ih_sek_(s.Nama) }; }), pesBaru = [], sekBaru = [], katBaru = [], katUbah = [], skorBaru = [], hasilBaru = [], katTouched = {}, warn = [];
    const cabor = String(ev.CaborIDs || '').split(',')[0] || 'CBR-SKM', mem = {};
    const sekolahId = function (nm) {
      const n = ih_sek_(nm); if (!n) return '';
      if (mem[n]) return mem[n];
      let best = null; sekIdx.forEach(function (s) { const v = ih_sim_(n, s.n); if (v >= 0.9 && (!best || v > best.v)) best = { id: s.id, v: v }; });
      if (best) return (mem[n] = best.id);
      const row = { ID: uid_('SKL'), Nama: clean_(nm, 100), Kota: '', Jenjang: '' }; sekBaru.push(row); sekIdx.push({ id: row.ID, n: n }); return (mem[n] = row.ID);
    };
    const rekapMedali = { 1: 0, 2: 0, 3: 0 }, baruMem = {}, regBaru = {}, lengkap = !!r.lengkap;
    let nHasil = 0, nSkor = 0, nLewat = 0, nBaruAtlet = 0, nKatBaru = 0, nTM = 0, nLain = 0, nKembar = 0;
    r.nomor.forEach(function (nm) {
      let kat = nm.kategoriId && r.katById[nm.kategoriId];
      if (!kat) {
        const pn = nm.pn;
        kat = { ID: nm.idBaru, EventID: ev.ID, Kode: nm.kode, Nama: (pn.grup ? pn.grup + ' · ' : '') + pn.dasar, Jenis: pn.jenis, Gender: pn.gender, Kelas: pn.kg, Biaya: '0', Kuota: '0',
          Anggota: pn.jenis === 'Embu Berpasangan' ? '2' : pn.jenis === 'Embu Beregu' ? '4,6' : pn.jenis === 'Embu Tandoku Beregu' ? '3,4,5' : '1', Syarat: '', KelasMin: pn.kelasMin, KelasMax: pn.kelasMax,
          KyuMin: pn.kyuLo === null ? '' : String(pn.kyuLo), KyuMax: pn.kyuHi === null ? '' : String(pn.kyuHi), Urut: String(nm.urut), Grup: pn.grup, CaborID: cabor, Format: pn.format, Juri: '5', Buang: 'FALSE', Komponen: pn.format === 'skor' ? 'Babak 1,Final' : '' };
        katBaru.push(kat); r.katById[kat.ID] = kat; nKatBaru++;
      } else if (String(kat.Format || '') === 'skor' && !kat.Komponen) { kat.Komponen = 'Babak 1,Final'; kat.Buang = 'FALSE'; katUbah.push(kat); }
      katTouched[kat.ID] = 1;
      const skor = String(kat.Format || nm.pn.format) === 'skor';
      nm.entri.forEach(function (en) {
        const ids = [];
        en.anggota.forEach(function (a) {
          let id = a.id;
          if (a.status === 'baru') {
            const bk = ih_norm_(a.polos) + '|' + ih_sek_(en.kontingen);
            if (baruMem[bk]) { id = baruMem[bk]; (regBaru[id] = regBaru[id] || {})[kat.ID] = 1; }
            else {
            const sid = sekolahId(en.kontingen), p = { ID: uid_('PSR'), Nama: a.polos, JK: nm.pn.gender === 'L' || nm.pn.gender === 'P' ? nm.pn.gender : '', SekolahID: sid, Sabuk: a.sabuk, SekolahNama: clean_(en.kontingen, 100), Tingkat: /SMP/.test(nm.pn.grup) ? 'SMP' : /SMA/.test(nm.pn.grup) ? 'SMA' : 'SD', Dibuat: now, Bio: 'Dibuat otomatis dari impor hasil resmi (SIMPERKEMI).' };
            pesBaru.push(p); r.pes[p.ID] = p; id = p.ID; nBaruAtlet++; baruMem[bk] = id; (regBaru[id] = regBaru[id] || {})[kat.ID] = 1;
            }
          } else if (a.status === 'lewati' || a.status === 'kosong' || !id) id = '';
          if (id && a.status === 'ganda') { nKembar++; warn.push('Nomor ' + nm.no + ' • ' + a.polos + ' (' + en.kontingen + '): nama kembar di data atlet — dipilih otomatis, periksa di menu Cek Peserta.'); }
          if (id) ids.push(id); else warn.push('Nomor ' + nm.no + ' • ' + a.polos + ' (' + en.kontingen + '): atlet tidak dipasangkan.');
        });
        if (!ids.length) { nLewat++; return; }
        const tim = ids.length > 1 ? uid_('TIM') : '', label = ids.length > 1 ? en.anggota.map(function (a) { return a.polos; }).join(' / ') : '';
        // Hasil = daftar resmi per nama. Medali (emas/perak/perunggu) → podium & klasemen. Mode lengkap: juara 3 tanpa medali (bertanda) dan peringkat 4 dst. ikut dicatat.
        const pr = en.medali || (lengkap && en.rank >= 1 ? en.rank : 0);
        if (pr) {
          const cat = en.medali || pr > 3 ? 'SIMPERKEMI' : HASIL_TM;
          ids.forEach(function (pid) { hasilBaru.push([uid_('HSL'), ev.ID, kat.ID, pid, tim, String(pr), clean_(en.akhir, 20), cat]); });
          if (en.medali) { rekapMedali[en.medali]++; nHasil++; } else if (pr > 3) nLain++; else nTM++;
        }
        if (skor) {
          const akh = en.akhir, num = parseFloat(String(akh).split('/')[0].replace(',', '.'));
          const nilai = en.babak1 || (en.final && en.final !== akh) ? [en.babak1 || '', en.final || ''] : ['', en.final || akh];
          skorBaru.push([uid_('SKR'), ev.ID, kat.ID, ids[0], label, 'final', '', '', '', JSON.stringify(nilai), akh, isNaN(num) ? '' : String(num), 'OK', String(en.rank || ''), '', en.ket, now]);
          nSkor++;
        }
      });
    });
    if (sekBaru.length) appendRows_('Sekolah', sekBaru.map(function (x) { return toRow_('Sekolah', x); }));
    if (pesBaru.length) appendRows_('Peserta', pesBaru.map(function (x) { return toRow_('Peserta', x); }));
    const regRows = Object.keys(regBaru).map(function (pid) { return toRow_('Pendaftaran', { ID: uid_('REG'), EventID: ev.ID, PesertaID: pid, KategoriIDs: Object.keys(regBaru[pid]).join(','), Status: 'disetujui', Total: '0', Waktu: now, Catatan: 'Dibuat otomatis dari impor hasil resmi (SIMPERKEMI).' }); });
    if (regRows.length) appendRows_('Pendaftaran', regRows);
    if (katBaru.length) appendRows_('Kategori', katBaru.map(function (x) { return toRow_('Kategori', x); }));
    if (katUbah.length) upsertRows_('Kategori', katUbah);
    const sisaH = readSheet_('Hasil').filter(function (h) { return !katTouched[h.KategoriID]; }).map(function (h) { return toRow_('Hasil', h); });
    rewrite_('Hasil', sisaH.concat(hasilBaru));
    const katSkor = skorBaruSetKat_(skorBaru);
    if (skorBaru.length) rewrite_('Skor', readSheet_('Skor').filter(function (x) { return !katSkor[x.KategoriID]; }).map(function (x) { return toRow_('Skor', x); }).concat(skorBaru));
    rebuildMedali_(); bumpVer_();
    catat_(ctx, 'Hasil:impor', ev.Nama + ' • ' + r.nomor.length + ' nomor • ' + nHasil + ' medali' + (lengkap ? ' • ' + nTM + ' juara 3 tanpa medali • ' + nLain + ' peringkat 4+' : '') + ' • ' + nSkor + ' hasil lengkap');
    return ok_({ nomor: r.nomor.length, nomorBaru: nKatBaru, medali: rekapMedali, entriMedali: nHasil, tanpaMedali: nTM, peringkatLain: nLain, namaKembar: nKembar, lengkap: lengkap, hasilLengkap: nSkor, atletBaru: nBaruAtlet, dilewati: nLewat, peringatan: warn.slice(0, 40) }, 'Hasil resmi diimpor. Podium & klasemen medali sudah dihitung ulang.');
  } finally { lock.releaseLock(); }
}
function skorBaruSetKat_(rows) { const o = {}; rows.forEach(function (x) { o[x[2]] = 1; }); return o; }

// ════════════════════════════════════════════════════════
// KELOLA SERTIFIKAT (v5.3.7) — ubah isi · hapus satu · hapus terpilih · hapus semua
//   Sertifikat digital selalu dibaca langsung dari data atlet. Kolom NamaCetak / InstansiCetak hanya
//   dipakai bila admin perlu menulis ejaan yang berbeda khusus di sertifikat (kosong = ikut data atlet).
// ════════════════════════════════════════════════════════
const SERT_MAKS_HAPUS = 500;
/** Pilihan penyaring jenis: tiap jenis + kelompok 'atlet' (prestasi & partisipasi) dan 'petugas' (panitia, wasit, juri, medis). */
const SERT_JENIS_FILTER = ['prestasi', 'partisipasi', 'atlet', 'petugas'].concat(Object.keys(PETUGAS_JENIS));
function sertJenisCocok_(s, j) { if (!j || j === 'semua') return true; if (j === 'petugas') return sertPetugas_(s); if (j === 'atlet') return !sertPetugas_(s); return s.Jenis === j; }
/** Nomor urut dari nomor otomatis SRT-KODE-00001. Nomor manual (CERT-…, kustom) tidak ikut dihitung. */
function sertNoSeq_(no) { const m = /^SRT-.+-(\d{4,6})$/.exec(String(no || '')); return m ? Number(m[1]) : 0; }
/** Ingat nomor urut tertinggi per event supaya nomor otomatis (SRT-…) yang sudah dihapus tidak dipakai ulang. */
function sertSeqCatat_(rows) {
  const maks = {};
  rows.forEach(function (s) { const n = sertNoSeq_(s.NoSertifikat); if (n) maks[s.EventID] = Math.max(maks[s.EventID] || 0, n); });
  Object.keys(maks).forEach(function (ev) { const k = 'SRTSEQ_' + ev; if (maks[ev] > (Number(prop_(k, '0')) || 0)) setProp_(k, maks[ev]); });
}
/** Hapus baris sertifikat sekaligus (satu kali tulis) lalu buang berkas Drive-nya dengan batas waktu. */
function sertHapusBaris_(rows) {
  if (!rows.length) return { n: 0, berkas: 0, sisaBerkas: 0 };
  const buang = {}; rows.forEach(function (s) { buang[s.ID] = 1; });
  sertSeqCatat_(rows);
  const sisa = readSheet_('Sertifikat').filter(function (s) { return !buang[s.ID]; }), dipakai = {};
  sisa.forEach(function (s) { if (s.FileID) dipakai[s.FileID] = 1; });
  rewrite_('Sertifikat', sisa.map(function (s) { return toRow_('Sertifikat', s); }));
  const t0 = Date.now(); let ber = 0, belum = 0;
  rows.forEach(function (s) {
    if (!s.FileID || dipakai[s.FileID]) return; ber++;
    if (Date.now() - t0 > 15000) { belum++; return; }   // jangan menahan kunci terlalu lama
    try { DriveApp.getFileById(s.FileID).setTrashed(true); } catch (e) { belum++; }
  });
  return { n: rows.length, berkas: ber, sisaBerkas: belum };
}
function sertPesanHapus_(r) {
  return r.n + ' sertifikat dihapus.' + (r.sisaBerkas ? ' ' + r.sisaBerkas + ' berkas di Google Drive belum terbuang (tidak memengaruhi sistem; hapus manual dari folder sertifikat bila perlu).' : '');
}
function sertRingkasNo_(rows) {
  const no = rows.slice(0, 4).map(function (s) { return s.NoSertifikat; }).join(', ');
  return rows.length + ' sertifikat: ' + no + (rows.length > 4 ? ', …' : '');
}

function apiCertDeleteMany_(ctx, d) {
  const ids = (Array.isArray(d.ids) ? d.ids : []).map(function (x) { return String(x); }).filter(Boolean), pilih = {};
  if (!ids.length) return fail_('Pilih sertifikat yang akan dihapus.');
  if (ids.length > SERT_MAKS_HAPUS) return fail_('Maksimal ' + SERT_MAKS_HAPUS + ' sertifikat sekali hapus. Untuk jumlah besar gunakan "Hapus semua".');
  ids.forEach(function (i) { pilih[i] = 1; });
  const rows = readSheet_('Sertifikat').filter(function (s) { return pilih[s.ID]; });
  if (!rows.length) return fail_('Sertifikat tidak ditemukan (mungkin sudah dihapus).');
  const r = sertHapusBaris_(rows);
  catat_(ctx, 'Sertifikat:hapus', 'hapus ' + sertRingkasNo_(rows));
  return ok_({ ids: rows.map(function (s) { return s.ID; }), n: r.n, sisaBerkas: r.sisaBerkas }, sertPesanHapus_(r));
}

function apiCertDeleteAll_(ctx, d) {
  if (String(d.konfirmasi || '').trim().toUpperCase() !== 'HAPUS') return fail_('Ketik HAPUS untuk mengonfirmasi penghapusan.');
  const evId = clean_(d.eventId, 60), jenis = SERT_JENIS_FILTER.indexOf(d.jenis) >= 0 ? d.jenis : 'semua', tipe = ['digital', 'berkas'].indexOf(d.tipe) >= 0 ? d.tipe : 'semua';
  if (!evId) return fail_('Pilih event, atau pilih "Semua event".');
  const ev = byId_(readSheet_('Event'));
  if (evId !== '*' && !ev[evId]) return fail_('Event tidak ditemukan.');
  const rows = readSheet_('Sertifikat').filter(function (s) {
    return (evId === '*' || s.EventID === evId) && sertJenisCocok_(s, jenis) && (tipe === 'semua' || (tipe === 'digital' ? !s.FileID : !!s.FileID));
  });
  if (!rows.length) return fail_('Tidak ada sertifikat yang cocok dengan pilihan tersebut.');
  const r = sertHapusBaris_(rows);
  if (d.resetNomor) {   // opsional: mulai penomoran otomatis dari awal (hanya aman bila belum ada yang dicetak/dibagikan)
    const evs = {}; rows.forEach(function (s) { evs[s.EventID] = 1; });
    const sisa = readSheet_('Sertifikat');
    Object.keys(evs).forEach(function (e) {
      let m = 0; sisa.forEach(function (s) { if (s.EventID === e) m = Math.max(m, sertNoSeq_(s.NoSertifikat)); });
      if (m) setProp_('SRTSEQ_' + e, m); else delProp_('SRTSEQ_' + e);
    });
  }
  catat_(ctx, 'Sertifikat:hapusSemua', 'hapus semua (' + (evId === '*' ? 'semua event' : (ev[evId] || {}).Nama) + ' • ' + jenis + ' • ' + tipe + (d.resetNomor ? ' • nomor diulang' : '') + ') ' + r.n + ' sertifikat');
  return ok_({ n: r.n, sisaBerkas: r.sisaBerkas }, sertPesanHapus_(r));
}

function apiCertUpdate_(ctx, d) {
  const semua = readSheet_('Sertifikat'), s = semua.filter(function (x) { return x.ID === String(d.id || ''); })[0];
  if (!s) return fail_('Sertifikat tidak ditemukan (mungkin sudah dihapus).');
  const p = byId_(readSheet_('Peserta'))[s.PesertaID] || {}, stf = sertPetugas_(s), digital = !s.FileID, n = Object.assign({}, s), ubah = [];
  const set = function (k, v, label) { v = String(v === undefined || v === null ? '' : v); if (String(s[k] || '') !== v) { n[k] = v; ubah.push(label + ': ' + (s[k] || '—') + ' → ' + (v || '—')); } };
  if (d.noSertifikat !== undefined) {
    const no = clean_(d.noSertifikat, 60).replace(/\s+/g, '');
    if (no !== String(s.NoSertifikat)) {
      if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,59}$/.test(no)) return fail_('Nomor sertifikat 3–60 karakter: huruf, angka, minus (-) atau garis bawah (_), tanpa spasi dan titik.');
      if (semua.some(function (x) { return x.ID !== s.ID && String(x.NoSertifikat).toUpperCase() === no.toUpperCase(); })) return fail_('Nomor ' + no + ' sudah dipakai sertifikat lain.');
      set('NoSertifikat', no, 'Nomor');
    }
  }
  if (d.jenis !== undefined) {
    if (stf) { if (!adaKunci_(PETUGAS_JENIS, String(d.jenis))) return fail_('Jenis petugas harus panitia, wasit, juri, atau medis.'); }
    else if (['prestasi', 'partisipasi'].indexOf(d.jenis) < 0) return fail_('Jenis harus prestasi atau partisipasi.');
    set('Jenis', d.jenis, 'Jenis');
  }
  if (d.terbit !== undefined) {
    const t = clean_(d.terbit, 10);
    const tt = t.split('-').map(Number), dt = new Date(Date.UTC(tt[0], (tt[1] || 1) - 1, tt[2] || 1));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || dt.getUTCFullYear() !== tt[0] || dt.getUTCMonth() !== tt[1] - 1 || dt.getUTCDate() !== tt[2]) return fail_('Tanggal terbit tidak valid (format tahun-bulan-tanggal).');
    set('Terbit', t, 'Tanggal terbit');
  }
  if (stf) {
    if (d.namaCetak !== undefined) { const v = rapiPetugas_(d.namaCetak, 120); if (!v) return fail_('Nama penerima wajib diisi.'); set('NamaCetak', v, 'Nama'); }
    if (d.instansiCetak !== undefined) set('InstansiCetak', rapiPetugas_(d.instansiCetak, 160), 'Instansi');
    if (d.peran !== undefined) set('Peran', rapiPetugas_(d.peran, 80), 'Peran');
  } else if (digital) {
    if (n.Jenis === 'partisipasi') { set('Peringkat', '', 'Peringkat'); set('KategoriID', '', 'Nomor lomba'); }
    else {
      if (d.peringkat !== undefined) { const pr = Number(d.peringkat); if (!(pr >= 1 && pr <= SERT_PERINGKAT_MAKS && pr === Math.floor(pr))) return fail_('Peringkat harus bilangan bulat 1–' + SERT_PERINGKAT_MAKS + ' (1–3 = juara, 4 dst. = peringkat).'); set('Peringkat', String(pr), 'Peringkat'); }
      if (d.kategoriId !== undefined) {
        const k = byId_(readSheet_('Kategori'))[d.kategoriId];
        if (!k || k.EventID !== s.EventID) return fail_('Nomor lomba tidak ditemukan pada event ini.');
        set('KategoriID', k.ID, 'Nomor lomba');
      }
      if (!n.Peringkat) return fail_('Sertifikat prestasi wajib punya peringkat.');
      if (!n.KategoriID) return fail_('Sertifikat prestasi wajib punya nomor lomba.');
    }
    if (d.namaCetak !== undefined) { let v = clean_(d.namaCetak, 120); if (v === String(p.Nama || '')) v = ''; set('NamaCetak', v, 'Nama di sertifikat'); }
    if (d.instansiCetak !== undefined) { let v = clean_(d.instansiCetak, 160); if (v === String(p.SekolahNama || '')) v = ''; set('InstansiCetak', v, 'Sekolah/instansi di sertifikat'); }
  }
  if (stf) {
    if (semua.some(function (x) { return x.ID !== s.ID && x.EventID === s.EventID && sertPetugas_(x) && kunciPetugas_(x.Jenis, x.NamaCetak, x.Peran) === kunciPetugas_(n.Jenis, n.NamaCetak, n.Peran); }))
      return fail_(n.NamaCetak + ' sudah punya sertifikat ' + PETUGAS_JENIS[n.Jenis].toLowerCase() + (n.Peran ? ' dengan peran yang sama' : '') + ' di event ini.');
  } else if (semua.some(function (x) { return x.ID !== s.ID && x.PesertaID === s.PesertaID && x.EventID === s.EventID && x.Jenis === n.Jenis && String(x.KategoriID || '') === String(n.KategoriID || ''); }))
    return fail_('Atlet ini sudah punya sertifikat ' + n.Jenis + (n.KategoriID ? ' untuk nomor lomba yang sama' : '') + '.');
  if (d.file && !digital) { const f = simpanBerkas_('sertifikat', d.file.name, d.file.mime, d.file.b64); n.FileID = f.getId(); n.NamaFile = clean_(d.file.name, 80); ubah.push('Berkas diganti'); }
  if (!ubah.length) return ok_({ rec: s, tidakBerubah: true }, 'Tidak ada yang berubah.');
  if (digital || s.Kode) n.Kode = qrSig_(n.NoSertifikat);
  n.Revisi = String((Number(s.Revisi) || 0) + 1); n.Diubah = nowStr_();
  upsertRows_('Sertifikat', [n]);
  if (n.FileID !== s.FileID && s.FileID) { try { DriveApp.getFileById(s.FileID).setTrashed(true); } catch (e) {} }
  if (d.kabari && p.Email) {
    enqueueMail_(p.Email, 'Sertifikat Anda diperbarui', emailHtml_('Sertifikat diperbarui', '<p>Halo <b>' + esc_(p.Nama) + '</b>, sertifikat Anda telah diperbaiki panitia. Unduh versi terbaru melalui menu <b>Sertifikat Saya</b>; salinan lama yang sudah dicetak mungkin tidak lagi lolos pengecekan QR.</p>'));
    try { kirimAntrean_(3); } catch (e) {}
  }
  catat_(ctx, 'Sertifikat:' + s.ID, (p.Nama || s.NamaCetak || s.PesertaID) + ' • ' + ubah.join('; ').slice(0, 360));
  return ok_({ rec: n, perubahan: ubah }, 'Sertifikat diperbarui (revisi ke-' + n.Revisi + ').');
}

// ════════════════════════════════════════════════════════
// SERTIFIKAT PETUGAS (v5.3.8) — panitia · wasit · juri · tim medis
//   Memakai sheet, nomor (SRT-KODE-00001), QR, template, ubah & hapus yang sama dengan sertifikat atlet.
//   PesertaID kosong; nama penerima di NamaCetak, instansi di InstansiCetak, peran/jabatan di Peran.
//   Sumber penerima: ID Card aktif (kategori PANITIA/WASIT/JURI/MEDIS) atau daftar nama yang ditempel admin.
// ════════════════════════════════════════════════════════
const PETUGAS_MAKS = 500;
/** Rapikan isian teks: spasi ganda/tab/baris baru menjadi satu spasi (nama sering ditempel dari Excel). */
function rapiPetugas_(v, maks) { return clean_(String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' '), maks); }
function normPetugas_(v) { return String(v || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
/** Kunci keunikan: satu orang boleh punya beberapa sertifikat bila jenis atau perannya berbeda. */
function kunciPetugas_(jenis, nama, peran) { return String(jenis) + '|' + normPetugas_(nama) + '|' + normPetugas_(peran); }
function apiCertIssueStaff_(ctx, d) {
  const ev = byId_(readSheet_('Event'))[d.eventId]; if (!ev) return fail_('Event tidak ditemukan.');
  const dariKartu = d.sumber === 'kartu', semua = readSheet_('Sertifikat'), ada = semua.filter(function (s) { return s.EventID === ev.ID; });
  const kunci = {}, kunciKartu = {};
  ada.forEach(function (s) { if (!sertPetugas_(s)) return; kunci[kunciPetugas_(s.Jenis, s.NamaCetak, s.Peran)] = 1; if (s.KartuID) kunciKartu[s.KartuID + '|' + s.Jenis] = 1; });
  const calon = []; let kosong = 0;
  if (dariKartu) {
    const hanya = adaKunci_(PETUGAS_JENIS, String(d.jenis || '')) ? d.jenis : '';
    readSheet_('IDCard').forEach(function (c) {
      if (c.EventID !== ev.ID || c.Status !== 'aktif') return;
      const j = PETUGAS_KARTU[String(c.Kategori).toUpperCase()]; if (!j || (hanya && j !== hanya)) return;
      const nama = rapiPetugas_(c.Nama, 120); if (!nama) { kosong++; return; }
      calon.push({ jenis: j, nama: nama, peran: rapiPetugas_(c.Jabatan, 80), instansi: rapiPetugas_(c.Instansi, 160), kartu: c.ID });
    });
    if (!calon.length) return fail_('Tidak ada ID Card ' + (hanya ? PETUGAS_JENIS[hanya].toLowerCase() : 'panitia, wasit, juri, atau tim medis') + ' yang aktif di event ini. Tambahkan di menu ID Card, atau pakai "Tempel daftar nama".');
  } else {
    if (!adaKunci_(PETUGAS_JENIS, String(d.jenis || ''))) return fail_('Pilih jenis: panitia, wasit, juri, atau tim medis.');
    const orang = Array.isArray(d.orang) ? d.orang : [];
    if (!orang.length) return fail_('Daftar nama masih kosong.');
    if (orang.length > PETUGAS_MAKS) return fail_('Maksimal ' + PETUGAS_MAKS + ' nama sekali terbit. Bagi daftar menjadi beberapa kali.');
    orang.forEach(function (o) {
      const nama = rapiPetugas_(o && o.nama, 120); if (!nama) { kosong++; return; }
      calon.push({ jenis: d.jenis, nama: nama, peran: rapiPetugas_(o.peran, 80), instansi: rapiPetugas_(o.instansi, 160), kartu: '' });
    });
    if (!calon.length) return fail_('Tidak ada nama yang bisa dibaca.');
  }
  if (calon.length > PETUGAS_MAKS) return fail_('Terlalu banyak penerima sekaligus (' + calon.length + '). Pilih satu jenis dulu agar tidak lebih dari ' + PETUGAS_MAKS + '.');
  let seq = Number(prop_('SRTSEQ_' + ev.ID, '0')) || 0; ada.forEach(function (s) { seq = Math.max(seq, sertNoSeq_(s.NoSertifikat)); });
  const kode = String(ev.Kode || 'EV').replace(/[^A-Za-z0-9]/g, '').toUpperCase(), baru = [], lewati = [], t = todayStr_();
  calon.forEach(function (c) {
    const k = kunciPetugas_(c.jenis, c.nama, c.peran);
    if (kunci[k] || (c.kartu && kunciKartu[c.kartu + '|' + c.jenis])) { lewati.push(c.nama); return; }
    kunci[k] = 1; seq++;
    const no = 'SRT-' + kode + '-' + ('00000' + seq).slice(-5);
    baru.push({ ID: uid_('SRT'), PesertaID: '', EventID: ev.ID, Jenis: c.jenis, NoSertifikat: no, FileID: '', NamaFile: '', Terbit: t, KategoriID: '', Peringkat: '', Kode: qrSig_(no),
      NamaCetak: c.nama, InstansiCetak: c.instansi, Peran: c.peran, KartuID: c.kartu });
  });
  if (baru.length) { upsertRows_('Sertifikat', baru); setProp_('SRTSEQ_' + ev.ID, seq); }
  const per = {}; baru.forEach(function (s) { per[s.Jenis] = (per[s.Jenis] || 0) + 1; });
  const rinci = Object.keys(per).map(function (j) { return PETUGAS_JENIS[j].toLowerCase() + ' ' + per[j]; }).join(', ');
  catat_(ctx, 'Sertifikat:' + ev.ID, baru.length + ' sertifikat petugas terbit' + (rinci ? ' (' + rinci + ')' : '') + (lewati.length ? ', ' + lewati.length + ' dilewati' : ''));
  const pesan = baru.length
    ? baru.length + ' sertifikat petugas diterbitkan (' + rinci + ').' + (lewati.length ? ' ' + lewati.length + ' dilewati karena sudah punya sertifikat.' : '') + (kosong ? ' ' + kosong + ' baris tanpa nama diabaikan.' : '')
    : 'Tidak ada sertifikat baru: semua ' + lewati.length + ' nama sudah punya sertifikat.';
  return ok_({ rows: baru, baru: baru.length, dilewati: lewati.length, namaDilewati: lewati.slice(0, 8), kosong: kosong }, pesan);
}

// ════════════════════════════════════════════════════════
// v5.3.9 — REKAP & DAFTAR JUARA (kroscek hasil pertandingan)
//   juara.rekap  → daftar juara per nomor + rekap medali + temuan kroscek (hanya baca, tidak mengubah data)
//   juara.tandai → menandai nomor "sudah dikroscek" (tersimpan di pengaturan juara_cek_<EventID>)
// Angka medali memakai hitungMedali_() yang sama dengan klasemen publik, jadi tidak mungkin berbeda dari yang tampil di situs;
// bila tabel Medali yang tersimpan tertinggal dari podium, hal itu dilaporkan sebagai temuan MEDALI_BEDA.
// ════════════════════════════════════════════════════════
const JUARA_TANDA_MAKS = 500;
const JUARA_TINGKAT = {
  YATIM_ATLET: 'err', YATIM_NOMOR: 'err', PERINGKAT_ANEH: 'err', GANDA_PERINGKAT: 'err', PODIUM_BOLONG: 'err',
  BELUM_TERDAFTAR: 'err', BERKAS_DITOLAK: 'err', JK_BEDA: 'err', MEDALI_BEDA: 'err',
  BELUM_JUARA: 'warn', PODIUM_KURANG: 'warn', JUARA_KEMBAR: 'warn', BERKAS_MENUNGGU: 'warn', DATA_KURANG: 'warn', SKOR_BEDA: 'warn', SERTIF_BEDA: 'warn', SERTIF_YATIM: 'warn',
  SERTIF_BELUM: 'info'
};
function juaraJ_(s) { try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
function juaraUniq_(a) { const s = {}; return a.filter(function (x) { if (!x || s[x]) return false; s[x] = 1; return true; }); }
/** Sidik jari podium satu nomor (peringkat + atlet; TimID acak sengaja tidak ikut). Berubah bila podium diganti setelah ditandai. */
function juaraSig_(rows) {
  if (!rows.length) return '0';
  const s = rows.map(function (h) { return String(Number(h.Peringkat) || 0) + '|' + h.PesertaID; }).sort().join(';');
  let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
  return x.toString(16);
}
function juaraCekOut_(c, sig) { return c ? { oleh: String(c[0] || ''), waktu: String(c[1] || ''), catatan: String(c[3] || ''), berubah: String(c[2]) !== sig } : null; }

function apiJuaraRekap_(ctx, d) {
  const evId = String(d.eventId || ''), ev = byId_(readSheet_('Event'))[evId];
  if (!ev) return fail_('Event tidak ditemukan.');
  const semuaKat = readSheet_('Kategori'), katAll = byId_(semuaKat);
  const kats = semuaKat.filter(function (k) { return k.EventID === evId; })
    .sort(function (a, b) { return (Number(a.Urut) || 9999) - (Number(b.Urut) || 9999) || String(a.Kode).localeCompare(String(b.Kode)); });
  const cab = byId_(readSheet_('Cabor')), pes = byId_(readSheet_('Peserta')), skl = byId_(readSheet_('Sekolah')), doj = byId_(readSheet_('Dojo'));
  const hasil = readSheet_('Hasil').filter(function (h) { return h.EventID === evId || (katAll[h.KategoriID] || {}).EventID === evId; });
  const regs = readSheet_('Pendaftaran').filter(function (r) { return r.EventID === evId; });
  const skorBy = {}; readSheet_('Skor').forEach(function (s) { if (s.EventID === evId) (skorBy[s.KategoriID] = skorBy[s.KategoriID] || []).push(s); });
  const sertBy = {}; readSheet_('Sertifikat').forEach(function (s) { if (s.EventID === evId && s.Jenis === 'prestasi' && s.PesertaID) (sertBy[s.PesertaID + '|' + s.KategoriID] = sertBy[s.PesertaID + '|' + s.KategoriID] || []).push(s); });

  // pendaftaran per nomor: status terbaik tiap atlet + jumlah peserta/tim
  const ST = { disetujui: 3, menunggu: 2, ditolak: 1 }, regKat = {}, entriKat = {};
  regs.forEach(function (r) {
    const tim = juaraJ_(r.Tim);
    String(r.KategoriIDs).split(',').forEach(function (kid) {
      kid = kid.trim(); if (!kid) return;
      const m = regKat[kid] || (regKat[kid] = {});
      if (!m[r.PesertaID] || (ST[r.Status] || 0) > (ST[m[r.PesertaID]] || 0)) m[r.PesertaID] = r.Status;
      if (r.Status !== 'ditolak') (entriKat[kid] = entriKat[kid] || {})[tim[kid] || r.PesertaID] = 1;
    });
  });
  function info(pid) {
    const p = pes[pid];
    if (!p) return { id: pid, nama: '(atlet tidak ditemukan)', jk: '', sekolah: '', dojo: '', hilang: true };
    return { id: p.ID, nama: p.Nama, jk: p.JK, sekolah: p.SekolahNama || (skl[p.SekolahID] || {}).Nama || '', dojo: p.DojoNama || (doj[p.DojoID] || {}).Nama || '' };
  }
  const temuan = [];
  function T(kode, kat, rincian, atlet) { temuan.push({ kode: kode, tingkat: JUARA_TINGKAT[kode], katId: kat ? kat.ID : '', nomor: kat ? namaNomor_(kat) : '', rincian: rincian, atlet: atlet || [] }); }
  function daftar(a, maks) { a = juaraUniq_(a); return a.slice(0, maks || 6).join(', ') + (a.length > (maks || 6) ? ' (+' + (a.length - (maks || 6)) + ' lainnya)' : ''); }

  const hasilKat = {}; hasil.forEach(function (h) { (hasilKat[h.KategoriID] = hasilKat[h.KategoriID] || []).push(h); });
  Object.keys(hasilKat).forEach(function (kid) {
    const k = katAll[kid];
    if (!k) T('YATIM_NOMOR', null, hasilKat[kid].length + ' baris hasil mengacu nomor yang sudah tidak ada (' + kid + ').');
    else if (k.EventID !== evId) T('YATIM_NOMOR', null, hasilKat[kid].length + ' baris hasil event ini mengacu nomor milik event lain (' + namaNomor_(k) + ').');
    else { const salah = hasilKat[kid].filter(function (h) { return h.EventID !== evId; }).length; if (salah) T('YATIM_NOMOR', k, salah + ' baris hasil nomor ini tercatat dengan EventID event lain, sehingga tidak masuk klasemen event ini.'); }
  });

  const nomorOut = [], caborMap = {}, podiumKat = {};
  const cekMap = jsonSet_('juara_cek_' + evId, {});
  kats.forEach(function (k) {
    const rows = hasilKat[k.ID] || [], regm = regKat[k.ID] || {}, entriN = Object.keys(entriKat[k.ID] || {}).length;
    const pesertaN = Object.keys(regm).filter(function (p) { return regm[p] !== 'ditolak'; }).length;
    const entMap = {}, lainMap = {}; let aneh = 0;
    rows.forEach(function (h) {
      const pr = Number(h.Peringkat), resmi = /^SIMPERKEMI/.test(String(h.Catatan || ''));
      // peringkat 4 dst. (hasil resmi) bukan podium & bukan kesalahan: dicatat terpisah
      const lain = pr > 3 && pr === Math.floor(pr) && pr <= SERT_PERINGKAT_MAKS;
      if (!lain && !(pr >= 1 && pr <= 3)) { aneh++; return; }
      const peta = lain ? lainMap : entMap, key = pr + '|' + (h.TimID || h.PesertaID), e = peta[key] || (peta[key] = { rank: pr, tim: !!h.TimID, tm: false, resmi: false, pesertaIds: [], nilai: '' });
      if (e.pesertaIds.indexOf(h.PesertaID) < 0) e.pesertaIds.push(h.PesertaID);
      if (!e.nilai && h.Nilai) e.nilai = String(h.Nilai);
      if (String(h.Catatan || '') === HASIL_TM) e.tm = true;   // juara 3 tanpa medali: tampil di podium, tidak dihitung medali
      if (resmi) e.resmi = true;
    });
    const entries = Object.keys(entMap).map(function (x) { return entMap[x]; });
    const lainEnt = Object.keys(lainMap).map(function (x) { return lainMap[x]; }).sort(function (a, b) { return a.rank - b.rank; });
    lainEnt.forEach(function (e) { e.anggota = e.pesertaIds.map(info); e.nama = e.anggota.map(function (a) { return a.nama; }).join(' / '); e.sekolah = juaraUniq_(e.anggota.map(function (a) { return a.sekolah; })).join(' / '); });
    entries.forEach(function (e) {
      e.anggota = e.pesertaIds.map(info);
      e.nama = e.anggota.map(function (a) { return a.nama; }).join(' / ');
      e.sekolah = juaraUniq_(e.anggota.map(function (a) { return a.sekolah; })).join(' / ');
      e.dojo = juaraUniq_(e.anggota.map(function (a) { return a.dojo; })).join(' / ');
    });
    entries.sort(function (a, b) { return a.rank - b.rank || String(a.nama).localeCompare(String(b.nama)); });
    const nm = function (pid) { return info(pid).nama; }, mulai = temuan.length;

    if (aneh) T('PERINGKAT_ANEH', k, aneh + ' baris hasil punya peringkat yang tidak wajar (bukan bilangan bulat 1–' + SERT_PERINGKAT_MAKS + ') dan tidak dihitung.');
    const hilang = [], jum = {};
    entries.forEach(function (e) { e.pesertaIds.forEach(function (pid) { if (!pes[pid]) hilang.push(pid); jum[pid] = (jum[pid] || 0) + 1; }); });
    if (hilang.length) T('YATIM_ATLET', k, 'ID atlet tidak ditemukan di data atlet: ' + daftar(hilang, 4) + '.');
    const ganda = Object.keys(jum).filter(function (p) { return jum[p] > 1; }).map(nm);
    if (ganda.length) T('GANDA_PERINGKAT', k, daftar(ganda) + ' tercatat di lebih dari satu peringkat pada nomor ini.', ganda);

    const n = [0, 0, 0, 0]; entries.forEach(function (e) { n[e.rank]++; });
    const bolong = [];
    if (n[2] && !n[1]) bolong.push('Juara 2 terisi tetapi Juara 1 kosong');
    if (n[3] && !n[2]) bolong.push('Juara 3 terisi tetapi Juara 2 kosong');
    if (bolong.length) T('PODIUM_BOLONG', k, bolong.join('; ') + '.');
    const kembar = []; if (n[1] > 1) kembar.push(n[1] + ' pemenang di Juara 1'); if (n[2] > 1) kembar.push(n[2] + ' pemenang di Juara 2'); if (n[3] > 2) kembar.push(n[3] + ' pemenang di Juara 3');
    if (kembar.length) T('JUARA_KEMBAR', k, kembar.join('; ') + ' (wajar bila nilainya seri atau ada dua perunggu; pastikan bukan salah input).');
    const ada = [1, 2, 3].filter(function (r) { return n[r] > 0; }).length, harus = Math.min(3, entriN);
    if (entries.length && !bolong.length && ada < harus) T('PODIUM_KURANG', k, 'Podium baru sampai Juara ' + ada + ', padahal ada ' + entriN + ' ' + (Number(k.Anggota) > 1 ? 'tim/pasangan' : 'peserta') + ' terdaftar.');
    const sk = skorBy[k.ID] || [];
    if (!entries.length && (entriN > 0 || sk.length)) T('BELUM_JUARA', k, entriN + ' peserta/tim terdaftar' + (sk.length ? ', ' + sk.length + ' baris skor tercatat' : '') + ', tetapi juara belum ditetapkan.');

    // pendaftaran & berkas, jenis kelamin, kelengkapan data
    const tanpa = [], tolak = [], tunggu = [], jkBeda = [], kurang = [];
    const g = String(k.Gender || '');
    entries.forEach(function (e) {
      e.anggota.forEach(function (a) {
        if (a.hilang) return;
        const st = regm[a.id]; a.reg = st || '';
        if (!st) { if (!e.resmi) tanpa.push(a.nama); } else if (st === 'ditolak') tolak.push(a.nama); else if (st === 'menunggu') tunggu.push(a.nama);   // hasil resmi (SIMPERKEMI) sah walau atlet belum terdaftar di nomor ini
        if ((g === 'L' || g === 'P') && a.jk && a.jk !== g) jkBeda.push(a.nama + ' (' + (a.jk === 'L' ? 'putra' : 'putri') + ')');
        const p = pes[a.id], kk = []; if (!p.NISN) kk.push('NISN'); if (!p.TglLahir) kk.push('tgl lahir'); if (!(p.SekolahNama || p.SekolahID)) kk.push('sekolah'); if (!p.JK) kk.push('jenis kelamin');
        if (kk.length && !e.resmi) kurang.push(a.nama + ' (' + kk.join(', ') + ')');   // hasil resmi: data boleh belum lengkap
      });
    });
    if (tanpa.length) T('BELUM_TERDAFTAR', k, daftar(tanpa) + ' juara, tetapi tidak punya pendaftaran di nomor ini.', juaraUniq_(tanpa));
    if (tolak.length) T('BERKAS_DITOLAK', k, daftar(tolak) + ' juara, padahal pendaftarannya berstatus ditolak.', juaraUniq_(tolak));
    if (tunggu.length) T('BERKAS_MENUNGGU', k, daftar(tunggu) + ': berkas/pendaftaran belum disetujui.', juaraUniq_(tunggu));
    if (jkBeda.length) T('JK_BEDA', k, 'Nomor ' + (g === 'L' ? 'putra' : 'putri') + ', tetapi juaranya: ' + daftar(jkBeda) + '.');
    if (kurang.length) T('DATA_KURANG', k, 'Data atlet belum lengkap — ' + daftar(kurang, 4) + '.', juaraUniq_(kurang));

    // cocokkan dengan peringkat di tabel Skor (hanya nomor perorangan)
    if (sk.length && entries.length && !entries.some(function (e) { return e.tim; })) {
      const sr = {}, pr = {};
      sk.forEach(function (s) { const r = Number(s.Rank); if (s.PesertaID && r >= 1 && r <= 3) sr[s.PesertaID] = Math.min(sr[s.PesertaID] || 9, r); });
      entries.forEach(function (e) { e.pesertaIds.forEach(function (pid) { pr[pid] = Math.min(pr[pid] || 9, e.rank); }); });
      if (Object.keys(sr).length) {
        const beda = juaraUniq_(Object.keys(sr).concat(Object.keys(pr))).filter(function (pid) { return sr[pid] !== pr[pid]; })
          .map(function (pid) { return nm(pid) + ' (skor: ' + (sr[pid] ? 'peringkat ' + sr[pid] : '—') + ', podium: ' + (pr[pid] ? 'Juara ' + pr[pid] : '—') + ')'; });
        if (beda.length) T('SKOR_BEDA', k, 'Podium tidak sama dengan peringkat di hasil skor: ' + daftar(beda, 4) + '.');
      }
    }
    // sertifikat prestasi
    const sBelum = [], sBeda = [];
    entries.forEach(function (e) {
      e.anggota.forEach(function (a) {
        const cs = sertBy[a.id + '|' + k.ID] || [];
        if (!cs.length) { a.sert = 'belum'; sBelum.push(a.nama); }
        else if (cs.every(function (c) { return String(c.Peringkat) !== String(e.rank); })) { a.sert = 'beda'; sBeda.push(a.nama + ' (sertifikat Juara ' + cs[0].Peringkat + ', podium Juara ' + e.rank + ')'); }
        else a.sert = 'ada';
        podiumKat[a.id + '|' + k.ID] = 1;
      });
    });
    lainEnt.forEach(function (e) {   // peringkat 4 dst.: sertifikat bersifat pilihan, tetapi kalau ada harus sesuai peringkat
      e.anggota.forEach(function (a) {
        const cs = sertBy[a.id + '|' + k.ID] || []; podiumKat[a.id + '|' + k.ID] = 1;
        if (cs.length && cs.every(function (c) { return String(c.Peringkat) !== String(e.rank); })) sBeda.push(a.nama + ' (sertifikat Juara ' + cs[0].Peringkat + ', hasil peringkat ' + e.rank + ')');
      });
    });
    if (sBeda.length) T('SERTIF_BEDA', k, 'Peringkat di sertifikat tidak sama dengan podium: ' + daftar(sBeda, 4) + '.');
    if (sBelum.length) T('SERTIF_BELUM', k, daftar(sBelum) + ' belum punya sertifikat prestasi.', juaraUniq_(sBelum));

    const mine = temuan.slice(mulai), sig = juaraSig_(rows.filter(function (h) { return Number(h.Peringkat) >= 1 && Number(h.Peringkat) <= 3; }));
    const errN = mine.filter(function (t) { return t.tingkat === 'err'; }).length, warnN = mine.filter(function (t) { return t.tingkat === 'warn'; }).length;
    const status = !entries.length ? (entriN > 0 || sk.length ? 'belum' : 'kosong') : errN ? 'err' : warnN ? 'warn' : 'ok';
    const c = caborMap[k.CaborID] || (caborMap[k.CaborID] = { id: k.CaborID, nama: (cab[k.CaborID] || {}).Nama || 'Tanpa cabor', nomor: 0, berjuara: 0, emas: 0, perak: 0, perunggu: 0 });
    c.nomor++; if (entries.length) c.berjuara++; c.emas += n[1]; c.perak += n[2]; c.perunggu += entries.filter(function (e) { return e.rank === 3 && !e.tm; }).length;
    nomorOut.push({ id: k.ID, kode: k.Kode, nama: namaNomor_(k), grup: k.Grup || '', caborId: k.CaborID, cabor: c.nama, gender: g, jenis: k.Jenis, peserta: pesertaN, entri: entriN, skor: sk.length,
      podium: entries, lain: lainEnt.map(function (e) { return { rank: e.rank, tim: e.tim, nama: e.nama, sekolah: e.sekolah, nilai: e.nilai }; }), temuan: mine.map(function (t) { return t.kode; }), err: errN, warn: warnN, status: status, sig: sig, cek: juaraCekOut_(cekMap[k.ID], sig) });
  });

  // sertifikat prestasi yang tidak punya podium
  const yatim = {};
  Object.keys(sertBy).forEach(function (key) {
    const kid = key.split('|')[1], k = katAll[kid]; if (!k || k.EventID !== evId || podiumKat[key]) return;
    (yatim[kid] = yatim[kid] || []).push(info(key.split('|')[0]).nama);
  });
  Object.keys(yatim).forEach(function (kid) { T('SERTIF_YATIM', katAll[kid], 'Ada sertifikat prestasi untuk ' + daftar(yatim[kid], 4) + ', tetapi atlet itu tidak ada di podium nomor ini.', juaraUniq_(yatim[kid])); });

  // rekap medali = hitungan klasemen publik; bandingkan dengan tabel Medali yang tersimpan
  const hm = hitungMedali_().filter(function (r) { return r[1] === evId; }), hit = {}, tersimpan = {};
  hm.forEach(function (r) { hit[r[2] + '|' + r[3]] = r; });
  readSheet_('Medali').forEach(function (m) { if (m.EventID === evId) tersimpan[m.Tipe + '|' + m.RefID] = m; });
  const bedaM = [];
  Object.keys(hit).forEach(function (key) { const m = tersimpan[key], r = hit[key]; if (!m || Number(m.Emas) !== Number(r[5]) || Number(m.Perak) !== Number(r[6]) || Number(m.Perunggu) !== Number(r[7])) bedaM.push(r[4] + ' (podium ' + r[5] + '/' + r[6] + '/' + r[7] + ', klasemen ' + (m ? m.Emas + '/' + m.Perak + '/' + m.Perunggu : 'kosong') + ')'); });
  Object.keys(tersimpan).forEach(function (key) { if (!hit[key]) bedaM.push((tersimpan[key].Nama || key) + ' (klasemen ' + tersimpan[key].Emas + '/' + tersimpan[key].Perak + '/' + tersimpan[key].Perunggu + ', tidak ada di podium)'); });
  if (bedaM.length) T('MEDALI_BEDA', null, bedaM.length + ' baris klasemen medali publik tidak sama dengan podium: ' + daftar(bedaM, 3) + '.');

  const urutM = function (a, b) { return b.emas - a.emas || b.perak - a.perak || b.perunggu - a.perunggu || String(a.nama).localeCompare(String(b.nama)); };
  const lst = function (tipe) { return hm.filter(function (r) { return r[2] === tipe; }).map(function (r) { return { ref: r[3], nama: r[4], emas: Number(r[5]), perak: Number(r[6]), perunggu: Number(r[7]), total: Number(r[5]) + Number(r[6]) + Number(r[7]), poin: Number(r[8]) }; }).sort(urutM); };
  const cabor = Object.keys(caborMap).map(function (x) { return caborMap[x]; }).sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
  const tk = { err: 0, warn: 0, info: 0 }; temuan.forEach(function (t) { tk[t.tingkat]++; });
  const stN = function (s) { return nomorOut.filter(function (x) { return x.status === s; }).length; };
  const sum = function (f) { return nomorOut.reduce(function (t, x) { return t + f(x); }, 0); };
  const cekN = nomorOut.filter(function (x) { return x.cek && !x.cek.berubah; }).length, cekUbah = nomorOut.filter(function (x) { return x.cek && x.cek.berubah; }).length;
  return ok_({
    event: { ID: ev.ID, Nama: ev.Nama, Kode: ev.Kode, TglMulai: ev.TglMulai, TglSelesai: ev.TglSelesai, Lokasi: ev.Lokasi },
    nomor: nomorOut, temuan: temuan,
    rekap: { sekolah: lst('sekolah'), dojo: lst('dojo'), atlet: lst('peserta'), cabor: cabor },
    ringkas: { nomor: nomorOut.length, berjuara: nomorOut.length - stN('belum') - stN('kosong'), belum: stN('belum'), kosong: stN('kosong'),
      emas: sum(function (x) { return x.podium.filter(function (e) { return e.rank === 1; }).length; }), perak: sum(function (x) { return x.podium.filter(function (e) { return e.rank === 2; }).length; }), perunggu: sum(function (x) { return x.podium.filter(function (e) { return e.rank === 3 && !e.tm; }).length; }),
      atlet: lst('peserta').length, sekolah: lst('sekolah').length, dojo: lst('dojo').length, err: tk.err, warn: tk.warn, info: tk.info, dicek: cekN, berubah: cekUbah },
    dibuat: nowStr_()
  });
}

function apiJuaraTandai_(ctx, d) {
  const evId = String(d.eventId || ''), ev = byId_(readSheet_('Event'))[evId];
  if (!ev) return fail_('Event tidak ditemukan.');
  const items = Array.isArray(d.items) ? d.items : [];
  if (!items.length) return fail_('Pilih nomor yang akan ditandai.');
  if (items.length > JUARA_TANDA_MAKS) return fail_('Maksimal ' + JUARA_TANDA_MAKS + ' nomor sekali tandai.');
  const kats = byId_(readSheet_('Kategori').filter(function (k) { return k.EventID === evId; })), hk = {};
  readSheet_('Hasil').forEach(function (h) { if (kats[h.KategoriID] && Number(h.Peringkat) >= 1 && Number(h.Peringkat) <= 3) (hk[h.KategoriID] = hk[h.KategoriID] || []).push(h); });
  const kunci = 'juara_cek_' + evId, peta = jsonSet_(kunci, {}), oleh = ctx.me.nama || ctx.me.email;
  let ya = 0, batal = 0, lewat = 0; const ubah = {};
  items.forEach(function (it) {
    const kid = String(it && it.kategoriId || '');
    if (!kats[kid]) { lewat++; return; }
    if (it.ok === false) { if (peta[kid]) { delete peta[kid]; batal++; } ubah[kid] = null; return; }
    const sig = juaraSig_(hk[kid] || []);
    peta[kid] = [oleh, nowStr_(), sig, clean_(it.catatan, 200)]; ya++; ubah[kid] = juaraCekOut_(peta[kid], sig);
  });
  Object.keys(peta).forEach(function (k) { if (!kats[k]) delete peta[k]; });
  setSetting_(kunci, Object.keys(peta).length ? JSON.stringify(peta) : null);
  if (!ya && !batal) return fail_(lewat ? 'Nomor tidak ditemukan di event ini.' : 'Tidak ada tanda yang berubah.');
  catat_(ctx, 'JuaraCek:' + evId, (ya ? ya + ' nomor ditandai sudah dikroscek' : '') + (ya && batal ? ', ' : '') + (batal ? batal + ' tanda dibatalkan' : ''));
  return ok_({ cek: ubah, ya: ya, batal: batal, lewat: lewat }, (ya ? ya + ' nomor ditandai sudah dikroscek.' : '') + (ya && batal ? ' ' : '') + (batal ? batal + ' tanda dibatalkan.' : ''));
}

// ════════════════════════════════════════════════════════════════════
// v5.4.0 — CEK PESERTA: daftar nama & total peserta, rekap, penanda data kurang/kemungkinan ganda,
//          dan edit data peserta oleh panitia (validasi sama dengan pendaftaran + pratinjau dampak).
//   peserta.cek     daftar (dipaginasi di server) + angka ringkas
//   peserta.rekap   total per sekolah / dojo / kontingen / nomor / cabor / wilayah / tingkat / jenis kelamin
//   peserta.detail  satu peserta lengkap (untuk formulir ubah)
//   peserta.periksa pratinjau perubahan & dampaknya (tidak menulis, tidak masuk Log)
//   peserta.ubah    simpan perubahan (Log mencatat nama isian; nilai data pribadi tidak ditulis)
// Tidak ada kolom/tabel baru.
// ════════════════════════════════════════════════════════════════════
const CEKP_EDIT = ['Nama', 'NIK', 'NISN', 'NIKKenshi', 'TempatLahir', 'TglLahir', 'JK', 'Tingkat', 'Kelas', 'SekolahNama', 'Wilayah', 'DojoNama', 'Sabuk', 'Berat', 'Telp', 'NamaOrtu', 'TelpOrtu', 'Email'];
const CEKP_PRIBADI = ['NIK', 'NISN', 'NIKKenshi', 'TglLahir', 'TempatLahir', 'Telp', 'TelpOrtu', 'NamaOrtu', 'Email'];   // nilainya tidak ditulis ke Log
const CEKP_PER_MAKS = 1000;
const CEKP_LABEL = { Nama: 'Nama', NIK: 'NIK', NISN: 'NISN', NIKKenshi: 'No. KTA / NIK kenshi', TempatLahir: 'Tempat lahir', TglLahir: 'Tanggal lahir', JK: 'Jenis kelamin', Tingkat: 'Tingkat', Kelas: 'Kelas', SekolahNama: 'Sekolah', Wilayah: 'Wilayah', DojoNama: 'Dojo', Sabuk: 'Sabuk', Berat: 'Berat', Telp: 'No. HP atlet', NamaOrtu: 'Nama orang tua/wali', TelpOrtu: 'No. HP orang tua/wali', Email: 'Email' };

function cekpDok_(p) { try { const d = JSON.parse(p.Dok || '{}'); return d && typeof d === 'object' ? d : {}; } catch (e) { return {}; } }
/** Isian biodata yang masih kosong / tidak sah (sama dengan syarat pendaftaran). */
function cekpKurangBio_(p) {
  const k = [], nik = String(p.NIK || '').replace(/\D/g, '');
  if (!nik) k.push('NIK'); else if (nik.length !== 16) k.push('NIK (bukan 16 digit)');
  if (String(p.NISN || '').replace(/\D/g, '').length !== 10) k.push('NISN');
  if (!normHp_(p.Telp) && !normHp_(p.TelpOrtu)) k.push('No. HP');
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(p.TglLahir || ''))) k.push('Tgl lahir');
  if (!clean_(p.TempatLahir, 60)) k.push('Tempat lahir');
  if (p.JK !== 'L' && p.JK !== 'P') k.push('Jenis kelamin');
  if (!clean_(p.SekolahNama, 120) && !p.SekolahID) k.push('Sekolah');
  return k;
}
function cekpKurangBerkas_(p, wajib) {
  const dok = cekpDok_(p);
  return wajib.filter(function (k) { return k === 'foto' ? !p.Foto : !dok[k]; }).map(function (k) { return DOK_DEF[k] || k; });
}
function cekpKonteks_(evId) {
  const evs = byId_(readSheet_('Event'));
  if (evId && !evs[evId]) throw new Error('Event tidak ditemukan.');
  const pes = readSheet_('Peserta'), C = { evId: evId, ev: evs[evId] || null, evs: evs, pes: pes, kats: byId_(readSheet_('Kategori')), akun: byId_(readSheet_('Akun')),
    sek: byId_(readSheet_('Sekolah')), doj: byId_(readSheet_('Dojo')), cabor: byId_(readSheet_('Cabor')), wajib: dokWajib_(), regOf: {}, ubah: {}, gd: {}, info: {} };
  readSheet_('Pendaftaran').forEach(function (r) { if (evId && r.EventID !== evId) return; (C.regOf[r.PesertaID] = C.regOf[r.PesertaID] || []).push(r); });
  readSheet_('UbahData').forEach(function (u) { if (u.Status === 'menunggu') C.ubah[u.PesertaID] = (C.ubah[u.PesertaID] || 0) + 1; });
  pes.forEach(function (p) { const t = String(p.TglLahir || '').slice(0, 10); if (!t || !normNama_(p.Nama)) return; const k = normNama_(p.Nama) + '|' + t; (C.gd[k] = C.gd[k] || []).push(p.ID); });
  pes.forEach(function (p) { C.info[p.ID] = cekpInfo_(p, C); });
  return C;
}
function cekpInfo_(p, C) {
  const rs = C.regOf[p.ID] || [], s = {}, kids = [], kidsAktif = [];
  let entri = 0;
  rs.forEach(function (r) {
    s[r.Status] = (s[r.Status] || 0) + 1;
    String(r.KategoriIDs || '').split(',').forEach(function (k) {
      k = k.trim(); if (!k) return;
      if (kids.indexOf(k) < 0) kids.push(k);
      if (r.Status !== 'ditolak') { entri++; if (kidsAktif.indexOf(k) < 0) kidsAktif.push(k); }
    });
  });
  const st = !rs.length ? 'belum' : s.disetujui ? 'disetujui' : s.menunggu ? 'menunggu' : 'ditolak';
  const g = C.gd[normNama_(p.Nama) + '|' + String(p.TglLahir || '').slice(0, 10)];
  return { st: st, daftar: st === 'disetujui' || st === 'menunggu', kids: kids, kidsAktif: kidsAktif, entri: entri, kb: cekpKurangBio_(p), bk: cekpKurangBerkas_(p, C.wajib),
    sek: clean_(p.SekolahNama, 120) || (C.sek[p.SekolahID] || {}).Nama || '', doj: clean_(p.DojoNama, 120) || (C.doj[p.DojoID] || {}).Nama || '',
    gd: g && g.length > 1 ? g.filter(function (x) { return x !== p.ID; }) : [], ub: C.ubah[p.ID] || 0 };
}
function cekpFilter_(d) {
  const s = function (k, n) { return clean_(d[k], n || 80); };
  return { q: s('q', 80).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6), status: s('status', 12), jk: s('jk', 1), bio: s('bio', 8), berkas: s('berkas', 8), ubah: !!d.ubah, ganda: !!d.ganda,
    nomorId: s('nomorId'), caborId: s('caborId'), sekolah: s('sekolah', 120) === '-' ? '-' : normNama_(s('sekolah', 120)), dojo: s('dojo', 120) === '-' ? '-' : normNama_(s('dojo', 120)), akunId: s('akunId'), tingkat: s('tingkat', 5), wilayah: s('wilayah', 60), urut: s('urut', 10) };
}
function cekpHay_(p, I, C) {
  const a = C.akun[p.AkunID] || {};
  return [p.Nama, p.ID, p.NIK, p.NISN, p.NoKTA, p.NIKKenshi, I.sek, I.doj, p.Wilayah, a.Nama, a.Email].join(' ').toLowerCase();
}
function cekpLolos_(p, I, f, C) {
  if (f.status) { if (f.status === 'daftar') { if (!I.daftar) return false; } else if (I.st !== f.status) return false; }
  if (f.jk && (f.jk === '-' ? (p.JK === 'L' || p.JK === 'P') : p.JK !== f.jk)) return false;
  if (f.bio === 'kurang' && !I.kb.length) return false; if (f.bio === 'lengkap' && I.kb.length) return false;
  if (f.berkas === 'kurang' && !I.bk.length) return false; if (f.berkas === 'lengkap' && I.bk.length) return false;
  if (f.ubah && !I.ub) return false; if (f.ganda && !I.gd.length) return false;
  if (f.akunId && (f.akunId === '-' ? p.AkunID : p.AkunID !== f.akunId)) return false;
  if (f.tingkat && (f.tingkat === '-' ? p.Tingkat : p.Tingkat !== f.tingkat)) return false;
  if (f.wilayah && (f.wilayah === '-' ? clean_(p.Wilayah, 60) : clean_(p.Wilayah, 60) !== f.wilayah)) return false;
  if (f.sekolah && (f.sekolah === '-' ? I.sek : normNama_(I.sek) !== f.sekolah)) return false;
  if (f.dojo && (f.dojo === '-' ? I.doj : normNama_(I.doj) !== f.dojo)) return false;
  const kk = f.status === 'daftar' || f.status === 'disetujui' || f.status === 'menunggu' ? I.kidsAktif : I.kids;   // sama dengan hitungan di tab Rekap
  if (f.nomorId && kk.indexOf(f.nomorId) < 0) return false;
  if (f.caborId && !kk.some(function (k) { return (C.kats[k] || {}).CaborID === f.caborId; })) return false;
  if (f.q.length) { const h = cekpHay_(p, I, C); for (let i = 0; i < f.q.length; i++) if (h.indexOf(f.q[i]) < 0) return false; }
  return true;
}
function cekpBaris_(p, C) {
  const I = C.info[p.ID], a = C.akun[p.AkunID] || {}, nomor = [], acuan = C.ev ? C.ev.TglMulai : todayStr_();
  (C.regOf[p.ID] || []).forEach(function (r) {
    const ev = C.evs[r.EventID] || {};
    String(r.KategoriIDs || '').split(',').forEach(function (k) {
      k = k.trim(); if (!k) return; const kt = C.kats[k];
      nomor.push([k, kt ? kt.Kode || '' : '', kt ? String(kt.Nama).split(' · ').pop() : k, r.Status, ev.Kode || '']);
    });
  });
  return { id: p.ID, nama: p.Nama, jk: p.JK, tgl: String(p.TglLahir || '').slice(0, 10), umur: umurPada_(String(p.TglLahir || ''), acuan), tingkat: p.Tingkat || '', kelas: p.Kelas || '', sabuk: p.Sabuk || '',
    sek: I.sek, doj: I.doj, wil: p.Wilayah || '', akun: p.AkunID || '', an: a.Nama || '', at: a.Tipe || '', st: I.st, n: nomor, entri: I.entri, kb: I.kb, bk: I.bk, ub: I.ub, gd: I.gd.length };
}
function cekpRingkas_(C) {
  const r = { master: C.pes.length, atlet: 0, disetujui: 0, menunggu: 0, ditolak: 0, belum: 0, putra: 0, putri: 0, entri: 0, kontingen: 0, sekolah: 0, dojo: 0, bioKurang: 0, berkasKurang: 0, lengkap: 0, ganda: 0, ubah: 0, official: 0, kuota: C.ev ? Number(C.ev.Kuota || 0) : 0 };
  const ak = {}, sk = {}, dj = {};
  C.pes.forEach(function (p) {
    const I = C.info[p.ID]; r.ubah += I.ub; r[I.st]++;
    if (!I.daftar) return;
    r.atlet++; if (p.JK === 'L') r.putra++; else if (p.JK === 'P') r.putri++;
    r.entri += I.entri; if (p.AkunID) ak[p.AkunID] = 1; if (I.sek) sk[normNama_(I.sek)] = 1; if (I.doj) dj[normNama_(I.doj)] = 1;
    if (I.kb.length) r.bioKurang++; if (I.bk.length) r.berkasKurang++; if (!I.kb.length && !I.bk.length) r.lengkap++; if (I.gd.length) r.ganda++;
  });
  r.kontingen = Object.keys(ak).length; r.sekolah = Object.keys(sk).length; r.dojo = Object.keys(dj).length;
  if (C.evId) { const o = {}; readSheet_('Pengajuan').forEach(function (g) { if (g.EventID === C.evId && g.Status !== 'ditolak') String(g.OfficialIDs || '').split(',').forEach(function (i) { if (i) o[i] = 1; }); }); r.official = Object.keys(o).length; }
  else r.official = readSheet_('Official').length;
  return r;
}
const CEKP_RANK = { belum: 0, ditolak: 1, menunggu: 2, disetujui: 3 };
function apiPesertaCek_(ctx, d) {
  d = d || {}; const evId = String(d.eventId || ''), C = cekpKonteks_(evId), f = cekpFilter_(d);
  const ids = C.pes.filter(function (p) { return cekpLolos_(p, C.info[p.ID], f, C); });
  const nm = function (a, b) { return String(a.Nama).localeCompare(String(b.Nama), 'id') || (a.ID < b.ID ? -1 : 1); };
  if (f.urut === 'sekolah') ids.sort(function (a, b) { return C.info[a.ID].sek.localeCompare(C.info[b.ID].sek, 'id') || nm(a, b); });
  else if (f.urut === 'terbaru') ids.sort(function (a, b) { return String(b.Dibuat || '').localeCompare(String(a.Dibuat || '')) || (a.ID < b.ID ? 1 : -1); });
  else if (f.urut === 'status') ids.sort(function (a, b) { return CEKP_RANK[C.info[b.ID].st] - CEKP_RANK[C.info[a.ID].st] || nm(a, b); });
  else ids.sort(nm);
  const per = Math.max(10, Math.min(CEKP_PER_MAKS, Math.floor(Number(d.per)) || 50)), total = ids.length, maks = Math.max(1, Math.ceil(total / per)), hal = Math.max(1, Math.min(maks, Math.floor(Number(d.hal)) || 1));
  return ok_({ event: C.ev ? { id: C.ev.ID, nama: C.ev.Nama, kode: C.ev.Kode, kuota: Number(C.ev.Kuota || 0) } : null, ringkas: cekpRingkas_(C), total: total, hal: hal, per: per,
    baris: ids.slice((hal - 1) * per, hal * per).map(function (p) { return cekpBaris_(p, C); }), dibuat: nowStr_() });
}

const CEKP_KELOMPOK = ['sekolah', 'dojo', 'akun', 'nomor', 'cabor', 'wilayah', 'tingkat', 'jk'];
function apiPesertaRekap_(ctx, d) {
  d = d || {}; const evId = String(d.eventId || ''), kel = CEKP_KELOMPOK.indexOf(String(d.kelompok || '')) >= 0 ? String(d.kelompok) : 'sekolah', C = cekpKonteks_(evId);
  const G = {}, ambil = function (key, nama, sub, extra) {
    return G[key] || (G[key] = Object.assign({ k: key, nama: nama, sub: sub || '', atlet: 0, putra: 0, putri: 0, entri: 0, disetujui: 0, menunggu: 0, kb: 0, bk: 0 }, extra || {}));
  };
  const SJK = { L: 'Putra', P: 'Putri' };
  C.pes.forEach(function (p) {
    const I = C.info[p.ID]; if (!I.daftar) return;
    const bagian = [];   // [kunci, nama, sub, entri, status, extra]
    if (kel === 'sekolah') bagian.push([I.sek ? normNama_(I.sek) : '-', I.sek || '(tanpa sekolah)', p.Wilayah || '', I.entri, I.st]);
    else if (kel === 'dojo') bagian.push([I.doj ? normNama_(I.doj) : '-', I.doj || '(tanpa dojo)', '', I.entri, I.st]);
    else if (kel === 'akun') { const a = C.akun[p.AkunID] || {}; bagian.push([p.AkunID || '-', a.Nama || '(tanpa akun)', (a.Tipe || '') + (a.Wilayah ? ' · ' + a.Wilayah : ''), I.entri, I.st]); }
    else if (kel === 'wilayah') bagian.push([clean_(p.Wilayah, 60) || '-', clean_(p.Wilayah, 60) || '(tanpa wilayah)', '', I.entri, I.st]);
    else if (kel === 'tingkat') bagian.push([p.Tingkat || '-', p.Tingkat || '(tanpa tingkat)', '', I.entri, I.st]);
    else if (kel === 'jk') bagian.push([p.JK || '-', SJK[p.JK] || '(belum diisi)', '', I.entri, I.st]);
    else {
      const per = {};   // kunci → { entri, st }
      (C.regOf[p.ID] || []).forEach(function (r) {
        if (r.Status === 'ditolak') return;
        String(r.KategoriIDs || '').split(',').forEach(function (k) {
          k = k.trim(); const kt = C.kats[k]; if (!k || !kt) return;
          const key = kel === 'nomor' ? k : (kt.CaborID || '-'), o = per[key] || (per[key] = { entri: 0, st: 'menunggu', kt: kt });
          o.entri++; if (r.Status === 'disetujui') o.st = 'disetujui';
        });
      });
      Object.keys(per).forEach(function (key) {
        const o = per[key], kt = o.kt, cb = C.cabor[kt.CaborID] || {}, ev = C.evs[kt.EventID] || {};
        if (kel === 'nomor') bagian.push([key, String(kt.Nama).split(' · ').pop(), (ev.Kode || ev.Nama || '') + (cb.Nama ? ' · ' + cb.Nama : ''), o.entri, o.st, { kode: kt.Kode || '', kuota: Number(kt.Kuota || 0), tim: isTim_(kt) ? 1 : 0 }]);
        else bagian.push([key, cb.Nama || '(tanpa cabor)', '', o.entri, o.st]);
      });
    }
    bagian.forEach(function (b) {
      const o = ambil(b[0], b[1], b[2], b[5]);
      o.atlet++; if (p.JK === 'L') o.putra++; else if (p.JK === 'P') o.putri++;
      o.entri += b[3]; if (b[4] === 'disetujui') o.disetujui++; else o.menunggu++;
      if (I.kb.length) o.kb++; if (I.bk.length) o.bk++;
    });
  });
  if (kel === 'nomor' && evId) Object.keys(C.kats).forEach(function (k) {   // nomor yang belum ada pesertanya ikut tampil (0)
    const kt = C.kats[k]; if (kt.EventID !== evId || G[k]) return; const cb = C.cabor[kt.CaborID] || {}, ev = C.evs[kt.EventID] || {};
    ambil(k, String(kt.Nama).split(' · ').pop(), (ev.Kode || ev.Nama || '') + (cb.Nama ? ' · ' + cb.Nama : ''), { kode: kt.Kode || '', kuota: Number(kt.Kuota || 0), tim: isTim_(kt) ? 1 : 0 });
  });
  const baris = Object.keys(G).map(function (k) { return G[k]; });
  baris.sort(function (a, b) { return b.atlet - a.atlet || String(a.nama).localeCompare(String(b.nama), 'id'); });
  const jumlah = { atlet: 0, putra: 0, putri: 0, entri: 0, disetujui: 0, menunggu: 0 };
  baris.forEach(function (b) { Object.keys(jumlah).forEach(function (k) { jumlah[k] += b[k]; }); });
  return ok_({ kelompok: kel, event: C.ev ? { id: C.ev.ID, nama: C.ev.Nama } : null, baris: baris.slice(0, 3000), banyak: baris.length, jumlah: jumlah, atletUnik: cekpRingkas_(C).atlet,
    catatan: kel === 'nomor' || kel === 'cabor' ? 'Satu atlet yang ikut beberapa ' + (kel === 'nomor' ? 'nomor' : 'cabor') + ' dihitung di setiap barisnya; jumlah baris bisa melebihi total atlet.' : '', dibuat: nowStr_() });
}

function cekpFull_(p) {
  const o = { ID: p.ID, Dibuat: p.Dibuat || '', AkunID: p.AkunID || '', Foto: p.Foto ? 1 : 0 };
  CEKP_EDIT.forEach(function (k) { o[k] = k === 'NIKKenshi' ? String(p.NIKKenshi || p.NoKTA || '') : k === 'TglLahir' ? String(p.TglLahir || '').slice(0, 10) : String(p[k] || ''); });
  return o;
}
function apiPesertaDetail_(ctx, d) {
  const p = readSheet_('Peserta').filter(function (x) { return x.ID === String((d || {}).id || ''); })[0]; if (!p) return fail_('Peserta tidak ditemukan.');
  const C = cekpKonteks_(''), I = C.info[p.ID], a = C.akun[p.AkunID] || {}, katt = C.kats;
  const daftar = readSheet_('Pendaftaran').filter(function (r) { return r.PesertaID === p.ID; }).map(function (r) {
    const ev = C.evs[r.EventID] || {}, tim = jsonAman_(r.Tim, {});
    return { id: r.ID, eventId: r.EventID, event: ev.Nama || r.EventID, kode: ev.Kode || '', status: r.Status, pengajuan: r.PengajuanID || '', waktu: r.Waktu || '',
      nomor: String(r.KategoriIDs || '').split(',').map(function (k) { k = k.trim(); const kt = katt[k]; return k ? { id: k, nama: kt ? (kt.Kode ? kt.Kode + ' · ' : '') + String(kt.Nama).split(' · ').pop() : k, tim: tim[k] || '' } : null; }).filter(Boolean) };
  });
  const ubah = readSheet_('UbahData').filter(function (u) { return u.PesertaID === p.ID && u.Status === 'menunggu'; }).map(function (u) { return { id: u.ID, waktu: u.Waktu, jenis: u.Jenis, alasan: u.Alasan, isian: Object.keys(jsonAman_(u.Data, {}).diff || {}).length }; });
  const ganda = I.gd.map(function (id) { const q = byId_(C.pes)[id] || {}; return { id: id, nama: q.Nama, sek: (C.info[id] || {}).sek || '', akun: (C.akun[q.AkunID] || {}).Nama || '' }; });
  const kartu = readSheet_('IDCard').filter(function (c) { return c.RefTipe === 'peserta' && c.RefID === p.ID && c.Status === 'aktif'; }).length;
  const hasil = readSheet_('Hasil').filter(function (h) { return h.PesertaID === p.ID; }).length;
  const sert = readSheet_('Sertifikat').filter(function (s) { return s.PesertaID === p.ID; }).length;
  return ok_({ peserta: cekpFull_(p), akun: { id: a.ID || '', nama: a.Nama || '', tipe: a.Tipe || '', email: a.Email || '', telp: a.Telp || '', wilayah: a.Wilayah || '' }, daftar: daftar, kb: I.kb, bk: I.bk, ubah: ubah, ganda: ganda,
    kartu: kartu, hasil: hasil, sert: sert, terkunci: atletTerkunci_(p.ID), wajib: C.wajib.map(function (k) { return DOK_DEF[k] || k; }) });
}

/** Isian dianggap berubah hanya bila nilai kirimannya berbeda dari yang tersimpan → data lama yang kurang rapi tidak menghalangi perbaikan isian lain. */
function cekpAsal_(p, k) {
  if (k === 'NIKKenshi') return String(p.NIKKenshi || p.NoKTA || '').trim();
  if (k === 'TglLahir') return String(p.TglLahir || '').slice(0, 10);
  return String(p[k] === undefined || p[k] === null ? '' : p[k]).trim();
}
function cekpSiapkan_(p, data, semua) {
  data = data || {};
  const g = function (k) { return Object.prototype.hasOwnProperty.call(data, k); }, kirim = function (k) { return String(data[k] === undefined || data[k] === null ? '' : data[k]).trim(); };
  const berubah = function (k) { return g(k) && kirim(k) !== cekpAsal_(p, k); };
  const rec = Object.assign({}, p), galat = [], warn = [], digit = function (v, n) { return clean_(v, n).replace(/\D/g, ''); }, lain = semua.filter(function (x) { return x.ID !== p.ID; });
  if (berubah('Nama')) { rec.Nama = clean_(data.Nama, 100).replace(/\s+/g, ' '); if (rec.Nama.length < 2) galat.push('Nama wajib diisi (minimal 2 huruf).'); }
  if (berubah('NIK')) {
    rec.NIK = digit(data.NIK, 24); if (rec.NIK && rec.NIK.length !== 16) galat.push('NIK harus 16 digit angka.');
    const o = rec.NIK && lain.filter(function (x) { return x.NIK === rec.NIK; })[0]; if (o) galat.push('NIK sudah dipakai atlet lain: ' + o.Nama + ' (' + o.ID + ').');
  }
  if (berubah('NISN')) {
    rec.NISN = digit(data.NISN, 14); if (rec.NISN && rec.NISN.length !== 10) galat.push('NISN harus 10 digit angka.');
    const o = rec.NISN && lain.filter(function (x) { return x.NISN === rec.NISN; })[0]; if (o) galat.push('NISN sudah dipakai atlet lain: ' + o.Nama + ' (' + o.ID + ').');
  }
  if (berubah('NIKKenshi')) {
    rec.NIKKenshi = clean_(data.NIKKenshi, 40); rec.NoKTA = rec.NIKKenshi;
    const o = rec.NIKKenshi && lain.filter(function (x) { return (x.NoKTA && x.NoKTA.toLowerCase() === rec.NIKKenshi.toLowerCase()) || (x.NIKKenshi && x.NIKKenshi.toLowerCase() === rec.NIKKenshi.toLowerCase()); })[0];
    if (o) galat.push('No. KTA / NIK kenshi sudah dipakai atlet lain: ' + o.Nama + ' (' + o.ID + ').');
  }
  if (berubah('TempatLahir')) rec.TempatLahir = clean_(data.TempatLahir, 60);
  if (berubah('TglLahir')) {
    const v = clean_(data.TglLahir, 10); rec.TglLahir = v;
    if (v) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v), dt = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      if (!m || dt.getUTCFullYear() !== +m[1] || dt.getUTCMonth() !== +m[2] - 1 || dt.getUTCDate() !== +m[3]) galat.push('Tanggal lahir tidak valid (format tahun-bulan-tanggal).');
      else if (v > todayStr_()) galat.push('Tanggal lahir tidak boleh di masa depan.');
      else { const u = umurPada_(v, todayStr_()); if (u < 4 || u > 20) warn.push('Tanggal lahir menghasilkan umur ' + u + ' tahun — tidak lazim untuk peserta pelajar. Periksa kembali.'); }
    }
  }
  if (berubah('JK')) { const v = kirim('JK'); if (v && v !== 'L' && v !== 'P') galat.push('Jenis kelamin harus L atau P.'); rec.JK = v; }
  if (berubah('Tingkat')) { const v = kirim('Tingkat'); if (v && !KELAS_TINGKAT[v]) galat.push('Tingkat harus SD, SMP, atau SMA.'); rec.Tingkat = v; }
  if (berubah('Kelas')) { const v = clean_(data.Kelas, 3).replace(/\D/g, ''); if (kirim('Kelas') && !(Number(v) >= 1 && Number(v) <= 12)) galat.push('Kelas harus angka 1–12.'); rec.Kelas = v; }
  if ((berubah('Tingkat') || berubah('Kelas')) && rec.Tingkat && KELAS_TINGKAT[rec.Tingkat] && rec.Kelas) {
    const r = KELAS_TINGKAT[rec.Tingkat]; if (Number(rec.Kelas) < r[0] || Number(rec.Kelas) > r[1]) galat.push('Kelas ' + rec.Kelas + ' tidak sesuai tingkat ' + rec.Tingkat + ' (kelas ' + r[0] + '–' + r[1] + ').');
  }
  if (berubah('SekolahNama')) rec.SekolahNama = clean_(data.SekolahNama, 120);
  if (berubah('Wilayah')) rec.Wilayah = clean_(data.Wilayah, 60);
  if (berubah('DojoNama')) rec.DojoNama = clean_(data.DojoNama, 120);
  if (berubah('Sabuk')) {
    const v = clean_(data.Sabuk, 20); if (v && !/^(kyu|geup|kup|sabuk|dan|poom|tingkat)\b/i.test(v)) galat.push('Format tingkatan/sabuk tidak dikenal (contoh: Kyu 5, Geup 3, Dan 1).');
    rec.Sabuk = normSabuk_(v);
  }
  if (berubah('Berat')) { const v = clean_(data.Berat, 6); if (v && !(Number(v.replace(',', '.')) > 0 && Number(v.replace(',', '.')) < 200)) galat.push('Berat badan tidak valid.'); rec.Berat = v; }
  ['Telp', 'TelpOrtu'].forEach(function (k) {
    if (!berubah(k)) return; const mentah = String(data[k] === undefined || data[k] === null ? '' : data[k]).trim(), h = normHp_(mentah);
    if (h === null || (mentah && !h)) galat.push('No. HP ' + (k === 'Telp' ? 'atlet' : 'orang tua/wali') + ' tidak valid (contoh 081234567890).'); else rec[k] = h;
  });
  if (berubah('NamaOrtu')) rec.NamaOrtu = clean_(data.NamaOrtu, 100);
  if (berubah('Email')) { const v = clean_(data.Email, 120).toLowerCase(); if (v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) galat.push('Email tidak valid.'); rec.Email = v; }
  const diff = {};
  CEKP_EDIT.forEach(function (k) { const a = cekpAsal_(p, k), b = cekpAsal_(rec, k); if (a !== b) diff[k] = [a, b]; });
  return { rec: rec, galat: galat, warn: warn, diff: diff };
}
/** Dampak perubahan pada data lain. t: 'warn' (perlu perhatian) | 'info'. */
function cekpCariId_(sheet, nama) {
  const n = normNama_(nama); if (!n) return '';
  const ex = readSheet_(sheet).filter(function (s) { return normNama_(s.Nama) === n; })[0]; return ex ? ex.ID : '';
}
function cekpDampak_(p, rec0, diff, semua) {
  const rec = Object.assign({}, rec0); if (diff.SekolahNama) rec.SekolahID = cekpCariId_('Sekolah', rec.SekolahNama);   // tanpa membuat baris Sekolah baru
  const out = [], kk = Object.keys(diff), ada = function () { for (let i = 0; i < arguments.length; i++) if (diff[arguments[i]]) return true; return false; };
  const regs = readSheet_('Pendaftaran').filter(function (r) { return r.PesertaID === p.ID; }), evs = byId_(readSheet_('Event')), kats = byId_(readSheet_('Kategori')), cabor = byId_(readSheet_('Cabor')), pes = byId_(semua);
  if (ada('JK', 'Kelas', 'Sabuk', 'TglLahir', 'Berat')) {
    regs.forEach(function (r) {
      if (r.Status === 'ditolak') return; const ev = evs[r.EventID];
      String(r.KategoriIDs || '').split(',').forEach(function (kid) {
        const k = kats[kid.trim()]; if (!k) return; const sy = syaratNomor_(k, cabor[k.CaborID]);
        const brt = sy.berat ? (r.Berat || rec.Berat) : undefined, baru = layak_(k, rec, ev, brt), lama = layak_(k, p, ev, sy.berat ? (r.Berat || p.Berat) : undefined);
        if (baru && baru !== lama) out.push({ t: 'warn', x: 'Tidak memenuhi syarat nomor "' + String(k.Nama).split(' · ').pop() + '" (' + ((ev || {}).Nama || r.EventID) + '): ' + baru + (lama ? ' (sebelumnya sudah tidak sesuai karena ' + lama + ')' : ' — sebelumnya memenuhi') + '.' });
      });
    });
  }
  if (ada('SekolahNama', 'Kelas', 'Tingkat')) {
    regs.forEach(function (r) {
      if (r.Status === 'ditolak') return; const tim = jsonAman_(r.Tim, {});
      Object.keys(tim).forEach(function (kid) {
        const k = kats[kid], lb = String(tim[kid] || ''); if (!k || !lb) return;
        if (/^Luar \[/.test(lb)) { if (ada('SekolahNama')) out.push({ t: 'info', x: 'Nomor tim "' + String(k.Nama).split(' · ').pop() + '" dicatat sebagai tim akun mandiri; label tim masih memuat nama sekolah lama.' }); return; }
        const rekan = readSheet_('Pendaftaran').filter(function (x) { return x.EventID === r.EventID && x.PesertaID !== p.ID && x.Status !== 'ditolak' && String(jsonAman_(x.Tim, {})[kid] || '') === lb; }).map(function (x) { return pes[x.PesertaID]; }).filter(Boolean);
        if (!rekan.length) return;
        const sebelum = cekAnggotaTim_(k, [p].concat(rekan), lb).length, sesudah = cekAnggotaTim_(k, [rec].concat(rekan), lb);
        if (sesudah.length && !sebelum) out.push({ t: 'warn', x: 'Aturan tim terlanggar setelah perubahan — ' + sesudah[0] });
      });
    });
  }
  if (ada('Nama', 'SekolahNama', 'DojoNama')) {
    const kartu = readSheet_('IDCard').filter(function (c) { return c.RefTipe === 'peserta' && c.RefID === p.ID && c.Status === 'aktif'; }).length;
    if (kartu) out.push({ t: 'info', x: kartu + ' ID card akan diperbarui otomatis (nomor kartu tetap).' });
    const hasil = readSheet_('Hasil').filter(function (h) { return h.PesertaID === p.ID && Number(h.Peringkat) >= 1 && Number(h.Peringkat) <= 3; }).length;
    if (hasil) out.push({ t: ada('SekolahNama', 'DojoNama') ? 'warn' : 'info', x: 'Atlet ini punya ' + hasil + ' hasil podium — klasemen medali dihitung ulang' + (ada('SekolahNama', 'DojoNama') ? '; medali berpindah ke sekolah/dojo yang baru.' : '.') });
    const sert = readSheet_('Sertifikat').filter(function (s) { return s.PesertaID === p.ID; });
    if (sert.length) out.push({ t: 'info', x: sert.length + ' sertifikat digital ikut menampilkan data baru saat dibuka/diunduh. Sertifikat yang sudah dicetak tidak berubah — terbitkan ulang bila perlu.' });
  }
  const mn = readSheet_('UbahData').filter(function (u) { return u.PesertaID === p.ID && u.Status === 'menunggu'; }).length;
  if (mn) out.push({ t: 'warn', x: 'Masih ada ' + mn + ' pengajuan perubahan biodata dari akun yang menunggu pemeriksaan. Periksa di menu Perubahan Biodata agar tidak saling menimpa.' });
  if (kk.length && atletTerkunci_(p.ID)) out.push({ t: 'info', x: 'Atlet sudah disahkan. Perubahan langsung oleh panitia ini dicatat di Log aktivitas.' });
  const t = String(rec.TglLahir || '').slice(0, 10);
  if ((diff.Nama || diff.TglLahir) && t) {
    const k = normNama_(rec.Nama), g = semua.filter(function (x) { return x.ID !== p.ID && normNama_(x.Nama) === k && String(x.TglLahir || '').slice(0, 10) === t; })[0];
    if (g) out.push({ t: 'warn', x: 'Nama dan tanggal lahir sama dengan ' + g.Nama + ' (' + g.ID + ') — kemungkinan data ganda.' });
  }
  return out;
}
function cekpUbahDiff_(diff) { return Object.keys(diff).map(function (k) { return { k: k, l: CEKP_LABEL[k] || k, a: diff[k][0], b: diff[k][1] }; }); }
function apiPesertaPeriksa_(ctx, d) {
  d = d || {}; const semua = readSheet_('Peserta'), p = semua.filter(function (x) { return x.ID === String(d.id || ''); })[0]; if (!p) return fail_('Peserta tidak ditemukan.');
  const s = cekpSiapkan_(p, d.data, semua);
  if (s.galat.length) return fail_(s.galat.slice(0, 4).join(' • '), { errors: s.galat });
  if (!Object.keys(s.diff).length) return fail_('Tidak ada data yang berubah.');
  return ok_({ diff: cekpUbahDiff_(s.diff), dampak: s.warn.map(function (x) { return { t: 'warn', x: x }; }).concat(cekpDampak_(p, s.rec, s.diff, semua)) });
}
function apiPesertaUbah_(ctx, d) {
  d = d || {}; const semua = readSheet_('Peserta'), p = semua.filter(function (x) { return x.ID === String(d.id || ''); })[0]; if (!p) return fail_('Peserta tidak ditemukan.');
  const s = cekpSiapkan_(p, d.data, semua);
  if (s.galat.length) return fail_(s.galat.slice(0, 4).join(' • '), { errors: s.galat });
  const diff = s.diff, kk = Object.keys(diff); if (!kk.length) return fail_('Tidak ada data yang berubah.');
  const dampak = s.warn.map(function (x) { return { t: 'warn', x: x }; }).concat(cekpDampak_(p, s.rec, diff, semua)), rec = s.rec;
  if (diff.SekolahNama || diff.Wilayah || (!rec.SekolahID && rec.SekolahNama)) rec.SekolahID = rec.SekolahNama ? cariAtauBuat_('Sekolah', 'SKL', rec.SekolahNama, rec.Wilayah) : '';
  if (diff.DojoNama || (!rec.DojoID && rec.DojoNama)) rec.DojoID = rec.DojoNama ? cariAtauBuat_('Dojo', 'DJO', rec.DojoNama, '') : '';
  if (rec.SekolahID) { const sk = byId_(readSheet_('Sekolah'))[rec.SekolahID]; if (sk) rec.SekolahNama = sk.Nama; }   // pakai nama baku bila sekolah/dojo sudah ada (tanpa variasi huruf)
  if (rec.DojoID) { const dj = byId_(readSheet_('Dojo'))[rec.DojoID]; if (dj) rec.DojoNama = dj.Nama; }
  upsertRows_('Peserta', [rec]);
  let kartu = 0, medali = false;
  if (diff.Nama || diff.SekolahNama || diff.DojoNama) {
    const evs = {}; readSheet_('IDCard').forEach(function (c) { if (c.RefTipe === 'peserta' && c.RefID === p.ID && c.Status === 'aktif') evs[c.EventID] = 1; });
    Object.keys(evs).forEach(function (e) { try { const r = syncIdCards_(e, ctx.me.email); kartu += r.diperbarui; } catch (x) { console.warn('ID card: ' + x.message); } });
    if (readSheet_('Hasil').some(function (h) { return h.PesertaID === p.ID; })) { rebuildMedali_(); medali = true; }
  }
  catat_(ctx, 'Peserta:' + p.ID, ('ubah ' + (p.Nama === rec.Nama ? rec.Nama : p.Nama + ' → ' + rec.Nama) + ': ' + kk.map(function (k) {
    return (CEKP_LABEL[k] || k) + (CEKP_PRIBADI.indexOf(k) >= 0 ? '' : ' (' + clean_(diff[k][0], 30) + ' → ' + clean_(diff[k][1], 30) + ')');
  }).join(', ')).slice(0, 280));
  return ok_({ rec: rec, id: p.ID, diff: cekpUbahDiff_(diff).map(function (x) { return x.k; }), dampak: dampak, kartu: kartu, medali: medali }, 'Data ' + rec.Nama + ' diperbarui (' + kk.length + ' isian).' + (kartu ? ' ' + kartu + ' ID card ikut diperbarui.' : '') + (medali ? ' Klasemen medali dihitung ulang.' : ''));
}
