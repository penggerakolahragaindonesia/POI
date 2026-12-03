/**
 * ════════════════════════════════════════════════════════════════════
 *  PENGGERAK OLAHRAGA INDONESIA — Modul Multi-Cabor
 *  Master cabang olahraga · hasil adaptif (terukur, bagan, juri, liga)
 *  · rekor kejuaraan · e-sertifikat · pusat unduhan · validator QR
 *  File ini melengkapi Kode.gs (satu proyek Apps Script).
 * ════════════════════════════════════════════════════════════════════
 */

// Tipe hasil: terukur (waktu/jarak/beban) · bracket (sistem gugur) · skor (juri/poin) · liga (round robin)
const FORMAT_HASIL = ['terukur', 'bracket', 'skor', 'liga'];
const CABOR_DEF = [
  ['CBR-ATL', 'Atletik', 'stopwatch', 'terukur', 'waktu', 'asc', 'PB PASI', '', 'entry arena:Lintasan', '', '', '', '#E4572E', 1, 'Lari, lompat, lempar. Lari memakai waktu (detik), lompat & lempar memakai jarak (meter).'],
  ['CBR-RNG', 'Renang', 'water', 'terukur', 'waktu', 'asc', 'PB Akuatik Indonesia', '', 'entry arena:Lintasan', '', '', '', '#1D7FD6', 2, 'Seri & lintasan diundi otomatis dari entry time (seeding gaya World Aquatics).'],
  ['CBR-ABS', 'Angkat Besi', 'lightning-charge', 'terukur', 'beban', 'desc', 'PB PABSI', '', 'berat', '', '', '', '#7C3AED', 3, 'Total angkatan (snatch + clean & jerk) dalam kg.'],
  ['CBR-PNH', 'Panahan', 'bullseye', 'skor', 'poin', 'desc', 'PB PERPANI', '', 'arena:Bantalan', '', 'FALSE', 'R1,R2,R3,R4,R5,R6', '#B45309', 4, 'Skor per rambahan dijumlahkan.'],
  ['CBR-SNM', 'Senam', 'person-arms-up', 'skor', 'poin', 'desc', 'PB PERSANI', '', 'arena:Alat', '4', 'TRUE', '', '#DB2777', 5, 'Nilai juri; tertinggi & terendah dicoret.'],
  ['CBR-SKM', 'Shorinji Kempo', 'yin-yang', 'campuran', 'poin', 'desc', 'PB PERKEMI', 'Kyu 8,Kyu 7,Kyu 6,Kyu 5,Kyu 4,Kyu 3,Kyu 2,Kyu 1', 'sabuk kta berat arena:Tatami', '5', 'TRUE', '', '#C8102E', 6, 'Embu dinilai juri; Randori sistem gugur per kelas berat.'],
  ['CBR-KRT', 'Karate', 'fire', 'campuran', 'poin', 'desc', 'PB FORKI', 'Kyu 10,Kyu 9,Kyu 8,Kyu 7,Kyu 6,Kyu 5,Kyu 4,Kyu 3,Kyu 2,Kyu 1,Dan 1,Dan 2', 'sabuk kta berat arena:Tatami', '5', 'TRUE', '', '#EA580C', 7, 'Kata dinilai juri; Kumite sistem gugur per kelas berat.'],
  ['CBR-TKD', 'Taekwondo', 'lightning', 'campuran', 'poin', 'desc', 'PB TI', 'Geup 10,Geup 9,Geup 8,Geup 7,Geup 6,Geup 5,Geup 4,Geup 3,Geup 2,Geup 1,Poom 1,Dan 1', 'sabuk kta berat arena:Lapangan', '5', 'TRUE', '', '#2563EB', 8, 'Poomsae dinilai juri; Kyorugi sistem gugur per kelas berat.'],
  ['CBR-PSL', 'Pencak Silat', 'flower1', 'campuran', 'poin', 'desc', 'PB IPSI', '', 'kta berat arena:Gelanggang', '5', 'TRUE', '', '#15803D', 9, 'Seni (tunggal/ganda/regu) dinilai juri; Tanding sistem gugur per kelas.'],
  ['CBR-JDO', 'Judo', 'people', 'bracket', 'skor', 'desc', 'PB PJSI', 'Kyu 6,Kyu 5,Kyu 4,Kyu 3,Kyu 2,Kyu 1,Dan 1', 'sabuk kta berat arena:Matras', '', '', '', '#0F766E', 10, 'Sistem gugur per kelas berat.'],
  ['CBR-WSU', 'Wushu', 'wind', 'campuran', 'poin', 'desc', 'PB WI', '', 'kta berat arena:Karpet', '5', 'TRUE', '', '#B91C1C', 11, 'Taolu dinilai juri; Sanda sistem gugur.'],
  ['CBR-BTL', 'Bulutangkis', 'feather', 'bracket', 'skor', 'desc', 'PP PBSI', '', 'arena:Lapangan', '', '', '', '#0891B2', 12, 'Sistem gugur; skor per gim (mis. 21-15, 18-21, 21-19).'],
  ['CBR-TNM', 'Tenis Meja', 'record-circle', 'bracket', 'skor', 'desc', 'PP PTMSI', '', 'arena:Meja', '', '', '', '#9333EA', 13, 'Sistem gugur; skor per gim.'],
  ['CBR-CTR', 'Catur', 'grid-3x3-gap', 'liga', 'skor', 'desc', 'PB PERCASI', '', 'arena:Papan', '', '', '', '#334155', 14, 'Round robin / poin (menang 1, remis ½).'],
  ['CBR-FTS', 'Futsal', 'hexagon', 'liga', 'skor', 'desc', 'FFI', '', 'roster arena:Lapangan', '', '', '', '#16A34A', 15, 'Fase grup lalu bagan knockout.'],
  ['CBR-BSK', 'Bola Basket', 'dribbble', 'liga', 'skor', 'desc', 'PP PERBASI', '', 'roster arena:Lapangan', '', '', '', '#F97316', 16, 'Fase grup lalu bagan knockout.'],
  ['CBR-VLI', 'Bola Voli', 'circle', 'liga', 'skor', 'desc', 'PP PBVSI', '', 'roster arena:Lapangan', '', '', '', '#CA8A04', 17, 'Fase grup (skor set) lalu knockout.'],
  ['CBR-SBL', 'Sepak Bola', 'hexagon-half', 'liga', 'skor', 'desc', 'PSSI', '', 'roster arena:Lapangan', '', '', '', '#166534', 18, 'Fase grup lalu bagan knockout.'],
  ['CBR-STK', 'Sepak Takraw', 'asterisk', 'liga', 'skor', 'desc', 'PB PSTI', '', 'roster arena:Lapangan', '', '', '', '#A16207', 19, 'Regu; skor set.'],
  ['CBR-TNS', 'Tenis Lapangan', 'circle-half', 'bracket', 'skor', 'desc', 'PP PELTI', '', 'arena:Lapangan', '', '', '', '#65A30D', 20, 'Sistem gugur; skor set.']
];
function pastikanCabor_() {
  const ada = byId_(readSheet_('Cabor')), H = SKEMA.Cabor, baru = [];
  CABOR_DEF.forEach(function (r) { if (!ada[r[0]]) { const o = {}; H.forEach(function (h, i) { o[h] = r[i] === undefined ? (h === 'Aktif' ? 'TRUE' : '') : String(r[i]); }); o.Aktif = 'TRUE'; o.Deskripsi = r[14] || ''; o.Urut = String(r[13]); baru.push(o); } });
  if (baru.length) upsertRows_('Cabor', baru);
  return baru.length;
}

// ── QR: tanda tangan HMAC terpisah dari rahasia sesi ──
function qrSecret_() { let s = prop_('QR_SECRET'); if (!s) { s = acak_(48); setProp_('QR_SECRET', s); } return s; }
function qrSig_(kode) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(kode), qrSecret_())).replace(/[=_-]/g, '').slice(0, 10); }
/** Alamat halaman verifikasi QR = alamat frontend (GitHub Pages). Urutan: setelan → Script Property FRONTEND_URL. */
function urlVerifikasi_() {
  const u = settingsMap_().url_verifikasi; if (u) return u;
  return String(prop_('FRONTEND_URL') || '');
}

/** Data publik tambahan untuk boot (cache berversi). */
function bootMulti_(ev, pesFull) {
  const akun = byId_(readSheet_('Akun')), ikut = [];
  readSheet_('Pendaftaran').forEach(function (r) {
    if (!ev[r.EventID] || r.Status !== 'disetujui') return;
    ikut.push({ p: r.PesertaID, e: r.EventID, k: r.KategoriIDs, ai: r.AkunID, t: r.Tim && r.Tim !== '{}' ? r.Tim : '', a: (akun[r.AkunID] || {}).Nama || '', n: r.Entry && r.Entry !== '{}' ? r.Entry : '', r: r.Roster && r.Roster !== '{}' ? r.Roster : '' });
  });
  return {
    cabor: readSheet_('Cabor').filter(function (c) { return c.Aktif !== 'FALSE'; }),
    skor: readSheet_('Skor').filter(function (x) { return ev[x.EventID]; }),
    rekor: readSheet_('Rekor'),
    unduhan: readSheet_('Unduhan').filter(function (u) { return !u.EventID || ev[u.EventID]; }),
    sponsor: readSheet_('Sponsor').filter(function (x) { return x.Aktif !== 'FALSE'; }),
    arsip: readSheet_('ArsipEvent').filter(function (x) { return x.Status === 'publish'; }),
    kurasiRw: readSheet_('RiwayatKurasi').filter(function (x) { return x.Status === 'publish'; }),
    ikut: ikut, appUrl: urlVerifikasi_()
  };
}

/** "1:05.32" → 65.32 detik; "5,42" → 5.42. Kosong/tidak valid → ''. */
function hasilNum_(h, satuan) {
  h = String(h === undefined || h === null ? '' : h).trim().replace(',', '.'); if (!h) return '';
  if (satuan === 'waktu') {
    if (!/^\d+(:\d{1,2})*(\.\d+)?$/.test(h)) return '';
    let s = 0; h.split(':').forEach(function (x) { s = s * 60 + Number(x); }); return Math.round(s * 1000) / 1000;
  }
  const n = Number(h); return isNaN(n) ? '' : n;
}
function satuanNomor_(k, cb) { return k.Satuan || (cb || {}).Satuan || (k.Format === 'terukur' ? 'waktu' : 'poin'); }
function arahNomor_(k, cb) { const s = satuanNomor_(k, cb); return k.Arah || (s === 'waktu' ? 'asc' : (cb || {}).Arah || 'desc'); }
function namaNomor_(k) { return String(k.Nama || '').split(' · ').pop(); }
function kunciRekor_(k) { return [k.CaborID || '-', normNama_(namaNomor_(k)), k.Gender || 'C', normNama_(k.Grup || '')].join('|'); }

// ── CRUD massal (generator nomor, impor) ──
function apiCrudBulk_(ctx, d) {
  const sheet = String(d.sheet || ''), izin = IZIN_TULIS[sheet];
  if (['Kategori', 'Pertandingan', 'Cabor', 'Unduhan', 'Sponsor', 'Rekor'].indexOf(sheet) < 0 || !izin) return fail_('Sheet tidak diizinkan.');
  if (izin.indexOf(ctx.me.role) < 0) return fail_('Anda tidak memiliki izin untuk mengubah data ini.');
  const recs = (d.recs || []).slice(0, 500).map(function (r) { return sanitRec_(sheet, r); }), key = SKEMA[sheet][0], salah = [];
  recs.forEach(function (r, i) {
    if (!r[key]) r[key] = uid_(sheet.slice(0, 3).toUpperCase());
    if (!/^[A-Za-z0-9_.@+-]{3,80}$/.test(r[key])) salah.push('Baris ' + (i + 1) + ': ID tidak valid');
    const kosong = (WAJIB[sheet] || []).filter(function (k) { return !r[k]; }); if (kosong.length) salah.push('Baris ' + (i + 1) + ': ' + kosong.join(', ') + ' kosong');
    if (sheet === 'Kategori' && r.Format && FORMAT_HASIL.indexOf(r.Format) < 0) salah.push('Baris ' + (i + 1) + ': format tidak dikenal');
  });
  if (salah.length) return fail_(salah.slice(0, 5).join(' • '));
  if (recs.length) upsertRows_(sheet, recs);
  catat_(ctx, sheet, 'massal ' + recs.length + ' baris');
  return ok_({ recs: recs }, recs.length + ' baris tersimpan.');
}

/** Simpan banyak partai sekaligus (bagan/round-robin) dan hapus partai lama yang diganti. */
function apiMatchBulk_(ctx, d) {
  const hapus = {}; (d.hapusIds || []).forEach(function (i) { hapus[String(i)] = 1; });
  const recs = (d.recs || []).slice(0, 600).map(function (r) { return sanitRec_('Pertandingan', r); });
  recs.forEach(function (r) { if (!r.ID) r.ID = uid_('MCH'); if (!r.EventID || !r.KategoriID) throw new Error('Event & nomor wajib di setiap partai.'); });
  const byNew = byId_(recs), sisa = readSheet_('Pertandingan').filter(function (m) { return !hapus[m.ID] && !byNew[m.ID]; });
  rewrite_('Pertandingan', sisa.concat(recs).map(function (m) { return toRow_('Pertandingan', m); }));
  catat_(ctx, 'Pertandingan:' + (d.kategoriId || ''), recs.length + ' disimpan, ' + Object.keys(hapus).length + ' dihapus');
  return ok_({ recs: recs }, recs.length + ' partai tersimpan.');
}

// ── Hasil terukur & penilaian juri ──
function totalNilai_(arr, buang) {
  const v = (arr || []).map(Number).filter(function (x) { return !isNaN(x); }); if (!v.length) return '';
  let t = v.reduce(function (a, b) { return a + b; }, 0);
  if (buang && v.length >= 4) t -= Math.max.apply(null, v) + Math.min.apply(null, v);
  return Math.round(t * 1000) / 1000;
}
function apiSkorSave_(ctx, d) {
  const kat = byId_(readSheet_('Kategori'))[d.kategoriId]; if (!kat) return fail_('Nomor pertandingan tidak ditemukan.');
  const cb = byId_(readSheet_('Cabor'))[kat.CaborID] || {}, satuan = satuanNomor_(kat, cb), arah = arahNomor_(kat, cb);
  const fmt = kat.Format || cb.Tipe || 'terukur', buang = String(kat.Buang || cb.Buang) === 'TRUE', now = nowStr_();
  const masuk = (d.rows || []).slice(0, 400).map(function (r) {
    const o = sanitRec_('Skor', r); o.ID = o.ID || uid_('SKR'); o.EventID = kat.EventID; o.KategoriID = kat.ID; o.Fase = o.Fase || 'final';
    o.Status = ['OK', 'DQ', 'DNS', 'DNF', 'NM'].indexOf(String(o.Status).toUpperCase()) >= 0 ? String(o.Status).toUpperCase() : 'OK';
    if (fmt === 'skor') { let arr = []; try { arr = JSON.parse(o.Nilai || '[]'); } catch (e) {} o.Nilai = JSON.stringify(arr.map(function (x) { return x === '' || x === null ? '' : Number(x); })); o.HasilNum = totalNilai_(arr.filter(function (x) { return x !== '' && x !== null; }), buang); o.Hasil = o.HasilNum === '' ? '' : String(o.HasilNum); }
    else o.HasilNum = hasilNum_(o.Hasil, satuan);
    if (o.Status !== 'OK') o.HasilNum = '';
    o.Rekor = ''; o.Diperbarui = now; return o;
  });
  const idsMasuk = byId_(masuk), semua = readSheet_('Skor');
  const sisa = semua.filter(function (x) { return !idsMasuk[x.ID] && !(d.replace && x.KategoriID === kat.ID && x.Fase === (masuk[0] || {}).Fase); });
  // peringkat per fase
  const mine = sisa.filter(function (x) { return x.KategoriID === kat.ID; }).concat(masuk), fase = {};
  mine.forEach(function (x) { (fase[x.Fase] = fase[x.Fase] || []).push(x); });
  Object.keys(fase).forEach(function (f) {
    const ok = fase[f].filter(function (x) { return x.Status === 'OK' && x.HasilNum !== '' && x.HasilNum !== null; }).sort(function (a, b) { return arah === 'asc' ? a.HasilNum - b.HasilNum : b.HasilNum - a.HasilNum; });
    fase[f].forEach(function (x) { x.Rank = ''; });
    ok.forEach(function (x, i) { x.Rank = String(i > 0 && Number(ok[i - 1].HasilNum) === Number(x.HasilNum) ? ok[i - 1].Rank : i + 1); });
  });
  // rekor kejuaraan (hanya hasil terukur) — dihitung ulang setiap simpan agar koreksi skor tetap konsisten
  const rekorBaru = [];
  if (fmt === 'terukur') {
    const key = kunciRekor_(kat), E = kat.EventID, semuaR = readSheet_('Rekor');
    const lainKey = semuaR.filter(function (r) { return r.Kunci !== key; }), rows = semuaR.filter(function (r) { return r.Kunci === key; });
    const dariE = rows.filter(function (r) { return r.EventID === E; }), ids = byId_(rows);
    dariE.forEach(function (r) { const prev = String(r.Sebelumnya || '').split('|')[0]; if (ids[prev] && ids[prev].EventID !== E) ids[prev].Status = 'aktif'; });
    const sisaR = rows.filter(function (r) { return r.EventID !== E; }), aktif = sisaR.filter(function (r) { return r.Status === 'aktif'; })[0];
    const lebih = function (a, b) { return arah === 'asc' ? Number(a) < Number(b) : Number(a) > Number(b); };
    const best = mine.filter(function (x) { return x.Status === 'OK' && x.HasilNum !== '' && x.HasilNum !== null; }).sort(function (a, b) { return arah === 'asc' ? a.HasilNum - b.HasilNum : b.HasilNum - a.HasilNum; })[0];
    if (best && (!aktif || lebih(best.HasilNum, aktif.HasilNum))) {
      const p = byId_(readSheet_('Peserta'))[best.PesertaID] || {}, atlet = best.Tim ? String(best.Tim).replace(/^T:[^:]*:/, '') : p.Nama || '';
      const lama = dariE.filter(function (r) { return r.PesertaID === best.PesertaID && Number(r.HasilNum) === Number(best.HasilNum); })[0];
      if (aktif) aktif.Status = 'lama';
      const r = { ID: lama ? lama.ID : uid_('RKR'), Kunci: key, CaborID: kat.CaborID, Nomor: namaNomor_(kat), Grup: kat.Grup || '', Gender: kat.Gender || 'C', Hasil: best.Hasil, HasilNum: String(best.HasilNum), Atlet: atlet, PesertaID: best.PesertaID || '', Instansi: p.SekolahNama || '', EventID: E, Tanggal: lama ? lama.Tanggal : todayStr_(), Status: 'aktif', Sebelumnya: aktif ? aktif.ID + '|' + aktif.Hasil + ' · ' + aktif.Atlet : '' };
      sisaR.push(r);
      mine.forEach(function (x) { if (x.Status === 'OK' && Number(x.HasilNum) === Number(best.HasilNum)) x.Rekor = 'MR'; });
      if (!lama) {
        rekorBaru.push(r);
        upsertRows_('Berita', [{ ID: uid_('BRT'), Judul: 'Rekor baru ' + namaNomor_(kat) + (kat.Grup ? ' ' + kat.Grup : ''), Kategori: 'Rekor Baru', Ringkasan: atlet + ' mencatat ' + best.Hasil + (aktif ? ', memperbaiki rekor ' + aktif.Hasil + ' milik ' + aktif.Atlet + '.' : ' — rekor pertama kejuaraan.'), Isi: '', Tanggal: todayStr_(), Penulis: 'Sistem', Status: 'draft', Gambar: '', Sematkan: 'FALSE' }]);
      }
    }
    rewrite_('Rekor', lainKey.concat(sisaR).map(function (x) { return toRow_('Rekor', x); }));
  }
  rewrite_('Skor', sisa.filter(function (x) { return x.KategoriID !== kat.ID; }).concat(mine).map(function (x) { return toRow_('Skor', x); }));
  catat_(ctx, 'Skor:' + kat.ID, masuk.length + ' hasil' + (rekorBaru.length ? ' • REKOR BARU' : ''));
  return ok_({ rows: mine, rekor: rekorBaru }, 'Hasil tersimpan' + (rekorBaru.length ? ' — REKOR BARU tercatat!' : '.'));
}
function apiSkorClear_(ctx, d) {
  const kid = String(d.kategoriId || ''), f = d.fase ? String(d.fase) : '';
  const sisa = readSheet_('Skor').filter(function (x) { return !(x.KategoriID === kid && (!f || x.Fase === f)); });
  rewrite_('Skor', sisa.map(function (x) { return toRow_('Skor', x); }));
  catat_(ctx, 'Skor:' + kid, 'hapus start list/hasil');
  return ok_(null, 'Start list/hasil dihapus.');
}

// ── E-sertifikat (dibuat di browser, diverifikasi lewat QR) ──
const SERT_PERINGKAT_MAKS = 99;
function apiCertIssue_(ctx, d) {
  const ev = byId_(readSheet_('Event'))[d.eventId]; if (!ev) return fail_('Event tidak ditemukan.');
  const jenis = d.jenis || 'semua', ada = readSheet_('Sertifikat').filter(function (s) { return s.EventID === ev.ID; });
  const kunci = {}; ada.forEach(function (s) { kunci[s.PesertaID + '|' + s.Jenis + '|' + (s.KategoriID || '')] = 1; });
  let seq = Number(prop_('SRTSEQ_' + ev.ID, '0')) || 0; ada.forEach(function (s) { seq = Math.max(seq, sertNoSeq_(s.NoSertifikat)); });
  const kode = String(ev.Kode || 'EV').replace(/[^A-Za-z0-9]/g, '').toUpperCase(), baru = [], t = todayStr_();
  const tambah = function (pid, j, kid, pr) { const k = pid + '|' + j + '|' + (kid || ''); if (kunci[k]) return; kunci[k] = 1; seq++; const no = 'SRT-' + kode + '-' + ('00000' + seq).slice(-5); baru.push({ ID: uid_('SRT'), PesertaID: pid, EventID: ev.ID, Jenis: j, NoSertifikat: no, FileID: '', NamaFile: '', Terbit: t, KategoriID: kid || '', Peringkat: pr ? String(pr) : '', Kode: qrSig_(no) }); };
  if (jenis === 'semua' || jenis === 'partisipasi') readSheet_('Pendaftaran').forEach(function (r) { if (r.EventID === ev.ID && r.Status === 'disetujui') tambah(r.PesertaID, 'partisipasi'); });
  // Prestasi: juara 1–3 (termasuk juara 3 tanpa medali). semuaPeringkat (v5.4.1): peringkat 4 dst. dari hasil resmi ikut diberi sertifikat — satu sertifikat per nama, termasuk tiap anggota tim/pasangan.
  const lain = !!d.semuaPeringkat;
  if (jenis === 'semua' || jenis === 'prestasi') readSheet_('Hasil').forEach(function (h) { const pr = Number(h.Peringkat); if (h.EventID === ev.ID && pr >= 1 && pr === Math.floor(pr) && (pr <= 3 || (lain && pr <= SERT_PERINGKAT_MAKS))) tambah(h.PesertaID, 'prestasi', h.KategoriID, pr); });
  if (baru.length) { upsertRows_('Sertifikat', baru); setProp_('SRTSEQ_' + ev.ID, seq); }
  catat_(ctx, 'Sertifikat:' + ev.ID, baru.length + ' e-sertifikat terbit');
  return ok_({ rows: baru }, baru.length + ' e-sertifikat diterbitkan.');
}
function dataSertifikat_(s, p) {
  const ev = byId_(readSheet_('Event'))[s.EventID] || {}, k = byId_(readSheet_('Kategori'))[s.KategoriID] || {}, sm = settingsMap_();
  const idCb = String(ev.CaborIDs || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  const cb = byId_(readSheet_('Cabor'))[k.CaborID || (sertPetugas_(s) ? (idCb.length === 1 ? idCb[0] : '') : idCb[0])] || {};   // petugas: cabang hanya bila event satu cabor
  return Object.assign({ evId: s.EventID, no: s.NoSertifikat, kode: s.Kode || qrSig_(s.NoSertifikat), url: urlVerifikasi_(), jenis: s.Jenis, nama: s.NamaCetak || p.Nama, instansi: s.InstansiCetak || p.SekolahNama || '', peran: s.Peran || '', event: ev.Nama || '', tempat: ev.Lokasi || '', tanggal: ev.TglMulai || '', tanggalAkhir: ev.TglSelesai || '',
    nomor: k.Nama ? namaNomor_(k) + (k.Grup ? ' — ' + k.Grup : '') : '', cabor: cb.Nama || '', peringkat: s.Peringkat || '', terbit: s.Terbit, ttdNama: sm.ttd_nama || '', ttdJabatan: sm.ttd_jabatan || 'Ketua Panitia', ttdKota: sm.ttd_kota || 'Jakarta', situs: sm.nama_situs || APP_NAME }, sertExtra_(s.EventID, s.Jenis));
}

// ── Pusat unduhan (PDF/gambar, tautan publik) ──
function apiDocUpload_(ctx, d) {
  const f = simpanBerkas_('unduhan', d.name, d.mime, d.b64);
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { Logger.log('Sharing unduhan: ' + e.message); }
  return ok_({ fileId: f.getId(), size: f.getSize() }, 'Dokumen terunggah.');
}

// ── Validator keaslian publik: sertifikat · kwitansi · ID card ──
function samar_(n) { return String(n || '').split(/\s+/).filter(Boolean).map(function (w) { return w.charAt(0) + (w.length > 1 ? '***' : ''); }).join(' '); }
function cekKeaslian(kode) {
  try {
    _MEMO = {}; _TOUCH = {}; _RAW = {};
    kode = clean_(kode, 100).replace(/\s+/g, '');
    if (!kode) return fail_('Masukkan nomor dokumen atau pindai QR.');
    if (!rateLimit_('cek_' + kode.slice(0, 24), 30, 600)) return fail_('Terlalu banyak pengecekan. Coba lagi nanti.');
    const i = kode.lastIndexOf('.'), id = i > 0 ? kode.slice(0, i) : kode, sig = i > 0 ? kode.slice(i + 1) : '';
    const sigOk = sig ? samaAman_(qrSig_(id), sig) : null;
    if (sig && !sigOk) return ok_({ valid: false, alasan: 'Tanda tangan digital QR tidak cocok — dokumen kemungkinan dipalsukan atau diubah.' });
    const ev = byId_(readSheet_('Event')), ID = id.toUpperCase();
    const s = readSheet_('Sertifikat').filter(function (x) { return String(x.NoSertifikat).toUpperCase() === ID; })[0];
    if (s && sertPetugas_(s)) {
      const rev = Number(s.Revisi) > 0 ? [['Revisi', 'ke-' + Number(s.Revisi) + (s.Diubah ? ' · diperbarui ' + String(s.Diubah).slice(0, 10) : '')]] : [];
      return ok_({ valid: true, jenis: 'Sertifikat ' + PETUGAS_JENIS[s.Jenis].toLowerCase(), no: s.NoSertifikat, viaQr: !!sigOk, rincian: [['Nama', s.NamaCetak || '-'], ['Instansi', s.InstansiCetak || '-'], ['Event', (ev[s.EventID] || {}).Nama || '-'], ['Peran', PETUGAS_JENIS[s.Jenis] + (s.Peran ? ' — ' + s.Peran : '')], ['Diterbitkan', s.Terbit]].concat(rev) });
    }
    if (s) {
      const p = byId_(readSheet_('Peserta'))[s.PesertaID] || {}, k = byId_(readSheet_('Kategori'))[s.KategoriID] || {};
      return ok_({ valid: true, jenis: 'Sertifikat ' + s.Jenis, no: s.NoSertifikat, viaQr: !!sigOk, rincian: [['Nama', s.NamaCetak || p.Nama || '-'], ['Sekolah', s.InstansiCetak || p.SekolahNama || '-'], ['Event', (ev[s.EventID] || {}).Nama || '-'], ['Nomor', k.Nama ? namaNomor_(k) + (k.Grup ? ' · ' + k.Grup : '') : '-'], ['Prestasi', s.Peringkat ? (Number(s.Peringkat) >= 4 ? 'Peringkat ' : 'Juara ') + s.Peringkat : 'Peserta'], ['Diterbitkan', s.Terbit]].concat(Number(s.Revisi) > 0 ? [['Revisi', 'ke-' + Number(s.Revisi) + (s.Diubah ? ' · diperbarui ' + String(s.Diubah).slice(0, 10) : '')]] : []) });
    }
    const pb = readSheet_('Pembayaran').filter(function (x) { return String(x.NoKwitansi).toUpperCase() === ID; });
    if (pb.length) {
      const a = byId_(readSheet_('Akun'))[pb[0].SubjekID] || {}, tg = byId_(readSheet_('Tagihan')), tot = pb.reduce(function (z, x) { return z + Number(x.Jumlah || 0); }, 0);
      return ok_({ valid: pb[0].Status === 'Terverifikasi', jenis: 'Kwitansi pembayaran', no: pb[0].NoKwitansi, viaQr: !!sigOk, alasan: pb[0].Status !== 'Terverifikasi' ? 'Pembayaran berstatus ' + pb[0].Status + '.' : '',
        rincian: [['Diterima dari', samar_(a.Nama)], ['Jumlah', 'Rp ' + tot.toLocaleString('id-ID')], ['Untuk', pb.map(function (x) { return (tg[x.TagihanID] || {}).NamaTagihan || x.TagihanID; }).join('; ')], ['Diverifikasi', String(pb[0].VerifiedAt || '').slice(0, 16)]] });
    }
    const c = readSheet_('IDCard').filter(function (x) { return String(x.No).toUpperCase() === ID; })[0];
    if (c) return ok_({ valid: c.Status === 'aktif', jenis: 'ID card ' + String(c.Kategori).toLowerCase(), no: c.No, viaQr: !!sigOk, alasan: c.Status !== 'aktif' ? 'Kartu sudah dibatalkan.' : '', rincian: [['Nama', c.Nama], ['Kategori', c.Kategori], ['Instansi', c.Instansi || '-'], ['Event', (ev[c.EventID] || {}).Nama || '-']] });
    Utilities.sleep(300);
    return ok_({ valid: false, alasan: 'Nomor dokumen tidak terdaftar di sistem kami.' });
  } catch (e) { return fail_(pesanAman_(e)); }
}

// ════════════════════════════════════════════════════════════════════
// PEMBARUAN v4 — jalankan SEKALI dari editor setelah mengganti berkas
// ════════════════════════════════════════════════════════════════════
function perbaruiV4() {
  _MEMO = {}; _TOUCH = {}; _RAW = {}; setupAppEnvironment(); _MEMO = {}; _TOUCH = {}; _RAW = {};
  normalisasiMultiCabor_();
}
/** Lengkapi data lama/contoh ke model multi-cabor (idempoten). Dipanggil perbaruiV4() dan setup pertama. */
function normalisasiMultiCabor_() {
  const nCabor = pastikanCabor_();
  // 1. Event & nomor Shorinji Kempo lama → model multi-cabor
  const evs = readSheet_('Event'), evUbah = [];
  evs.forEach(function (e) {
    let ch = false;
    if (!e.CaborIDs) { e.CaborIDs = 'CBR-SKM'; ch = true; }
    if (!e.Jenjang) { e.Jenjang = 'SD,SMP,SMA'; ch = true; }
    if (e.ID === EVENT_JBD && !e.WajibJenis) { e.WajibJenis = 'Embu Tandoku'; ch = true; }
    if (!e.UsiaMin) { e.UsiaMin = '6'; e.UsiaMax = '18'; ch = true; }
    if (!e.Penyelenggara) { e.Penyelenggara = 'Yayasan Penggerak Olahraga Indonesia'; ch = true; }
    if (ch) evUbah.push(e);
  });
  if (evUbah.length) upsertRows_('Event', evUbah);
  const evCab = {}; readSheet_('Event').forEach(function (e) { evCab[e.ID] = String(e.CaborIDs || '').split(',')[0]; });
  const kUbah = [];
  readSheet_('Kategori').forEach(function (k) {
    if (k.CaborID && k.Format) return;
    k.CaborID = k.CaborID || evCab[k.EventID] || 'CBR-SKM';
    if (!k.Format) { k.Format = k.Jenis === 'Randori' ? 'bracket' : /embu|kata|poomsae|seni|taolu/i.test(k.Jenis + ' ' + k.Nama) ? 'skor' : 'bracket'; if (k.Format === 'skor') { k.Juri = k.Juri || '5'; k.Buang = k.Buang || 'TRUE'; } }
    kUbah.push(k);
  });
  if (kUbah.length) upsertRows_('Kategori', kUbah);
  // 2. Pengajuan lama → status berkas & bayar + tagihan/pembayaran
  const tagAda = {}; readSheet_('Tagihan').forEach(function (t) { if (t.PengajuanID) tagAda[t.PengajuanID] = t; });
  const evMap = byId_(readSheet_('Event')), pgUbah = [], tgBaru = [], pbBaru = [];
  let kwSeq = seqKwitansi_();
  readSheet_('Pengajuan').forEach(function (g) {
    if (g.StatusBerkas && g.TagihanID) return;
    const ev = evMap[g.EventID] || {}, tot = Number(g.Tagihan || 0);
    g.StatusBerkas = g.Status === 'disetujui' ? 'ok' : g.Status === 'ditolak' ? 'ditolak' : 'menunggu';
    let tgSt = tot > 0 ? 'Belum Bayar' : 'Gratis';
    if (tot > 0 && g.Status === 'disetujui') { g.StatusBayar = 'lunas'; tgSt = 'Lunas'; }
    else if (tot > 0 && g.Status === 'ditolak') { g.StatusBayar = 'belum'; tgSt = 'Batal'; }
    else if (tot > 0 && g.Bukti) { g.StatusBayar = 'menunggu'; tgSt = 'Menunggu Verifikasi'; }
    else g.StatusBayar = tot > 0 ? 'belum' : 'gratis';
    let tg = tagAda[g.ID];
    if (!tg) {
      tg = { ID: uid_('TGH'), SubjekID: g.AkunID, EventID: g.EventID, PengajuanID: g.ID, Jenis: 'Sekali', KodeTagihan: 'REG-' + (ev.Kode || g.EventID) + '-' + String(g.ID).slice(4), NamaTagihan: 'Biaya pendaftaran ' + (ev.Nama || ''),
        Rincian: JSON.stringify([{ ket: 'Kontribusi peserta / atlet', qty: Number(g.JumlahAtlet || 0), harga: Number(ev.BiayaAtlet || 0), sub: tot }]), JumlahAsal: String(tot), Potongan: '0', Jumlah: String(tot), AlasanPotongan: '', Status: tgSt,
        TanggalTerbit: String(g.Waktu || todayStr_()).slice(0, 10), JatuhTempo: jatuhTempo_(ev), TanggalLunas: tgSt === 'Lunas' || tgSt === 'Gratis' ? String(g.Waktu || todayStr_()).slice(0, 10) : '', DiterbitkanOleh: 'migrasi-v4', Keterangan: 'Dibuat dari pengajuan lama' };
      tgBaru.push(tg);
      if (g.Bukti && tot > 0 && (tgSt === 'Lunas' || tgSt === 'Menunggu Verifikasi')) {
        const pid = uid_('PBY'), nk = tgSt === 'Lunas' ? 'KW-' + String(g.Waktu || todayStr_()).slice(0, 4) + '-' + ('00000' + (++kwSeq)).slice(-6) : '';
        pbBaru.push({ ID: pid, TagihanID: tg.ID, SubjekID: g.AkunID, Jumlah: String(g.Nominal || tot), Metode: 'Transfer', NoReferensi: '', BuktiID: g.Bukti, Status: tgSt === 'Lunas' ? 'Terverifikasi' : 'Menunggu', TanggalBayar: g.Waktu, VerifiedBy: tgSt === 'Lunas' ? 'migrasi-v4' : '', VerifiedAt: tgSt === 'Lunas' ? g.Waktu : '', Catatan: '', GrupBayar: pid, NoKwitansi: nk });
      }
    }
    g.TagihanID = tg.ID; pgUbah.push(g);
  });
  if (tgBaru.length) upsertRows_('Tagihan', tgBaru);
  if (pbBaru.length) upsertRows_('Pembayaran', pbBaru);
  if (pgUbah.length) upsertRows_('Pengajuan', pgUbah);
  // 3. Kode QR ID card
  const kartu = readSheet_('IDCard').filter(function (c) { return !c.Kode; }); kartu.forEach(function (c) { c.Kode = qrSig_(c.No); }); if (kartu.length) upsertRows_('IDCard', kartu);
  // 4. Identitas situs
  const sm = settingsMap_();
  if (!sm.nama_situs || /shorinji/i.test(sm.nama_situs)) sm.nama_situs = 'Penggerak Olahraga Indonesia';
  if (!sm.tagline || /shorinji/i.test(sm.tagline)) sm.tagline = 'Saatnya Pelajar Beraksi, Saatnya Prestasi Menginspirasi. Pusat kalender, pendaftaran, hasil, dan rekam jejak prestasi kejuaraan olahraga pelajar.';
  if (!sm.footer_teks || /shorinji/i.test(sm.footer_teks)) sm.footer_teks = 'Yayasan Penggerak Olahraga Indonesia. Hak cipta dilindungi.';
  if (!sm.tentang_teks) sm.tentang_teks = 'Penggerak Olahraga Indonesia adalah penyelenggara kejuaraan olahraga pelajar yang mendorong prestasi siswa SD, SMP, dan SMA/SMK melalui event yang tertib, transparan, dan terdokumentasi. Seluruh hasil tercatat sebagai rekam jejak prestasi yang dapat diverifikasi untuk kebutuhan jalur prestasi dan kurasi.';
  rewrite_('Pengaturan', Object.keys(sm).map(function (k) { return [k, sm[k]]; }));
  bumpVer_();
  Logger.log('✅ v4 Penggerak Olahraga Indonesia terpasang. Cabor baru: ' + nCabor + ' • Event diperbarui: ' + evUbah.length + ' • Nomor diperbarui: ' + kUbah.length + ' • Tagihan dibuat: ' + tgBaru.length + ' • Pembayaran dibuat: ' + pbBaru.length + '.');
}
