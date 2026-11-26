/**
 * ============================================================
 * SKALA BESAR — banyak event berjalan bersamaan (mis. 10 event × 3.000 atlet)
 *   1. Cache terkompresi (gzip) → tabel puluhan ribu baris tetap muat di CacheService
 *   2. Tulis-langsung ke cache (write-through) → setelah simpan, pembaca berikut tidak membaca ulang sheet
 *   3. Versi per event (EV_<id>) → skor baru di event A tidak membuat data event B diunduh ulang
 *   4. Data publik dipecah: INTI (kecil, semua halaman) + SHARD per event + INDEKS atlet (dimuat bila perlu)
 *   5. Kemasan kolom (columnar) → nama kolom tidak diulang di setiap baris
 *   6. Panel admin dimuat per event (lingkup), bukan seluruh data sekaligus
 * Data suci: tidak ada sheet/kolom yang ditambah atau diubah.
 * ============================================================
 */

// ── 1. Cache terkompresi ──
const Z_POTONG = 90000, Z_MAKS = 110, Z_AMBANG = 30000;
function zPut_(key, str, ttl) {
  try {
    let isi = String(str), z = '';
    if (isi.length > Z_AMBANG) { isi = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(isi, 'text/plain')).getBytes()); z = 'z'; }
    const n = Math.ceil(isi.length / Z_POTONG) || 1; if (n > Z_MAKS) return false;
    const o = {}; for (let i = 0; i < n; i++) o[key + '_' + i] = isi.substr(i * Z_POTONG, Z_POTONG);
    o[key + '_n'] = n + z;
    CacheService.getScriptCache().putAll(o, ttl || 21600);
    return true;
  } catch (e) { return false; }
}
function zBuka_(isi, z) {
  if (!z) return isi;
  return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(isi), 'application/x-gzip')).getDataAsString();
}
/** Ambil banyak kunci besar dengan 2× getAll. Hasil: { kunci: string }. */
function zGetBanyak_(keys) {
  const out = {}; if (!keys.length) return out;
  try {
    const c = CacheService.getScriptCache(), head = c.getAll(keys.map(function (k) { return k + '_n'; })), bagian = [], info = {};
    keys.forEach(function (k) { const h = head[k + '_n']; if (!h) return; const n = parseInt(h, 10), z = /z$/.test(h); info[k] = { n: n, z: z }; for (let i = 0; i < n; i++) bagian.push(k + '_' + i); });
    const isi = {};
    for (let i = 0; i < bagian.length; i += 500) Object.assign(isi, c.getAll(bagian.slice(i, i + 500)));
    Object.keys(info).forEach(function (k) {
      let s = ''; for (let i = 0; i < info[k].n; i++) { const v = isi[k + '_' + i]; if (v === undefined || v === null) return; s += v; }
      try { out[k] = zBuka_(s, info[k].z); } catch (e) {}
    });
  } catch (e) {}
  return out;
}
function zGet_(key) { return zGetBanyak_([key])[key] || null; }

// ── 2. Tabel terkemas + tulis-langsung ke cache ──
// Bentuk cache tabel: JSON array-of-arrays urut SKEMA (tanpa nama kolom).
let _RAW = {}, _WT = {};
function kemasTabel_(name, rows) { const H = SKEMA[name]; return JSON.stringify(rows.map(function (r) { return H.map(function (h) { return r[h] === undefined || r[h] === null ? '' : String(r[h]); }); })); }
function bukaTabel_(name, packed) {
  const H = SKEMA[name], lc = H.length;
  return JSON.parse(packed).map(function (a) { const o = {}; for (let i = 0; i < lc; i++) o[H[i]] = a[i] === undefined || a[i] === null ? '' : String(a[i]); return o; });
}
/** Baris siap tulis → bentuk yang akan terbaca kembali (string; angka uang dinormalkan di mode Supabase). */
function barisBaku_(name, row) {
  const num = dbMode_() === 'supabase' ? (SB_NUMERIK[name] || []) : [];
  return SKEMA[name].map(function (h, i) {
    let v = row[i]; v = v === undefined || v === null ? '' : String(v);
    if (num.length && v !== '' && num.indexOf(h) >= 0) { const n = angkaSb_(v); v = n === null ? '' : String(n); }
    return v;
  });
}
/** Terapkan perubahan ke salinan tabel di memori; hanya saat memegang kunci (semua penulis berurutan). */
function rawUbah_(name, fn) {
  if (TANPA_CACHE[name] || !_RAW[name] || !_LOCKED) { delete _RAW[name]; return; }
  _RAW[name] = JSON.stringify(fn(JSON.parse(_RAW[name]))); _WT[name] = 1;
}
/** Simpan cache tabel hasil tulis-langsung. Dipanggil SETELAH kunci dilepas (tidak menahan penulis lain). */
function tulisTertunda_() {
  const wt = _WT; _WT = {};
  Object.keys(wt).forEach(function (n) { if (_RAW[n]) simpanCacheTabel_(n, _RAW[n]); });
}
/** Setelah mendapat kunci: semua yang dibaca sebelumnya mungkin sudah basi → baca ulang versi & tabel. */
function segarkanSetelahKunci_() {
  _PROP_MEMO = null; _RAW = {};
  Object.keys(_MEMO).forEach(function (k) { if (k !== 'ss') delete _MEMO[k]; });
}

// ── 3. Versi per event ──
const TABEL_EVENT = { Pendaftaran: 1, Skor: 1, Pertandingan: 1, Sertifikat: 1, Acara: 1 };
const PES_PUBLIK = ['NoKTA', 'Nama', 'TglLahir', 'JK', 'SekolahID', 'DojoID', 'Sabuk', 'Foto', 'Bio', 'Tingkat', 'Wilayah'];
function verEvent_(id) { return String(prop_('EV_' + id, '0')) + '.' + String(prop_('EV_SEMUA', '0')); }
function tandaiEvent_(ids) {
  const v = Date.now().toString(36) + acak_(3, 'abcdefghjkmnpqrstuvwxyz23456789'), o = {};
  ids.forEach(function (id) { if (id) o[id === '*' ? 'EV_SEMUA' : 'EV_' + id] = v; });
  if (Object.keys(o).length) setProps_(o);
}
/** Event mana yang berubah karena tulisan ini. lama/baru = array baris (urut SKEMA) atau null. */
function eventBerubah_(name, lama, barisBaru, mode) {
  if (TABEL_EVENT[name]) {
    const ix = SKEMA[name].indexOf('EventID'), ev = {};
    if (mode === 'rewrite') {
      if (!lama) return ['*'];
      const sidik = function (arr) { const m = {}; arr.forEach(function (r) { (m[r[ix]] = m[r[ix]] || []).push(JSON.stringify(r)); }); Object.keys(m).forEach(function (k) { m[k] = m[k].join('\n'); }); return m; };
      const a = sidik(lama), b = sidik(barisBaru);
      Object.keys(a).concat(Object.keys(b)).forEach(function (k) { if (a[k] !== b[k]) ev[k] = 1; });
    } else {
      barisBaru.forEach(function (r) { ev[r[ix]] = 1; });
      if (lama) { const pos = {}; lama.forEach(function (r) { pos[r[0]] = r[ix]; }); barisBaru.forEach(function (r) { if (pos[r[0]] !== undefined) ev[pos[r[0]]] = 1; }); }
    }
    return Object.keys(ev);
  }
  if (name === 'Peserta' || name === 'Akun') {
    // Hanya perubahan data yang tampil publik pada atlet/akun yang SUDAH ikut event yang memengaruhi data event.
    const H = SKEMA[name], kolom = name === 'Peserta' ? PES_PUBLIK : ['Nama'], ids = {};
    if (mode === 'append') return [];                        // baris baru: belum ikut event mana pun
    if (mode === 'rewrite') return ['*'];
    const lamaIx = {}; (lama || []).forEach(function (r) { lamaIx[r[0]] = r; });
    barisBaru.forEach(function (r) {
      const l = lamaIx[r[0]];
      if (!lama) { ids[r[0]] = 1; return; }
      if (!l) return;                                         // baris baru: belum ikut event mana pun
      if (kolom.some(function (c) { const i = H.indexOf(c); return String(l[i]) !== String(r[i]); })) ids[r[0]] = 1;
    });
    if (!Object.keys(ids).length) return [];
    const kunci = name === 'Peserta' ? 'PesertaID' : 'AkunID', ev = {};
    readSheet_('Pendaftaran').forEach(function (p) { if (ids[p[kunci]]) ev[p.EventID] = 1; });
    return Object.keys(ev);
  }
  return [];
}
function catatTulis_(name, lama, barisBaru, mode) {
  const ev = eventBerubah_(name, lama, barisBaru, mode);
  if (ev.length) tandaiEvent_(ev);
}

// ── 4. Data publik: INTI + SHARD per event + INDEKS atlet ──
function pesPublik_(p) { return { ID: p.ID, KTAm: maskKTA_(p.NoKTA), Nama: p.Nama, JK: p.JK, Umur: hitungUmur_(p.TglLahir), SekolahID: p.SekolahID, DojoID: p.DojoID, Sabuk: p.Sabuk, Foto: p.Foto, Bio: p.Bio, Tk: p.Tingkat, Wil: p.Wilayah }; }
function ikutDari_(r, akun) { return { p: r.PesertaID, e: r.EventID, k: r.KategoriIDs, ai: r.AkunID, t: r.Tim && r.Tim !== '{}' ? r.Tim : '', a: (akun[r.AkunID] || {}).Nama || '', n: r.Entry && r.Entry !== '{}' ? r.Entry : '', r: r.Roster && r.Roster !== '{}' ? r.Roster : '' }; }
const LIVE_ST = { live: 1, selesai: 1, wo: 1 };

/** INTI: dipakai semua halaman. Tanpa daftar atlet/entri/skor lengkap. */
function bangunBootInti_() {
  prefetch_(['Pengaturan', 'Event', 'Kategori', 'Peserta', 'Pendaftaran', 'Sertifikat', 'Sekolah', 'Dojo', 'Pertandingan', 'Hasil', 'Berita', 'Dokumentasi', 'Akun', 'Cabor', 'Skor', 'Rekor', 'Unduhan', 'Sponsor', 'ArsipEvent', 'RiwayatKurasi']);
  const set = {}, sm = settingsMap_();
  SETTING_PUBLIK.forEach(function (k) { if (sm[k] !== undefined) set[k] = sm[k]; });
  const event = readSheet_('Event').filter(function (e) { return e.Status !== 'draft'; }), ev = byId_(event);
  const kategori = readSheet_('Kategori').filter(function (k) { return ev[k.EventID]; }), katIx = byId_(kategori);
  const pes = byId_(readSheet_('Peserta'));
  const reg = {}, regKat = {}, wilKat = {}, kur = {}, parTot = {};
  const K = function (id) { return kur[id] || (kur[id] = { at: {}, sek: {}, klub: {}, wil: {}, jj: {}, jk: { L: 0, P: 0 }, cab: {} }); };
  readSheet_('Pendaftaran').forEach(function (r) {
    if (r.Status === 'ditolak') return;
    reg[r.EventID] = (reg[r.EventID] || 0) + 1;
    const p = pes[r.PesertaID] || {}, w = p.Wilayah || '';
    String(r.KategoriIDs).split(',').forEach(function (k) { if (!k) return; regKat[k] = (regKat[k] || 0) + 1; if (w) (wilKat[k] = wilKat[k] || {})[w] = 1; });
    if (!ev[r.EventID] || r.Status !== 'disetujui') return;
    parTot[r.EventID + '|' + r.PesertaID] = 1;
    [K(''), K(r.EventID)].forEach(function (o) {
      if (!o.at[r.PesertaID]) {
        o.at[r.PesertaID] = 1; if (p.SekolahID) o.sek[p.SekolahID] = 1; if (p.DojoID) o.klub[p.DojoID] = 1;
        const wl = p.Wilayah || 'Tidak tercatat'; o.wil[wl] = (o.wil[wl] || 0) + 1;
        const t = p.Tingkat || 'Lainnya'; o.jj[t] = (o.jj[t] || 0) + 1; o.jk[p.JK === 'P' ? 'P' : 'L']++;
      }
      String(r.KategoriIDs).split(',').forEach(function (kid) { const c = (katIx[kid] || {}).CaborID; if (c) (o.cab[c] = o.cab[c] || {})[r.PesertaID] = 1; });
    });
  });
  const kurasi = {};
  Object.keys(kur).forEach(function (id) { const o = kur[id], cab = {}; Object.keys(o.cab).forEach(function (c) { cab[c] = Object.keys(o.cab[c]).length; }); kurasi[id] = { n: Object.keys(o.at).length, sek: Object.keys(o.sek).length, klub: Object.keys(o.klub).length, wil: o.wil, jj: o.jj, jk: o.jk, cab: cab }; });
  kurasi[''] = kurasi[''] || { n: 0, sek: 0, klub: 0, wil: {}, jj: {}, jk: { L: 0, P: 0 }, cab: {} };
  kurasi[''].par = Object.keys(parTot).length;
  const katWil = {}; Object.keys(wilKat).forEach(function (k) { katWil[k] = Object.keys(wilKat[k]).length; });
  // Hasil terbaru lintas event (ticker & beranda) + info per event
  const evInfo = {}; event.forEach(function (e) { evInfo[e.ID] = { v: verEvent_(e.ID), nM: 0, nS: 0 }; });
  const skor = readSheet_('Skor').filter(function (x) { if (!ev[x.EventID]) return false; evInfo[x.EventID].nS++; return x.Rank && +x.Rank <= 3 && x.Status !== 'DNS'; })
    .sort(function (a, b) { return String(b.Diperbarui).localeCompare(String(a.Diperbarui)); }).slice(0, 60);
  const mAll = readSheet_('Pertandingan').filter(function (m) { if (!ev[m.EventID]) return false; evInfo[m.EventID].nM++; return !!LIVE_ST[m.Status]; });
  const pertandingan = mAll.filter(function (m) { return m.Status === 'live'; }).concat(mAll.filter(function (m) { return m.Status !== 'live'; })
    .sort(function (a, b) { return String(b.Tanggal + b.Jam).localeCompare(String(a.Tanggal + a.Jam)); }).slice(0, 60));
  const hasil = readSheet_('Hasil'), rekor = readSheet_('Rekor'), inti = {};
  hasil.forEach(function (h) { inti[h.PesertaID] = 1; }); rekor.forEach(function (r) { inti[r.PesertaID] = 1; });
  skor.forEach(function (x) { inti[x.PesertaID] = 1; }); pertandingan.forEach(function (m) { inti[m.AkaID] = 1; inti[m.ShiroID] = 1; });
  const peserta = Object.keys(inti).map(function (id) { return pes[id]; }).filter(Boolean).map(pesPublik_);
  return {
    waktu: Date.now(), skala: 1, set: set, event: event, kategori: kategori, sekolah: readSheet_('Sekolah'), dojo: readSheet_('Dojo'),
    peserta: peserta, pertandingan: pertandingan, skor: skor, ikut: [], sert: {}, hasil: hasil, rekor: rekor,
    berita: readSheet_('Berita').filter(function (b) { return b.Status === 'publish'; }), dokumentasi: readSheet_('Dokumentasi'),
    cabor: readSheet_('Cabor').filter(function (c) { return c.Aktif !== 'FALSE'; }),
    unduhan: readSheet_('Unduhan').filter(function (u) { return !u.EventID || ev[u.EventID]; }),
    sponsor: readSheet_('Sponsor').filter(function (x) { return x.Aktif !== 'FALSE'; }),
    arsip: readSheet_('ArsipEvent').filter(function (x) { return x.Status === 'publish'; }),
    kurasiRw: readSheet_('RiwayatKurasi').filter(function (x) { return x.Status === 'publish'; }),
    reg: reg, regKat: regKat, katWil: katWil, kurasi: kurasi, evInfo: evInfo, appUrl: urlVerifikasi_(), sb: sbPublik_()
  };
}
/** SHARD: semua data satu event (peserta yang ikut, entri, skor, pertandingan, jumlah sertifikat). */
function bangunShard_(id) {
  prefetch_(['Event', 'Peserta', 'Pendaftaran', 'Skor', 'Pertandingan', 'Hasil', 'Akun', 'Sertifikat']);
  const e = byId_(readSheet_('Event'))[id];
  if (!e || e.Status === 'draft') return { id: id, peserta: [], ikut: [], skor: [], pertandingan: [], sert: {}, acara: [] };
  const akun = byId_(readSheet_('Akun')), pes = byId_(readSheet_('Peserta')), ikutP = {};
  const ikut = readSheet_('Pendaftaran').filter(function (r) { return r.EventID === id && r.Status === 'disetujui'; }).map(function (r) { ikutP[r.PesertaID] = 1; return ikutDari_(r, akun); });
  const skor = readSheet_('Skor').filter(function (x) { if (x.EventID !== id) return false; ikutP[x.PesertaID] = 1; return true; });
  const pertandingan = readSheet_('Pertandingan').filter(function (m) { if (m.EventID !== id) return false; ikutP[m.AkaID] = 1; ikutP[m.ShiroID] = 1; return true; });
  readSheet_('Hasil').forEach(function (h) { if (h.EventID === id) ikutP[h.PesertaID] = 1; });
  const sert = {}; readSheet_('Sertifikat').forEach(function (s) { if (ikutP[s.PesertaID]) sert[s.PesertaID] = (sert[s.PesertaID] || 0) + 1; });
  return { id: id, peserta: Object.keys(ikutP).map(function (pid) { return pes[pid]; }).filter(Boolean).map(pesPublik_), ikut: ikut, skor: skor, pertandingan: pertandingan, sert: sert,
    acara: readSheet_('Acara').filter(function (x) { return x.EventID === id && x.Publik !== 'FALSE'; }) };
}
/** INDEKS atlet: direktori semua atlet + event yang pernah diikuti (untuk profil) + jumlah sertifikat. */
function bangunIndeksAtlet_() {
  prefetch_(['Event', 'Peserta', 'Pendaftaran', 'Skor', 'Pertandingan', 'Hasil', 'Sertifikat']);
  const ev = {}; readSheet_('Event').forEach(function (e) { if (e.Status !== 'draft') ev[e.ID] = 1; });
  const ikut = {}, tambah = function (pid, eid) { if (!pid || !ev[eid]) return; (ikut[pid] = ikut[pid] || {})[eid] = 1; };
  readSheet_('Pendaftaran').forEach(function (r) { if (r.Status === 'disetujui') tambah(r.PesertaID, r.EventID); });
  readSheet_('Skor').forEach(function (x) { tambah(x.PesertaID, x.EventID); });
  readSheet_('Pertandingan').forEach(function (m) { tambah(m.AkaID, m.EventID); tambah(m.ShiroID, m.EventID); });
  readSheet_('Hasil').forEach(function (h) { tambah(h.PesertaID, h.EventID); });
  const sc = {}; readSheet_('Sertifikat').forEach(function (s) { sc[s.PesertaID] = (sc[s.PesertaID] || 0) + 1; });
  return { peserta: readSheet_('Peserta').map(function (p) { const o = pesPublik_(p); o.ev = Object.keys(ikut[p.ID] || {}).join(','); o.sc = sc[p.ID] || 0; return o; }) };
}
function verIndeks_() { return ['Peserta', 'Pendaftaran', 'Skor', 'Pertandingan', 'Hasil', 'Sertifikat', 'Event'].map(tvTabel_).join('.'); }
function shardJson_(id) {
  const v = verEvent_(id), key = 'sh' + sumberId_() + '_' + id + '_' + v;
  let s = zGet_(key); if (s) return s;
  const d = bangunShard_(id); d.ver = v; s = JSON.stringify(kemasData_(d)); zPut_(key, s, 21600);
  return s;
}
function indeksJson_() {
  const v = verIndeks_(), key = 'ai' + sumberId_() + '_' + v;
  let s = zGet_(key); if (s) return s;
  const d = bangunIndeksAtlet_(); d.ver = v; s = JSON.stringify(kemasData_(d)); zPut_(key, s, 21600);
  return s;
}
/** Endpoint GET ?action=event&id=…&ver=… dan ?action=atlet&ver=… (string JSON siap kirim). */
function shardRest_(id, known) {
  id = String(id || '').replace(/[^\w-]/g, '').slice(0, 60);
  if (!id) return JSON.stringify(fail_('ID event kosong.'));
  const v = verEvent_(id);
  if (known && known === v) return JSON.stringify(ok_({ unchanged: true, ver: v }));
  return '{"success":true,"message":"OK","data":{"ver":' + JSON.stringify(v) + ',"shard":' + shardJson_(id) + '}}';
}
function indeksRest_(known) {
  const v = verIndeks_();
  if (known && known === v) return JSON.stringify(ok_({ unchanged: true, ver: v }));
  return '{"success":true,"message":"OK","data":{"ver":' + JSON.stringify(v) + ',"indeks":' + indeksJson_() + '}}';
}

// ── 5. Kemasan kolom ──
/** Array objek seragam → { __c: [kolom], __r: [[nilai]] }. Browser membuka kembali menjadi objek yang sama. */
function kolom_(arr) {
  if (!Array.isArray(arr) || arr.length < 8 || !arr[0] || typeof arr[0] !== 'object' || Array.isArray(arr[0])) return arr;
  const c = Object.keys(arr[0]), n = c.length;
  for (let i = 0; i < arr.length; i++) { const r = arr[i]; if (!r || typeof r !== 'object' || Object.keys(r).length !== n) return arr; }
  return { __c: c, __r: arr.map(function (r) { return c.map(function (k) { return r[k] === undefined ? null : r[k]; }); }) };
}
function kemasData_(o) { const out = {}; Object.keys(o).forEach(function (k) { out[k] = kolom_(o[k]); }); return out; }

// ── 6. Lingkup admin per event ──
const ADM_LINGKUP = { Pendaftaran: 'EventID', Pengajuan: 'EventID', Tagihan: 'EventID', Skor: 'EventID', Pertandingan: 'EventID', Sertifikat: 'EventID', IDCard: 'EventID', Acara: 'EventID' };
const AMBANG_LINGKUP = 6000;                    // di atas ini panel otomatis memuat per event
/** Ringkasan per event (jumlah pendaftar) + saran lingkup untuk data besar. */
function ringkasLingkup_() {
  const per = {}; let tot = 0;
  readSheet_('Pendaftaran').forEach(function (r) { per[r.EventID] = (per[r.EventID] || 0) + 1; tot++; });
  let saran = null;
  if (tot > AMBANG_LINGKUP) {
    const kini = todayStr_(), evs = readSheet_('Event').filter(function (e) { return per[e.ID] && e.Status !== 'selesai' && e.Status !== 'arsip'; })
      .sort(function (a, b) { const ax = String(a.TglSelesai || a.TglMulai) >= kini ? 0 : 1, bx = String(b.TglSelesai || b.TglMulai) >= kini ? 0 : 1; return ax - bx || String(a.TglMulai).localeCompare(String(b.TglMulai)); });
    if (evs.length) saran = [evs[0].ID];
  }
  return { per: per, total: tot, saran: saran };
}
/** Saring baris tabel admin sesuai lingkup. ctxL = { ev: {id:1}, tagihan: {id:1}, peserta: {id:1} }. */
function saringLingkup_(name, rows, L) {
  if (!L) return rows;
  if (ADM_LINGKUP[name]) return rows.filter(function (r) { return L.ev[r.EventID]; });
  if (name === 'Pembayaran') return rows.filter(function (r) { return L.tagihan[r.TagihanID]; });
  if (name === 'Peserta') return rows.filter(function (r) { return L.peserta[r.ID]; });
  return rows;
}
function bangunLingkup_(scope) {
  if (!scope || !scope.length) return null;
  const L = { ev: {}, tagihan: {}, peserta: {} };
  scope.forEach(function (id) { L.ev[id] = 1; });
  readSheet_('Tagihan').forEach(function (t) { if (L.ev[t.EventID]) L.tagihan[t.ID] = 1; });
  readSheet_('Pendaftaran').forEach(function (r) { if (L.ev[r.EventID]) L.peserta[r.PesertaID] = 1; });
  readSheet_('Skor').forEach(function (x) { if (L.ev[x.EventID]) L.peserta[x.PesertaID] = 1; });
  readSheet_('Pertandingan').forEach(function (m) { if (L.ev[m.EventID]) { L.peserta[m.AkaID] = 1; L.peserta[m.ShiroID] = 1; } });
  readSheet_('Hasil').forEach(function (h) { if (L.ev[h.EventID]) L.peserta[h.PesertaID] = 1; });
  return L;
}

// ── Snapshot Supabase per event ──
function terbitkanShardSupabase_() {
  if (dbMode_() !== 'supabase' || !prop_('SUPABASE_URL') || !prop_('SUPABASE_SERVICE_KEY')) return 0;
  let terbit = {}; try { terbit = JSON.parse(prop_('SNAP_EV', '{}')); } catch (e) {}
  let n = 0;
  readSheet_('Event').forEach(function (e) {
    if (e.Status === 'draft') return;
    const v = verEvent_(e.ID); if (terbit[e.ID] === v) return;
    SUPA.rpc('gas_snapshot', { p_kunci: 'ev:' + e.ID, p_ver: v, p_json: shardJson_(e.ID) }); terbit[e.ID] = v; n++;
  });
  if (n) setProp_('SNAP_EV', JSON.stringify(terbit));
  // Indeks atlet berubah sangat sering saat masa pendaftaran → diterbitkan paling sering tiap 5 menit
  const vi = verIndeks_(), t = Number(prop_('SNAP_AI_T', '0'));
  if (prop_('SNAP_AI') !== vi && Date.now() - t > 300000) { SUPA.rpc('gas_snapshot', { p_kunci: 'atlet', p_ver: vi, p_json: indeksJson_() }); setProps_({ SNAP_AI: vi, SNAP_AI_T: String(Date.now()) }); n++; }
  return n;
}
