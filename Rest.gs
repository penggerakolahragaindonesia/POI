/**
 * ============================================================
 * REST API — doGet / doPost JSON murni (gas-pro-api)
 * Frontend (GitHub Pages) memanggil:
 *   GET  {URL}/exec?action=boot&ver=…      → data publik (atau {unchanged})
 *   GET  {URL}/exec?action=ping            → cek instalasi
 *   POST {URL}/exec  body: {"fn":"api","args":["admin.load", token, {...}]}
 *        Content-Type WAJIB text/plain;charset=utf-8 (tanpa preflight CORS)
 * Hanya fungsi di daftar izin (FUNGSI_REST) yang bisa dipanggil.
 * Token sesi selalu di body POST, tidak pernah di URL.
 * ============================================================
 */
const APP_VERSION = '5.3.1';
let _IN_WEB = false, _NQ = 0, _VER_BUMPED = false;

/** Daftar izin fungsi publik (sama dengan yang dulu dipanggil lewat google.script.run). */
function fungsiRest_() {
  return {
    getBootstrap: getBootstrap, api: api, akunApi: akunApi,
    authRequestCode: authRequestCode, authVerifyCode: authVerifyCode, authDarurat: authDarurat,
    cekKeaslian: cekKeaslian, findCertificates: findCertificates, getCertificateFile: getCertificateFile,
    sendContactMessage: sendContactMessage, drain: drainPublik_, ping: ping_,
    asetGambar: function (ids) { return asetGambar(ids); }
  };
}

function doGet(e) {
  const p = (e && e.parameter) || {}, t0 = Date.now();
  if (!p.action && (p.cek || p.v)) return alihkanCek_(p.cek || p.v);       // QR lama → halaman frontend
  _IN_WEB = true; _NQ = 0; _VER_BUMPED = false;
  try {
    const a = String(p.action || 'boot');
    if (a === 'boot') return teksJson_(bootRest_(String(p.ver || '')), t0);
    if (a === 'event') return teksJson_(shardRest_(p.id, String(p.ver || '')), t0);
    if (a === 'atlet') return teksJson_(indeksRest_(String(p.ver || '')), t0);
    if (a === 'ping') return kirimJson_(ping_(), t0, 'ping');
    if (a === 'ver') return kirimJson_(ok_({ ver: verSekarang_() }), t0, 'ver');
    if (a === 'cek') return kirimJson_(cekKeaslian(p.kode || ''), t0, 'cek');
    return kirimJson_(fail_('Action tidak dikenal.'), t0, a);
  } catch (err) {
    return kirimJson_(fail_(pesanAman_(err)), t0, 'GET');
  } finally { _IN_WEB = false; }
}

function doPost(e) {
  if (e && e.parameter && e.parameter.lynk) return lynkWebhook_(e);      // webhook pembayaran Lynk.id (v5.2)
  const t0 = Date.now(); let fn = '', res;
  _IN_WEB = true; _NQ = 0; _VER_BUMPED = false; _RAW = {}; _WT = {};
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const daftar = fungsiRest_(); fn = String(body.fn || body.action || '');
    if (!Object.prototype.hasOwnProperty.call(daftar, fn)) res = fail_('Fungsi tidak dikenal.');
    else res = daftar[fn].apply(null, Array.isArray(body.args) ? body.args : []);
    try { tulisTertunda_(); } catch (e) {}
    return kirimJson_(res, t0, fn + (body.args && typeof body.args[0] === 'string' ? ' ' + body.args[0] : ''));
  } catch (err) {
    return kirimJson_(fail_(pesanAman_(err)), t0, fn);
  } finally { _IN_WEB = false; }
}

/** Respons JSON + telemetri (ms, versi) + tanda drain bila ada pekerjaan latar. */
function kirimJson_(res, t0, label) {
  res = res || fail_('Tidak ada respons.');
  if (_NQ || _VER_BUMPED) res.drain = 1;
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (res.ms > 5000) console.warn('LAMBAT ' + label + ' ' + res.ms + ' ms');
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}
/** Untuk boot: string JSON cache disisipkan apa adanya (tanpa parse ulang & tanpa escape ganda). */
function teksJson_(teks, t0) {
  const ekor = ',"ms":' + (Date.now() - t0) + ',"v":' + JSON.stringify(APP_VERSION) + '}';
  return ContentService.createTextOutput(teks.slice(0, -1) + ekor).setMimeType(ContentService.MimeType.JSON);
}
function bootRest_(knownVer) {
  try {
    const ver = verSekarang_();
    if (knownVer && knownVer === String(ver)) return JSON.stringify(ok_({ unchanged: true, ver: ver }));
    const s = getBootJson_();
    return '{"success":true,"message":"OK","data":{"ver":' + JSON.stringify(ver) + ',"boot":' + s + '}}';
  } catch (e) { return JSON.stringify(fail_(pesanAman_(e))); }
}

/** Pekerjaan latar yang dipicu browser setelah simpan: kirim email & segarkan snapshot publik. */
function drainPublik_() {
  if (!rateLimit_('drain', 30, 60)) return ok_({ email: 0 }, 'Antrean sedang diproses.');
  _MEMO = {}; _TOUCH = {}; _RAW = {};
  let n = 0, snap = false;
  try { n = kirimAntrean_(10, true); } catch (e) { console.warn('drain email: ' + e.message); }
  try { getBootJson_(); snap = terbitkanSnapshot_(false); } catch (e) { console.warn('drain snapshot: ' + e.message); }
  return ok_({ email: n, snapshot: snap });
}
function ping_() {
  return ok_({ app: APP_NAME, versi: APP_VERSION, db: dbMode_(), siap: !!prop_('SPREADSHEET_ID'),
    frontend: !!prop_('FRONTEND_URL'), supabase: !!(prop_('SUPABASE_URL') && prop_('SUPABASE_SERVICE_KEY')), waktu: nowStr_() }, 'API aktif.');
}

/** QR yang tercetak sebelum v5 menunjuk ke /exec?cek=… → arahkan ke halaman verifikasi frontend. */
function alihkanCek_(kode) {
  kode = String(kode || '').replace(/[^\w.\-\/]/g, '').slice(0, 80);
  const base = urlVerifikasi_();
  if (!/^https:\/\//.test(base)) return kirimJson_(fail_('FRONTEND_URL belum diisi di Script Properties.'), Date.now(), 'cek');
  const url = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'cek=' + encodeURIComponent(kode);
  const aman = url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return HtmlService.createHtmlOutput('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<div style="font-family:Arial,sans-serif;max-width:480px;margin:48px auto;padding:24px;text-align:center;border:1px solid #ddd;border-radius:12px">' +
    '<h2 style="color:#1F4A3A;margin:0 0 8px">Verifikasi dokumen</h2><p>Halaman verifikasi sudah pindah ke alamat baru.</p>' +
    '<p><a href="' + aman + '" target="_top" style="display:inline-block;background:#1F4A3A;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Buka hasil verifikasi</a></p></div>' +
    '<script>try{window.top.location.replace(' + JSON.stringify(url).replace(/</g, '\\u003c') + ')}catch(e){}</script>').setTitle('Verifikasi dokumen');
}
