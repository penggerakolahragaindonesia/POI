/**
 * ============================================================
 * MIGRASI DATA DARI APP LAMA (gas-migrasi-database)
 *   • App lama TIDAK disentuh: spreadsheet sumber hanya DIBACA.
 *   • Baca berdasarkan NAMA header (urutan kolom lama boleh beda).
 *   • Idempoten: upsert berdasarkan kunci alami → menjalankan 2× hasilnya sama.
 *   • Pindai (dry-run) dulu, lalu Jalankan. Ulangi tepat sebelum pindah (delta sync).
 *   • Keputusan di app baru tidak ditimpa, kecuali opsi "timpa" dicentang.
 * Berkas Drive (foto, dokumen, bukti) cukup ID-nya: pakai akun Google yang sama.
 * ============================================================
 */
// Urutan: master dulu, lalu relasinya. Antrean (email) sengaja tidak diimpor.
const MIGRASI_URUT = ['Pengaturan', 'Admin', 'Cabor', 'Event', 'Kategori', 'Sekolah', 'Dojo', 'Akun', 'Peserta', 'Official', 'Pengajuan', 'Pendaftaran', 'Tagihan', 'Pembayaran', 'Pertandingan', 'Hasil', 'Skor', 'Rekor', 'Medali', 'Sertifikat', 'IDCard', 'Dokumentasi', 'Berita', 'Unduhan', 'Sponsor', 'ArsipEvent', 'RiwayatKurasi', 'Acara', 'Lynk', 'UbahData', 'Pesan', 'ReminderLog', 'Log'];
// Saat delta sync: baris yang di app baru MASIH menunggu boleh diperbarui dari app lama (status terbaru).
const MIGRASI_PENDING = {
  Pengajuan: function (r) { return ['menunggu', 'revisi', ''].indexOf(r.Status) >= 0; },
  Pendaftaran: function (r) { return ['menunggu', ''].indexOf(r.Status) >= 0; },
  Tagihan: function (r) { return ['Belum Bayar', 'Menunggu Verifikasi', 'Terlambat', ''].indexOf(r.Status) >= 0; },
  Pembayaran: function (r) { return ['Menunggu', ''].indexOf(r.Status) >= 0; },
  Antrean: function () { return false; }
};

function bukaSumber_(idOrUrl) {
  const m = String(idOrUrl || '').match(/\/d\/([A-Za-z0-9_-]{20,})/);
  const id = m ? m[1] : String(idOrUrl || '').trim();
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) throw new Error('Tempel URL atau ID spreadsheet app lama.');
  if (id === prop_('SPREADSHEET_ID')) throw new Error('Itu spreadsheet app BARU. Tempel spreadsheet app LAMA.');
  try { return SpreadsheetApp.openById(id); }
  catch (e) { throw new Error('Spreadsheet tidak bisa dibuka. Pastikan ID benar & dimiliki akun Google yang sama.'); }
}
/** null = sheet tidak ada di sumber. Nilai dinormalisasi sama seperti app (tanggal → yyyy-MM-dd). */
function bacaSumber_(ss, name) {
  const sh = ss.getSheetByName(name); if (!sh) return null;
  const lr = sh.getLastRow(), lc = sh.getLastColumn(); if (lr < 2 || lc < 1) return [];
  const v = sh.getRange(1, 1, lr, lc).getValues(), h = v[0].map(function (x) { return String(x).trim(); });
  return v.slice(1).filter(function (r) { return r.join('') !== ''; }).map(function (r) {
    const o = {}; h.forEach(function (k, i) { if (k) o[k] = norm_(r[i]); }); return o;
  });
}
function kunciMigrasi_(name, o) {
  if (name === 'Log') return [o.Waktu, o.Email, o.Aksi, o.Entitas, o.Detail].join('|');
  if (name === 'Admin') return String(o.Email || '').trim().toLowerCase();
  return String(o[SKEMA[name][0]] || '').trim();
}
function bentukTarget_(name, src) {
  const o = {}; SKEMA[name].forEach(function (h) { o[h] = src[h] === undefined || src[h] === null ? '' : String(src[h]); });
  if (name === 'Admin') o.Email = o.Email.trim().toLowerCase();
  return o;
}

/** Satu tabel: hitung tambah / perbarui / lewati; tulis 1× bila bukan dry-run. */
function rencanaMigrasi_(ss, name, opsi, lap) {
  const src = bacaSumber_(ss, name);
  if (src === null) { lap.report[name] = { source: '—', inserted: 0, updated: 0, skipped: 0, catatan: 'tidak ada di app lama' }; return; }
  const tgt = readSheet_(name), idx = {}, res = { source: src.length, inserted: 0, updated: 0, skipped: 0 };
  tgt.forEach(function (r, i) { const k = kunciMigrasi_(name, r); if (k) idx[k] = i; });
  const ubah = [], baru = [], seen = {};
  let ganda = 0;
  // Pengaturan: nilai lama dipakai bila nilai app baru masih kosong / masih nilai bawaan
  if (name === 'Pengaturan') {
    const bawaan = pengaturanBawaan_(), sm = settingsMap_(), diterapkan = [];
    src.forEach(function (s) {
      const k = String(s.Key || '').trim(); if (!k || seen[k]) { res.skipped++; return; } seen[k] = 1;
      const kini = sm[k] === undefined ? '' : String(sm[k]), lama = String(s.Value === undefined ? '' : s.Value);
      if (lama === '' || lama === kini) { res.skipped++; return; }
      if (kini === '' || kini === String(bawaan[k] === undefined ? '' : bawaan[k]) || opsi.timpa) { sm[k] = lama; diterapkan.push(k); sm[k] === kini ? res.skipped++ : (idx[k] === undefined ? res.inserted++ : res.updated++); }
      else res.skipped++;
    });
    if (diterapkan.length) lap.warnings.push('Pengaturan lama diterapkan: ' + diterapkan.slice(0, 12).join(', ') + (diterapkan.length > 12 ? ' …' : '') + '.');
    if (!opsi.dryRun && diterapkan.length) rewrite_('Pengaturan', Object.keys(sm).map(function (k) { return [k, sm[k]]; }));
    lap.report[name] = res; return;
  }
  src.forEach(function (s) {
    const k = kunciMigrasi_(name, s);
    if (!k) { res.skipped++; return; }
    if (seen[k]) { ganda++; res.skipped++; return; } seen[k] = 1;
    const o = bentukTarget_(name, s);
    if (idx[k] === undefined) { baru.push(o); res.inserted++; return; }
    const lama = tgt[idx[k]], boleh = opsi.timpa || (opsi.delta !== false && MIGRASI_PENDING[name] && MIGRASI_PENDING[name](lama));
    if (!boleh || name === 'Log') { res.skipped++; return; }
    const beda = SKEMA[name].some(function (h) { return String(lama[h]) !== String(o[h]); });
    if (beda) { ubah.push(o); res.updated++; } else res.skipped++;
  });
  if (ganda) lap.warnings.push(name + ': ' + ganda + ' baris berkunci ganda di app lama (dipakai yang pertama).');
  if (!opsi.dryRun && (ubah.length || baru.length)) {
    if (name === 'Log') {
      const semua = tgt.concat(baru).sort(function (a, b) { return String(a.Waktu).localeCompare(String(b.Waktu)); });
      rewrite_('Log', semua.map(function (r) { return toRow_('Log', r); }));
    } else upsertRows_(name, ubah.concat(baru));
  }
  lap.report[name] = res;
}
/** Peringatan relasi yatim & QR lama. Dibaca dari data gabungan (target + sumber). */
function cekRelasiMigrasi_(ss, lap) {
  const ids = function (n) { const m = {}; readSheet_(n).forEach(function (r) { m[r.ID] = 1; }); (bacaSumber_(ss, n) || []).forEach(function (r) { m[r.ID] = 1; }); return m; };
  const ev = ids('Event'), pes = ids('Peserta');
  const kat = (bacaSumber_(ss, 'Kategori') || []).filter(function (k) { return k.EventID && !ev[k.EventID]; }).length;
  const reg = (bacaSumber_(ss, 'Pendaftaran') || []).filter(function (r) { return r.PesertaID && !pes[r.PesertaID]; }).length;
  if (kat) lap.warnings.push(kat + ' nomor lomba menunjuk event yang tidak ada (yatim).');
  if (reg) lap.warnings.push(reg + ' pendaftaran menunjuk atlet yang tidak ada (yatim).');
  const s = (bacaSumber_(ss, 'Sertifikat') || []).filter(function (x) { return x.Kode && x.NoSertifikat; })[0]
    || (bacaSumber_(ss, 'IDCard') || []).filter(function (x) { return x.Kode && x.No; })[0];
  if (s && !samaAman_(qrSig_(s.NoSertifikat || s.No), s.Kode)) lap.warnings.push('QR dokumen lama TIDAK cocok dengan QR_SECRET app baru. Salin nilai QR_SECRET dari Script Properties app lama ke app baru agar sertifikat/kwitansi/ID card yang sudah tercetak tetap sah.');
  const akun = (bacaSumber_(ss, 'Akun') || []).length;
  lap.warnings.push('Sesi login tidak ikut pindah: semua admin' + (akun ? ' & ' + akun + ' akun peserta' : '') + ' cukup masuk ulang (kata sandi akun tetap sama).');
}
/** d = { sumber, tabel[], dryRun, timpa, hapusContoh } */
function apiMigrasi_(ctx, d) {
  const ss = bukaSumber_(d.sumber), pilih = (d.tabel && d.tabel.length ? d.tabel : MIGRASI_URUT.filter(function (n) { return n !== 'Log'; }));
  const urut = MIGRASI_URUT.filter(function (n) { return pilih.indexOf(n) >= 0; });
  const lap = { source: { name: ss.getName(), id: ss.getId() }, dryRun: !!d.dryRun, report: {}, warnings: [] };
  const jalan = function () {
    if (!d.dryRun && d.hapusContoh) { const n = hapusContohInti_(); if (n.length) lap.warnings.push('Data contoh app baru dihapus dulu: ' + n.join(', ') + '.'); }
    urut.forEach(function (n) { rencanaMigrasi_(ss, n, { dryRun: !!d.dryRun, timpa: !!d.timpa }, lap); });
    cekRelasiMigrasi_(ss, lap);
    if (!d.dryRun) { if (urut.some(function (n) { return ['Pertandingan', 'Hasil', 'Peserta', 'Event'].indexOf(n) >= 0; })) rebuildMedali_(); segarkanSemuaCache_(); }
  };
  if (d.dryRun) jalan();
  else { const k = kunciScript_(); k.waitLock(30000); try { jalan(); } finally { k.releaseLock(); } }
  catat_(ctx, 'Migrasi', (d.dryRun ? 'pindai ' : 'jalankan ') + ss.getName());
  const tot = Object.keys(lap.report).reduce(function (z, n) { const r = lap.report[n]; return { i: z.i + (r.inserted || 0), u: z.u + (r.updated || 0) }; }, { i: 0, u: 0 });
  return ok_(lap, (d.dryRun ? 'Pindai selesai (belum ada yang ditulis): ' : 'Impor selesai: ') + tot.i + ' ditambah, ' + tot.u + ' diperbarui.');
}
