(function () {
'use strict';
/* ══ BAGIAN 1 — UTILITAS ══ */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
const fmtRp = n => 'Rp ' + Math.round(num(n)).toLocaleString('id-ID');
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fdate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? (+m[3]) + ' ' + BLN[+m[2] - 1] + ' ' + m[1] : (s || ''); };
const frange = (a, b) => { if (!a) return ''; if (!b || a === b) return fdate(a); const x = /^(\d{4})-(\d{2})-(\d{2})/.exec(a), y = /^(\d{4})-(\d{2})-(\d{2})/.exec(b); if (!x || !y) return fdate(a) + ' – ' + fdate(b); return x[2] === y[2] && x[1] === y[1] ? (+x[3]) + '–' + (+y[3]) + ' ' + BLN[+x[2] - 1] + ' ' + x[1] : fdate(a) + ' – ' + fdate(b); };
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const uid = p => p + '-' + (window.crypto && crypto.getRandomValues ? Array.from(crypto.getRandomValues(new Uint8Array(5))).map(b => (b % 36).toString(36)).join('') : Math.random().toString(36).slice(2, 8)) + Date.now().toString(36).slice(-3);
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const imgUrl = (v, w) => !v ? '' : /^https?:/.test(v) ? v : 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(v) + '&sz=w' + (w || 400);
const initials = n => String(n || '?').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const ic = n => '<i class="bi bi-' + n + '" aria-hidden="true"></i>';
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const lsDel = k => { try { localStorage.removeItem(k); } catch (e) {} };
const csvCell = v => { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };

/* ══ STATE ══ */
const S = { boot: null, d: null, a: null, me: null, token: lsGet('skp_tok') || null, view: null, params: {}, hist: [], ui: {}, ver: '0', q: Promise.resolve(), dirty: {}, timers: [], tv: null };
let IX = {};
const ACT = {}, INP = {}, ROUTES = {};
const PUB_MENU = [['beranda', 'Beranda'], ['event', 'Event'], ['jadwal', 'Hasil & Live'], ['klasemen', 'Klasemen'], ['rekor', 'Rekor'], ['atlet', 'Atlet'], ['unduhan', 'Unduhan'], ['berita', 'Berita'], ['tentang', 'Tentang']];
const PUB_MORE = [['portofolio', 'Portofolio', 'briefcase'], ['galeri', 'Galeri', 'images'], ['sertifikat', 'E-Sertifikat', 'award'], ['verifikasi', 'Cek Keaslian (QR)', 'qr-code-scan'], ['kontak', 'Kontak', 'chat-dots']];
const LOGO = (window.__LOGO__ && window.__LOGO__.s) || '', LOGO_L = (window.__LOGO__ && (window.__LOGO__.l || window.__LOGO__.s)) || '';
const SITE = 'Penggerak Olahraga Indonesia';
const set = k => (S.d && S.d.set && S.d.set[k]) || '';
/* v5.4.1 — hasil resmi lengkap: Hasil memuat SEMUA nama berperingkat. Medali hanya juara 1–3 yang tidak bertanda "tanpa medali" (HASIL_TM); peringkat 4 dst. tidak masuk podium/medali. */
const HASIL_TM = 'SIMPERKEMI:TM';
const isPod = h => { const p = +h.Peringkat; return p >= 1 && p <= 3; };
const isMed = h => isPod(h) && h.Catatan !== HASIL_TM;
const juaraLabel = pr => +pr >= 4 ? 'Peringkat ' + (+pr) : 'Juara ' + pr;

function buildIndex() {
  const m = (arr, k) => { const o = {}; (arr || []).forEach(r => o[r[k || 'ID']] = r); return o; };
  const d = S.d;
  IX = { ev: m(d.event), kat: m(d.kategori), pes: m(d.peserta), sek: m(d.sekolah), doj: m(d.dojo), mch: m(d.pertandingan), cab: m(d.cabor), med: {} };
  (d.hasil || []).forEach(h => { const p = +h.Peringkat; if (!isMed(h)) return; const r = IX.med[h.PesertaID] || (IX.med[h.PesertaID] = { E: 0, P: 0, B: 0 }); p === 1 ? r.E++ : p === 2 ? r.P++ : r.B++; });
}
function setData(b) {
  bukaData(b);
  if (b.sb) lsSet(SBK, JSON.stringify(b.sb)); else if (b.sb === null && !CONF.SUPABASE_URL) lsDel(SBK);
  S.boot = b; S.ver = b.ver || S.ver;
  if (!S.a) gabungPublik(); else derivePublic();
  buildIndex(); markDirty(); applyBrand();
  segarkanShardAktif();
}
/** Turunkan data publik dari salinan admin (aturan sama dengan server). */
function derivePublic() {
  const a = S.a, evOk = {}; const event = a.Event.filter(e => e.Status !== 'draft'); event.forEach(e => evOk[e.ID] = 1);
  const reg = {}, regKat = {}, sert = {};
  const pw = {}; a.Peserta.forEach(p => pw[p.ID] = p.Wilayah || ''); const wk = {}, katWil = {};
  a.Pendaftaran.forEach(r => { if (r.Status === 'ditolak') return; reg[r.EventID] = (reg[r.EventID] || 0) + 1; String(r.KategoriIDs).split(',').forEach(k => { if (!k) return; regKat[k] = (regKat[k] || 0) + 1; if (pw[r.PesertaID]) (wk[k] = wk[k] || {})[pw[r.PesertaID]] = 1; }); });
  Object.keys(wk).forEach(k => katWil[k] = Object.keys(wk[k]).length);
  a.Sertifikat.forEach(s => sert[s.PesertaID] = (sert[s.PesertaID] || 0) + 1);
  const age = t => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t || ''); if (!m) return ''; const n = new Date(); let u = n.getFullYear() - m[1]; if (n < new Date(n.getFullYear(), m[2] - 1, m[3])) u--; return u; };
  S.d = Object.assign({}, S.boot, {
    set: Object.assign({}, S.boot.set, a.Settings || {}), event, kategori: a.Kategori.filter(k => evOk[k.EventID]), sekolah: a.Sekolah, dojo: a.Dojo,
    peserta: a.Peserta.map(p => ({ ID: p.ID, KTAm: p.NoKTA ? '••••' + p.NoKTA.slice(-4) : '', Nama: p.Nama, JK: p.JK, Umur: age(p.TglLahir), SekolahID: p.SekolahID, DojoID: p.DojoID, Sabuk: p.Sabuk, Foto: p.Foto, Bio: p.Bio, Tk: p.Tingkat, Wil: p.Wilayah })),
    pertandingan: a.Pertandingan.filter(m => evOk[m.EventID]), hasil: a.Hasil, berita: a.Berita.filter(b => b.Status === 'publish'), dokumentasi: a.Dokumentasi, reg, regKat, katWil, sert,
    acara: (a.Acara || []).filter(x => evOk[x.EventID]),
    cabor: (a.Cabor || []).filter(c => c.Aktif !== 'FALSE'), skor: (a.Skor || []).filter(x => evOk[x.EventID]), rekor: a.Rekor || [], unduhan: (a.Unduhan || []).filter(u => !u.EventID || evOk[u.EventID]), sponsor: (a.Sponsor || []).filter(x => x.Aktif !== 'FALSE'), arsip: (a.ArsipEvent || []).filter(x => x.Status === 'publish'), kurasiRw: (a.RiwayatKurasi || []).filter(x => x.Status === 'publish'),
    ikut: a.Pendaftaran.filter(r => evOk[r.EventID] && r.Status === 'disetujui').map(r => ({ p: r.PesertaID, e: r.EventID, k: r.KategoriIDs, ai: r.AkunID, t: r.Tim && r.Tim !== '{}' ? r.Tim : '', a: ((a.Akun || []).find(x => x.ID === r.AkunID) || {}).Nama || '', n: r.Entry && r.Entry !== '{}' ? r.Entry : '', r: r.Roster && r.Roster !== '{}' ? r.Roster : '' })), appUrl: a.appUrl || S.boot.appUrl
  });
}
function markDirty() { Object.keys(ROUTES).forEach(k => S.dirty[k] = true); refreshCurrent(); }
function refreshCurrent() {
  const r = ROUTES[S.view]; if (!r || r.keep || (r.admin && !S.a)) return;
  const f = document.activeElement;
  if (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.closest('.view')) { S.pending = true; return; }
  if (document.querySelector('#modalRoot .modal-bg')) { S.pending = true; return; }
  mount(S.view, true);
}
document.addEventListener('focusout', () => { if (S.pending) setTimeout(() => { if (S.pending && !document.activeElement.closest('.view') && !document.querySelector('#modalRoot .modal-bg')) { S.pending = false; refreshCurrent(); } }, 150); });

/* ══ SERVER — REST API Apps Script (fetch) + baca publik langsung dari Supabase ══
 * Aturan gas-pro-api: POST WAJIB 'text/plain;charset=utf-8' (tanpa preflight CORS),
 * token sesi selalu di body, tidak pernah di URL.
 * Lapisan cache: memori (S.*) → localStorage (boot publik) → Supabase snapshot / CacheService → database.
 */
const CONF = window.APP_CONFIG || {};
const GAS_URL = String(CONF.GAS_URL || '').trim();
const KONFIG_OK = /^https:\/\/\S+\/exec$/.test(GAS_URL) && !/GANTI|XXXX/i.test(GAS_URL);
const SBK = 'poi_sb', BOOTK = 'poi_boot5';
const NET = { fly: {}, epoch: 0, drainT: 0, sbMati: false };
const FN_BACA = { getBootstrap: 1, cekKeaslian: 1, findCertificates: 1 };
const API_BACA = /^(auth\.me|admin\.(ver|load)|file\.(get|thumbs)|idcard\.photos|akun\.(info|rekap|berkas)|kwitansi\.data|sistem\.(status|cek)|rahasia\.status|migrasi\.pindai|hasil\.imporPindai)$/;
const AK_BACA = /^(load|idcards|idphotos|tagihan|kwitansi)$/;
const isBaca = (fn, a) => !!(FN_BACA[fn] || (fn === 'api' && API_BACA.test(a[0])) || (fn === 'akunApi' && AK_BACA.test(a[0])));
const jeda = ms => new Promise(r => setTimeout(r, ms));
function galatJaringan(e) {
  if (e && e.name === 'AbortError') return new Error('Server terlalu lama merespons. Periksa koneksi lalu coba lagi.');
  if (e && /Failed to fetch|NetworkError|Load failed|network/i.test(e.message)) return new Error('Tidak dapat terhubung ke server. Periksa koneksi internet.');
  return e;
}
async function kirimRest(fn, args, ms) {
  if (!KONFIG_OK) throw new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js.');
  const baca = isBaca(fn, args); let err;
  for (let i = 0; i < (baca ? 2 : 1); i++) {                 // baca: coba ulang 1× (aman, idempoten); tulis: tidak pernah diulang otomatis
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms || 60000);
    try {
      const res = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, args }), signal: ac.signal });
      if (!res.ok) throw new Error('Server sibuk (' + res.status + '). Coba lagi sebentar.');
      const r = await res.json();
      if (r && r.drain) drainSoon();
      if (r && r.v) cekVersi(r.v);
      return r;
    } catch (e) { err = galatJaringan(e); if (baca && i === 0) await jeda(700); }
    finally { clearTimeout(to); }
  }
  throw err;
}
/** Panggil fungsi backend. Permintaan baca yang identik dan sedang berjalan digabung (dedupe in-flight). */
function call(fn) {
  const args = Array.prototype.slice.call(arguments, 1);
  if (!isBaca(fn, args)) { NET.epoch++; return kirimRest(fn, args, /^(sistem|migrasi)\./.test(String(args[0])) ? 360000 : 120000); }
  const k = NET.epoch + '|' + fn + '|' + JSON.stringify(args);
  if (NET.fly[k]) return NET.fly[k];
  const p = kirimRest(fn, args); NET.fly[k] = p;
  p.then(() => { delete NET.fly[k]; }, () => { delete NET.fly[k]; });
  return p;
}
/** Kerja latar (kirim email antrean, terbitkan snapshot publik) — tidak pernah ditunggu pengguna. */
function drainSoon() {
  clearTimeout(NET.drainT);
  NET.drainT = setTimeout(() => { fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: 'drain', args: [] }), keepalive: true }).catch(() => {}); }, 1500);
}
async function getJson(url, ms) {
  let err;
  for (let i = 0; i < 2; i++) {
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms || 45000);
    try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error('Server sibuk (' + r.status + ').'); const j = await r.json(); if (j && j.v && url.indexOf(GAS_URL) === 0) cekVersi(j.v); return j; }
    catch (e) { err = galatJaringan(e); if (i === 0) await jeda(700); }
    finally { clearTimeout(to); }
  }
  throw err;
}
// ── Supabase (Pola Hybrid): hanya baca snapshot publik dengan kunci publishable + RLS ──
function sbConf() {
  if (NET.sbMati) return null;
  if (CONF.SUPABASE_URL && CONF.SUPABASE_ANON_KEY && !/GANTI|XXXX/i.test(CONF.SUPABASE_URL + CONF.SUPABASE_ANON_KEY)) return { url: String(CONF.SUPABASE_URL).replace(/\/+$/, ''), anon: CONF.SUPABASE_ANON_KEY };
  try { const c = JSON.parse(lsGet(SBK) || 'null'); return c && c.url && c.anon ? c : null; } catch (e) { return null; }
}
async function sbGet(path, ms) {
  const c = sbConf(); if (!c) return null;
  const h = { apikey: c.anon, Accept: 'application/json' }; if (/^eyJ/.test(c.anon)) h.Authorization = 'Bearer ' + c.anon;
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms || 8000);
  try { const r = await fetch(c.url + '/rest/v1/' + path, { headers: h, signal: ac.signal }); return r.ok ? await r.json() : null; }
  catch (e) { return null; } finally { clearTimeout(to); }
}
/** Data publik terbaru: Supabase (±100–300 ms) bila aktif, selain itu Apps Script. → {boot} | {unchanged} */
async function ambilBoot(knownVer) {
  if (sbConf()) {
    if (knownVer) { const v = await sbGet('BootCache?Kunci=eq.pub&select=Ver'); if (v && v[0] && v[0].Ver === knownVer) return { unchanged: true }; }
    const s = await sbGet('BootCache?Kunci=eq.pub&select=Ver,Json', 20000);
    if (s && s[0] && s[0].Json) {
      try {
        const b = JSON.parse(s[0].Json);
        if (b.__sumber === 'sheets') { NET.sbMati = true; lsDel(SBK); }           // server kembali ke Sheets → berhenti baca Supabase
        else { b.ver = s[0].Ver; return { boot: b }; }
      } catch (e) {}
    }
  }
  if (!KONFIG_OK) throw new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js.');
  const r = await getJson(GAS_URL + '?action=boot&ver=' + encodeURIComponent(knownVer || ''));
  if (!r || !r.success) throw new Error((r && r.message) || 'Gagal memuat data.');
  return r.data.unchanged ? { unchanged: true } : { boot: r.data.boot };
}
async function bootLokal() { const b = await IDB.get('boot'); return b && b.event ? b : null; }
function bootSimpan(b) { IDB.set('boot', b); }
const api = (action, data) => call('api', action, S.token, data || {}).then(r => { if (r && !r.success && r.code === 'AUTH') forceLogout(); return r; });
function setSync(st) {
  const el = $('#admSync'); if (!el) return;
  const m = { saving: ['pill pill-warn', 'arrow-repeat', 'Menyimpan…'], ok: ['pill pill-ok', 'cloud-check', 'Tersinkron'], err: ['pill pill-bad', 'cloud-slash', 'Gagal sinkron'] }[st];
  el.className = m[0]; el.innerHTML = ic(m[1]) + ' ' + m[2];
}
/** Tulis optimistis: UI sudah berubah; kirim ke server berurutan di latar belakang. */
function persist(action, data, o) {
  o = o || {}; setSync('saving'); S.pend = (S.pend || 0) + 1;
  S.q = S.q.then(() => api(action, data)).then(r => {
    S.pend--;
    if (r && r.success) { if (r.ver) S.ver = r.ver; setSync('ok'); tayangKabar(); if (o.ok) o.ok(r); }
    else { if (o.rollback) o.rollback(); setSync('err'); toast((r && r.message) || 'Gagal menyimpan.', 'bad'); }
  }).catch(e => { S.pend = Math.max(0, S.pend - 1); if (o.rollback) o.rollback(); setSync('err'); toast(e.message, 'bad'); });
  return S.q;
}

/* ══ UI: toast, modal, tombol ══ */
function toast(msg, type) {
  const el = document.createElement('div'); el.className = 'toast-sk ' + (type || ''); el.setAttribute('role', 'alert');
  el.innerHTML = ic(type === 'bad' ? 'exclamation-octagon' : type === 'ok' ? 'check-circle' : 'info-circle') + '<span>' + esc(msg) + '</span>';
  $('#toastRoot').appendChild(el); setTimeout(() => el.remove(), type === 'bad' ? 6000 : 3500);
}
function closeModal() { const r = $('#modalRoot'); if (r.innerHTML) { r.innerHTML = ''; if (S.pending) refreshCurrent(); } if (S.mClose) { const f = S.mClose; S.mClose = null; f(); } }
function modal(title, body, o) {
  o = o || {}; closeModal(); S.mClose = o.onClose || null;
  $('#modalRoot').innerHTML = '<div class="modal-bg" data-act="mbg"><div class="modal-box ' + (o.lg ? 'lg' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="modal-h"><h3>' + esc(title) + '</h3><button class="icon-btn" data-act="mclose" aria-label="Tutup">' + ic('x-lg') + '</button></div><div class="modal-b">' + body + '</div>' + (o.foot ? '<div class="modal-f">' + o.foot + '</div>' : '') + '</div></div>';
  const f = $('#modalRoot .modal-b input,#modalRoot .modal-b select,#modalRoot .modal-b textarea'); if (f && !o.noFocus) setTimeout(() => f.focus(), 30);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modalRoot .modal-bg')) closeModal(); });
function confirmBox(msg, yes, label, danger) {
  modal('Konfirmasi', '<p>' + esc(msg) + '</p>', { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk ' + (danger === false ? 'btn-navy' : 'btn-danger') + '" data-act="mok">' + esc(label || 'Ya, lanjutkan') + '</button>' });
  S.mOk = yes;
}
function busy(btn, txt) { const h = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="skel" style="display:inline-block;width:16px;height:16px;border-radius:50%"></span> ' + esc(txt || 'Memproses…'); return () => { btn.disabled = false; btn.innerHTML = h; }; }
const empty = (icon, t) => '<div class="empty">' + ic(icon) + '<div>' + esc(t) + '</div></div>';

/* ══ ROUTER SPA — nol reload, URL tidak pernah berubah ══ */
function viewEl(name) {
  const adm = ROUTES[name] && ROUTES[name].admin, host = adm ? $('#admApp') : $('#app');
  let el = $('#v-' + name); if (!el) { el = document.createElement('section'); el.id = 'v-' + name; el.className = 'view'; el.hidden = true; host.appendChild(el); }
  return el;
}
function mount(name, force) {
  const r = ROUTES[name], el = viewEl(name);
  if (force || S.dirty[name] || !el.innerHTML) { try { r.render(el, S.params); } catch (e) { el.innerHTML = '<div class="wrap">' + empty('bug', 'Gagal menampilkan halaman: ' + e.message) + '</div>'; console.error(e); } S.dirty[name] = false; }
  $$('.view').forEach(v => v.hidden = v !== el);
}
function chrome(mode) {
  const adm = mode === 'admin', ty = mode === 'layar';
  $('#pubNav').hidden = adm || ty; $('#siteFooter').hidden = adm || ty; $('#app').hidden = adm; $('#admShell').hidden = !adm;
}
function navigateTo(name, params, o) {
  o = o || {}; const r = ROUTES[name]; if (!r) return;
  if (r.admin && !S.me) { S.after = { name, params }; name = 'login'; params = {}; }
  const rr = ROUTES[name];
  if (rr.roles && S.me && rr.roles.indexOf(S.me.role) < 0) { toast('Anda tidak memiliki izin untuk halaman ini.', 'bad'); return; }
  if (S.view && !o.noHist && S.view !== name) S.hist.push([S.view, S.params]);
  S.view = name; S.params = params || {};
  chrome(rr.admin ? 'admin' : rr.layar ? 'layar' : 'public'); mount(name, rr.fresh || !!(params && Object.keys(params).length));
  document.title = (rr.title ? rr.title + ' — ' : '') + (set('nama_situs') || SITE);
  $$('#pubMenu a').forEach(a => a.classList.toggle('on', a.dataset.nav === name || (name === 'event-detail' && a.dataset.nav === 'event') || (name === 'atlet-profil' && a.dataset.nav === 'atlet')));
  const mb = $('#moreBtn'); if (mb) mb.classList.toggle('on', PUB_MORE.some(m => m[0] === name)); const mm = $('#moreMenu'); if (mm) mm.hidden = true;
  $$('#admMenu .adm-link').forEach(a => a.classList.toggle('on', a.dataset.nav === name));
  $('#pubMenu').classList.remove('open'); $('#admSide').classList.remove('open'); $('#admScrim').hidden = true;
  const dr = $('[data-act="drawer"]'); if (dr) dr.setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0); clearTimers(); if (rr.onShow) rr.onShow();
}
function back() { const h = S.hist.pop(); if (h) navigateTo(h[0], h[1], { noHist: true }); else navigateTo('beranda', {}, { noHist: true }); }
function clearTimers() { S.timers.forEach(clearInterval); S.timers = []; }
const every = (f, ms) => S.timers.push(setInterval(f, ms));

/* delegasi event — tanpa onclick inline */
document.addEventListener('click', e => {
  const n = e.target.closest('[data-nav]');
  if (n) { e.preventDefault(); const p = {}; if (n.dataset.id) p.id = n.dataset.id; if (n.dataset.tab) p.tab = n.dataset.tab; if (n.dataset.ev) p.ev = n.dataset.ev; navigateTo(n.dataset.nav, p); return; }
  const a = e.target.closest('[data-act]');
  if (a && ACT[a.dataset.act]) { if (a.tagName === 'A') e.preventDefault(); ACT[a.dataset.act](a, e); }
});
document.addEventListener('input', e => { const t = e.target.closest('[data-in]'); if (t && INP[t.dataset.in]) INP[t.dataset.in](t, e); });
document.addEventListener('change', e => { const t = e.target.closest('[data-ch]'); if (t && INP[t.dataset.ch]) INP[t.dataset.ch](t, e); });
ACT.mclose = () => closeModal();
ACT.mbg = (el, e) => { if (e.target === el) closeModal(); };
ACT.mok = () => { const f = S.mOk; S.mOk = null; closeModal(); if (f) f(); };
ACT.skip = () => { const a = $('#app'); a.hidden ? $('#admApp').focus() : a.focus(); };
ACT.drawer = el => { const m = $('#pubMenu'); const o = m.classList.toggle('open'); el.setAttribute('aria-expanded', o); el.firstElementChild.className = 'bi bi-' + (o ? 'x-lg' : 'list'); };
ACT.admDrawer = () => { const s = $('#admSide'); const o = s.classList.toggle('open'); $('#admScrim').hidden = !o; };
ACT.theme = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; lsSet('skp_theme', n); if (S.charts) Object.values(S.charts).forEach(c => { try { c.destroy(); } catch (e) {} }); S.charts = {}; if (ROUTES[S.view] && ROUTES[S.view].admin) mount(S.view, true); };
ACT.back = () => back();

/* ══ DOMAIN: helper event, status, partai ══ */
const regOpen = e => !!e && e.DaftarBuka === 'TRUE' && e.Status !== 'selesai' && e.Status !== 'draft' && (!e.DaftarSampai || today() <= e.DaftarSampai);
const evBadge = e => e.Status === 'berlangsung' ? '<span class="pill pill-live"><span class="dot"></span>Live</span>' : e.Status === 'selesai' ? '<span class="pill pill-gray">Selesai</span>' : e.Status === 'draft' ? '<span class="pill pill-gray">Draft</span>' : '<span class="pill pill-up">Akan datang</span>';
/* Mode akun peserta setelah pendaftaran ditutup: tetap bisa masuk, tetapi hanya unduh berkas/ID card dan ajukan perubahan data. Server yang memutuskan (S.ak.batas); ini cadangan untuk tampilan sebelum data termuat. */
const akMode = () => { const m = set('akun_mode'); return m === 'normal' || m === 'terbatas' ? m : 'otomatis'; };
const regTutup = () => { const m = akMode(); if (m === 'normal') return false; if (m === 'terbatas') return true; const ev = (S.d.event || []).filter(e => e.Status !== 'draft'); return ev.length > 0 && !ev.some(regOpen); };
const akBatas = () => !!(S.ak && S.ak.akun) && (S.ak.batas != null ? !!S.ak.batas : regTutup());
const akRevisiAt = p => (S.ak.pengajuan || []).some(g => (g.StatusBerkas === 'revisi' || g.Status === 'revisi') && (S.ak.pendaftaran || []).some(r => r.PesertaID === p.ID && r.PengajuanID === g.ID));
const regBadge = e => regOpen(e) ? '<span class="pill pill-ok">Open registration</span>' : e.Status === 'selesai' ? '' : '<span class="pill pill-warn">Pendaftaran ditutup</span>';
function activeEvent() {
  const ev = S.d.event.slice().sort((a, b) => a.TglMulai < b.TglMulai ? -1 : 1);
  return ev.find(e => e.Status === 'berlangsung') || ev.find(e => regOpen(e)) || ev.find(e => e.Status === 'akan_datang') || ev[ev.length - 1] || null;
}
const sideName = (m, s) => m[s + 'Label'] || (IX.pes[m[s + 'ID']] || {}).Nama || '—';
const sideSub = (m, s) => { const p = IX.pes[m[s + 'ID']]; return p ? [(IX.sek[p.SekolahID] || {}).Nama, p.Sabuk].filter(Boolean).join(' • ') : ''; };
const mStatus = m => m.Status === 'live' ? '<span class="pill pill-live"><span class="dot"></span>Live</span>' : m.Status === 'selesai' ? '<span class="pill pill-gray">Selesai</span>' : m.Status === 'wo' ? '<span class="pill pill-warn">W.O</span>' : '<span class="pill pill-up">Terjadwal</span>';
const mScore = m => (m.Status === 'selesai' || m.Status === 'live' || m.Status === 'wo') && (m.SkorAka !== '' || m.SkorShiro !== '') ? '<span class="score tab-num">' + esc(m.SkorAka || 0) + ' – ' + esc(m.SkorShiro || 0) + '</span>' : '<span class="muted">—</span>';
const katOf = id => IX.kat[id] || { Nama: '—', Jenis: '' };
const sabukPill = s => s ? '<span class="pill pill-gray">' + esc(s) + '</span>' : '';

/* ══ MESIN KLASEMEN (medali & poin) ══ */
function standings(eventId, by) {
  const pe = num(set('poin_emas') || 15), pp = num(set('poin_perak') || 12), pb = num(set('poin_perunggu') || 9), pt = num(set('poin_partisipasi') || 0);
  const ikutJU = h => !(S.d.reg[h.EventID] > 0) || ((S.d.regKat[h.KategoriID] || 0) >= 5 && ((S.d.katWil || {})[h.KategoriID] || 0) >= 3);
  const agg = {}, seen = {}, part = {};
  const ent = p => by === 'dojo' ? IX.doj[p.DojoID] : by === 'sekolah' ? IX.sek[p.SekolahID] : p;
  const get = (p, sub) => { const x = ent(p); if (!x) return null; return agg[x.ID] || (agg[x.ID] = { id: x.ID, name: x.Nama, sub: sub, E: 0, P: 0, B: 0, K: 0, ps: p }); };
  const subOf = p => by === 'atlet' ? [(IX.sek[p.SekolahID] || {}).Nama, (IX.doj[p.DojoID] || {}).Nama].filter(Boolean).join(' • ') : '';
  S.d.hasil.forEach(h => {
    if (eventId && h.EventID !== eventId) return;
    const pr = +h.Peringkat; if (!isMed(h)) return; const p = IX.pes[h.PesertaID]; if (!p) return;
    if (by !== 'atlet') { const u = [h.EventID, h.KategoriID, pr, h.TimID || h.PesertaID].join('|'); if (seen[u]) return; seen[u] = 1; }
    const o = get(p, subOf(p)); if (!o) return; if (!o.sub) o.sub = (by === 'dojo' ? IX.doj[p.DojoID] : IX.sek[p.SekolahID] || {}).Kota || '';
    pr === 1 ? o.E++ : pr === 2 ? o.P++ : o.B++;
    if (ikutJU(h)) { o.pts0 = (o.pts0 || 0) + (pr === 1 ? pe : pr === 2 ? pp : pb); } else o.eks = (o.eks || 0) + 1;
  });
  const addPart = (ev, pid) => { if (eventId && ev !== eventId) return; part[ev + '|' + pid] = 1; };
  S.d.pertandingan.forEach(m => { if (m.AkaID) addPart(m.EventID, m.AkaID); if (m.ShiroID) addPart(m.EventID, m.ShiroID); });
  S.d.hasil.forEach(h => addPart(h.EventID, h.PesertaID));
  Object.keys(part).forEach(k => { const p = IX.pes[k.split('|')[1]]; if (!p) return; const o = get(p, subOf(p)); if (!o) return; if (!o.sub && by !== 'atlet') o.sub = (by === 'dojo' ? IX.doj[p.DojoID] : IX.sek[p.SekolahID] || {}).Kota || ''; o.K++; });
  const rows = Object.values(agg).map(o => Object.assign(o, { T: o.E + o.P + o.B, med: o.E * 5 + o.P * 3 + o.B, pts: (o.pts0 || 0) + o.K * pt }));
  return rows;
}
const sortMedal = r => r.slice().sort((a, b) => b.E - a.E || b.P - a.P || b.B - a.B || a.name.localeCompare(b.name));
const sortPoin = r => r.slice().sort((a, b) => b.pts - a.pts || b.E - a.E || a.name.localeCompare(b.name));
function medalOf(pid) { const r = IX.med && IX.med[pid]; return r ? Object.assign({}, r) : { E: 0, P: 0, B: 0 }; }

/* ══ BAGIAN 2 — CHROME & HALAMAN PUBLIK (1) ══ */
function applyBrand() {
  const nm = set('nama_situs') || SITE, lg = set('logo_url'), src = lg ? imgUrl(lg, 160) : LOGO;
  $('#brandName').textContent = nm.toUpperCase(); $('#brandTag').textContent = set('brand_tag') || 'Kejuaraan Olahraga Pelajar';
  $$('.brand-logo').forEach(x => { x.innerHTML = src ? '<img alt="Logo ' + esc(nm) + '" src="' + esc(src) + '">' : ic('person-arms-up'); });
  $('#pubMenu').innerHTML = PUB_MENU.map(m => '<a href="javascript:void(0)" data-nav="' + m[0] + '">' + esc(m[1]) + '</a>').join('') +
    '<span class="more-wrap"><button type="button" class="more-btn" id="moreBtn" data-act="moreMenu" aria-haspopup="true" aria-expanded="false">Lainnya ' + ic('chevron-down') + '</button><span class="more-menu" id="moreMenu" hidden>' + PUB_MORE.filter(m => m[0] !== 'portofolio' || set('porto_aktif') !== 'FALSE').map(m => '<a href="javascript:void(0)" data-nav="' + m[0] + '">' + ic(m[2]) + ' ' + esc(m[1]) + '</a>').join('') + '</span></span>' +
    '<span class="drawer-more">' + PUB_MORE.filter(m => m[0] !== 'portofolio' || set('porto_aktif') !== 'FALSE').map(m => '<a href="javascript:void(0)" data-nav="' + m[0] + '">' + esc(m[1]) + '</a>').join('') + '</span><a href="javascript:void(0)" data-nav="daftar" class="d-md-none drawer-cta">Daftar Event</a>';
  const wa = (set('kontak_wa') || '').replace(/\D/g, ''), sos = [['instagram', 'instagram'], ['youtube', 'youtube'], ['tiktok', 'tiktok']].filter(x => set(x[0]));
  const sp = (S.d.sponsor || []).filter(x => x.Tier === 'utama').slice(0, 6);
  $('#siteFooter').innerHTML = (sp.length ? '<div class="footer-sp"><span class="eyebrow">Didukung oleh</span>' + sp.map(x => '<a ' + (x.Url ? 'href="' + esc(x.Url) + '" target="_blank" rel="noopener"' : '') + ' title="' + esc(x.Nama) + '">' + (x.Logo ? '<img alt="' + esc(x.Nama) + '" loading="lazy" src="' + esc(imgUrl(x.Logo, 200)) + '">' : '<b>' + esc(x.Nama) + '</b>') + '</a>').join('') + '</div>' : '') +
    '<div class="footer-in"><div><div class="brand" style="margin-bottom:10px"><span class="brand-logo lg">' + (src ? '<img alt="" src="' + esc(src) + '">' : '') + '</span><span class="brand-txt"><b>' + esc(nm) + '</b><small>Kejuaraan Olahraga Pelajar</small></span></div><p style="font-size:13px;max-width:420px">' + esc(set('tagline')) + '</p>' + (sos.length ? '<div class="sos">' + sos.map(x => '<a target="_blank" rel="noopener" aria-label="' + x[0] + '" href="' + esc(set(x[0])) + '">' + ic(x[1]) + '</a>').join('') + '</div>' : '') + '</div>' +
    '<div><h4>Kompetisi</h4>' + [['event', 'Kalender event'], ['jadwal', 'Hasil & live'], ['klasemen', 'Klasemen'], ['rekor', 'Rekor kejuaraan'], ['unduhan', 'Pusat unduhan']].map(m => '<a data-nav="' + m[0] + '">' + m[1] + '</a>').join('') + '</div>' +
    '<div><h4>Layanan</h4>' + [['daftar', 'Daftar & akun peserta'], ['sertifikat', 'E-sertifikat'], ['verifikasi', 'Cek keaslian dokumen'], ['portofolio', 'Portofolio'], ['tentang', 'Kurasi & pelaporan'], ['kontak', 'Kontak & bantuan']].map(m => '<a data-nav="' + m[0] + '">' + m[1] + '</a>').join('') + '</div>' +
    '<div><h4>Sekretariat</h4><a>' + ic('geo-alt') + ' ' + esc(set('alamat_sekretariat')) + '</a>' + (set('kontak_email') ? '<a href="mailto:' + esc(set('kontak_email')) + '">' + ic('envelope') + ' ' + esc(set('kontak_email')) + '</a>' : '') + (wa ? '<a href="https://wa.me/' + wa + '" target="_blank" rel="noopener">' + ic('whatsapp') + ' WhatsApp panitia</a>' : '') + '<a>' + ic('clock') + ' ' + esc(set('jam_layanan')) + '</a></div></div>' +
    '<div class="copy">© ' + new Date().getFullYear() + ' ' + esc(set('footer_teks') || nm) + '</div>';
}
ACT.moreMenu = el => { const m = $('#moreMenu'), o = m.hidden; m.hidden = !o; el.setAttribute('aria-expanded', String(o)); };
document.addEventListener('click', e => { const m = $('#moreMenu'); if (m && !m.hidden && !e.target.closest('.more-wrap')) { m.hidden = true; const b = $('#moreBtn'); if (b) b.setAttribute('aria-expanded', 'false'); } });

/* — Kartu event — */
function quotaBar(e) {
  const t = S.d.reg[e.ID] || 0, k = num(e.Kuota), p = k ? Math.min(100, Math.round(t / k * 100)) : 0;
  return k ? '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px"><span class="muted">Kuota terisi</span><b class="tab-num">' + t + ' / ' + k + ' atlet (' + p + '%)</b></div><div class="bar" role="progressbar" aria-valuenow="' + p + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + p + '%"></i></div>' : '';
}
function eventCard(e) {
  return '<article class="card-sk hov" style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;gap:6px;flex-wrap:wrap">' + (e.Seri ? '<span class="pill pill-gold">' + esc(e.Seri) + '</span>' : '') + evBadge(e) + regBadge(e) + '</div>' +
    '<h3>' + esc(e.Nama) + '</h3><div class="muted" style="font-size:13px">' + ic('calendar3') + ' ' + esc(frange(e.TglMulai, e.TglSelesai)) + '<br>' + ic('geo-alt') + ' ' + esc(e.Lokasi) + '</div>' + quotaBar(e) +
    '<div style="margin-top:auto;display:flex;gap:8px"><button class="btn-sk btn-ghost btn-sm" style="flex:1" data-nav="event-detail" data-id="' + esc(e.ID) + '">Lihat detail ' + ic('chevron-right') + '</button>' + (regOpen(e) ? '<button class="btn-sk btn-red btn-sm" data-nav="daftar" data-ev="' + esc(e.ID) + '">Daftar</button>' : '') + '</div></article>';
}
function resultRows(list) {
  if (!list.length) return empty('clipboard-data', 'Belum ada pertandingan.');
  return '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Waktu</th><th>Tatami</th><th>Nomor</th><th>Sudut Merah (Aka)</th><th>Sudut Putih (Shiro)</th><th class="r">Skor</th><th>Status</th></tr></thead><tbody>' +
    list.map(m => { const k = katOf(m.KategoriID), win = m.PemenangID && m.PemenangID === m.AkaID ? 'a' : m.PemenangID && m.PemenangID === m.ShiroID ? 's' : '';
      return '<tr><td data-l="Waktu" class="tab-num">' + esc(fdate(m.Tanggal)) + ' ' + esc(m.Jam) + '</td><td data-l="Tatami"><b>T' + esc(m.Tatami || '-') + '</b></td><td data-l="Nomor"><b>' + esc(k.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(m.Babak) + '</div></td>' +
        '<td data-l="Aka"><span style="border-left:3px solid var(--red);padding-left:8px;' + (win === 'a' ? 'font-weight:700' : '') + '">' + esc(sideName(m, 'Aka')) + '</span></td><td data-l="Shiro"><span style="border-left:3px solid var(--navy);padding-left:8px;' + (win === 's' ? 'font-weight:700' : '') + '">' + esc(sideName(m, 'Shiro')) + '</span></td><td data-l="Skor" class="r">' + mScore(m) + '</td><td data-l="Status">' + mStatus(m) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
}
const recentMatches = (evId, n) => S.d.pertandingan.filter(m => (!evId || m.EventID === evId) && (m.Status === 'live' || m.Status === 'selesai' || m.Status === 'wo')).sort((a, b) => (b.Tanggal + b.Jam) < (a.Tanggal + a.Jam) ? -1 : 1).slice(0, n);
function medalTable(rows, limit, withPts) {
  if (!rows.length) return empty('trophy', 'Belum ada perolehan medali.');
  return '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Pos</th><th>Nama</th><th class="r">Emas</th><th class="r">Perak</th><th class="r">Perunggu</th><th class="r">Total</th><th class="r">' + (withPts ? 'Poin' : 'Skor') + '</th></tr></thead><tbody>' +
    rows.slice(0, limit || 99).map((r, i) => '<tr class="' + (i === 0 ? 'top1' : '') + '"><td data-l="Pos"><span class="rank ' + (i < 3 ? 'g' + (i + 1) : '') + '">' + (i + 1) + '</span></td><td data-l="Nama"><b>' + esc(r.name) + '</b><div class="muted" style="font-size:12px">' + esc(r.sub) + '</div></td>' +
      '<td data-l="Emas" class="r"><span class="med g">' + r.E + '</span></td><td data-l="Perak" class="r"><span class="med s">' + r.P + '</span></td><td data-l="Perunggu" class="r"><span class="med b">' + r.B + '</span></td><td data-l="Total" class="r tab-num">' + r.T + '</td><td data-l="' + (withPts ? 'Poin' : 'Skor') + '" class="r"><b class="score">' + (withPts ? r.pts : r.med) + '</b></td></tr>').join('') + '</tbody></table></div></div>';
}
function newsCard(b) {
  return '<article class="card-sk hov" style="padding:0;overflow:hidden;display:flex;flex-direction:column"><div style="aspect-ratio:16/9;background:var(--inset);display:grid;place-items:center;font-size:34px;color:var(--muted)">' + (b.Gambar ? '<img alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover" src="' + esc(imgUrl(b.Gambar, 640)) + '">' : ic('newspaper')) + '</div>' +
    '<div style="padding:14px;display:flex;flex-direction:column;gap:8px;flex:1"><div style="display:flex;justify-content:space-between;gap:8px"><span class="pill pill-gray">' + esc(b.Kategori || 'Berita') + '</span><span class="muted tab-num" style="font-size:12px">' + esc(fdate(b.Tanggal)) + '</span></div><h3 style="font-size:19px;line-height:23px;margin:0">' + esc(b.Judul) + '</h3><p class="muted" style="margin:0">' + esc(b.Ringkasan) + '</p><button class="link" style="margin-top:auto" data-act="baca" data-id="' + esc(b.ID) + '">Baca selengkapnya ' + ic('arrow-right') + '</button></div></article>';
}
ACT.baca = el => { const b = S.d.berita.find(x => x.ID === el.dataset.id); if (!b) return; modal(b.Judul, '<div class="muted" style="margin-bottom:10px">' + esc(fdate(b.Tanggal)) + ' • ' + esc(b.Penulis || 'Panitia') + '</div>' + (b.Gambar ? '<img alt="" style="width:100%;border-radius:12px;margin-bottom:12px" src="' + esc(imgUrl(b.Gambar, 900)) + '">' : '') + '<div class="prose">' + esc(b.Isi || b.Ringkasan) + '</div>', { lg: true }); };

/* — Beranda — */
ROUTES.beranda = {
  title: 'Beranda',
  render(el) {
    const e = activeEvent(), d = S.d, up = d.event.filter(x => x.Status !== 'selesai').sort((a, b) => a.TglMulai < b.TglMulai ? -1 : 1).slice(0, 3);
    const medN = d.hasil.filter(isMed).length;
    const news = d.berita.slice().sort((a, b) => (b.Sematkan === 'TRUE') - (a.Sematkan === 'TRUE') || (b.Tanggal < a.Tanggal ? -1 : 1)).slice(0, 3);
    el.innerHTML = '<section class="hero"><div class="hero-in"><div><span class="pill pill-gold">Tingkat Nasional</span><h1 style="margin-top:14px">' + esc(set('nama_situs')) + '<em>Tingkat Pelajar</em></h1><p>' + esc(set('tagline')) + '</p><div class="actions">' +
      (e && regOpen(e) ? '<button class="btn-sk btn-red" data-nav="daftar" data-ev="' + esc(e.ID) + '">' + ic('person-plus') + ' Daftar Sekarang</button>' : '') + '<button class="btn-sk btn-ghost" data-nav="jadwal">' + ic('calendar3') + ' Lihat Jadwal Pertandingan</button></div></div>' +
      (e ? '<div class="hero-card"><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">' + evBadge(e) + regBadge(e) + '</div><h3>' + esc(e.Nama) + '</h3><div class="meta"><span>' + ic('calendar3') + ' ' + esc(frange(e.TglMulai, e.TglSelesai)) + '</span><span>' + ic('geo-alt') + ' ' + esc(e.Lokasi) + '</span></div><button class="btn-sk btn-gold btn-sm" style="margin-top:14px" data-nav="event-detail" data-id="' + esc(e.ID) + '">Detail event ' + ic('arrow-right') + '</button></div>' : '') + '</div></section>' +
      '<div class="stats"><div class="stat"><i class="bi bi-people"></i><div><b class="tab-num">' + d.peserta.length + '</b><span>Atlet terdata</span></div></div><div class="stat"><i class="bi bi-buildings"></i><div><b class="tab-num">' + d.dojo.length + '</b><span>Dojo / kontingen</span></div></div><div class="stat"><i class="bi bi-mortarboard"></i><div><b class="tab-num">' + d.sekolah.length + '</b><span>Sekolah</span></div></div><div class="stat"><i class="bi bi-trophy"></i><div><b class="tab-num">' + medN + '</b><span>Medali dibagikan</span></div></div></div>' +
      '<div class="wrap">' + (e && regOpen(e) && e.DaftarSampai ? '<div class="card-sk cd"><div><span class="pill pill-bad">Seri terdekat</span><h3 style="margin:8px 0 2px;font-size:24px">' + esc(e.Nama) + '</h3><span class="muted">Sisa waktu menuju penutupan registrasi</span></div><div class="cd-t" role="timer" aria-live="off"><div class="cd-b"><b id="cdD">--</b><small>Hari</small></div><div class="cd-b"><b id="cdH">--</b><small>Jam</small></div><div class="cd-b"><b id="cdM">--</b><small>Menit</small></div><div class="cd-b"><b id="cdS">--</b><small>Detik</small></div></div><button class="btn-sk btn-red" data-nav="daftar" data-ev="' + esc(e.ID) + '">Registrasi Atlet</button></div>' : '') +
      '<div class="sec-h"><div><div class="eyebrow">Kalender musim</div><h2>Kejuaraan mendatang</h2></div><button class="link" data-nav="event">Buka seluruh jadwal ' + ic('arrow-right') + '</button></div>' + (up.length ? '<div class="grid g3">' + up.map(eventCard).join('') + '</div>' : empty('calendar-x', 'Belum ada event terjadwal.')) +
      '<div class="sec-h"><div><div class="eyebrow">Monitor arena tatami <span class="pill pill-live" style="margin-left:6px"><span class="dot"></span>Live</span></div><h2>Hasil pertandingan terkini</h2></div><span class="muted" style="font-size:12px">' + ic('arrow-repeat') + ' Diperbarui otomatis</span></div>' + resultRows(recentMatches('', 6)) +
      '<div class="sec-h"><div><div class="eyebrow">Klasemen sementara</div><h2>Snapshot medali — 5 dojo teratas</h2></div><button class="link" data-nav="klasemen">Klasemen lengkap ' + ic('arrow-right') + '</button></div>' + medalTable(sortMedal(standings('', 'dojo')), 5) +
      '<div class="sec-h"><div><div class="eyebrow">Informasi & pengumuman</div><h2>Berita terbaru</h2></div><button class="link" data-nav="berita">Arsip lengkap ' + ic('arrow-right') + '</button></div>' + (news.length ? '<div class="grid g3">' + news.map(newsCard).join('') + '</div>' : empty('newspaper', 'Belum ada berita.')) + '</div>';
  },
  onShow() {
    const e = activeEvent(); if (!e || !e.DaftarSampai) return;
    const end = new Date(e.DaftarSampai + 'T23:59:59+07:00').getTime();
    const tick = () => { if (!$('#cdD')) return; let s = Math.max(0, Math.floor((end - Date.now()) / 1000)); const p = n => String(n).padStart(2, '0'); $('#cdD').textContent = p(Math.floor(s / 86400)); $('#cdH').textContent = p(Math.floor(s % 86400 / 3600)); $('#cdM').textContent = p(Math.floor(s % 3600 / 60)); $('#cdS').textContent = p(s % 60); };
    tick(); every(tick, 1000);
  }
};

/* — Daftar event & detail — */
ROUTES.event = {
  title: 'Event',
  render(el) {
    const tab = S.ui.evTab || 'akan', all = S.d.event.slice().sort((a, b) => a.TglMulai < b.TglMulai ? -1 : 1);
    const list = tab === 'akan' ? all.filter(e => e.Status !== 'selesai') : all.filter(e => e.Status === 'selesai').reverse();
    el.innerHTML = '<div class="wrap"><div class="page-h"><h1>Event kejuaraan</h1><p>Kalender seri kejuaraan dan arsip event yang telah berlangsung.</p></div><div class="seg" role="tablist" style="margin-bottom:16px"><button class="' + (tab === 'akan' ? 'on' : '') + '" data-act="evTab" data-v="akan">Akan datang</button><button class="' + (tab === 'arsip' ? 'on' : '') + '" data-act="evTab" data-v="arsip">Arsip</button></div>' +
      (list.length ? '<div class="grid g3">' + list.map(eventCard).join('') + '</div>' : empty('calendar-x', tab === 'akan' ? 'Belum ada event mendatang.' : 'Belum ada arsip event.')) + '</div>';
  }
};
ACT.evTab = el => { S.ui.evTab = el.dataset.v; mount('event', true); };

ROUTES['event-detail'] = {
  title: 'Detail Event', fresh: true,
  render(el, p) {
    const e = IX.ev[p.id || S.ui.evId]; if (!e) { el.innerHTML = '<div class="wrap">' + empty('calendar-x', 'Event tidak ditemukan.') + '</div>'; return; }
    S.ui.evId = e.ID; const tab = p.tab || S.ui.evdTab || 'info'; S.ui.evdTab = tab;
    const kats = S.d.kategori.filter(k => k.EventID === e.ID), ms = S.d.pertandingan.filter(m => m.EventID === e.ID).sort((a, b) => (a.Tanggal + a.Jam) < (b.Tanggal + b.Jam) ? -1 : 1);
    const dest = e.Lat && e.Lng ? e.Lat + ',' + e.Lng : e.Alamat || e.Lokasi;
    const tabs = [['info', 'Informasi & pedoman'], ['jadwal', 'Jadwal'], ['hasil', 'Hasil'], ['peta', 'Peta & akses'], ['galeri', 'Galeri']];
    let body = '';
    if (tab === 'info') { const grp = {}; kats.slice().sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999)).forEach(k => (grp[k.Grup || 'Nomor pertandingan'] = grp[k.Grup || 'Nomor pertandingan'] || []).push(k)); body = '<div class="card-sk" style="margin-bottom:16px"><h3>Pedoman resmi</h3><div class="prose">' + esc(e.Pedoman || 'Belum ada pedoman.') + '</div></div><div class="card-sk"><h3>Nomor pertandingan (' + kats.length + ')</h3>' + (kats.length ? Object.keys(grp).map(g => '<details class="faq-g" open><summary><b>' + esc(g) + '</b> <span class="muted">(' + grp[g].length + ' nomor)</span></summary><div class="tbl-scroll"><table class="t rt"><thead><tr><th>No</th><th>Nomor</th><th>Peserta</th><th class="r">Terdaftar</th></tr></thead><tbody>' + grp[g].map(k => { const t = S.d.regKat[k.ID] || 0, kq = num(k.Kuota); return '<tr><td data-l="No" class="tab-num">' + esc(k.Kode) + '</td><td data-l="Nomor"><b>' + esc(k.Nama.split(' · ').pop()) + '</b></td><td data-l="Peserta">' + (isTim(k) ? 'Tim ' + sizesOf(k).join('/') + ' atlet<div class="muted" style="font-size:12px">' + esc(aturanTim(k)) + '</div>' : 'Perorangan') + '</td><td data-l="Terdaftar" class="r tab-num">' + t + (kq ? ' / ' + kq : '') + '</td></tr>'; }).join('') + '</tbody></table></div></details>').join('') : empty('list-check', 'Belum ada nomor pertandingan.')) + '</div>'; }
    if (tab === 'jadwal') body = resultRowsAll(ms);
    if (tab === 'hasil') { const r = ms.filter(m => m.Status === 'selesai' || m.Status === 'wo'); body = resultRows(r) + '<div class="sec-h"><h2>Medali event</h2></div>' + medalTable(sortMedal(standings(e.ID, 'dojo')), 10); }
    if (tab === 'peta') body = '<div class="split"><div><iframe class="map" loading="lazy" title="Peta lokasi ' + esc(e.Lokasi) + '" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=' + encodeURIComponent(dest) + '&output=embed"></iframe></div><div class="card-sk"><h3>Panduan transportasi</h3><p><b>' + esc(e.Lokasi) + '</b><br><span class="muted">' + esc(e.Alamat) + '</span></p><p class="prose muted">' + esc(set('teks_transportasi')) + '</p><a class="btn-sk btn-navy btn-block" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest) + '">' + ic('sign-turn-right') + ' Rute dari lokasi Anda</a></div></div>';
    if (tab === 'galeri') { const g = S.d.dokumentasi.filter(x => x.EventID === e.ID); body = g.length ? galGrid(g) : empty('images', 'Belum ada dokumentasi untuk event ini.'); }
    el.innerHTML = '<div class="hero" style="padding:0"><div class="hero-in" style="padding-bottom:36px;grid-template-columns:1fr"><div><div class="crumb" style="color:#cbd5e8"><a data-act="back" href="javascript:void(0)" style="color:#cbd5e8">' + ic('arrow-left') + ' Kembali</a></div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">' + (e.Seri ? '<span class="pill pill-gold">' + esc(e.Seri) + '</span>' : '') + evBadge(e) + '</div><h1>' + esc(e.Nama) + '</h1><div style="display:flex;gap:18px;flex-wrap:wrap;margin-top:14px;color:#cbd5e8"><span>' + ic('calendar3') + ' ' + esc(frange(e.TglMulai, e.TglSelesai)) + '</span><span>' + ic('geo-alt') + ' ' + esc(e.Lokasi) + '</span></div></div></div></div>' +
      '<div class="wrap"><div class="split"><div><div class="tabs" role="tablist">' + tabs.map(t => '<button role="tab" class="' + (tab === t[0] ? 'on' : '') + '" data-act="evdTab" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' + (e.Deskripsi && tab === 'info' ? '<p class="prose" style="margin-top:0">' + esc(e.Deskripsi) + '</p>' : '') + body + '</div>' +
      '<aside><div class="card-sk edge-red" style="position:sticky;top:76px"><div style="display:flex;justify-content:space-between;margin-bottom:10px">' + regBadge(e) + (e.DaftarSampai && regOpen(e) ? '<b class="muted" style="font-size:12px">s.d. ' + esc(fdate(e.DaftarSampai)) + '</b>' : '') + '</div>' +
      (num(e.BiayaAtlet) ? '<div class="sum-row"><span>Kontribusi per atlet</span><b class="tab-num">' + fmtRp(e.BiayaAtlet) + '</b></div>' : '') + '<div class="sum-row"><span>Nomor dipertandingkan</span><b>' + kats.length + '</b></div><div class="sum-row"><span>Maks. nomor / atlet</span><b>' + esc(e.MaksNomor || 2) + '</b></div>' + '<div style="margin:14px 0">' + quotaBar(e) + '</div>' +
      (regOpen(e) ? '<button class="btn-sk btn-red btn-block" data-nav="daftar" data-ev="' + esc(e.ID) + '">' + ic('person-plus') + ' Daftar untuk event ini</button>' : '<button class="btn-sk btn-ghost btn-block" disabled>Pendaftaran ditutup</button>') + (set('kontak_wa') ? '<a class="btn-sk btn-out btn-block" style="margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/' + esc(set('kontak_wa').replace(/\D/g, '')) + '">' + ic('whatsapp') + ' Hubungi panitia</a>' : '') + '</div></aside></div></div>';
  }
};
ACT.evdTab = el => { S.ui.evdTab = el.dataset.v; navigateTo('event-detail', { id: S.ui.evId, tab: el.dataset.v }, { noHist: true }); };
function resultRowsAll(ms) { return resultRows(ms); }

/* — Jadwal & hasil (filter instan, lokal) — */
ROUTES.jadwal = {
  title: 'Jadwal & Hasil',
  render(el) {
    const f = S.ui.jd = S.ui.jd || {}; if (f.ev === undefined) f.ev = (activeEvent() || {}).ID || '';
    const kats = S.d.kategori.filter(k => !f.ev || k.EventID === f.ev), ms0 = S.d.pertandingan.filter(m => !f.ev || m.EventID === f.ev);
    const tgls = Array.from(new Set(ms0.map(m => m.Tanggal).filter(Boolean))).sort();
    const sel = (id, v, opts, all) => '<select class="in" data-ch="jd" data-k="' + id + '" aria-label="' + all + '"><option value="">' + all + '</option>' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    el.innerHTML = '<div class="wrap"><div class="page-h"><h1>Jadwal & hasil pertandingan</h1><p>Pantau pertandingan tatami secara langsung. Data diperbarui otomatis.</p></div><div class="filters">' +
      sel('ev', f.ev, S.d.event.map(e => [e.ID, e.Nama]), 'Semua event') + sel('kat', f.kat, kats.map(k => [k.ID, k.Nama]), 'Semua nomor') + sel('tgl', f.tgl, tgls.map(t => [t, fdate(t)]), 'Semua tanggal') + sel('st', f.st, [['live', 'Live'], ['terjadwal', 'Terjadwal'], ['selesai', 'Selesai']], 'Semua status') + '</div><div id="jdBody"></div></div>';
    jadwalBody();
  }
};
function jadwalBody() {
  const f = S.ui.jd, b = $('#jdBody'); if (!b) return;
  const l = S.d.pertandingan.filter(m => (!f.ev || m.EventID === f.ev) && (!f.kat || m.KategoriID === f.kat) && (!f.tgl || m.Tanggal === f.tgl) && (!f.st || m.Status === f.st)).sort((a, c) => (a.Tanggal + a.Jam + a.No) < (c.Tanggal + c.Jam + c.No) ? -1 : 1);
  b.innerHTML = resultRows(l);
}
INP.jd = el => { const f = S.ui.jd; f[el.dataset.k] = el.value; if (el.dataset.k === 'ev') { f.kat = ''; f.tgl = ''; } mount('jadwal', true); };

/* — Klasemen & peringkat — */
ROUTES.klasemen = {
  title: 'Klasemen & Peringkat',
  render(el) {
    const f = S.ui.kl = S.ui.kl || { ev: '', mode: 'medali', by: 'dojo' };
    const rows = (f.mode === 'medali' ? sortMedal : sortPoin)(standings(f.ev, f.by));
    const tot = { E: 0, P: 0, B: 0 }; S.d.hasil.forEach(h => { if (f.ev && h.EventID !== f.ev) return; const p = isMed(h) ? +h.Peringkat : 0; p === 1 ? tot.E++ : p === 2 ? tot.P++ : p === 3 ? tot.B++ : 0; });
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('broadcast') + ' Data resmi diperbarui langsung dari meja tatami</div><h1>Klasemen medali & peringkat</h1><p>Perolehan medali dan poin prestasi atlet, dojo, serta sekolah.</p></div>' +
      '<div class="filters" style="grid-template-columns:1fr"><select class="in" data-ch="kl" data-k="ev" aria-label="Pilih event"><option value="">Semua event (akumulasi)</option>' + S.d.event.map(e => '<option value="' + esc(e.ID) + '"' + (e.ID === f.ev ? ' selected' : '') + '>' + esc(e.Nama) + '</option>').join('') + '</select></div>' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px"><div class="seg"><button class="' + (f.mode === 'medali' ? 'on' : '') + '" data-act="klSet" data-k="mode" data-v="medali">Klasemen medali</button><button class="' + (f.mode === 'poin' ? 'on' : '') + '" data-act="klSet" data-k="mode" data-v="poin">Peringkat poin</button></div><div class="seg"><button class="' + (f.by === 'dojo' ? 'on' : '') + '" data-act="klSet" data-k="by" data-v="dojo">Dojo</button><button class="' + (f.by === 'sekolah' ? 'on' : '') + '" data-act="klSet" data-k="by" data-v="sekolah">Sekolah</button><button class="' + (f.by === 'atlet' ? 'on' : '') + '" data-act="klSet" data-k="by" data-v="atlet">Atlet</button></div></div>' +
      '<div class="kpis" style="margin-bottom:16px"><div class="kpi"><small>Medali emas</small><b class="gold-t">' + tot.E + '</b></div><div class="kpi"><small>Medali perak</small><b>' + tot.P + '</b></div><div class="kpi"><small>Medali perunggu</small><b style="color:var(--bronze)">' + tot.B + '</b></div><div class="kpi"><small>' + (f.by === 'atlet' ? 'Atlet' : f.by === 'dojo' ? 'Dojo' : 'Sekolah') + ' tercatat</small><b>' + rows.length + '</b></div></div>' +
      '<div class="split"><div>' + medalTable(rows, 100, f.mode === 'poin') + '</div><aside class="card-sk"><h3>' + ic('info-circle') + ' Rumus penilaian</h3>' + (f.mode === 'medali' ? '<p class="muted">Skor = (Emas × 5) + (Perak × 3) + (Perunggu × 1). Urutan juara umum: emas terbanyak, lalu perak, lalu perunggu.</p>' : '<p class="muted">Poin juara umum: Juara 1 = ' + esc(set('poin_emas') || 15) + ', Juara 2 = ' + esc(set('poin_perak') || 12) + ', Juara 3 = ' + esc(set('poin_perunggu') || 9) + ' poin. Nomor dengan kurang dari 5 peserta atau kurang dari 3 wilayah (termasuk nomor ekshibisi) tidak dihitung.</p>') + '<p class="muted" style="font-size:12px">Nomor beregu/berpasangan dihitung satu medali per tim untuk dojo & sekolah.</p></aside></div></div>';
  }
};
ACT.klSet = el => { S.ui.kl[el.dataset.k] = el.dataset.v; mount('klasemen', true); };
INP.kl = el => { S.ui.kl[el.dataset.k] = el.value; mount('klasemen', true); };

/* ══ BAGIAN 3 — HALAMAN PUBLIK (2) ══ */
/* — Direktori atlet — */
const PER = 12;
ROUTES.atlet = {
  title: 'Direktori Atlet',
  render(el) {
    const f = S.ui.at = S.ui.at || { q: '', dojo: '', sek: '', sabuk: '', sort: 'prestasi', page: 1 };
    const sabuks = Array.from(new Set(S.d.peserta.map(p => p.Sabuk).filter(Boolean))).sort();
    const sel = (k, all, opts) => '<select class="in" data-ch="at" data-k="' + k + '" aria-label="' + all + '"><option value="">' + all + '</option>' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === f[k] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('patch-check') + ' ' + S.d.peserta.length + ' atlet terdata</div><h1>Direktori atlet & kenshi</h1><p>Telusuri rekam jejak, prestasi, dan kontingen atlet pelajar.</p></div>' +
      '<div class="card-sk" style="margin-bottom:16px"><div class="fld" style="margin-bottom:10px"><label for="atQ">Cari nama atlet</label><input id="atQ" class="in" type="search" placeholder="Ketik nama atlet…" value="' + esc(f.q) + '" data-in="atQ" autocomplete="off"></div><div class="filters" style="margin:0">' +
      sel('dojo', 'Semua dojo', S.d.dojo.map(d => [d.ID, d.Nama])) + sel('sek', 'Semua sekolah', S.d.sekolah.map(d => [d.ID, d.Nama])) + sel('sabuk', 'Semua tingkat sabuk', sabuks.map(s => [s, s])) + sel('sort', 'Urutan', [['prestasi', 'Prestasi tertinggi'], ['nama', 'Nama A–Z']]).replace('<option value="">Urutan</option>', '') + '</div></div><div id="atBody"></div></div>';
    atletBody();
  }
};
function atletBody() {
  const f = S.ui.at, b = $('#atBody'); if (!b) return; const q = f.q.trim().toLowerCase();
  let l = S.d.peserta.filter(p => (!q || p.Nama.toLowerCase().includes(q)) && (!f.dojo || p.DojoID === f.dojo) && (!f.sek || p.SekolahID === f.sek) && (!f.sabuk || p.Sabuk === f.sabuk)).map(p => ({ p, m: medalOf(p.ID) }));
  l.sort(f.sort === 'nama' ? (a, c) => a.p.Nama.localeCompare(c.p.Nama) : (a, c) => (c.m.E * 100 + c.m.P * 60 + c.m.B * 30) - (a.m.E * 100 + a.m.P * 60 + a.m.B * 30) || a.p.Nama.localeCompare(c.p.Nama));
  const pages = Math.max(1, Math.ceil(l.length / PER)); if (f.page > pages) f.page = 1;
  const cur = l.slice((f.page - 1) * PER, f.page * PER);
  b.innerHTML = !l.length ? empty('person-x', 'Tidak ada atlet yang cocok.') : '<div class="grid g4" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">' + cur.map(({ p, m }) => '<article class="card-sk hov pcard"><div class="top"><div class="avatar">' + (p.Foto ? '<img loading="lazy" alt="" src="' + esc(imgUrl(p.Foto, 160)) + '">' : esc(initials(p.Nama))) + '</div><div style="min-width:0"><h3>' + esc(p.Nama) + '</h3><div class="muted" style="font-size:12px">' + esc((IX.sek[p.SekolahID] || {}).Nama || '') + '</div></div></div><div style="display:flex;gap:6px;flex-wrap:wrap">' + sabukPill(p.Sabuk) + '<span class="pill pill-gray">' + esc((IX.doj[p.DojoID] || {}).Nama || 'Tanpa dojo') + '</span></div><div style="display:flex;gap:14px;font-weight:700"><span class="med g">' + ic('circle-fill') + ' ' + m.E + '</span><span class="med s">' + ic('circle-fill') + ' ' + m.P + '</span><span class="med b">' + ic('circle-fill') + ' ' + m.B + '</span></div><button class="btn-sk btn-ghost btn-sm" data-nav="atlet-profil" data-id="' + esc(p.ID) + '">Lihat profil lengkap ' + ic('chevron-right') + '</button></article>').join('') + '</div>' + pager(f.page, pages, 'atPg') + '<p class="muted" style="text-align:center;font-size:12px">Menampilkan ' + cur.length + ' dari ' + l.length + ' atlet</p>';
}
function pager(cur, pages, act) {
  if (pages <= 1) return ''; const btn = (n, t, dis, on) => '<button class="' + (on ? 'on' : '') + '" ' + (dis ? 'disabled' : '') + ' data-act="' + act + '" data-p="' + n + '" aria-label="Halaman ' + n + '">' + t + '</button>';
  let h = btn(cur - 1, ic('chevron-left'), cur <= 1);
  for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - cur) <= 1) h += btn(i, i, false, i === cur); else if (Math.abs(i - cur) === 2) h += '<span>…</span>';
  return '<div class="pager">' + h + btn(cur + 1, ic('chevron-right'), cur >= pages) + '</div>';
}
INP.atQ = debounce(el => { S.ui.at.q = el.value; S.ui.at.page = 1; atletBody(); }, 180);
INP.at = el => { S.ui.at[el.dataset.k] = el.value; S.ui.at.page = 1; atletBody(); };
ACT.atPg = el => { S.ui.at.page = +el.dataset.p; atletBody(); window.scrollTo(0, 0); };

ROUTES['atlet-profil'] = {
  title: 'Profil Atlet', fresh: true,
  render(el, par) {
    const p = IX.pes[par.id || S.ui.pid]; if (!p) { el.innerHTML = '<div class="wrap">' + empty('person-x', 'Atlet tidak ditemukan.') + '</div>'; return; } S.ui.pid = p.ID;
    const m = medalOf(p.ID), ms = S.d.pertandingan.filter(x => x.AkaID === p.ID || x.ShiroID === p.ID), fin = ms.filter(x => x.Status === 'selesai' && x.PemenangID), win = fin.filter(x => x.PemenangID === p.ID);
    const evs = {}; ms.forEach(x => evs[x.EventID] = 1); S.d.hasil.forEach(h => { if (h.PesertaID === p.ID) evs[h.EventID] = 1; });
    const hist = Object.keys(evs).map(id => IX.ev[id]).filter(Boolean).sort((a, b) => a.TglMulai < b.TglMulai ? 1 : -1).map(e => {
      const hs = S.d.hasil.filter(h => h.PesertaID === p.ID && h.EventID === e.ID), mm = ms.filter(x => x.EventID === e.ID);
      return '<div><b>' + esc(e.Nama) + '</b> <span class="muted" style="font-size:12px">' + esc(fdate(e.TglMulai)) + '</span>' + hs.map(h => '<div><span class="pill ' + (+h.Peringkat === 1 ? 'pill-gold' : 'pill-gray') + '">' + esc(juaraLabel(h.Peringkat)) + '</span> ' + esc(katOf(h.KategoriID).Nama) + '</div>').join('') + (!hs.length ? '<div class="muted">' + mm.length + ' pertandingan diikuti</div>' : '') + '</div>';
    }).join('');
    const gal = S.d.dokumentasi.filter(x => (x.Judul + ' ' + x.Deskripsi).toLowerCase().includes(p.Nama.toLowerCase()));
    el.innerHTML = '<div class="wrap"><div class="crumb"><a href="javascript:void(0)" data-act="back">' + ic('arrow-left') + ' Direktori atlet</a></div><div class="card-sk" style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;border-top:4px solid var(--gold)"><div class="avatar lg">' + (p.Foto ? '<img alt="' + esc(p.Nama) + '" src="' + esc(imgUrl(p.Foto, 300)) + '">' : esc(initials(p.Nama))) + '</div><div style="flex:1;min-width:220px"><h1 style="font-size:38px">' + esc(p.Nama) + '</h1><div class="muted">' + esc((IX.sek[p.SekolahID] || {}).Nama || '') + ' • ' + esc((IX.doj[p.DojoID] || {}).Nama || '') + '</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + sabukPill(p.Sabuk) + (p.Umur !== '' ? '<span class="pill pill-gray">' + esc(p.Umur) + ' tahun</span>' : '') + (p.KTAm ? '<span class="pill pill-gray">KTA ' + esc(p.KTAm) + '</span>' : '') + '</div></div></div>' +
      '<div class="kpis" style="margin:16px 0"><div class="kpi"><small>Keikutsertaan</small><b>' + Object.keys(evs).length + '</b></div><div class="kpi"><small>Emas</small><b class="gold-t">' + m.E + '</b></div><div class="kpi"><small>Perak / Perunggu</small><b>' + m.P + ' / ' + m.B + '</b></div><div class="kpi"><small>Menang laga</small><b>' + win.length + '<span class="muted" style="font-size:16px"> / ' + fin.length + '</span></b></div></div>' +
      '<div class="split"><div><div class="card-sk" style="margin-bottom:16px"><h3>Biografi</h3><p class="prose">' + esc(p.Bio || 'Biografi belum diisi.') + '</p></div><div class="card-sk"><h3>Rekam jejak & hasil</h3><div class="timeline">' + (hist || '<div class="muted">Belum ada riwayat pertandingan.</div>') + '</div></div></div><aside><div class="card-sk" style="margin-bottom:16px"><h3>Sertifikat</h3><p class="muted">' + ((S.d.sert[p.ID] || 0) ? (S.d.sert[p.ID] + ' sertifikat tersedia. ') : 'Belum ada sertifikat. ') + 'Unduh dengan data verifikasi pemilik.</p><button class="btn-sk btn-red btn-block" data-nav="sertifikat">' + ic('award') + ' Menu sertifikat saya</button></div>' + (gal.length ? '<div class="card-sk"><h3>Dokumentasi</h3>' + galGrid(gal.slice(0, 4)) + '</div>' : '') + '</aside></div></div>';
  }
};

/* — Galeri — */
function galGrid(list) {
  return '<div class="gal">' + list.map(g => { const yt = /youtu/.test(g.Url || ''), src = g.FileID ? imgUrl(g.FileID, 480) : ''; return '<button data-act="lightbox" data-id="' + esc(g.ID) + '" aria-label="Buka ' + esc(g.Judul) + '">' + (src ? '<img loading="lazy" alt="' + esc(g.Judul) + '" src="' + esc(src) + '">' : '<span style="display:grid;place-items:center;height:100%;font-size:36px;color:var(--muted)">' + ic(yt ? 'play-circle' : 'image') + '</span>') + '<span class="cap">' + esc(g.Judul) + '</span></button>'; }).join('') + '</div>';
}
function ytEmbed(u) { const m = /(?:youtu\.be\/|v=|embed\/)([\w-]{6,})/.exec(u || ''); return m ? 'https://www.youtube.com/embed/' + m[1] : ''; }
ACT.lightbox = el => {
  const g = S.d.dokumentasi.find(x => x.ID === el.dataset.id); if (!g) return; const em = ytEmbed(g.Url);
  modal(g.Judul, (em ? '<iframe title="' + esc(g.Judul) + '" style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px" allowfullscreen src="' + esc(em) + '"></iframe>' : g.FileID ? '<img alt="' + esc(g.Judul) + '" style="width:100%;border-radius:12px" src="' + esc(imgUrl(g.FileID, 1400)) + '">' : '<p class="muted">Berkas tidak tersedia.</p>') + '<p class="muted" style="margin-top:10px">' + esc(g.Deskripsi) + '</p>', { lg: true, noFocus: true });
};
ROUTES.galeri = {
  title: 'Galeri',
  render(el) {
    const f = S.ui.gl = S.ui.gl || { ev: '' }, l = S.d.dokumentasi.filter(g => !f.ev || g.EventID === f.ev).sort((a, b) => b.Tanggal < a.Tanggal ? -1 : 1);
    const evs = S.d.event.filter(e => S.d.dokumentasi.some(g => g.EventID === e.ID));
    el.innerHTML = '<div class="wrap"><div class="page-h"><h1>Galeri dokumentasi</h1><p>Foto dan video kejuaraan, dikelompokkan per event.</p></div><div class="filters" style="grid-template-columns:1fr;max-width:420px"><select class="in" data-ch="gl" aria-label="Pilih event"><option value="">Semua event</option>' + evs.map(e => '<option value="' + esc(e.ID) + '"' + (e.ID === f.ev ? ' selected' : '') + '>' + esc(e.Nama) + '</option>').join('') + '</select></div>' + (l.length ? galGrid(l) : empty('images', 'Belum ada dokumentasi.')) + '</div>';
  }
};
INP.gl = el => { S.ui.gl.ev = el.value; mount('galeri', true); };

/* — Berita — */
ROUTES.berita = {
  title: 'Berita',
  render(el) {
    const f = S.ui.br = S.ui.br || { q: '', kat: '' }, kats = Array.from(new Set(S.d.berita.map(b => b.Kategori).filter(Boolean)));
    el.innerHTML = '<div class="wrap"><div class="page-h"><h1>Berita & pengumuman resmi</h1><p>Informasi terkini, regulasi, dan liputan pertandingan.</p></div><div class="fld"><label for="brQ" class="muted">Cari berita</label><input id="brQ" type="search" class="in" placeholder="Cari judul atau isi…" value="' + esc(f.q) + '" data-in="brQ" autocomplete="off"></div><div class="chips" style="margin-bottom:16px"><button class="chip ' + (!f.kat ? 'on' : '') + '" data-act="brKat" data-v="">Semua (' + S.d.berita.length + ')</button>' + kats.map(k => '<button class="chip ' + (f.kat === k ? 'on' : '') + '" data-act="brKat" data-v="' + esc(k) + '">' + esc(k) + '</button>').join('') + '</div><div id="brBody"></div></div>';
    beritaBody();
  }
};
function beritaBody() {
  const f = S.ui.br, b = $('#brBody'); if (!b) return; const q = f.q.trim().toLowerCase();
  const l = S.d.berita.filter(x => (!f.kat || x.Kategori === f.kat) && (!q || (x.Judul + ' ' + x.Ringkasan + ' ' + x.Isi).toLowerCase().includes(q))).sort((a, c) => (c.Sematkan === 'TRUE') - (a.Sematkan === 'TRUE') || (c.Tanggal < a.Tanggal ? -1 : 1));
  b.innerHTML = l.length ? '<div class="grid g3">' + l.map(newsCard).join('') + '</div>' : empty('newspaper', 'Berita tidak ditemukan.');
}
INP.brQ = debounce(el => { S.ui.br.q = el.value; beritaBody(); }, 180);
ACT.brKat = el => { S.ui.br.kat = el.dataset.v; mount('berita', true); };

/* — Sertifikat saya — */
function b64blob(b64, mime) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); }
function saveBlob(blob, name) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
ROUTES.sertifikat = {
  title: 'Sertifikat', keep: true,
  render(el) {
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('shield-check') + ' Verifikasi data pemilik</div><h1>Cari & unduh sertifikat</h1><p>Masukkan data sesuai kartu anggota. Anda hanya dapat mengunduh sertifikat atas nama sendiri.</p></div>' +
      '<div class="card-sk" style="max-width:760px"><div class="grid g2"><div class="fld"><label for="cfN">Nama lengkap atlet <span class="req">*</span></label><input id="cfN" class="in" autocomplete="off"></div><div class="fld"><label for="cfK">No. KTA / ID peserta <span class="req">*</span></label><input id="cfK" class="in" autocomplete="off"></div><div class="fld"><label for="cfT">Tanggal lahir <span class="req">*</span></label><input id="cfT" type="date" class="in"></div><div class="fld"><label for="cfE">Event</label><select id="cfE" class="in"><option value="">Semua event</option>' + S.d.event.map(e => '<option value="' + esc(e.ID) + '">' + esc(e.Nama) + '</option>').join('') + '</select></div></div><button class="btn-sk btn-red" data-act="cfCari">' + ic('search') + ' Cari sertifikat saya</button></div><div id="cfRes" style="margin-top:20px"></div></div>';
  }
};
ACT.cfCari = async el => {
  const q = { nama: $('#cfN').value, kta: $('#cfK').value, tglLahir: $('#cfT').value, eventId: $('#cfE').value };
  if (!q.nama.trim() || !q.kta.trim() || !q.tglLahir) { toast('Lengkapi nama, No. KTA/ID, dan tanggal lahir.', 'bad'); return; }
  const done = busy(el, 'Mencari…'); S.cfQ = q;
  try {
    const r = await call('findCertificates', q), box = $('#cfRes'); S.cfList = r.success ? r.data.list : []; S.cfNama = r.success ? r.data.nama : '';
    if (!r.success) { box.innerHTML = '<div class="card-sk" style="border-left:3px solid var(--red)">' + esc(r.message) + '</div>'; return; }
    box.innerHTML = r.data.list.length ? '<div class="pill pill-ok" style="margin-bottom:12px">' + ic('patch-check') + ' ' + r.data.list.length + ' sertifikat ditemukan — ' + esc(r.data.nama) + '</div>' + (r.data.list.length > 1 ? '<div style="margin-bottom:12px"><button class="btn-sk btn-navy btn-sm" data-act="cfZip">' + ic('file-earmark-zip') + ' Unduh semua (ZIP)</button> <span class="muted" style="font-size:12px">Satu PDF per sertifikat, diberi nama atlet dan nomor lomba.</span></div>' : '') + '<div class="grid g2">' + r.data.list.map(s => '<div class="card-sk edge-' + (s.jenis === 'prestasi' ? 'red' : 'navy') + '"><span class="pill ' + (s.jenis === 'prestasi' ? 'pill-gold' : 'pill-gray') + '">' + esc(s.jenis) + '</span><h3 style="margin-top:8px">' + esc(s.event) + '</h3><div class="muted" style="font-size:12px">No. ' + esc(s.no) + ' • Terbit ' + esc(fdate(s.terbit)) + '</div><div style="display:flex;gap:8px;margin-top:12px"><button class="btn-sk btn-navy btn-sm" data-act="cfLihat" data-id="' + esc(s.id) + '">' + ic('eye') + ' Pratinjau</button><button class="btn-sk btn-red btn-sm" data-act="cfUnduh" data-id="' + esc(s.id) + '">' + ic('download') + ' Unduh</button></div></div>').join('') + '</div>' : empty('award', 'Data cocok, namun belum ada sertifikat terbit untuk Anda.');
  } catch (e) { toast(e.message, 'bad'); } finally { done(); }
};
async function cfFile(id, btn) { const done = busy(btn, 'Mengambil…'); try { const r = await call('getCertificateFile', id, S.cfQ); if (!r.success) { toast(r.message, 'bad'); return null; } if (r.data.gen) { const b = await sertPdf(r.data.gen); return { blob: b, name: r.data.gen.no + '.pdf', mime: 'application/pdf' }; } return { blob: b64blob(r.data.b64, r.data.mime), name: r.data.name, mime: r.data.mime }; } catch (e) { toast(e.message, 'bad'); return null; } finally { done(); } }
ACT.cfUnduh = async el => { const f = await cfFile(el.dataset.id, el); if (f) { saveBlob(f.blob, f.name); toast('Sertifikat diunduh.', 'ok'); } };
ACT.cfLihat = async el => { const f = await cfFile(el.dataset.id, el); if (!f) return; const u = URL.createObjectURL(f.blob); modal('Pratinjau sertifikat', f.mime === 'application/pdf' ? '<iframe title="Pratinjau" style="width:100%;height:68vh;border:0" src="' + u + '"></iframe>' : '<img alt="Sertifikat" style="width:100%" src="' + u + '">', { lg: true, noFocus: true, onClose: () => URL.revokeObjectURL(u), foot: '<button class="btn-sk btn-ghost" data-act="mclose">Tutup</button><button class="btn-sk btn-red" data-act="cfUnduh" data-id="' + esc(el.dataset.id) + '">' + ic('download') + ' Unduh</button>' }); };

/* — Kontak — */
ROUTES.kontak = {
  title: 'Kontak', keep: true,
  render(el) {
    let faq = []; try { faq = JSON.parse(set('faq_json') || '[]'); } catch (e) {}
    const wa = (set('kontak_wa') || '').replace(/\D/g, ''), q = encodeURIComponent(set('alamat_sekretariat'));
    el.innerHTML = '<div class="wrap"><div class="page-h"><h1>Kontak & bantuan</h1><p>Saluran resmi panitia untuk kontingen, pelatih, atlet, dan orang tua pendamping.</p></div><div class="grid g3" style="margin-bottom:20px">' +
      '<div class="card-sk"><h3>' + ic('whatsapp') + ' Helpdesk WhatsApp</h3><p class="muted">' + esc(set('jam_layanan')) + '</p>' + (wa ? '<a class="btn-sk btn-navy btn-sm" target="_blank" rel="noopener" href="https://wa.me/' + wa + '">+' + esc(wa) + '</a>' : '') + '</div>' +
      '<div class="card-sk"><h3>' + ic('envelope') + ' Email sekretariat</h3><p class="muted">Surat resmi dan dokumen kontingen.</p>' + (set('kontak_email') ? '<a class="btn-sk btn-navy btn-sm" href="mailto:' + esc(set('kontak_email')) + '">' + esc(set('kontak_email')) + '</a>' : '') + '</div>' +
      '<div class="card-sk"><h3>' + ic('telephone') + ' Telepon</h3><p class="muted">' + esc(set('kontak_telp')) + '</p></div></div>' +
      '<div class="split"><div class="card-sk"><h3>Formulir kirim pesan</h3><div class="grid g2"><div class="fld"><label for="ctN">Nama <span class="req">*</span></label><input id="ctN" class="in"></div><div class="fld"><label for="ctE">Email <span class="req">*</span></label><input id="ctE" type="email" class="in"></div><div class="fld"><label for="ctT">No. WhatsApp</label><input id="ctT" class="in" inputmode="tel"></div><div class="fld"><label for="ctK">Kategori</label><select id="ctK" class="in"><option>Pertanyaan umum</option><option>Pendaftaran</option><option>Timbang badan</option><option>Sertifikat</option><option>Koreksi data</option></select></div></div><div class="fld"><label for="ctP">Pesan <span class="req">*</span></label><textarea id="ctP" class="in" maxlength="3000"></textarea></div><input class="hp" id="ctH" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn-sk btn-red" data-act="ctKirim">' + ic('send') + ' Kirim pesan</button></div>' +
      '<aside><div class="card-sk"><h3>' + ic('geo-alt') + ' Sekretariat</h3><p class="muted">' + esc(set('alamat_sekretariat')) + '</p><iframe class="map" loading="lazy" title="Peta sekretariat" src="https://www.google.com/maps?q=' + q + '&output=embed"></iframe><a class="btn-sk btn-out btn-block" style="margin-top:10px" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + q + '">' + ic('sign-turn-right') + ' Navigasi Google Maps</a></div></aside></div>' +
      (faq.length ? '<div class="sec-h"><h2>Pertanyaan yang sering diajukan</h2></div><div class="faq">' + faq.map(f => '<details><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>').join('') + '</div>' : '') + '</div>';
  }
};
ACT.ctKirim = async el => {
  const p = { nama: $('#ctN').value, email: $('#ctE').value, telp: $('#ctT').value, kategori: $('#ctK').value, pesan: $('#ctP').value, website: $('#ctH').value };
  if (!p.nama.trim() || !p.pesan.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) { toast('Nama, email valid, dan pesan wajib diisi.', 'bad'); return; }
  const done = busy(el, 'Mengirim…');
  try { const r = await call('sendContactMessage', p); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) ['ctN', 'ctE', 'ctT', 'ctP'].forEach(i => $('#' + i).value = ''); } catch (e) { toast(e.message, 'bad'); } finally { done(); }
};

/* ══ BAGIAN 4 — PENDAFTARAN (wizard) & LOGIN ══ */
function fileToB64(file, maxDim, q) {
  return new Promise((res, rej) => {
    if (file.type === 'application/pdf') { if (file.size > 4 * 1024 * 1024) { rej(new Error('PDF maksimal 4 MB.')); return; } const r = new FileReader(); r.onload = () => res({ name: file.name, mime: file.type, b64: String(r.result).split(',')[1] }); r.onerror = () => rej(new Error('Gagal membaca berkas.')); r.readAsDataURL(file); return; }
    if (!/^image\//.test(file.type)) { rej(new Error('Gunakan berkas JPG, PNG, WEBP, atau PDF.')); return; }
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const sc = Math.min(1, maxDim / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res({ name: file.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', b64: c.toDataURL('image/jpeg', q || .8).split(',')[1] }); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Gambar tidak dapat dibaca.')); }; img.src = url;
  });
}
/* ══ BAGIAN 4 — PORTAL AKUN PESERTA (sekolah / dojo / mandiri) ══ */
function selOpts(arr, v, ph) { return (ph !== '' ? '<option value="">' + ph + '</option>' : '') + arr.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v == null ? '' : v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join(''); }
const SABUK = ['Kyu 8', 'Kyu 7', 'Kyu 6', 'Kyu 5', 'Kyu 4', 'Kyu 3', 'Kyu 2', 'Kyu 1'];
const TINGKAT = { SD: [1, 6], SMP: [7, 9], SMA: [10, 12] };
const DOK = { foto: 'Pas foto atlet', akte: 'Akta kelahiran', kk: 'KK / KIA', raport: 'Rapor / S.Ket sekolah', kartu: 'Kartu pelajar', sehat: 'Surat keterangan sehat', tingkatan: 'Bukti tingkatan / KTA', bpjs: 'BPJS / asuransi', pernyataan: 'Surat pernyataan bermaterai' };
const TIPE_L = { sekolah: 'Akun Sekolah', dojo: 'Akun Klub / Dojo / Perguruan', mandiri: 'Akun Mandiri' };
const ST_PILL = { menunggu: '<span class="pill pill-warn">Menunggu verifikasi</span>', revisi: '<span class="pill pill-revisi">Revisi berkas</span>', disetujui: '<span class="pill pill-ok">Terverifikasi / Sah</span>', ditolak: '<span class="pill pill-bad">Ditolak</span>' };
S.ak = { token: lsGet('skp_ak') || null, akun: null, loaded: false };
const wilayahList = () => (set('wilayah_list') || 'Jakarta Pusat,Jakarta Utara,Jakarta Barat,Jakarta Selatan,Jakarta Timur,Kepulauan Seribu,Kota Bogor,Kabupaten Bogor,Kota Depok,Kota Tangerang,Kabupaten Tangerang,Kota Tangerang Selatan,Kota Bekasi,Kabupaten Bekasi').split(',').map(s => s.trim()).filter(Boolean);
const dokWajib = () => (S.ak.dokWajib && S.ak.dokWajib.length ? S.ak.dokWajib : (set('dok_wajib') || 'foto,akte,kk,raport,pernyataan').split(',').map(s => s.trim()));
const kyuNum = s => { s = String(s || ''); const m = /(?:kyu|geup|kup|sabuk|tingkat)\s*(\d+)/i.exec(s); return m ? +m[1] : /\b(dan|poom)\b/i.test(s) ? 0 : -1; };
const sizesOf = k => { const o = []; String(k.Anggota || '1').split(',').forEach(x => { const m = /^(\d+)\s*-\s*(\d+)$/.exec(x.trim()); if (m) { for (let i = +m[1]; i <= +m[2] && i <= 60; i++) o.push(i); } else if (+x > 0) o.push(+x); }); return o.length ? o : [1]; };
const sizeTxt = k => { const z = sizesOf(k); return z.length > 2 && z[z.length - 1] - z[0] === z.length - 1 ? z[0] + '–' + z[z.length - 1] : z.join('/'); };
const isTim = k => { const u = sizesOf(k); return u.length > 1 || u[0] > 1; };
function umurPada(tgl, acuan) { const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(tgl || ''), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(acuan || ''); if (!a || !b) return ''; let u = b[1] - a[1]; if (+b[2] < +a[2] || (+b[2] === +a[2] && +b[3] < +a[3])) u--; return u; }
function layak(k, p, ev, berat) {
  if (k.Gender && k.Gender !== 'C' && k.Gender !== p.JK) return 'jenis kelamin';
  const kl = +p.Kelas || 0; if (kl < +(k.KelasMin || 0) || kl > +(k.KelasMax || 99)) return 'kelas';
  if (String(k.KyuMin || '') !== '' || String(k.KyuMax || '') !== '') { const ky = kyuNum(p.Sabuk); if (ky < 0 || ky < +(k.KyuMin || 0) || ky > +(k.KyuMax || 99)) return 'tingkatan sabuk'; }
  if (ev && (k.UsiaMin || k.UsiaMax)) { const u = umurPada(p.TglLahir, ev.TglMulai); if (u < +(k.UsiaMin || 0) || u > +(k.UsiaMax || 99)) return 'kelompok umur'; }
  if (berat !== undefined && berat !== '' && (k.BeratMin || k.BeratMax)) { const b = num(berat); if ((k.BeratMin && !(b > num(k.BeratMin))) || (k.BeratMax && b > num(k.BeratMax))) return 'kelas berat'; }
  return '';
}
const nomorEvent = evId => S.d.kategori.filter(k => k.EventID === evId).sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999));
const lomba1Opts = (evId, p) => nomorEvent(evId).filter(k => k.Jenis === 'Embu Tandoku' && !layak(k, p));
const lomba2Opts = (evId, p, l1) => nomorEvent(evId).filter(k => k.Jenis !== 'Embu Tandoku' && k.ID !== l1 && !layak(k, p));
const dokOf = p => { try { return JSON.parse(p.Dok || '{}'); } catch (e) { return {}; } };
const dokKurang = p => { const d = dokOf(p); return dokWajib().filter(k => k === 'foto' ? !p.Foto : !d[k]); };
const regEvent = () => S.d.event.filter(regOpen).sort((a, b) => a.TglMulai < b.TglMulai ? -1 : 1);
const acuanUsia = () => ((regEvent()[0] || activeEvent() || {}).TglMulai) || today();
const maskNik = n => n ? n.slice(0, 4) + '••••••••' + n.slice(-4) : '';

function akCall(action, data) {
  return call('akunApi', action, S.ak.token, data || {}).then(r => {
    if (r && !r.success && r.code === 'AUTH') { akClear(); toast(r.message, 'bad'); navigateTo('daftar', {}, { noHist: true }); }
    if (r && !r.success && r.code === 'TUTUP') { S.ak.batas = true; if (S.view === 'akun') setTimeout(akRender, 0); }
    return r;
  });
}
function akClear() { S.ak = { token: null, akun: null, loaded: false }; lsDel('skp_ak'); akNav(); }
function akNav() { const b = $('#akBtn'); if (b) { b.dataset.nav = S.ak.akun ? 'akun' : 'daftar'; b.title = S.ak.akun ? 'Akun saya: ' + S.ak.akun.Nama : 'Masuk / buat akun peserta'; b.classList.toggle('on', !!S.ak.akun); } }
async function akLoad(force) {
  if (S.ak.loaded && !force) return true;
  const r = await akCall('load'); if (!r || !r.success) { if (r) toast(r.message, 'bad'); return false; }
  Object.assign(S.ak, r.data, { loaded: true }); akNav(); return true;
}
async function akUpload(file, kind) {
  const b = await fileToB64(file, 1400, .8);
  if (b.b64.length > 2.75 * 1024 * 1024) throw new Error('Ukuran berkas maksimal 2 MB.');
  const r = await akCall('upload', { kind, name: b.name, mime: b.mime, b64: b.b64 });
  if (!r.success) throw new Error(r.message); return r.data.fileId;
}

/* — Halaman Pendaftaran (masuk / buat akun) — */
ROUTES.daftar = {
  title: 'Pendaftaran', keep: true, fresh: true,
  render(el, p) {
    if (p && p.ev) S.ui.akEv = p.ev;
    if (S.ak.akun) { el.innerHTML = ''; setTimeout(() => navigateTo('akun', { tab: 'daftar' }, { noHist: true }), 0); return; }
    const t = S.ui.akAuth || 'masuk', e = regEvent()[0];
    const sisa = e && num(e.Kuota) ? Math.max(0, num(e.Kuota) - (S.d.reg[e.ID] || 0)) : null;
    el.innerHTML = '<div class="wrap" style="max-width:1100px"><div class="page-h"><div class="eyebrow">' + ic('person-plus') + ' Pendaftaran online</div><h1>Daftar kejuaraan</h1><p>Buat akun sekali, kelola banyak atlet di berbagai cabang olahraga, lalu daftarkan nomor pertandingan dalam satu pengajuan. Invoice terbit otomatis.</p></div>' +
      (regTutup() ? '<div class="card-sk edge-red" style="margin-bottom:18px;display:flex;gap:12px;align-items:flex-start">' + ic('lock') + '<div><b>Pendaftaran sedang ditutup.</b><div class="muted" style="font-size:13px;margin-top:4px">Peserta yang sudah punya akun tetap bisa <b>masuk</b> untuk mengunduh ID card, kwitansi, dan berkas lain, serta mengajukan perubahan data atlet. Akun baru baru bisa dipakai mendaftar saat ada event yang membuka pendaftaran.</div></div></div>' : '') +
      (e ? '<div class="card-sk edge-red" style="margin-bottom:18px;display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr))"><div><div class="eyebrow">Event dibuka</div><b>' + esc(e.Nama) + '</b></div><div><div class="eyebrow">Pelaksanaan</div><b>' + esc(frange(e.TglMulai, e.TglSelesai)) + '</b><div class="muted" style="font-size:12px">' + esc(e.Lokasi) + '</div></div><div><div class="eyebrow">Batas daftar</div><b>' + esc(fdate(e.DaftarSampai)) + ' • 23.59 WIB</b></div><div><div class="eyebrow">Kontribusi</div><b>' + fmtRp(e.BiayaAtlet) + ' / atlet</b></div>' + (sisa !== null ? '<div><div class="eyebrow">Sisa kuota</div><b>' + sisa + ' dari ' + esc(e.Kuota) + ' atlet</b></div>' : '') + '</div>' : '<div class="card-sk" style="margin-bottom:18px">' + empty('calendar-x', 'Belum ada event yang membuka pendaftaran. Anda tetap dapat membuat akun dan menyiapkan data atlet.') + '</div>') +
      '<div class="split" style="grid-template-columns:minmax(0,1fr)"><div class="grid g2" style="align-items:start"><div class="card-sk" style="border-top:4px solid var(--red)"><div class="seg" style="margin-bottom:14px" role="tablist"><button class="' + (t === 'masuk' ? 'on' : '') + '" data-act="akTab" data-v="masuk">Masuk</button><button class="' + (t === 'buat' ? 'on' : '') + '" data-act="akTab" data-v="buat">Buat akun</button><button class="' + (t === 'lupa' ? 'on' : '') + '" data-act="akTab" data-v="lupa">Lupa sandi</button></div><div id="akAuthBody"></div></div>' +
      '<div class="card-sk"><h3>Alur pendaftaran</h3><ol class="steps-v">' + [['person-badge', 'Buat akun', 'Sekolah, klub/dojo/perguruan, atau mandiri.'], ['people', 'Isi official', 'Guru/pelatih pendamping beserta pas foto.'], ['person-vcard', 'Tambah atlet', 'Satu per satu atau impor Excel, lalu unggah berkas keabsahan.'], ['list-check', 'Pilih nomor', 'Isian menyesuaikan cabor: entry time, berat, sabuk, roster.'], ['patch-check', 'Verifikasi berkas', 'Verifikator memeriksa; revisi bila diminta.'], ['receipt', 'Bayar invoice', 'Invoice otomatis, satu bukti untuk banyak tagihan.'], ['qr-code', 'Sah & ID card', 'Kwitansi & ID card digital ber-QR.']].map((s, i) => '<li><span class="sv-n">' + (i + 1) + '</span><div><b>' + ic(s[0]) + ' ' + s[1] + '</b><div class="muted" style="font-size:13px">' + s[2] + '</div></div></li>').join('') + '</ol><p class="muted" style="font-size:12px">' + ic('info-circle') + ' Akun <b>Sekolah</b> (guru olahraga): semua atlet satu sekolah, bisa impor Excel. Akun <b>Klub/Dojo/Perguruan</b> (pelatih): atlet dari berbagai sekolah. Akun <b>Mandiri</b>: satu atlet, didaftarkan sendiri/orang tua.</p></div></div></div></div>';
    akAuthBody();
  }
};
ACT.akTab = el => { S.ui.akAuth = el.dataset.v; mount('daftar', true); };
function akAuthBody() {
  const b = $('#akAuthBody'); if (!b) return; const t = S.ui.akAuth || 'masuk', f = S.ui.akReg = S.ui.akReg || { tipe: 'sekolah' };
  if (t === 'masuk') { b.innerHTML = '<div class="fld"><label for="lgAE">Email</label><input id="lgAE" class="in" type="email" autocomplete="email"></div><div class="fld"><label for="lgAP">Kata sandi</label><input id="lgAP" class="in" type="password" autocomplete="current-password"></div><button class="btn-sk btn-red btn-block" data-act="akMasuk">' + ic('box-arrow-in-right') + ' Masuk</button>'; return; }
  if (t === 'lupa') { b.innerHTML = '<p class="muted">Masukkan email akun. Kode reset 6 digit akan dikirim.</p><div class="fld"><label for="rsE">Email</label><input id="rsE" class="in" type="email" value="' + esc(S.ui.rsE || '') + '"></div>' + (S.ui.rsSent ? '<div class="fld"><label for="rsK">Kode 6 digit</label><input id="rsK" class="in code-in" inputmode="numeric" maxlength="6"></div><div class="fld"><label for="rsP">Kata sandi baru</label><input id="rsP" class="in" type="password" autocomplete="new-password"><span class="help">Minimal 8 karakter, huruf & angka.</span></div><button class="btn-sk btn-red btn-block" data-act="akReset">Simpan kata sandi baru</button>' : '<button class="btn-sk btn-navy btn-block" data-act="akResetReq">Kirim kode reset</button>'); return; }
  const tp = f.tipe, wl = wilayahList();
  b.innerHTML = '<div class="fld"><label>Jenis akun <span class="req">*</span></label><div class="tipe-grid">' + [['sekolah', 'building', 'Sekolah', 'Guru olahraga, banyak siswa'], ['dojo', 'house-door', 'Klub / dojo', 'Pelatih klub, dojo, perguruan'], ['mandiri', 'person', 'Mandiri', 'Satu atlet / orang tua']].map(x => '<button type="button" class="tipe ' + (tp === x[0] ? 'on' : '') + '" data-act="akTipe" data-v="' + x[0] + '" aria-pressed="' + (tp === x[0]) + '">' + ic(x[1]) + '<b>' + x[2] + '</b><small>' + x[3] + '</small></button>').join('') + '</div></div>' +
    '<div class="grid g2"><div class="fld"><label for="rgN">' + (tp === 'sekolah' ? 'Nama sekolah' : tp === 'dojo' ? 'Nama klub / dojo / perguruan' : 'Nama lengkap pendaftar') + ' <span class="req">*</span></label><input id="rgN" class="in" placeholder="' + (tp === 'sekolah' ? 'Cth: SDN 01 JAKARTA' : tp === 'dojo' ? 'Cth: DOJO CEMPAKA PUTIH' : 'Nama atlet / orang tua') + '"></div>' +
    (tp === 'sekolah' ? '<div class="fld"><label for="rgT">Tingkat sekolah <span class="req">*</span></label><select id="rgT" class="in"><option value="">-- Pilih tingkat --</option><option>SD</option><option>SMP</option><option value="SMA">SMA / SMK / sederajat</option></select></div>' : '') +
    '<div class="fld"><label for="rgW">' + (tp === 'sekolah' ? 'Wilayah sekolah' : 'Wilayah') + ' <span class="req">*</span></label><select id="rgW" class="in">' + selOpts(wl.map(w => [w, w]), '', '-- Pilih wilayah --') + '</select></div>' +
    '<div class="fld"><label for="rgE">Email akun <span class="req">*</span></label><input id="rgE" class="in" type="email" autocomplete="email"><span class="help">Untuk masuk & menerima status pendaftaran.</span></div><div class="fld"><label for="rgH">No. WhatsApp akun <span class="req">*</span></label><input id="rgH" class="in" inputmode="tel" placeholder="08xxxxxxxxxx"></div>' +
    '<div class="fld"><label for="rgP">Kata sandi <span class="req">*</span></label><input id="rgP" class="in" type="password" autocomplete="new-password"><span class="help">Minimal 8 karakter, huruf & angka.</span></div><div class="fld"><label for="rgP2">Ulangi kata sandi <span class="req">*</span></label><input id="rgP2" class="in" type="password" autocomplete="new-password"></div></div>' +
    '<div class="box-soft"><div class="eyebrow" style="margin-bottom:8px">Official pendamping utama (guru / pelatih)</div><div class="grid g2"><div class="fld"><label for="rgO">Nama official <span class="req">*</span></label><input id="rgO" class="in" placeholder="Nama lengkap official"></div><div class="fld"><label for="rgOW">No. HP / WhatsApp official <span class="req">*</span></label><input id="rgOW" class="in" inputmode="tel" placeholder="08xxxxxxxxxx"></div></div></div>' +
    '<input class="hp" id="rgHp" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn-sk btn-red btn-block" style="margin-top:14px" data-act="akBuat">' + ic('person-plus') + ' Buat akun</button>';
}
ACT.akTipe = el => { S.ui.akReg.tipe = el.dataset.v; akAuthBody(); };
async function akMasukDone(r) { if (!r.success) { toast(r.message, 'bad'); return; } S.ak.token = r.data.token; S.ak.akun = r.data.akun; lsSet('skp_ak', S.ak.token); S.ak.loaded = false; toast('Selamat datang, ' + r.data.akun.Nama + '.', 'ok'); akNav(); navigateTo('akun', { tab: 'ringkasan' }, { noHist: true }); }
ACT.akMasuk = async el => { const e = $('#lgAE').value.trim(), p = $('#lgAP').value; if (!e || !p) { toast('Isi email dan kata sandi.', 'bad'); return; } const d = busy(el, 'Masuk…'); try { await akMasukDone(await akCall('login', { email: e, password: p })); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };
ACT.akBuat = async el => {
  const v = id => ($('#' + id) || {}).value || '', tp = S.ui.akReg.tipe;
  if (v('rgP') !== v('rgP2')) { toast('Ulangi kata sandi tidak sama.', 'bad'); return; }
  const data = { tipe: tp, nama: v('rgN'), tingkat: v('rgT'), wilayah: v('rgW'), email: v('rgE'), telp: v('rgH'), password: v('rgP'), official: v('rgO'), officialWa: v('rgOW'), website: v('rgHp') };
  const d = busy(el, 'Membuat akun…'); try { await akMasukDone(await akCall('register', data)); } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
ACT.akResetReq = async el => { S.ui.rsE = $('#rsE').value.trim(); const d = busy(el, 'Mengirim…'); try { const r = await akCall('resetReq', { email: S.ui.rsE }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.ui.rsSent = true; akAuthBody(); } } catch (x) { toast(x.message, 'bad'); } finally { d(); } };
ACT.akReset = async el => { const d = busy(el, 'Menyimpan…'); try { const r = await akCall('resetDo', { email: S.ui.rsE, kode: $('#rsK').value, password: $('#rsP').value }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.ui.rsSent = false; S.ui.akAuth = 'masuk'; mount('daftar', true); } } catch (x) { toast(x.message, 'bad'); } finally { d(); } };

/* — Akun Saya — */
const AK_TABS = [['ringkasan', 'Ringkasan', 'grid'], ['official', 'Official', 'people'], ['atlet', 'Atlet', 'person-vcard'], ['daftar', 'Daftar nomor', 'list-check'], ['status', 'Status', 'clipboard-check'], ['tagihan', 'Tagihan & bayar', 'receipt'], ['profil', 'Profil', 'gear']];
ROUTES.akun = {
  title: 'Akun Saya', keep: true, fresh: true,
  render(el, p) {
    if (!S.ak.token) { setTimeout(() => navigateTo('daftar', {}, { noHist: true }), 0); return; }
    S.ui.akTab = (p && p.tab) || S.ui.akTab || 'ringkasan';
    if (!S.ak.loaded) { el.innerHTML = '<div class="wrap"><div class="skel" style="height:140px"></div><div class="skel" style="height:280px;margin-top:16px"></div></div>'; akLoad().then(ok => { if (ok && S.view === 'akun') akRender(); }); return; }
    akRender();
  }
};
function akRender() {
  const el = $('#v-akun'); if (!el) return; const a = S.ak.akun, t = S.ui.akTab;
  const w = (S.ak.pengajuan || []).filter(g => g.Status === 'revisi').length, wt = (S.ak.tagihan || []).filter(t => t.Status === 'Belum Bayar' || t.Status === 'Terlambat').length;
  el.innerHTML = '<div class="wrap"><div class="ak-head card-sk"><div class="avatar" style="background:var(--navy-d);color:#FEBD01">' + ic(a.Tipe === 'sekolah' ? 'building' : a.Tipe === 'dojo' ? 'house-door' : 'person') + '</div><div style="flex:1;min-width:0"><span class="pill pill-gold">' + esc(TIPE_L[a.Tipe]) + '</span><h1 style="font-size:30px;margin-top:4px">' + esc(a.Nama) + '</h1><div class="muted" style="font-size:13px">' + esc(a.Email) + ' • ' + esc(a.Wilayah) + (a.Tingkat ? ' • ' + esc(a.Tingkat) : '') + '</div></div><button class="btn-sk btn-ghost btn-sm" data-act="akRefresh">' + ic('arrow-repeat') + ' Muat ulang</button></div>' +
    '<div class="tabs" role="tablist" style="margin-top:16px">' + AK_TABS.map(x => '<button role="tab" class="' + (t === x[0] ? 'on' : '') + '" data-act="akGo" data-v="' + x[0] + '">' + ic(x[2]) + ' ' + x[1] + (x[0] === 'status' && w ? ' <span class="pill pill-revisi" style="height:20px" title="Perlu revisi berkas">' + w + '</span>' : '') + (x[0] === 'tagihan' && wt ? ' <span class="pill pill-warn" style="height:20px" title="Belum dibayar">' + wt + '</span>' : '') + '</button>').join('') + '</div><div id="akBody"></div></div>';
  ({ ringkasan: akRingkasan, official: akOfficial, atlet: akAtlet, daftar: akDaftar, status: akStatus, tagihan: akTagihanTab, profil: akProfil })[t]();
  akBatasUi();
}
/* Mode terbatas: pita penjelasan + sembunyikan tombol yang tidak boleh dipakai (server tetap menolak bila ada yang lolos). */
function akBatasUi() {
  const b = $('#akBody'); if (!b || !akBatas()) return;
  b.querySelectorAll('[data-act="offNew"],[data-act="offEdit"],[data-act="offDel"],[data-act="atNew"],[data-act="atImpor"],[data-act="atDel"],[data-act="pfSave"]').forEach(x => x.remove());
  b.querySelectorAll('[data-act="atEdit"]').forEach(x => {
    const p = (S.ak.atlet || []).find(a => a.ID === x.dataset.id); if (!p || akRevisiAt(p)) return;
    const u = ubMenunggu(p);
    if (u) { x.dataset.act = 'ubLihatAk'; x.dataset.id = u.ID; x.innerHTML = ic('hourglass-split') + ' Lihat pengajuan'; x.className = 'btn-sk btn-ghost btn-sm'; }
    else { x.dataset.act = 'ubAjukan'; x.innerHTML = ic('pencil-square') + ' Ajukan perubahan'; }
  });
  b.querySelectorAll('input,select,textarea').forEach(x => { if (/^pf[NTWAZ]|^pfTk$/.test(x.id)) x.disabled = true; });
  const rev = (S.ak.pengajuan || []).some(g => g.StatusBerkas === 'revisi' || g.Status === 'revisi');
  b.insertAdjacentHTML('afterbegin', '<div class="card-sk edge-red ak-batas" style="margin-bottom:14px"><div style="display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap"><div style="font-size:26px;line-height:1">' + ic('lock') + '</div><div style="flex:1;min-width:220px"><b>Pendaftaran sudah ditutup — akun dalam mode terbatas.</b><div class="muted" style="font-size:13px;margin-top:4px">Anda tetap bisa masuk untuk <b>mengunduh berkas</b> (ID card, kwitansi, surat pernyataan, buku acara &amp; handbook) dan <b>mengajukan perubahan data atlet</b> yang diperiksa panitia. Menambah atlet atau mendaftar nomor baru tidak dapat dilakukan.' + (rev ? ' Berkas yang diminta direvisi panitia tetap bisa diperbaiki.' : '') + '</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-sk btn-navy btn-sm" data-act="akGo" data-v="status">' + ic('person-vcard') + ' ID card &amp; status</button><button class="btn-sk btn-ghost btn-sm" data-act="akGo" data-v="atlet">' + ic('pencil-square') + ' Ajukan perubahan</button><button class="btn-sk btn-ghost btn-sm" data-nav="unduhan">' + ic('download') + ' Unduhan</button></div></div></div>');
}

ACT.akGo = el => { S.ui.akTab = el.dataset.v; akRender(); };
ACT.akRefresh = async el => { const d = busy(el, 'Memuat…'); try { if (await akLoad(true)) { akRender(); toast('Data diperbarui.', 'ok'); } } finally { d(); } };

/* — Official — */
function akOfficial() {
  const offs = S.ak.official || [];
  $('#akBody').innerHTML = '<div class="adm-h" style="align-items:center"><div class="muted">Guru, pelatih, atau manajer tim pendamping (maks. 10). Pas foto wajib untuk ID card.</div>' + (offs.length < 10 ? '<button class="btn-sk btn-red" data-act="offNew">' + ic('plus-lg') + ' Tambah official</button>' : '') + '</div>' +
    (offs.length ? '<div class="grid g3">' + offs.map(o => '<div class="card-sk pcard"><div class="top"><div class="avatar">' + (o.Foto ? ic('person-check') : esc(initials(o.Nama))) + '</div><div><h3>' + esc(o.Nama) + '</h3><div class="muted" style="font-size:12px">' + esc(o.Jabatan) + ' • ' + esc(o.WA) + '</div></div></div>' + (o.Foto ? '<span class="pill pill-ok">Pas foto ada</span>' : '<span class="pill pill-bad">Pas foto belum diunggah</span>') + '<div style="display:flex;gap:8px"><button class="btn-sk btn-ghost btn-sm" data-act="offEdit" data-id="' + esc(o.ID) + '">' + ic('pencil') + ' Ubah</button><button class="btn-sk btn-ghost btn-sm" data-act="offDel" data-id="' + esc(o.ID) + '">' + ic('trash3') + ' Hapus</button></div></div>').join('') + '</div>' : empty('people', 'Belum ada official.'));
}
function offForm(o) {
  o = o ? Object.assign({}, o) : { Jabatan: 'Official' }; S.offF = o;
  modal(o.ID ? 'Ubah official' : 'Tambah official', '<div class="grid g2"><div class="fld"><label for="ofN">Nama official <span class="req">*</span></label><input id="ofN" class="in" value="' + esc(o.Nama) + '"></div><div class="fld"><label for="ofW">No. HP / WhatsApp <span class="req">*</span></label><input id="ofW" class="in" inputmode="tel" value="' + esc(o.WA) + '"></div><div class="fld"><label for="ofJ">Jabatan</label><input id="ofJ" class="in" value="' + esc(o.Jabatan) + '" placeholder="Pelatih / guru pendamping"></div><div class="fld"><label>Pas foto official <span class="req">*</span> <span class="err-t">(maks 2 MB)</span></label>' + upSlot('of_foto', o.Foto, 'official', 'image/*') + '</div></div>', { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="offSave">Simpan</button>' });
}
ACT.offNew = () => offForm(null);
ACT.offEdit = el => offForm(S.ak.official.find(o => o.ID === el.dataset.id));
ACT.offSave = async el => {
  const o = S.offF; o.Nama = $('#ofN').value; o.WA = $('#ofW').value; o.Jabatan = $('#ofJ').value; o.Foto = $('#up_of_foto').value;
  if (!o.Foto) { toast('Unggah pas foto official.', 'bad'); return; }
  const d = busy(el, 'Menyimpan…'); try { const r = await akCall('offSave', o); if (!r.success) { toast(r.message, 'bad'); return; } const i = S.ak.official.findIndex(x => x.ID === r.data.rec.ID); if (i >= 0) S.ak.official[i] = r.data.rec; else S.ak.official.push(r.data.rec); closeModal(); toast(r.message, 'ok'); akRender(); } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
ACT.offDel = el => confirmBox('Hapus official ini?', async () => { const r = await akCall('offDel', { id: el.dataset.id }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.ak.official = S.ak.official.filter(o => o.ID !== el.dataset.id); akRender(); } }, 'Hapus');

/* — Slot unggah berkas (unggah langsung, kompres otomatis) — */
function upSlot(key, val, kind, accept) {
  return '<div class="up-slot ' + (val ? 'done' : '') + '" id="us_' + key + '"><input type="hidden" id="up_' + key + '" value="' + esc(val || '') + '"><label class="btn-sk btn-ghost btn-sm" for="uf_' + key + '">' + ic(val ? 'arrow-repeat' : 'upload') + ' ' + (val ? 'Ganti' : 'Pilih file') + '</label><input id="uf_' + key + '" type="file" hidden accept="' + (accept || 'image/*,application/pdf') + '" data-ch="upSlot" data-k="' + key + '" data-kind="' + kind + '"><span class="up-st">' + (val ? ic('check-circle-fill') + ' Terunggah' : 'Belum ada file') + '</span></div>';
}
INP.upSlot = async el => {
  const f = el.files[0]; if (!f) return; const k = el.dataset.k, box = $('#us_' + k), st = box.querySelector('.up-st');
  if (f.type === 'application/pdf' && f.size > 2 * 1024 * 1024) { toast('PDF maksimal 2 MB.', 'bad'); return; }
  st.textContent = 'Mengunggah…'; box.classList.remove('done');
  try { const id = await akUpload(f, el.dataset.kind); $('#up_' + k).value = id; box.classList.add('done'); st.innerHTML = ic('check-circle-fill') + ' ' + esc(f.name.slice(0, 28)); }
  catch (x) { st.textContent = 'Gagal: ' + x.message; toast(x.message, 'bad'); }
};

/* — Atlet — */
function akAtlet() {
  const at = S.ak.atlet || [], mand = S.ak.akun.Tipe === 'mandiri', wj = dokWajib();
  $('#akBody').innerHTML = '<div class="adm-h" style="align-items:center"><div class="muted">' + (mand ? 'Akun mandiri berisi 1 atlet.' : 'Tambahkan semua atlet. Banyak siswa? Gunakan impor Excel, lalu lengkapi berkas per atlet. Berkas maks 2 MB; foto dikompres otomatis.') + '</div><div class="adm-actions">' + (!mand ? '<button class="btn-sk btn-ghost" data-act="atImpor">' + ic('file-earmark-spreadsheet') + ' Impor Excel</button>' : '') + (!mand || !at.length ? '<button class="btn-sk btn-red" data-act="atNew">' + ic('person-plus') + ' Tambah atlet</button>' : '') + '</div></div>' +
    (at.length ? '<div class="grid g3">' + at.map(p => { const k = dokKurang(p), regs = (S.ak.pendaftaran || []).filter(r => r.PesertaID === p.ID && r.Status !== 'ditolak'); return '<div class="card-sk pcard"><div class="top"><div class="avatar">' + (p.Foto ? '<img alt="" src="' + esc(imgUrl(p.Foto, 120)) + '">' : esc(initials(p.Nama))) + '</div><div style="min-width:0"><h3>' + esc(p.Nama) + '</h3><div class="muted" style="font-size:12px">NIK ' + esc(maskNik(p.NIK)) + '</div></div></div><div style="display:flex;gap:6px;flex-wrap:wrap"><span class="pill pill-gray">' + esc(p.Tingkat) + ' kelas ' + esc(p.Kelas) + '</span>' + (p.Sabuk ? '<span class="pill pill-gray">' + esc(p.Sabuk) + '</span>' : '') + '<span class="pill pill-gray">' + (p.JK === 'P' ? 'Putri' : 'Putra') + '</span>' + (k.length ? '<span class="pill pill-warn">Berkas ' + (wj.length - k.length) + '/' + wj.length + '</span>' : '<span class="pill pill-ok">Berkas lengkap</span>') + (regs.length ? '<span class="pill pill-up">Terdaftar</span>' : '') + (atKunci(p) ? '<span class="pill pill-gray">' + ic('lock') + ' Disahkan</span>' : '') + (ubMenunggu(p) ? '<span class="pill pill-warn">Perubahan diajukan</span>' : '') + '</div><div class="muted" style="font-size:12px">' + esc([p.SekolahNama, p.DojoNama].filter(Boolean).join(' • ')) + '</div><div style="display:flex;gap:8px;flex-wrap:wrap">' + (atKunci(p) ? (ubMenunggu(p) ? '<button class="btn-sk btn-ghost btn-sm" data-act="ubLihatAk" data-id="' + esc(ubMenunggu(p).ID) + '">' + ic('hourglass-split') + ' Lihat pengajuan</button>' : '<button class="btn-sk btn-navy btn-sm" data-act="ubAjukan" data-id="' + esc(p.ID) + '">' + ic('pencil-square') + ' Ajukan perubahan</button>') : '<button class="btn-sk btn-navy btn-sm" data-act="atEdit" data-id="' + esc(p.ID) + '">' + ic('pencil') + ' Ubah / berkas</button>') + '<button class="btn-sk btn-ghost btn-sm" data-act="atSurat" data-id="' + esc(p.ID) + '">' + ic('file-earmark-text') + ' Surat pernyataan</button>' + (!regs.length ? '<button class="btn-sk btn-ghost btn-sm" data-act="atDel" data-id="' + esc(p.ID) + '" aria-label="Hapus atlet">' + ic('trash3') + '</button>' : '') + '</div></div>'; }).join('') + '</div>' + ubRiwayatAk() : empty('person-vcard', 'Belum ada atlet. Klik "Tambah atlet".'));
}
ACT.atDel = el => confirmBox('Hapus atlet ini dari akun?', async () => { const r = await akCall('atletDel', { id: el.dataset.id }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.ak.atlet = S.ak.atlet.filter(p => p.ID !== el.dataset.id); akRender(); } }, 'Hapus');
ACT.atSurat = el => {
  const p = (S.ak.atlet || []).find(x => x.ID === el.dataset.id) || (S.atF && S.atF.ID === el.dataset.id ? S.atF : {}) || {}, ev = regEvent()[0] || activeEvent() || {};
  const f = (l, v) => '<tr><td style="width:190px;padding:4px 0">' + l + '</td><td>: ' + (v ? esc(v) : '........................................................................') + '</td></tr>';
  const html = '<!doctype html><html lang="id"><meta charset="utf-8"><title>Surat Pernyataan - ' + esc(p.Nama || 'Atlet') + '</title><style>body{font:14px/1.6 Arial,sans-serif;max-width:720px;margin:40px auto;padding:0 24px}h2{text-align:center}ol li{margin-bottom:8px}.ttd{margin-top:40px;text-align:right}.mat{display:inline-block;border:1px dashed #999;padding:18px 26px;margin:10px 0;font-size:11px;color:#777}@media print{body{margin:0}}</style><h2>SURAT PERNYATAAN DAN PEMBEBASAN</h2><p>Saya yang bertanda tangan di bawah ini:</p><table>' + f('Nama', p.Nama) + f('Alamat', '') + f('Tingkatan / sabuk', p.Sabuk) + f('No. Induk Kependudukan', p.NIK) + f('Sekolah', p.SekolahNama) + '</table><p>Dengan ini menyatakan hal-hal sebagai berikut:</p><ol><li>Saya memahami bahwa salah satu syarat wajib mengikuti ' + esc(ev.Nama || 'kejuaraan') + ' adalah dalam kondisi kesehatan yang baik serta telah melakukan pemeriksaan kesehatan dan memperoleh surat keterangan sehat dari dokter.</li><li>Saya menyatakan telah melakukan pemeriksaan kesehatan tersebut dan saat ini berada dalam kondisi sehat jasmani dan rohani sebagaimana dibuktikan oleh keterangan dokter.</li><li>Saya memahami bahwa kegiatan kejuaraan olahraga memiliki risiko cedera selama pelaksanaan pertandingan, terlebih apabila kondisi kesehatan peserta tidak optimal.</li><li>Dengan penuh kesadaran, saya membebaskan Panitia Penyelenggara, wasit, juri, serta seluruh pihak terkait dari segala tuntutan, gugatan, maupun ganti rugi atas cedera atau akibat yang terjadi selama mengikuti ' + esc(ev.Nama || 'kejuaraan') + '.</li></ol><p>Surat pernyataan dan pembebasan ini dibuat dalam keadaan sadar, sehat jasmani dan rohani, tanpa paksaan dari pihak manapun, serta tidak dapat dibatalkan dengan alasan apapun.</p><div class="ttd">Jakarta, ........................ 2026<br>Yang bertanda tangan,<br><span class="mat">Materai Rp10.000</span><br><br>( ' + esc(p.Nama || '..............................') + ' )</div><p style="font-size:11px;color:#777;margin-top:40px">Cetak, tanda tangani di atas materai, lalu foto/scan dan unggah pada berkas "Surat pernyataan bermaterai".</p></html>';
  saveBlob(new Blob([html], { type: 'text/html' }), 'Surat_Pernyataan_' + String(p.Nama || 'Atlet').replace(/\W+/g, '_') + '.html'); toast('Template diunduh. Buka, cetak, lalu tanda tangani di atas materai.', 'ok');
};

ACT.akIdc = async el => {
  const d = busy(el, 'Menyiapkan…');
  try {
    const r = await akCall('idcards', { eventId: el.dataset.ev }); if (!r.success) { toast(r.message, 'bad'); return; }
    if (!r.data.rows.length) { toast('ID card belum tersedia. Hubungi panitia.', 'bad'); return; }
    d(); await idGenerate(r.data.rows, 'a4', ids => akCall('idphotos', { ids }).then(x => x.success ? x.data : {}), 'IDCard_' + String(S.ak.akun.Nama).replace(/\W+/g, '_') + '.pdf');
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
/* — Profil — */
function akProfil() {
  const a = S.ak.akun;
  $('#akBody').innerHTML = '<div class="card-sk" style="max-width:720px"><div class="grid g2"><div class="fld"><label for="pfN">' + (a.Tipe === 'sekolah' ? 'Nama sekolah' : a.Tipe === 'dojo' ? 'Nama klub / dojo / perguruan' : 'Nama pendaftar') + '</label><input id="pfN" class="in" value="' + esc(a.Nama) + '"></div><div class="fld"><label for="pfT">No. WhatsApp</label><input id="pfT" class="in" value="' + esc(a.Telp) + '"></div><div class="fld"><label for="pfW">Wilayah</label><select id="pfW" class="in">' + selOpts(wilayahList().map(w => [w, w]), a.Wilayah, '-- Pilih --') + '</select></div>' + (a.Tipe === 'sekolah' ? '<div class="fld"><label for="pfTk">Tingkat sekolah</label><select id="pfTk" class="in">' + selOpts([['SD', 'SD'], ['SMP', 'SMP'], ['SMA', 'SMA / SMK']], a.Tingkat, '') + '</select></div>' : '') + '</div><div class="fld"><label for="pfA">Alamat</label><textarea id="pfA" class="in" rows="2">' + esc(a.Alamat) + '</textarea></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-sk btn-red" data-act="pfSave">Simpan profil</button><button class="btn-sk btn-ghost" data-act="akKeluar">' + ic('box-arrow-left') + ' Keluar</button></div></div>' +
    '<div class="grid g2" style="max-width:720px;margin-top:16px;align-items:start"><div class="card-sk"><h3>' + ic('key') + ' Ganti kata sandi</h3><div class="fld"><label for="pwL">Kata sandi lama</label><input id="pwL" class="in" type="password" autocomplete="current-password"></div><div class="fld"><label for="pwB">Kata sandi baru</label><input id="pwB" class="in" type="password" autocomplete="new-password"><span class="help">Minimal 8 karakter, huruf & angka.</span></div><div class="fld"><label for="pwU">Ulangi kata sandi baru</label><input id="pwU" class="in" type="password" autocomplete="new-password"></div><button class="btn-sk btn-navy" data-act="pfPw">Ganti kata sandi</button></div>' +
    '<div class="card-sk"><h3>' + ic('envelope') + ' Ganti email login</h3><p class="muted" style="font-size:13px;margin-top:0">Email sekarang: <b>' + esc(a.Email) + '</b></p><div class="fld"><label for="emB">Email baru</label><input id="emB" class="in" type="email" autocomplete="email"></div><div class="fld"><label for="emP">Kata sandi (konfirmasi)</label><input id="emP" class="in" type="password" autocomplete="current-password"></div><button class="btn-sk btn-navy" data-act="pfEmail">Ganti email</button></div></div>' +
    '<div class="card-sk edge-red" style="max-width:720px;margin-top:16px"><h3 style="color:var(--red)">' + ic('trash3') + ' Hapus akun</h3><p class="muted" style="font-size:13px;margin-top:0">Menghapus akun, data atlet, official, dan berkas yang diunggah. Akun dengan pengajuan yang menunggu atau sudah disetujui tidak bisa dihapus sendiri — hubungi panitia.</p><div class="grid g2"><div class="fld"><label for="hpP">Kata sandi</label><input id="hpP" class="in" type="password" autocomplete="current-password"></div><div class="fld"><label for="hpK">Ketik <b>HAPUS</b></label><input id="hpK" class="in" autocomplete="off"></div></div><button class="btn-sk btn-red" data-act="pfHapus">Hapus akun saya</button></div>';
}
ACT.pfSave = async el => { const d = busy(el, 'Menyimpan…'); try { const r = await akCall('profile', { Nama: $('#pfN').value, Telp: $('#pfT').value, Wilayah: $('#pfW').value, Tingkat: ($('#pfTk') || {}).value, Alamat: $('#pfA').value }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.ak.akun = r.data.akun; akRender(); } } finally { d(); } };

ACT.pfPw = async el => {
  const l = $('#pwL').value, b = $('#pwB').value; if (b !== $('#pwU').value) { toast('Ulangi kata sandi tidak sama.', 'bad'); return; }
  const d = busy(el, 'Menyimpan…'); try { const r = await akCall('password', { lama: l, baru: b }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.ak.token = r.data.token; lsSet('skp_ak', S.ak.token); ['pwL', 'pwB', 'pwU'].forEach(i => $('#' + i).value = ''); } } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
ACT.pfEmail = async el => { const d = busy(el, 'Menyimpan…'); try { const r = await akCall('email', { email: $('#emB').value.trim(), password: $('#emP').value }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.ak.akun = r.data.akun; akRender(); } } catch (x) { toast(x.message, 'bad'); } finally { d(); } };
ACT.pfHapus = () => {
  const pw = $('#hpP').value, k = $('#hpK').value.trim();
  if (!pw) { toast('Isi kata sandi.', 'bad'); return; } if (k.toUpperCase() !== 'HAPUS') { toast('Ketik HAPUS untuk konfirmasi.', 'bad'); return; }
  confirmBox('Hapus akun ' + S.ak.akun.Nama + ' beserta semua data atlet dan berkasnya? Tindakan ini tidak bisa dibatalkan.', async () => {
    try { const id = S.ak.akun.ID, r = await akCall('hapus', { password: pw, konfirmasi: k }); if (!r.success) { toast(r.message, 'bad'); return; } akClear(); lsDel('skp_dr_' + id); S.ui.dr = null; toast('Akun Anda telah dihapus.', 'ok'); navigateTo('beranda', {}, { noHist: true }); } catch (x) { toast(x.message, 'bad'); }
  }, 'Ya, hapus akun saya');
};
ACT.akKeluar = () => { akCall('logout').catch(() => {}); akClear(); toast('Anda telah keluar.', 'ok'); navigateTo('daftar', {}, { noHist: true }); };

/* — Login panitia — */
ROUTES.login = {
  title: 'Portal Panitia', keep: true, fresh: true,
  render(el) {
    if (S.me) { el.innerHTML = '<div class="wrap">' + empty('hourglass-split', 'Memuat panel…') + '</div>'; enterAdmin(); return; }
    const L = S.ui.lg = S.ui.lg || { step: 1, email: '', dar: false };
    el.innerHTML = '<div class="wrap"><div class="login-box"><div class="card-sk" style="border-top:4px solid var(--gold)"><span class="pill pill-bad" style="margin-bottom:10px">Akses terbatas • hanya akun terverifikasi</span><h1 style="font-size:32px;margin-bottom:6px">Portal panitia</h1>' +
      (L.dar ? '<p class="muted">Akses darurat meja (offline). Gunakan hanya bila akun Google tidak dapat dipakai.</p><div class="fld"><label for="dU">Nama pengguna</label><input id="dU" class="in" autocomplete="username"></div><div class="fld"><label for="dP">Kata sandi</label><input id="dP" type="password" class="in" autocomplete="current-password"></div><button class="btn-sk btn-red btn-block" data-act="lgDar">' + ic('box-arrow-in-right') + ' Masuk darurat</button><button class="link" data-act="lgMode" style="margin-top:8px">← Kembali ke login akun Google</button>'
        : L.step === 1 ? '<p class="muted">Masukkan email akun Google yang terdaftar sebagai admin. Kode verifikasi 6 digit akan dikirim ke email tersebut.</p><div class="fld"><label for="lgE">Email akun Google</label><input id="lgE" type="email" class="in" autocomplete="email" value="' + esc(L.email) + '" placeholder="nama@gmail.com"></div><button class="btn-sk btn-navy btn-block" data-act="lgKode">' + ic('envelope-check') + ' Kirim kode verifikasi</button><button class="link" data-act="lgMode" style="margin-top:8px">Akses darurat meja</button>'
        : '<p class="muted">Kode dikirim ke <b>' + esc(L.email) + '</b>. Berlaku 10 menit.</p><div class="fld"><label for="lgC">Kode 6 digit</label><input id="lgC" class="in code-in" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div><button class="btn-sk btn-red btn-block" data-act="lgMasuk">' + ic('box-arrow-in-right') + ' Masuk ke dashboard</button><button class="link" data-act="lgUlang" style="margin-top:8px">← Ganti email</button>') +
      '</div><p class="muted" style="font-size:12px;margin-top:12px">' + ic('shield-lock') + ' Setiap percobaan masuk dicatat dalam log audit.</p></div></div>';
  }
};
ACT.lgMode = () => { S.ui.lg.dar = !S.ui.lg.dar; mount('login', true); };
ACT.lgUlang = () => { S.ui.lg.step = 1; mount('login', true); };
ACT.lgKode = async el => {
  const em = $('#lgE').value.trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { toast('Email tidak valid.', 'bad'); return; }
  const done = busy(el, 'Mengirim kode…');
  try { const r = await call('authRequestCode', em); if (r.success) { S.ui.lg.email = em; S.ui.lg.step = 2; toast(r.message, 'ok'); mount('login', true); } else toast(r.message, 'bad'); } catch (e) { toast(e.message, 'bad'); } finally { done(); }
};
async function loginDone(r, el, done) { if (!r.success) { toast(r.message, 'bad'); return; } S.token = r.data.token; S.me = r.data.me; lsSet('skp_tok', S.token); S.ui.lg = null; toast('Selamat datang, ' + S.me.nama + '.', 'ok'); await enterAdmin(); }
ACT.lgMasuk = async el => { const c = $('#lgC').value.trim(); if (c.length !== 6) { toast('Masukkan 6 digit kode.', 'bad'); return; } const done = busy(el, 'Memverifikasi…'); try { await loginDone(await call('authVerifyCode', S.ui.lg.email, c)); } catch (e) { toast(e.message, 'bad'); } finally { done(); } };
ACT.lgDar = async el => { const done = busy(el, 'Memeriksa…'); try { await loginDone(await call('authDarurat', $('#dU').value, $('#dP').value)); } catch (e) { toast(e.message, 'bad'); } finally { done(); } };
function forceLogout() { S.token = null; S.me = null; S.a = null; S.tv = null; S.scope = undefined; lsDel('skp_tok'); if (S.d && S.boot) { S.d = S.boot; buildIndex(); } toast('Sesi berakhir. Silakan masuk kembali.', 'bad'); navigateTo('login', {}, { noHist: true }); }
ACT.logout = () => { api('auth.logout').catch(() => {}); S.token = null; S.me = null; S.a = null; S.tv = null; S.scope = undefined; lsDel('skp_tok'); S.d = S.boot; buildIndex(); markDirty(); toast('Anda telah keluar.', 'ok'); navigateTo('beranda', {}, { noHist: true }); };

/* ══ BAGIAN 5 — PANEL ADMIN (1): sesi, penyimpanan optimistis, CRUD skema ══ */
const KEY = { Admin: 'Email' }, keyOf = s => KEY[s] || 'ID';
const ALLR = ['super', 'pengecek', 'pengisi'];
const ALL4 = ['super', 'pengecek', 'pengisi', 'keuangan'];
const ADM_MENU = [['a-dashboard', 'Dashboard', 'speedometer2', ALL4], ['a-event', 'Event, Cabor & Nomor', 'calendar-event', ['super']], ['a-reg', 'Verifikasi Berkas', 'person-check', ['super', 'pengecek']], ['a-keu', 'Keuangan & Tagihan', 'cash-coin', ['super', 'keuangan']], ['a-skor', 'Skor Lapangan (FOP)', 'stopwatch', ['super', 'pengisi']], ['a-jadwal', 'Jadwal Partai', 'calendar3', ['super', 'pengisi']], ['a-laporan', 'Laporan & Ekspor', 'file-earmark-bar-graph', ALL4], ['a-master', 'Data Master', 'database', ALLR], ['a-idcard', 'ID Card', 'person-badge', ALLR], ['a-akun', 'Akun Peserta', 'people', ['super']], ['a-sert', 'E-Sertifikat', 'award', ['super', 'pengisi']], ['a-konten', 'Unduhan & Sponsor', 'collection', ['super']], ['a-porto', 'Portofolio & Profil', 'briefcase', ['super']], ['a-galeri', 'Galeri', 'images', ['super', 'pengisi']], ['a-berita', 'Berita', 'newspaper', ['super']], ['a-set', 'Pengaturan', 'gear', ['super']], ['a-admin', 'Admin & Akses', 'shield-lock', ['super']], ['a-log', 'Log Aktivitas', 'journal-text', ['super']]];
const ROLE_L = { super: 'Super Admin', pengecek: 'Verifikator Berkas', pengisi: 'Operator Skor (FOP)', keuangan: 'Admin Keuangan' };
async function enterAdmin() {
  try {
    if (!S.a) { const r = await api('admin.load', { scope: lingkupKirim() }); if (!r.success) { if (r.code !== 'AUTH') toast(r.message, 'bad'); return; } S.a = null; terapkanAdmin(r.data); derivePublic(); buildIndex(); markDirty(); }
  } catch (e) { toast(e.message, 'bad'); return; }
  buildAdminMenu(); $('#admWho').textContent = S.me.nama + ' • ' + ROLE_L[S.me.role];
  const a = S.after; S.after = null; navigateTo(a ? a.name : 'a-dashboard', a ? a.params : {}, { noHist: true });
}
function buildAdminMenu() {
  renderLingkup();
  const w = (S.a.Pengajuan || []).filter(g => (g.StatusBerkas || 'menunggu') === 'menunggu' && g.Status !== 'ditolak').length, wk = new Set((S.a.Pembayaran || []).filter(p => p.Status === 'Menunggu').map(p => p.GrupBayar)).size;
  const bd = { 'a-reg': w, 'a-keu': wk, 'a-ubah': (S.a.UbahData || []).filter(u => u.Status === 'menunggu').length };
  $('#admMenu').innerHTML = ADM_MENU.filter(m => m[3].indexOf(S.me.role) >= 0).map(m => '<button class="adm-link' + (S.view === m[0] ? ' on' : '') + '" data-nav="' + m[0] + '">' + ic(m[2]) + '<span>' + m[1] + '</span>' + (bd[m[0]] ? '<span class="bd">' + bd[m[0]] + '</span>' : '') + '</button>').join('');
}
/** Gabungkan hasil admin.load: delta hanya mengganti tabel yang berubah versinya. */
function terapkanAdmin(d) {
  bukaData(d);
  S.scope = d.scope || null; S.tvScope = d.tvScope || '*'; if (d.lingkup) S.lingkup = d.lingkup;
  if (!d.delta || !S.a) S.a = d;
  else Object.keys(d).forEach(k => { if (k !== 'delta') S.a[k] = d[k]; });
  S.tv = d.tv || null; S.ver = d.ver || S.ver; if (d.me) S.me = d.me;
}
let _rl = null, _rlNext = null;
/** Muat ulang data panel. Permintaan beruntun digabung; yang menunggu dijamin mendapat data SETELAH tulisan terakhir. */
function reloadAdmin(full) {
  if (_rl) { if (!_rlNext) _rlNext = _rl.catch(() => {}).then(() => { _rlNext = null; return reloadAdmin(full); }); return _rlNext; }
  _rl = (async () => {
    const r = await api('admin.load', Object.assign({ scope: lingkupKirim() }, full || !S.tv ? {} : { tv: S.tv, tvScope: S.tvScope }));
    if (r && r.success && S.me) { terapkanAdmin(r.data); derivePublic(); buildIndex(); markDirty(); buildAdminMenu(); setSync('ok'); }
    return r;
  })().finally(() => { _rl = null; });
  return _rl;
}
function afterLocal() { derivePublic(); buildIndex(); buildAdminMenu(); markDirty(); }
function localUpsert(sheet, rec) {
  const arr = S.a[sheet], k = keyOf(sheet), i = arr.findIndex(r => r[k] === rec[k]), prev = i >= 0 ? Object.assign({}, arr[i]) : null;
  if (i >= 0) arr[i] = rec; else arr.push(rec); afterLocal();
  return () => { const j = S.a[sheet].findIndex(r => r[k] === rec[k]); if (prev) S.a[sheet][j] = prev; else S.a[sheet] = S.a[sheet].filter(r => r[k] !== rec[k]); afterLocal(); };
}
function saveRec(sheet, rec, okMsg, after) {
  const rb = localUpsert(sheet, rec);
  return persist('crud.save', { sheet, rec }, { rollback: rb, ok: r => { if (r.data && r.data.rec) Object.assign(rec, r.data.rec); toast(okMsg || 'Tersimpan.', 'ok'); if (after) after(r); } });
}
function delRec(sheet, id, label) {
  confirmBox('Hapus "' + label + '" secara permanen?', () => {
    const k = keyOf(sheet), prev = S.a[sheet].find(r => r[k] === id); S.a[sheet] = S.a[sheet].filter(r => r[k] !== id); afterLocal();
    persist('crud.delete', { sheet, id }, { rollback: () => { S.a[sheet].push(prev); afterLocal(); }, ok: () => toast('Data dihapus.', 'ok') });
  }, 'Hapus');
}
const evOpts = () => S.a.Event.slice().sort((a, b) => a.TglMulai < b.TglMulai ? 1 : -1).map(e => [e.ID, e.Nama]);
const sekOpts = () => S.a.Sekolah.map(s => [s.ID, s.Nama]), dojOpts = () => S.a.Dojo.map(s => [s.ID, s.Nama]);
const CFG = {
  Event: { label: 'Event', prefix: 'EVT', roles: ['super'], del: true, q: ['Nama', 'Lokasi', 'Seri'], sort: (a, b) => a.TglMulai < b.TglMulai ? 1 : -1, def: () => ({ Status: 'draft', DaftarBuka: 'FALSE', MaksNomor: '2', Tingkat: 'Nasional', Tatami: '4' }),
    fields: [{ k: 'Nama', l: 'Nama event', req: 1 }, { k: 'Seri', l: 'Seri (mis. Seri IV)' }, { k: 'Kode', l: 'Kode singkat' }, { k: 'Tingkat', l: 'Tingkat', t: 'select', opts: () => ['Nasional', 'Regional', 'Provinsi', 'Kota'].map(x => [x, x]) }, { k: 'TglMulai', l: 'Tanggal mulai', t: 'date', req: 1 }, { k: 'TglSelesai', l: 'Tanggal selesai', t: 'date' }, { k: 'Lokasi', l: 'Nama lokasi / GOR', req: 1 }, { k: 'Alamat', l: 'Alamat lengkap' }, { k: 'Lat', l: 'Latitude (opsional)' }, { k: 'Lng', l: 'Longitude (opsional)' },
      { k: 'Status', l: 'Status event', t: 'select', opts: () => [['draft', 'Draft (tidak tampil)'], ['akan_datang', 'Akan datang'], ['berlangsung', 'Berlangsung'], ['selesai', 'Selesai']] }, { k: 'DaftarBuka', l: 'Buka pendaftaran publik', t: 'bool' }, { k: 'DaftarSampai', l: 'Batas pendaftaran', t: 'date' }, { k: 'Kuota', l: 'Kuota total atlet (0 = bebas)', t: 'number' }, { k: 'MaksNomor', l: 'Maks. nomor per atlet', t: 'number' }, { k: 'BiayaAtlet', l: 'Kontribusi per atlet (Rp)', t: 'number' }, { k: 'Deskripsi', l: 'Deskripsi', t: 'textarea' }, { k: 'Pedoman', l: 'Pedoman teknis (satu poin per baris)', t: 'textarea', rows: 6 }],
    cols: [['Event', r => '<b>' + esc(r.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(r.Seri) + ' • ' + esc(r.Lokasi) + '</div>'], ['Tanggal', r => esc(frange(r.TglMulai, r.TglSelesai))], ['Status', r => evBadge(r)], ['Kuota', r => (S.d.reg[r.ID] || 0) + ' / ' + (r.Kuota || '∞')], ['Pendaftaran', r => '<button class="pill ' + (r.DaftarBuka === 'TRUE' ? 'pill-ok' : 'pill-gray') + '" style="border:0;cursor:pointer;min-height:32px" data-act="togReg" data-id="' + esc(r.ID) + '" aria-label="Ubah status pendaftaran">' + (r.DaftarBuka === 'TRUE' ? 'Dibuka' : 'Ditutup') + '</button>']] },
  Kategori: { label: 'Nomor', prefix: 'KAT', roles: ['super'], del: true, q: ['Nama', 'Kode'], filter: r => !S.ui.katEv || r.EventID === S.ui.katEv, sort: (a, b) => (+a.Urut || 999) - (+b.Urut || 999) || a.Nama.localeCompare(b.Nama), def: () => ({ EventID: S.ui.katEv || '', Jenis: 'Embu Tandoku', Anggota: '1', Gender: 'L', KyuMin: '1', KyuMax: '8', KelasMin: '1', KelasMax: '12', MixKelompok: 'FALSE' }),
    fields: [{ k: 'EventID', l: 'Event', t: 'select', opts: evOpts, req: 1 }, { k: 'Nama', l: 'Nama nomor', req: 1 }, { k: 'Kode', l: 'Kode' }, { k: 'Jenis', l: 'Jenis', t: 'select', req: 1, opts: () => ['Embu Tandoku', 'Embu Tandoku Beregu', 'Embu Berpasangan', 'Embu Beregu', 'Randori'].map(x => [x, x]) }, { k: 'Grup', l: 'Kelompok (mis. Kelas 7–9 SMP)' }, { k: 'Urut', l: 'No. urut pedoman', t: 'number' }, { k: 'KelasMin', l: 'Kelas sekolah min (1–12)', t: 'number' }, { k: 'KelasMax', l: 'Kelas sekolah maks (1–12)', t: 'number' }, { k: 'KyuMin', l: 'Kyu tertinggi (angka kecil, mis. 1)', t: 'number' }, { k: 'KyuMax', l: 'Kyu terendah (angka besar, mis. 8)', t: 'number' }, { k: 'Gender', l: 'Gender', t: 'select', opts: () => [['L', 'Putra'], ['P', 'Putri'], ['C', 'Campuran']] }, { k: 'Kelas', l: 'Kelas usia / berat' }, { k: 'Biaya', l: 'Biaya (Rp)', t: 'number' }, { k: 'Kuota', l: 'Kuota nomor (0 = bebas)', t: 'number' }, { k: 'Anggota', l: 'Ukuran tim (1 = perorangan; mis. 2 atau 4,6)' }, { k: 'MixKelompok', l: 'Nomor tim: anggota boleh beda kelompok umur (mix)?', t: 'select', opts: () => [['FALSE', 'Tidak — 1 sekolah & 1 kelompok umur'], ['TRUE', 'Ya — mix kelompok (tetap 1 sekolah)']] }, { k: 'Syarat', l: 'Syarat / catatan', t: 'textarea' }],
    cols: [['No', r => '<b class="tab-num">' + esc(r.Kode) + '</b>'], ['Nomor', r => '<b>' + esc(r.Nama.split(' · ').pop()) + '</b><div class="muted" style="font-size:12px">' + esc(r.Grup || (IX.ev[r.EventID] || {}).Nama || '') + '</div>'], ['Jenis', r => esc(r.Jenis) + (isTim(r) ? ' <span class="pill pill-gray">tim ' + sizesOf(r).join('/') + '</span>' + (mixNomor(r) ? ' <span class="pill pill-warn">mix kelompok</span>' : '') : '')], ['Syarat', r => 'Kelas ' + esc(r.KelasMin) + '–' + esc(r.KelasMax) + ' • Kyu ' + esc(r.KyuMax) + '–' + esc(r.KyuMin) + ' • ' + (r.Gender === 'L' ? 'Putra' : r.Gender === 'P' ? 'Putri' : 'Campuran')], ['Terisi', r => (S.d.regKat[r.ID] || 0) + ' / ' + (r.Kuota || '∞')]] },
  Peserta: { label: 'Atlet', prefix: 'PSR', roles: ALLR, del: true, q: ['Nama', 'NoKTA', 'NISN', 'NIK', 'SekolahNama'], sort: (a, b) => a.Nama.localeCompare(b.Nama), def: () => ({ JK: 'L' }),
    fields: [{ k: 'Nama', l: 'Nama lengkap', req: 1 }, { k: 'NIK', l: 'NIK (16 digit)' }, { k: 'NoKTA', l: 'NIK kenshi / No. KTA' }, { k: 'TempatLahir', l: 'Tempat lahir' }, { k: 'Tingkat', l: 'Tingkat sekolah', t: 'select', opts: () => [['SD', 'SD'], ['SMP', 'SMP'], ['SMA', 'SMA']] }, { k: 'Kelas', l: 'Kelas (1–12)', t: 'number' }, { k: 'Wilayah', l: 'Wilayah sekolah', t: 'select', opts: () => wilayahList().map(w => [w, w]) }, { k: 'NISN', l: 'NISN (10 digit)', req: 1 }, { k: 'TglLahir', l: 'Tanggal lahir', t: 'date' }, { k: 'JK', l: 'Jenis kelamin', t: 'select', opts: () => [['L', 'Laki-laki'], ['P', 'Perempuan']] }, { k: 'SekolahID', l: 'Sekolah', t: 'select', opts: sekOpts }, { k: 'DojoID', l: 'Dojo', t: 'select', opts: dojOpts }, { k: 'Sabuk', l: 'Tingkat sabuk', t: 'select', opts: () => SABUK.map(s => [s, s]) }, { k: 'Berat', l: 'Berat (kg)' }, { k: 'Email', l: 'Email', t: 'email' }, { k: 'Telp', l: 'No. HP atlet' }, { k: 'NamaOrtu', l: 'Nama orang tua / wali' }, { k: 'TelpOrtu', l: 'No. HP orang tua / wali' }, { k: 'Foto', l: 'Foto profil', t: 'file', folder: 'foto' }, { k: 'Bio', l: 'Biografi singkat', t: 'textarea' }],
    cols: [['Atlet', r => '<div style="display:flex;gap:10px;align-items:center"><div class="avatar" style="width:38px;height:38px;font-size:14px">' + (r.Foto ? '<img alt="" loading="lazy" src="' + esc(imgUrl(r.Foto, 96)) + '">' : esc(initials(r.Nama))) + '</div><div><b>' + esc(r.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(r.ID) + '</div></div></div>'], ['KTA / NISN', r => esc(r.NoKTA) + '<div class="muted" style="font-size:12px">' + esc(r.NISN) + '</div>'], ['Sekolah', r => esc((IX.sek[r.SekolahID] || {}).Nama || '')], ['Dojo', r => esc((IX.doj[r.DojoID] || {}).Nama || '')], ['Sabuk', r => esc(r.Sabuk)], ['Berkas', r => S.me.role !== 'pengisi' && (r.Foto || (r.Dok && r.Dok !== '{}')) ? '<button class="btn-sk btn-ghost btn-sm" data-act="pBerkas" data-id="' + esc(r.ID) + '">' + ic('folder2-open') + ' Lihat</button>' : '<span class="muted">—</span>']] },
  Sekolah: { label: 'Sekolah', prefix: 'SKL', roles: ALLR, del: true, q: ['Nama', 'Kota'], sort: (a, b) => a.Nama.localeCompare(b.Nama), fields: [{ k: 'Nama', l: 'Nama sekolah', req: 1 }, { k: 'Kota', l: 'Kota' }, { k: 'Jenjang', l: 'Jenjang', t: 'select', opts: () => [['SMP', 'SMP / sederajat'], ['SMA', 'SMA / sederajat']] }], cols: [['Sekolah', r => '<b>' + esc(r.Nama) + '</b>'], ['Kota', r => esc(r.Kota)], ['Jenjang', r => esc(r.Jenjang)], ['Atlet', r => S.a.Peserta.filter(p => p.SekolahID === r.ID).length]] },
  Dojo: { label: 'Dojo', prefix: 'DJO', roles: ALLR, del: true, q: ['Nama', 'Kota', 'Pelatih'], sort: (a, b) => a.Nama.localeCompare(b.Nama), fields: [{ k: 'Nama', l: 'Nama dojo', req: 1 }, { k: 'Kota', l: 'Kota' }, { k: 'Pelatih', l: 'Pelatih / sensei' }], cols: [['Dojo', r => '<b>' + esc(r.Nama) + '</b>'], ['Kota', r => esc(r.Kota)], ['Pelatih', r => esc(r.Pelatih)], ['Atlet', r => S.a.Peserta.filter(p => p.DojoID === r.ID).length]] },
  Berita: { label: 'Berita', prefix: 'BRT', roles: ['super'], del: true, q: ['Judul', 'Kategori'], sort: (a, b) => a.Tanggal < b.Tanggal ? 1 : -1, def: () => ({ Status: 'draft', Tanggal: today(), Sematkan: 'FALSE', Kategori: 'Pengumuman' }),
    fields: [{ k: 'Judul', l: 'Judul', req: 1 }, { k: 'Kategori', l: 'Kategori', t: 'select', opts: () => ['Pengumuman', 'Hasil', 'Regulasi', 'Profil', 'Liputan'].map(x => [x, x]) }, { k: 'Tanggal', l: 'Tanggal', t: 'date' }, { k: 'Penulis', l: 'Penulis' }, { k: 'Status', l: 'Status', t: 'select', req: 1, opts: () => [['draft', 'Draft'], ['publish', 'Terbit']] }, { k: 'Sematkan', l: 'Sematkan di atas', t: 'bool' }, { k: 'Gambar', l: 'Gambar sampul', t: 'file', folder: 'dokumentasi' }, { k: 'Ringkasan', l: 'Ringkasan', t: 'textarea', rows: 3 }, { k: 'Isi', l: 'Isi berita', t: 'textarea', rows: 8 }],
    cols: [['Judul', r => '<b>' + esc(r.Judul) + '</b><div class="muted" style="font-size:12px">' + esc(r.Kategori) + '</div>'], ['Tanggal', r => esc(fdate(r.Tanggal))], ['Status', r => r.Status === 'publish' ? '<span class="pill pill-ok">Terbit</span>' : '<span class="pill pill-gray">Draft</span>'], ['Sematan', r => r.Sematkan === 'TRUE' ? ic('pin-angle-fill') : '']] },
  Dokumentasi: { label: 'Dokumentasi', prefix: 'DOK', roles: ['super', 'pengisi'], del: true, q: ['Judul', 'Deskripsi'], sort: (a, b) => a.Tanggal < b.Tanggal ? 1 : -1, def: () => ({ Tipe: 'foto', Tanggal: today() }),
    fields: [{ k: 'Judul', l: 'Judul', req: 1 }, { k: 'EventID', l: 'Event terkait', t: 'select', opts: evOpts }, { k: 'Tanggal', l: 'Tanggal', t: 'date' }, { k: 'Tipe', l: 'Tipe', t: 'select', opts: () => [['foto', 'Foto'], ['video', 'Video (tautan YouTube)']] }, { k: 'FileID', l: 'Unggah foto', t: 'file', folder: 'dokumentasi' }, { k: 'Url', l: 'Tautan video (YouTube)', t: 'url' }, { k: 'Deskripsi', l: 'Deskripsi', t: 'textarea', rows: 3 }],
    cols: [['Berkas', r => '<div style="display:flex;gap:10px;align-items:center"><div class="avatar" style="width:44px;height:44px;border-radius:8px">' + (r.FileID ? '<img alt="" loading="lazy" src="' + esc(imgUrl(r.FileID, 96)) + '">' : ic(r.Tipe === 'video' ? 'play-circle' : 'image')) + '</div><b>' + esc(r.Judul) + '</b></div>'], ['Event', r => esc((IX.ev[r.EventID] || {}).Nama || '')], ['Tanggal', r => esc(fdate(r.Tanggal))], ['Tipe', r => esc(r.Tipe)]] },
  Akun: { label: 'Akun peserta', prefix: 'AKN', roles: ['super'], del: false, noNew: true, q: ['Nama', 'Email', 'Wilayah'], sort: (a, b) => a.Nama.localeCompare(b.Nama),
    fields: [{ k: 'Nama', l: 'Nama akun', req: 1 }, { k: 'Telp', l: 'No. WhatsApp' }, { k: 'Wilayah', l: 'Wilayah', t: 'select', opts: () => wilayahList().map(w => [w, w]) }, { k: 'Tingkat', l: 'Tingkat (akun sekolah)', t: 'select', opts: () => [['SD', 'SD'], ['SMP', 'SMP'], ['SMA', 'SMA']] }, { k: 'Alamat', l: 'Alamat' }, { k: 'Status', l: 'Status', t: 'select', opts: () => [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']] }],
    cols: [['Akun', r => '<b>' + esc(r.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(r.Email) + '</div>'], ['Jenis', r => '<span class="pill pill-gold">' + esc(r.Tipe) + '</span>'], ['Wilayah', r => esc(r.Wilayah)], ['Atlet', r => S.a.Peserta.filter(p => p.AkunID === r.ID).length], ['Status', r => r.Status === 'aktif' ? '<span class="pill pill-ok">Aktif</span>' : '<span class="pill pill-gray">Nonaktif</span>']] },
  Admin: { label: 'Admin', prefix: '', roles: ['super'], del: true, q: ['Nama', 'Email'], sort: (a, b) => a.Nama.localeCompare(b.Nama), def: () => ({ Peran: 'pengisi', Status: 'aktif' }),
    fields: [{ k: 'Email', l: 'Email akun Google', t: 'email', req: 1, lock: 1 }, { k: 'Nama', l: 'Nama lengkap' }, { k: 'Peran', l: 'Peran', t: 'select', req: 1, opts: () => ALL4.map(r => [r, ROLE_L[r]]) }, { k: 'Status', l: 'Status akun', t: 'select', opts: () => [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']] }],
    cols: [['Akun', r => '<b>' + esc(r.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(r.Email) + '</div>'], ['Peran', r => '<span class="pill pill-navy">' + esc(ROLE_L[r.Peran] || r.Peran) + '</span>'], ['Status', r => r.Status === 'aktif' ? '<span class="pill pill-ok">Aktif</span>' : '<span class="pill pill-gray">Nonaktif</span>']] }
};
ACT.togReg = el => { const e = S.a.Event.find(x => x.ID === el.dataset.id); if (!e || S.me.role !== 'super') return; saveRec('Event', Object.assign({}, e, { DaftarBuka: e.DaftarBuka === 'TRUE' ? 'FALSE' : 'TRUE' }), 'Status pendaftaran diubah.'); };

function crudHtml(sheet, extra) {
  const c = CFG[sheet], w = c.roles.indexOf(S.me.role) >= 0;
  return '<div class="adm-h" style="align-items:center"><div style="display:flex;gap:8px;flex-wrap:wrap;flex:1"><input class="in" style="max-width:320px" type="search" placeholder="Cari ' + esc(c.label.toLowerCase()) + '…" data-in="crQ" data-s="' + sheet + '" value="' + esc(S.ui['crq_' + sheet] || '') + '" aria-label="Cari ' + esc(c.label) + '">' + (extra || '') + '</div>' + (w && !c.noNew ? '<button class="btn-sk btn-red" data-act="crNew" data-s="' + sheet + '">' + ic('plus-lg') + ' Tambah ' + esc(c.label.toLowerCase()) + '</button>' : '') + '</div><div id="cr_' + sheet + '"></div>';
}
function crudBody(sheet) {
  const c = CFG[sheet], b = $('#cr_' + sheet); if (!b) return; const q = (S.ui['crq_' + sheet] || '').toLowerCase(), w = c.roles.indexOf(S.me.role) >= 0, k = keyOf(sheet);
  let l = S.a[sheet].filter(r => (!c.filter || c.filter(r)) && (!q || c.q.some(f => String(r[f] || '').toLowerCase().includes(q)))).sort(c.sort || (() => 0));
  const pg = S.ui['crp_' + sheet] || 1, pages = Math.max(1, Math.ceil(l.length / 15)), cur = l.slice((Math.min(pg, pages) - 1) * 15, Math.min(pg, pages) * 15);
  b.innerHTML = !l.length ? empty('inbox', 'Belum ada data.') : '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr>' + c.cols.map(x => '<th>' + x[0] + '</th>').join('') + '<th class="r">Aksi</th></tr></thead><tbody>' + cur.map(r => '<tr>' + c.cols.map(x => '<td data-l="' + x[0] + '">' + x[1](r) + '</td>').join('') + '<td data-l="" class="r" style="white-space:nowrap">' + (w ? '<button class="icon-btn" style="color:var(--navy)" data-act="crEdit" data-s="' + sheet + '" data-id="' + esc(r[k]) + '" aria-label="Ubah">' + ic('pencil-square') + '</button>' : '') + (S.me.role === 'super' && c.del ? '<button class="icon-btn" style="color:var(--red)" data-act="crDel" data-s="' + sheet + '" data-id="' + esc(r[k]) + '" aria-label="Hapus">' + ic('trash3') + '</button>' : '') + '</td></tr>').join('') + '</tbody></table></div></div>' + pager(Math.min(pg, pages), pages, 'crPg').replace(/data-act="crPg"/g, 'data-act="crPg" data-s="' + sheet + '"');
}
ACT.crPg = el => { S.ui['crp_' + el.dataset.s] = +el.dataset.p; crudBody(el.dataset.s); };
INP.crQ = debounce(el => { S.ui['crq_' + el.dataset.s] = el.value; S.ui['crp_' + el.dataset.s] = 1; crudBody(el.dataset.s); }, 150);
ACT.crNew = el => openForm(el.dataset.s, null);
ACT.crEdit = el => openForm(el.dataset.s, S.a[el.dataset.s].find(r => r[keyOf(el.dataset.s)] === el.dataset.id));
ACT.crDel = el => { const s = el.dataset.s, r = S.a[s].find(x => x[keyOf(s)] === el.dataset.id); if (r) delRec(s, el.dataset.id, r.Nama || r.Judul || r.Email || r.ID); };

function fieldHtml(f, v, locked) {
  const id = 'ff_' + f.k, rq = f.req ? ' <span class="req">*</span>' : '', ro = locked ? ' readonly' : '';
  if (f.t === 'bool') return '<div class="fld"><label class="chk"><input type="checkbox" id="' + id + '"' + (v === 'TRUE' ? ' checked' : '') + '><span>' + esc(f.l) + '</span></label></div>';
  let inp;
  if (f.t === 'textarea') inp = '<textarea id="' + id + '" class="in" rows="' + (f.rows || 4) + '">' + esc(v) + '</textarea>';
  else if (f.t === 'select') inp = '<select id="' + id + '" class="in">' + selOpts(f.opts(), v, 'Pilih…') + '</select>';
  else if (f.t === 'multi') { const cur = String(v || '').split(',').map(x => x.trim()); inp = '<div class="multi" id="' + id + '">' + f.opts().map(o => '<label class="chk"><input type="checkbox" value="' + esc(o[0]) + '"' + (cur.indexOf(String(o[0])) >= 0 ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>').join('') + '</div>'; }
  else if (f.t === 'doc') inp = '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="pill ' + (v ? 'pill-ok' : 'pill-gray') + '" id="' + id + '_pv">' + (v ? ic('file-earmark-check') + ' Berkas terunggah' : 'Belum ada berkas') + '</span><input type="file" accept="application/pdf,image/*" data-ch="ffDoc" data-k="' + f.k + '"><input type="hidden" id="' + id + '" value="' + esc(v) + '"></div>';
  else if (f.t === 'file') inp = '<div style="display:flex;gap:10px;align-items:center"><div class="avatar" id="' + id + '_pv">' + (v ? '<img alt="" src="' + esc(imgUrl(v, 96)) + '">' : ic('image')) + '</div><input type="file" accept="image/*" data-ch="ffFile" data-k="' + f.k + '" data-folder="' + f.folder + '"><input type="hidden" id="' + id + '" value="' + esc(v) + '"></div>';
  else inp = '<input id="' + id + '" class="in" type="' + (f.t || 'text') + '"' + (f.t === 'number' ? ' inputmode="decimal" step="any"' : '') + ' value="' + esc(v) + '"' + ro + '>';
  return '<div class="fld"><label for="' + id + '">' + esc(f.l) + rq + '</label>' + inp + '<span class="err-t" id="' + id + '_e"></span></div>';
}
INP.ffFile = async el => {
  const f = el.files[0]; if (!f) return; const k = el.dataset.k, pv = $('#ff_' + k + '_pv'); pv.innerHTML = '…';
  try { const b = await fileToB64(f, 1280, .82), r = await api('file.upload', { folder: el.dataset.folder, name: b.name, mime: b.mime, b64: b.b64 }); if (!r.success) throw new Error(r.message); $('#ff_' + k).value = r.data.fileId; pv.innerHTML = '<img alt="" src="' + URL.createObjectURL(f) + '">'; toast('Foto terunggah.', 'ok'); } catch (e) { pv.innerHTML = ic('image'); toast(e.message, 'bad'); }
};
function openForm(sheet, rec) {
  const c = CFG[sheet], isNew = !rec; rec = rec ? Object.assign({}, rec) : Object.assign({}, c.def ? c.def() : {}); if (isNew && sheet !== 'Admin') rec.ID = uid(c.prefix);
  const b = '<div class="grid g2">' + c.fields.map(f => (f.t === 'textarea' ? '</div>' + fieldHtml(f, rec[f.k] || '', f.lock && !isNew) + '<div class="grid g2">' : fieldHtml(f, rec[f.k] || '', f.lock && !isNew))).join('') + '</div>';
  modal((isNew ? 'Tambah ' : 'Ubah ') + c.label.toLowerCase(), b, { lg: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="crSave" data-s="' + sheet + '">' + ic('check-lg') + ' Simpan</button>' });
  S.form = { sheet, rec, isNew };
}
ACT.crSave = () => {
  const { sheet, rec, isNew } = S.form, c = CFG[sheet]; let bad = false;
  c.fields.forEach(f => { const el = $('#ff_' + f.k); if (!el) return; const v = f.t === 'bool' ? (el.checked ? 'TRUE' : 'FALSE') : f.t === 'multi' ? $$('#ff_' + f.k + ' input:checked').map(i => i.value).join(',') : String(el.value).trim(); rec[f.k] = v; const er = $('#ff_' + f.k + '_e'); if (f.req && !v) { bad = true; el.classList.add('err'); if (er) er.textContent = 'Wajib diisi.'; } else { el.classList.remove('err'); if (er) er.textContent = ''; } });
  if (bad) { toast('Lengkapi kolom wajib.', 'bad'); return; }
  if (sheet === 'Admin') rec.Email = rec.Email.toLowerCase();
  if (sheet === 'Peserta') { const d = S.a.Peserta.find(p => p.ID !== rec.ID && ((rec.NoKTA && p.NoKTA && p.NoKTA.toLowerCase() === rec.NoKTA.toLowerCase()) || (rec.NISN && p.NISN && p.NISN === rec.NISN))); if (d) { toast('Potensi duplikat dengan ' + d.Nama + ' (' + d.ID + ').', 'bad'); return; } if (isNew) rec.Dibuat = today(); }
  if (sheet === 'Admin' && isNew && S.a.Admin.some(a => a.Email.toLowerCase() === rec.Email)) { toast('Email sudah terdaftar.', 'bad'); return; }
  if (c.check) { const m = c.check(rec, isNew); if (m) { toast(m, 'bad'); return; } }
  closeModal(); saveRec(sheet, rec, isNew ? 'Data ditambahkan.' : 'Perubahan tersimpan.');
};

/* ══ DASHBOARD ══ */
function whenChart(f) { if (window.Chart) f(); else setTimeout(() => whenChart(f), 250); }
function mkChart(id, cfg) { S.charts = S.charts || {}; const c = $('#' + id); if (!c) return; if (S.charts[id]) { try { S.charts[id].destroy(); } catch (e) {} } const dark = document.documentElement.dataset.theme === 'dark'; Chart.defaults.color = dark ? '#A3A9B3' : '#5B6470'; Chart.defaults.borderColor = dark ? '#34383F' : '#E4E0D8'; S.charts[id] = new Chart(c, Object.assign({ options: { responsive: true, maintainAspectRatio: false } }, cfg)); }
ROUTES['a-dashboard'] = {
  admin: true, roles: ALL4, title: 'Dashboard',
  render(el) {
    const a = S.a, R = a.Pendaftaran, cnt = s => R.filter(r => r.Status === s).length, e = activeEvent(), hs = a.Hasil.filter(h => +h.Peringkat >= 1 && +h.Peringkat <= 3).length;
    const live = a.Pertandingan.filter(m => m.Status === 'live').length, top = sortMedal(standings('', 'dojo'));
    const ins = []; if (cnt('menunggu')) ins.push(cnt('menunggu') + ' pendaftaran menunggu verifikasi — segera periksa agar atlet menerima kepastian.');
    const bd = {}; R.forEach(r => { const d = (r.Waktu || '').slice(0, 10); if (d) bd[d] = (bd[d] || 0) + 1; }); const pk = Object.entries(bd).sort((x, y) => y[1] - x[1])[0]; if (pk) ins.push('Lonjakan pendaftaran tertinggi pada ' + fdate(pk[0]) + ' (' + pk[1] + ' pendaftaran).');
    if (e && num(e.Kuota)) { const p = Math.round((S.d.reg[e.ID] || 0) / num(e.Kuota) * 100); ins.push('Kuota "' + e.Nama + '" terisi ' + p + '%' + (p >= 90 ? ' — hampir penuh.' : '.')); }
    if (top[0]) ins.push('Pemimpin klasemen sementara: ' + top[0].name + ' (' + top[0].E + ' emas).'); if (a.sisaEmail < 30) ins.push('Sisa kuota email harian rendah (' + a.sisaEmail + ').');
    if (!ins.length) ins.push('Belum ada aktivitas berarti. Data akan dianalisis otomatis.');
    const feed = S.me.role === 'super' ? (a.Log || []).slice(0, 8).map(l => '<li><time>' + esc((l.Waktu || '').slice(11, 16)) + '</time><span><b>' + esc((l.Email || '').split('@')[0]) + '</b> ' + esc(l.Aksi) + ' <span class="muted">' + esc(l.Detail).slice(0, 80) + '</span></span></li>').join('') : R.slice(-8).reverse().map(r => '<li><time>' + esc((r.Waktu || '').slice(5, 10)) + '</time><span><b>' + esc((IX.pes[r.PesertaID] || {}).Nama || '') + '</b> mendaftar <span class="muted">' + esc((IX.ev[r.EventID] || {}).Nama || '') + '</span></span></li>').join('');
    el.innerHTML = '<div class="adm-h"><div><div class="eyebrow">' + (live ? '<span class="pill pill-live"><span class="dot"></span>' + live + ' laga live</span>' : 'Ringkasan operasional') + '</div><h1>Dashboard ringkasan</h1><div class="muted">' + (e ? esc(e.Nama) : 'Belum ada event aktif') + '</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="exportReg">' + ic('download') + ' Ekspor pendaftaran (CSV)</button><button class="btn-sk btn-ghost" data-act="reloadAdm">' + ic('arrow-repeat') + ' Muat ulang</button></div></div>' +
      '<div class="kpis" style="margin-bottom:16px"><div class="kpi"><small>Total pendaftaran</small><b>' + R.length + '</b></div><div class="kpi" style="border-left:3px solid var(--gold)"><small>Menunggu verifikasi</small><b class="gold-t">' + cnt('menunggu') + '</b></div><div class="kpi"><small>Sah (terverifikasi)</small><b>' + cnt('disetujui') + '</b></div><div class="kpi"><small>Atlet terdata / medali</small><b>' + a.Peserta.length + ' <span class="muted" style="font-size:16px">/ ' + hs + '</span></b></div></div>' +
      '<div class="split"><div class="card-sk"><h3>Tren pendaftaran harian</h3><div class="chart-box"><canvas id="chTren" role="img" aria-label="Grafik tren pendaftaran"></canvas></div></div><div class="insight"><h3>' + ic('stars') + ' Analisis otomatis</h3><ul style="padding-left:18px;margin:8px 0 0">' + ins.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul></div></div>' +
      '<div class="grid g3" style="margin-top:16px"><div class="card-sk"><h3>Status pendaftaran</h3><div class="chart-box"><canvas id="chSt" role="img" aria-label="Grafik status pendaftaran"></canvas></div></div><div class="card-sk"><h3>Medali — 5 dojo teratas</h3><div class="chart-box"><canvas id="chMed" role="img" aria-label="Grafik medali dojo"></canvas></div></div><div class="card-sk"><h3>' + (S.me.role === 'super' ? 'Log aktivitas terbaru' : 'Pendaftar terbaru') + '</h3><ul class="feed">' + (feed || '<li class="muted">Belum ada aktivitas.</li>') + '</ul></div></div>';
    whenChart(() => {
      const days = Object.keys(bd).sort().slice(-14); mkChart('chTren', { type: 'line', data: { labels: days.map(d => fdate(d).slice(0, -5)), datasets: [{ label: 'Pendaftaran', data: days.map(d => bd[d]), borderColor: '#2F7A5C', backgroundColor: 'rgba(47,122,92,.14)', fill: true, tension: .3 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
      mkChart('chSt', { type: 'doughnut', data: { labels: ['Menunggu', 'Revisi', 'Sah', 'Ditolak'], datasets: [{ data: [cnt('menunggu'), cnt('revisi'), cnt('disetujui'), cnt('ditolak')], backgroundColor: ['#E3A008', '#7C3AED', '#2F7A5C', '#C8102E'], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } } });
      const t5 = top.slice(0, 5); mkChart('chMed', { type: 'bar', data: { labels: t5.map(x => x.name), datasets: [{ label: 'Emas', data: t5.map(x => x.E), backgroundColor: '#D4A017' }, { label: 'Perak', data: t5.map(x => x.P), backgroundColor: '#9CA3AF' }, { label: 'Perunggu', data: t5.map(x => x.B), backgroundColor: '#B7793A' }] }, options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { position: 'bottom' } } } });
    });
  }
};
ACT.reloadAdm = async el => { const d = busy(el, 'Memuat…'); try { await reloadAdmin(true); toast('Data dimuat ulang.', 'ok'); } finally { d(); } };
function downloadCsv(name, head, rows) { const t = [head].concat(rows).map(r => r.map(csvCell).join(',')).join('\r\n'); saveBlob(new Blob(['\ufeff' + t], { type: 'text/csv;charset=utf-8' }), name); }
ACT.exportReg = () => downloadCsv('pendaftaran_' + today() + '.csv', ['ID', 'Event', 'Atlet', 'No KTA', 'Sekolah', 'Dojo', 'Nomor', 'Status', 'Total', 'Waktu', 'Email'], S.a.Pendaftaran.map(r => { const p = IX.pes[r.PesertaID] || {}, f = S.a.Peserta.find(x => x.ID === r.PesertaID) || {}; return [r.ID, (IX.ev[r.EventID] || {}).Nama, p.Nama, f.NoKTA, (IX.sek[p.SekolahID] || {}).Nama, (IX.doj[p.DojoID] || {}).Nama, r.KategoriIDs.split(',').map(i => katOf(i).Nama).join(' | '), r.Status, r.Total, r.Waktu, r.Email]; }));

/* ══ EVENT & KATEGORI ══ */
ROUTES['a-event'] = {
  admin: true, roles: ['super'], title: 'Event & Kategori',
  render(el) {
    const tab = S.ui.evAdm || 'Event';
    el.innerHTML = '<div class="adm-h"><div><h1>Event & nomor pertandingan</h1><div class="muted">Atur event, kuota, biaya, dan buka/tutup pendaftaran publik.</div></div></div><div class="seg" style="margin-bottom:14px"><button class="' + (tab === 'Event' ? 'on' : '') + '" data-act="admTab" data-k="evAdm" data-v="Event" data-view="a-event">Event</button><button class="' + (tab === 'Kategori' ? 'on' : '') + '" data-act="admTab" data-k="evAdm" data-v="Kategori" data-view="a-event">Nomor pertandingan</button></div>' +
      crudHtml(tab, tab === 'Kategori' ? '<select class="in" style="max-width:340px" data-ch="katEv" aria-label="Filter event"><option value="">Semua event</option>' + evOpts().map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === S.ui.katEv ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' : '') + '<p class="muted" style="font-size:12px;margin-top:10px">' + ic('info-circle') + ' Menghapus event/nomor tidak menghapus pendaftaran terkait. Gunakan status "Selesai" untuk mengarsipkan.</p>';
    crudBody(tab);
  }
};
ACT.admTab = el => { S.ui[el.dataset.k] = el.dataset.v; mount(el.dataset.view, true); };
INP.katEv = el => { S.ui.katEv = el.value; mount('a-event', true); };

/* ══ PENDAFTARAN ══ */
const REG_ST = { menunggu: '<span class="pill pill-warn">Menunggu</span>', revisi: '<span class="pill pill-revisi">Revisi berkas</span>', disetujui: '<span class="pill pill-ok">Sah</span>', ditolak: '<span class="pill pill-bad">Ditolak</span>' };
ROUTES['a-reg'] = {
  admin: true, roles: ['super', 'pengecek'], title: 'Pendaftaran',
  render(el) {
    const f = S.ui.rg = S.ui.rg || { ev: '', st: 'menunggu', q: '' }; S.sel = S.sel || {};
    el.innerHTML = '<div class="adm-h"><div><h1>Verifikasi pendaftaran</h1><div class="muted">Setujui atau tolak pendaftaran. Atlet menerima email otomatis.</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="exportReg">' + ic('download') + ' Ekspor CSV</button></div></div><div class="filters"><select class="in" data-ch="rgf" data-k="ev" aria-label="Event"><option value="">Semua event</option>' + evOpts().map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === f.ev ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select><select class="in" data-ch="rgf" data-k="st" aria-label="Status"><option value="">Semua status</option>' + ['menunggu', 'disetujui', 'ditolak'].map(s => '<option value="' + s + '"' + (s === f.st ? ' selected' : '') + '>' + s[0].toUpperCase() + s.slice(1) + '</option>').join('') + '</select><input class="in" type="search" placeholder="Cari atlet / ID…" data-in="rgq" value="' + esc(f.q) + '" aria-label="Cari" style="grid-column:span 2"></div><div id="rgBar"></div><div id="rgBody"></div>';
    regBody();
  }
};
function regRows() { const f = S.ui.rg, q = f.q.toLowerCase(); return S.a.Pendaftaran.filter(r => (!f.ev || r.EventID === f.ev) && (!f.st || r.Status === f.st) && (!q || ((IX.pes[r.PesertaID] || {}).Nama || '').toLowerCase().includes(q) || r.ID.toLowerCase().includes(q))).sort((a, b) => a.Waktu < b.Waktu ? 1 : -1); }
function regBody() {
  const b = $('#rgBody'); if (!b) return; const l = regRows(), n = Object.keys(S.sel).filter(k => S.sel[k]).length;
  $('#rgBar').innerHTML = n ? '<div class="card-sk edge-red" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><b>' + n + ' dipilih</b><span class="sp"></span><button class="btn-sk btn-navy btn-sm" data-act="rgBulk" data-v="disetujui">' + ic('check2-circle') + ' Setujui</button><button class="btn-sk btn-red btn-sm" data-act="rgBulk" data-v="ditolak">' + ic('x-circle') + ' Tolak</button></div>' : '';
  b.innerHTML = !l.length ? empty('inbox', 'Tidak ada pendaftaran.') : '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th><input type="checkbox" data-ch="rgAll" aria-label="Pilih semua" style="width:18px;height:18px"></th><th>Atlet</th><th>Event</th><th>Nomor</th><th class="r">Total</th><th>Status</th><th>Waktu</th><th></th></tr></thead><tbody>' + l.slice(0, 200).map(r => { const p = IX.pes[r.PesertaID] || {}; return '<tr><td data-l=""><input type="checkbox" data-ch="rgSel" data-id="' + esc(r.ID) + '" ' + (S.sel[r.ID] ? 'checked' : '') + ' aria-label="Pilih ' + esc(p.Nama) + '" style="width:18px;height:18px"></td><td data-l="Atlet"><b>' + esc(p.Nama || r.PesertaID) + '</b><div class="muted" style="font-size:12px">' + esc((IX.sek[p.SekolahID] || {}).Nama || '') + ' • ' + esc(r.ID) + '</div></td><td data-l="Event">' + esc((IX.ev[r.EventID] || {}).Nama || '') + '</td><td data-l="Nomor">' + r.KategoriIDs.split(',').filter(Boolean).map(i => '<div>' + esc(katOf(i).Nama) + '</div>').join('') + '</td><td data-l="Total" class="r tab-num">' + fmtRp(r.Total) + '</td><td data-l="Status">' + (REG_ST[r.Status] || '') + '</td><td data-l="Waktu" class="tab-num">' + esc((r.Waktu || '').slice(0, 16)) + '</td><td data-l="" class="r"><button class="btn-sk btn-ghost btn-sm" data-act="rgDetail" data-id="' + esc(r.ID) + '">Periksa</button></td></tr>'; }).join('') + '</tbody></table></div></div>' + (l.length > 200 ? '<p class="muted">Menampilkan 200 pertama — persempit filter.</p>' : '');
}
INP.rgf = el => { S.ui.rg[el.dataset.k] = el.value; S.sel = {}; mount('a-reg', true); };
INP.rgq = debounce(el => { S.ui.rg.q = el.value; regBody(); }, 150);
INP.rgSel = el => { S.sel[el.dataset.id] = el.checked; regBody(); };
INP.rgAll = el => { regRows().slice(0, 200).forEach(r => S.sel[r.ID] = el.checked); regBody(); };
function setRegStatus(ids, st, catatan) {
  const prev = {}; S.a.Pendaftaran.forEach(r => { if (ids.indexOf(r.ID) >= 0) { prev[r.ID] = [r.Status, r.Catatan]; r.Status = st; if (catatan) r.Catatan = catatan; } }); S.sel = {}; afterLocal();
  persist('reg.status', { ids, status: st, catatan }, { rollback: () => { S.a.Pendaftaran.forEach(r => { if (prev[r.ID]) { r.Status = prev[r.ID][0]; r.Catatan = prev[r.ID][1]; } }); afterLocal(); }, ok: r => { toast(r.message, 'ok'); reloadAdmin(); } });
}
ACT.rgBulk = el => { const ids = Object.keys(S.sel).filter(k => S.sel[k]), st = el.dataset.v; if (st === 'ditolak') { modal('Tolak ' + ids.length + ' pendaftaran', '<div class="fld"><label for="rgCat">Alasan penolakan (dikirim ke atlet)</label><textarea id="rgCat" class="in"></textarea></div>', { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="rgTolakGo">Tolak</button>' }); S.rgIds = ids; } else confirmBox('Setujui ' + ids.length + ' pendaftaran? Email konfirmasi akan dikirim.', () => setRegStatus(ids, st), 'Setujui', false); };
ACT.rgTolakGo = () => { const c = $('#rgCat').value; closeModal(); setRegStatus(S.rgIds, 'ditolak', c); };
ACT.rgDetail = async el => {
  const r = S.a.Pendaftaran.find(x => x.ID === el.dataset.id), p = S.a.Peserta.find(x => x.ID === r.PesertaID) || {}, pas = (() => { try { return JSON.parse(r.Pasangan || '{}'); } catch (e) { return {}; } })();
  modal('Periksa pendaftaran ' + r.ID, '<div class="grid g2"><div class="card-sk"><h3>' + esc(p.Nama) + '</h3><div class="sum-row"><span>No. KTA</span><b>' + esc(p.NoKTA) + '</b></div><div class="sum-row"><span>Tgl lahir</span><b>' + esc(fdate(p.TglLahir)) + '</b></div><div class="sum-row"><span>Sekolah</span><b>' + esc((IX.sek[p.SekolahID] || {}).Nama || '-') + '</b></div><div class="sum-row"><span>Dojo</span><b>' + esc((IX.doj[p.DojoID] || {}).Nama || '-') + '</b></div><div class="sum-row"><span>Sabuk / berat</span><b>' + esc(p.Sabuk) + ' / ' + esc(p.Berat) + ' kg</b></div><div class="sum-row"><span>Email</span><b>' + esc(r.Email) + '</b></div></div><div class="card-sk"><h3>Nomor & biaya</h3>' + r.KategoriIDs.split(',').filter(Boolean).map(i => '<div class="sum-row"><span>' + esc(katOf(i).Nama) + (pas[i] ? '<br><span class="muted" style="font-size:12px">Pasangan: ' + esc((IX.pes[pas[i]] || {}).Nama || pas[i]) + '</span>' : '') + '</span><b>' + fmtRp(katOf(i).Biaya) + '</b></div>').join('') + '<div class="sum-total"><span>TOTAL</span><span>' + fmtRp(r.Total) + '</span></div></div></div><div style="margin-top:14px">' + (r.Bukti ? '<button class="btn-sk btn-ghost" data-act="rgBukti" data-f="' + esc(r.Bukti) + '">' + ic('file-earmark-image') + ' Lihat bukti pembayaran</button><div id="rgBv" style="margin-top:10px"></div>' : '<span class="pill pill-gray">Belum ada bukti terunggah</span>') + '</div>' + (r.Catatan ? '<p class="muted">Catatan: ' + esc(r.Catatan) + '</p>' : ''),
    { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Tutup</button><button class="btn-sk btn-red" data-act="rgOne" data-id="' + esc(r.ID) + '" data-v="ditolak">Tolak</button><button class="btn-sk btn-navy" data-act="rgOne" data-id="' + esc(r.ID) + '" data-v="disetujui">Setujui</button>' });
};
ACT.rgOne = el => { closeModal(); setRegStatus([el.dataset.id], el.dataset.v); };
ACT.rgBukti = el => dvOpen([{ f: el.dataset.f, l: 'Bukti pembayaran' }], 0);


/* — Verifikasi per pengajuan (pembayaran) & penampil berkas — */
ACT.pBerkas = el => {
  const p = S.a.Peserta.find(x => x.ID === el.dataset.id); if (!p) return;
  modal('Berkas ' + p.Nama, '<div class="muted" style="font-size:13px">NIK ' + esc(p.NIK || '-') + ' • NIK kenshi ' + esc(p.NIKKenshi || p.NoKTA || '-') + ' • ' + esc(p.Tingkat || '') + ' kelas ' + esc(p.Kelas || '-') + ' • ' + esc(p.Sabuk || '') + ' • ' + esc(p.SekolahNama || (IX.sek[p.SekolahID] || {}).Nama || '') + '</div><div data-who="' + esc(p.Nama) + '">' + docsHtml(p) + '</div>', { lg: true, noFocus: true });
  docLoad();
};

function docTile(fid, label, miss) {
  if (!fid) return miss ? '<div class="doc-tile miss"><div class="doc-th">' + ic('file-earmark-x') + '</div><span>' + esc(label) + '</span><small>Belum diunggah</small></div>' : '';
  return '<button class="doc-tile" data-act="docBuka" data-f="' + esc(fid) + '" data-l="' + esc(label) + '" aria-label="Buka ' + esc(label) + '"><div class="doc-th"><img data-th="' + esc(fid) + '" alt=""><span class="doc-ph">' + ic('hourglass-split') + '</span></div><span>' + esc(label) + '</span></button>';
}
function docsHtml(p) {
  const d = dokOf(p), wj = dokWajib(), kur = dokKurang(p);
  const keys = Object.keys(DOK).filter(k => (k === 'foto' ? p.Foto : d[k]) || wj.indexOf(k) >= 0);
  return '<div class="box-soft" style="margin-top:12px"><div class="eyebrow" style="margin-bottom:8px">Berkas ' + esc(p.Nama) + (kur.length ? ' <span class="pill pill-warn">kurang: ' + esc(kur.map(k => DOK[k]).join(', ')) + '</span>' : ' <span class="pill pill-ok">lengkap</span>') + '</div><div class="doc-grid">' + keys.map(k => docTile(k === 'foto' ? p.Foto : d[k], DOK[k] + (wj.indexOf(k) >= 0 ? '' : ' (opsional)'), wj.indexOf(k) >= 0)).join('') + '</div></div>';
}
S.docTh = {}; S.docBig = {};
async function docLoad(root) {
  root = root || $('#modalRoot');
  const imgs = $$('img[data-th]', root).filter(im => !im.src), ids = Array.from(new Set(imgs.map(im => im.dataset.th)));
  const apply = () => imgs.forEach(im => { const t = S.docTh[im.dataset.th]; if (!t) return; const tile = im.closest('.doc-tile'); if (t.src) { im.src = t.src; tile.classList.add('ok'); } else { tile.classList.add('nopv'); tile.querySelector('.doc-ph').innerHTML = ic(/pdf/.test(t.mime) ? 'file-earmark-pdf' : 'file-earmark') + '<b>' + (/pdf/.test(t.mime) ? 'PDF' : 'Berkas') + '</b>'; } });
  const need = ids.filter(id => !S.docTh[id]); apply();
  for (let i = 0; i < need.length; i += 15) {
    const part = need.slice(i, i + 15);
    try { const r = await api('file.thumbs', { ids: part, sz: 400 }); if (r.success) part.forEach(id => { S.docTh[id] = { src: r.data.th[id] || '', mime: ((r.data.meta || {})[id] || {}).mime || '' }; }); else { toast(r.message, 'bad'); part.forEach(id => { S.docTh[id] = { src: '', mime: '' }; }); } }
    catch (e) { part.forEach(id => { S.docTh[id] = { src: '', mime: '' }; }); }
    apply();
  }
}
/* — Penampil berkas layar penuh (di atas modal) — */
function dvClose() { const v = $('#docViewer'); if (v) v.remove(); S.dv = null; }
function dvOpen(list, idx) { S.dv = { list, idx }; dvRender(); }
async function dvRender() {
  const dv = S.dv; if (!dv) return; const it = dv.list[dv.idx]; let v = $('#docViewer');
  if (!v) { v = document.createElement('div'); v.id = 'docViewer'; v.className = 'dv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); document.body.appendChild(v); }
  v.innerHTML = '<div class="dv-top"><div style="min-width:0"><b>' + esc(it.l) + '</b><div class="dv-sub">' + (dv.idx + 1) + ' / ' + dv.list.length + (it.who ? ' • ' + esc(it.who) : '') + '</div></div><span class="sp"></span><button class="btn-sk btn-ghost btn-sm" data-act="dvTab">' + ic('box-arrow-up-right') + ' Buka di tab baru</button><button class="btn-sk btn-gold btn-sm" data-act="dvUnduh">' + ic('download') + ' Unduh asli</button><button class="icon-btn" data-act="dvClose" aria-label="Tutup penampil" style="color:#fff">' + ic('x-lg') + '</button></div>' +
    '<button class="dv-nav l" data-act="dvGo" data-d="-1" aria-label="Sebelumnya"' + (dv.idx ? '' : ' disabled') + '>' + ic('chevron-left') + '</button><div class="dv-body" id="dvBody"><div class="dv-msg">' + ic('hourglass-split') + ' Memuat pratinjau…</div></div><button class="dv-nav r" data-act="dvGo" data-d="1" aria-label="Berikutnya"' + (dv.idx < dv.list.length - 1 ? '' : ' disabled') + '>' + ic('chevron-right') + '</button>';
  const show = src => { if (S.dv === dv && dv.list[dv.idx] === it) $('#dvBody').innerHTML = '<img alt="' + esc(it.l) + '" src="' + src + '">'; };
  try {
    if (S.docBig[it.f]) return show(S.docBig[it.f]);
    const r = await api('file.thumbs', { ids: [it.f], sz: 1600 }); if (!r.success) throw new Error(r.message);
    const src = r.data.th[it.f], mime = ((r.data.meta || {})[it.f] || {}).mime || (S.docTh[it.f] || {}).mime || '';
    if (src) { S.docBig[it.f] = src; return show(src); }
    if (/^image\//.test(mime)) { const f = await dvFile(it); if (f) { S.docBig[it.f] = URL.createObjectURL(f.blob); return show(S.docBig[it.f]); } }
    if (S.dv === dv && $('#dvBody')) $('#dvBody').innerHTML = '<div class="dv-msg">' + ic(/pdf/.test(mime) ? 'file-earmark-pdf' : 'file-earmark') + '<b>Pratinjau ' + (/pdf/.test(mime) ? 'PDF' : 'berkas') + ' belum tersedia</b><span>Google Drive biasanya perlu beberapa menit untuk membuat pratinjau berkas yang baru diunggah. Klik "Buka di tab baru" atau "Unduh asli" untuk melihat isinya sekarang.</span></div>';
  } catch (e) { if ($('#dvBody')) $('#dvBody').innerHTML = '<div class="dv-msg">' + ic('exclamation-triangle') + '<b>Gagal memuat</b><span>' + esc(e.message) + '</span></div>'; }
}
async function dvFile(it) { const r = await api('file.get', { fileId: it.f }); if (!r.success) { toast(r.message, 'bad'); return null; } const ext = (/\.[a-z0-9]{2,4}$/i.exec(r.data.name || '') || [r.data.mime === 'application/pdf' ? '.pdf' : '.jpg'])[0]; return { blob: b64blob(r.data.b64, r.data.mime), name: ((it.who ? it.who + ' - ' : '') + it.l).replace(/[^\w .()-]+/g, '_').slice(0, 80) + ext }; }
ACT.docBuka = el => { const scope = el.closest('#modalRoot') || el.closest('.view') || document, tiles = $$('[data-act=docBuka]', scope); dvOpen(tiles.map(t => ({ f: t.dataset.f, l: t.dataset.l, who: (t.closest('[data-who]') || { dataset: {} }).dataset.who || '' })), Math.max(0, tiles.indexOf(el))); };
ACT.dvClose = () => dvClose();
ACT.dvGo = el => { const dv = S.dv; if (!dv) return; dv.idx = Math.max(0, Math.min(dv.list.length - 1, dv.idx + +el.dataset.d)); dvRender(); };
ACT.dvUnduh = async el => { const it = S.dv.list[S.dv.idx], d = busy(el, 'Mengunduh…'); try { const f = await dvFile(it); if (f) saveBlob(f.blob, f.name); } finally { d(); } };
ACT.dvTab = async el => { const it = S.dv.list[S.dv.idx], d = busy(el, 'Membuka…'); try { const f = await dvFile(it); if (!f) return; const a = document.createElement('a'); a.href = URL.createObjectURL(f.blob); a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); } finally { d(); } };
document.addEventListener('keydown', e => { if (!S.dv) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); dvClose(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const b = $('#docViewer [data-d="' + (e.key === 'ArrowRight' ? 1 : -1) + '"]'); if (b && !b.disabled) b.click(); } }, true);
const _rgDetail = ACT.rgDetail;
ACT.rgDetail = async el => {
  await _rgDetail(el); const r = S.a.Pendaftaran.find(x => x.ID === el.dataset.id), p = S.a.Peserta.find(x => x.ID === r.PesertaID); const b = $('#modalRoot .modal-b'); if (!b || !p) return;
  let tm = {}; try { tm = JSON.parse(r.Tim || '{}'); } catch (e) {}
  b.insertAdjacentHTML('beforeend', (Object.keys(tm).length ? '<p><b>Tim:</b> ' + Object.keys(tm).map(k => esc(katOf(k).Kode || '') + ' → ' + esc(tm[k])).join(' • ') + '</p>' : '') + (p.NIK ? '<p class="muted" style="font-size:13px">NIK ' + esc(p.NIK) + ' • NIK kenshi ' + esc(p.NIKKenshi) + ' • ' + esc(p.TempatLahir) + ' • ' + esc(p.Tingkat) + ' kelas ' + esc(p.Kelas) + ' • ' + esc(p.Wilayah) + (r.Berat ? ' • Berat ' + esc(r.Berat) + ' kg' : '') + '</p>' : '') + docsHtml(p) + (r.PengajuanID ? '<p style="margin-top:10px"><button class="btn-sk btn-ghost btn-sm" data-act="pgDetail" data-id="' + esc(r.PengajuanID) + '">' + ic('receipt') + ' Buka pengajuan ' + esc(r.PengajuanID) + ' (pembayaran)</button></p>' : '')); docLoad();
};
const _rgRender = ROUTES['a-reg'].render;
ROUTES['a-reg'].render = function (el) {
  const mode = S.ui.rgMode || 'peng', tg = '<div class="seg" style="margin-bottom:14px"><button class="' + (mode === 'peng' ? 'on' : '') + '" data-act="rgMode" data-v="peng">Per pengajuan (pembayaran)</button><button class="' + (mode === 'atlet' ? 'on' : '') + '" data-act="rgMode" data-v="atlet">Per atlet</button></div>';
  if (mode === 'atlet') { _rgRender(el); el.querySelector('.adm-h').insertAdjacentHTML('afterend', tg); return; }
  const f = S.ui.pgf = S.ui.pgf || { st: 'menunggu', ev: '' };
  const l = (S.a.Pengajuan || []).filter(g => (!f.st || g.Status === f.st) && (!f.ev || g.EventID === f.ev)).sort((a, b) => a.Waktu < b.Waktu ? 1 : -1);
  const ak = id => (S.a.Akun || []).find(a => a.ID === id) || {};
  el.innerHTML = '<div class="adm-h"><div><h1>Verifikasi pendaftaran</h1><div class="muted">Satu pengajuan = satu pembayaran untuk beberapa atlet dari satu akun.</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="exportReg">' + ic('download') + ' Ekspor CSV</button></div></div>' + tg +
    '<div class="filters"><select class="in" data-ch="pgf" data-k="ev" aria-label="Event"><option value="">Semua event</option>' + evOpts().map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === f.ev ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select><select class="in" data-ch="pgf" data-k="st" aria-label="Status"><option value="">Semua status</option>' + ['menunggu', 'disetujui', 'ditolak'].map(x => '<option value="' + x + '"' + (x === f.st ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
    (l.length ? '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Pengajuan</th><th>Akun</th><th class="r">Atlet</th><th class="r">Tagihan / transfer</th><th>Status</th><th></th></tr></thead><tbody>' + l.map(g => { const a = ak(g.AkunID), cocok = +g.Tagihan === +g.Nominal; return '<tr><td data-l="Pengajuan"><b class="tab-num">' + esc(g.ID) + '</b><div class="muted" style="font-size:12px">' + esc(g.Waktu) + '</div></td><td data-l="Akun"><b>' + esc(a.Nama || g.AkunID) + '</b><div class="muted" style="font-size:12px">' + esc(a.Tipe || '') + ' • ' + esc(a.Wilayah || '') + '</div></td><td data-l="Atlet" class="r tab-num">' + esc(g.JumlahAtlet) + '</td><td data-l="Bayar" class="r tab-num">' + fmtRp(g.Tagihan) + '<div class="' + (cocok ? 'muted' : 'err-t') + '" style="font-size:12px">' + fmtRp(g.Nominal) + (cocok ? '' : ' (tidak sama)') + '</div></td><td data-l="Status">' + (REG_ST[g.Status] || '') + '</td><td data-l="" class="r"><button class="btn-sk btn-navy btn-sm" data-act="pgDetail" data-id="' + esc(g.ID) + '">Periksa</button></td></tr>'; }).join('') + '</tbody></table></div></div>' : empty('inbox', 'Tidak ada pengajuan.'));
};
ACT.rgMode = el => { S.ui.rgMode = el.dataset.v; mount('a-reg', true); };
INP.pgf = el => { S.ui.pgf[el.dataset.k] = el.value; mount('a-reg', true); };
ACT.pgDetail = el => {
  const g = (S.a.Pengajuan || []).find(x => x.ID === el.dataset.id); if (!g) return; const a = (S.a.Akun || []).find(x => x.ID === g.AkunID) || {};
  const regs = S.a.Pendaftaran.filter(r => r.PengajuanID === g.ID), offs = (S.a.Official || []).filter(o => String(g.OfficialIDs).split(',').indexOf(o.ID) >= 0);
  modal('Pengajuan ' + g.ID, '<div class="grid g2"><div class="card-sk"><h3>' + esc(a.Nama) + '</h3><div class="sum-row"><span>Jenis akun</span><b>' + esc(a.Tipe) + '</b></div><div class="sum-row"><span>Email / WA</span><b>' + esc(a.Email) + ' • ' + esc(a.Telp) + '</b></div><div class="sum-row"><span>Wilayah</span><b>' + esc(a.Wilayah) + '</b></div><div class="sum-row"><span>Event</span><b>' + esc((IX.ev[g.EventID] || {}).Nama || '') + '</b></div></div>' +
    '<div class="card-sk edge-red"><h3>Pembayaran</h3><div class="sum-row"><span>Tagihan (' + esc(g.JumlahAtlet) + ' atlet)</span><b>' + fmtRp(g.Tagihan) + '</b></div><div class="sum-row"><span>Nominal transfer</span><b class="' + (+g.Tagihan === +g.Nominal ? '' : 'err-t') + '">' + fmtRp(g.Nominal) + '</b></div>' + (g.Bukti ? '<div class="doc-grid" style="margin-top:8px" data-who="Pembayaran ' + esc(a.Nama) + '">' + docTile(g.Bukti, 'Bukti pembayaran') + '</div>' : '<span class="pill pill-bad">Tanpa bukti</span>') + '</div></div>' +
    '<h3 style="margin:14px 0 6px">Official (' + offs.length + ')</h3><div class="doc-grid">' + offs.map(o => '<div data-who="Official ' + esc(o.Nama) + '" style="display:contents">' + docTile(o.Foto, 'Pas foto · ' + o.Nama + ' (' + (o.WA || '-') + ')', true) + '</div>').join('') + '</div>' +
    '<h3 style="margin:14px 0 6px">Atlet (' + regs.length + ')</h3>' + regs.map(r => { const p = S.a.Peserta.find(x => x.ID === r.PesertaID) || { Nama: r.PesertaID }; let tm = {}; try { tm = JSON.parse(r.Tim || '{}'); } catch (e) {} const u = umurPada(p.TglLahir, (IX.ev[g.EventID] || {}).TglMulai); return '<div class="card-sk" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + esc(p.Nama) + '</b>' + (REG_ST[r.Status] || '') + '</div><div class="muted" style="font-size:12px">NIK ' + esc(p.NIK) + ' • NIK kenshi ' + esc(p.NIKKenshi) + ' • ' + esc(p.JK === 'P' ? 'Putri' : 'Putra') + ' • ' + esc(p.Tingkat) + ' kelas ' + esc(p.Kelas) + ' • ' + esc(p.Sabuk) + ' • ' + u + ' th • ' + esc(p.SekolahNama) + ' (' + esc(p.Wilayah) + ') • ' + esc(p.DojoNama) + (r.Berat ? ' • ' + esc(r.Berat) + ' kg' : '') + '</div><div style="margin-top:6px">' + r.KategoriIDs.split(',').map(k => '<span class="pill pill-up">' + esc(katOf(k).Kode || '') + ' ' + esc((katOf(k).Nama || '').split(' · ').pop()) + (tm[k] ? ' • Tim ' + esc(tm[k]) : '') + '</span> ').join('') + '</div>' + '<div data-who="' + esc(p.Nama) + '">' + docsHtml(p) + '</div></div>'; }).join('') +
    '<div class="fld"><label for="pgCat">Catatan untuk akun (wajib bila ditolak)</label><textarea id="pgCat" class="in" rows="2">' + esc(g.Catatan) + '</textarea></div>',
    { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Tutup</button><button class="btn-sk btn-red" data-act="pgSet" data-id="' + esc(g.ID) + '" data-v="ditolak">' + ic('x-circle') + ' Tolak semua</button><button class="btn-sk btn-navy" data-act="pgSet" data-id="' + esc(g.ID) + '" data-v="disetujui">' + ic('check2-circle') + ' Setujui semua</button>' });
  docLoad();
};
ACT.pgSet = el => {
  const id = el.dataset.id, st = el.dataset.v, cat = ($('#pgCat') || {}).value || '';
  if (st === 'ditolak' && !cat.trim()) { toast('Isi catatan alasan penolakan.', 'bad'); return; }
  const g = S.a.Pengajuan.find(x => x.ID === id), prev = g.Status, prevR = {}; closeModal();
  g.Status = st; if (cat) g.Catatan = cat; S.a.Pendaftaran.forEach(r => { if (r.PengajuanID === id) { prevR[r.ID] = r.Status; r.Status = st; } }); afterLocal();
  persist('peng.status', { id, status: st, catatan: cat }, { rollback: () => { g.Status = prev; S.a.Pendaftaran.forEach(r => { if (prevR[r.ID]) r.Status = prevR[r.ID]; }); afterLocal(); }, ok: r => { toast(r.message, 'ok'); reloadAdmin(); } });
};



/* ══ ID CARD — renderer canvas, Code128, PDF tanpa pustaka luar ══ */
const ID_KAT = { ATLET: ['#C8102E', '#fff'], OFFICIAL: ['#1D4ED8', '#fff'], PANITIA: ['#FEBD01', '#111'], WASIT: ['#111111', '#fff'], JURI: ['#6D28D9', '#fff'], MEDIS: ['#15803D', '#fff'], MEDIA: ['#EA580C', '#fff'], KEAMANAN: ['#475569', '#fff'], TAMU: ['#0E7490', '#fff'] };
const ID_MANUAL = ['PANITIA', 'OFFICIAL', 'WASIT', 'JURI', 'MEDIS', 'MEDIA', 'KEAMANAN', 'TAMU'];
const C128 = '212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232,2331112'.split(',');
function c128(t) {
  const v = [104]; String(t).split('').forEach(ch => { const c = ch.charCodeAt(0) - 32; if (c >= 0 && c < 95) v.push(c); });
  let s = 104; for (let i = 1; i < v.length; i++) s += i * v[i];
  return v.concat([s % 103, 106]).map(x => C128[x]).join('');
}
const CW = 638, CH = 1011;            // 54 × 85,6 mm pada 300 dpi
const S_IMG = {};                      // cache Image foto/logo per fileId
function rr(x, c, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function wrapC(c, t, maxW, maxL) {
  const w = String(t || '').split(/\s+/).filter(Boolean), out = []; let l = '';
  w.forEach(x => { const y = l ? l + ' ' + x : x; if (c.measureText(y).width <= maxW || !l) l = y; else { out.push(l); l = x; } });
  if (l) out.push(l);
  if (out.length > maxL) { out.length = maxL; let z = out[maxL - 1]; while (z.length > 1 && c.measureText(z + '…').width > maxW) z = z.slice(0, -1); out[maxL - 1] = z + '…'; }
  return out;
}
function fitLine(c, t, font, size, min, maxW) { let s = size; c.font = font.replace('#', s); while (s > min && c.measureText(t).width > maxW) { s -= 2; c.font = font.replace('#', s); } return s; }
function ellip(c, t, maxW) { t = String(t || ''); if (c.measureText(t).width <= maxW) return t; while (t.length > 1 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t + '…'; }
function drawCard(card, ev, logoId) {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const c = cv.getContext('2d');
  const [col, fg] = ID_KAT[card.Kategori] || ID_KAT.TAMU, B = '"Barlow Condensed", "Arial Narrow", sans-serif', I = 'Inter, Arial, sans-serif';
  c.fillStyle = '#fff'; c.fillRect(0, 0, CW, CH);
  const g = c.createLinearGradient(0, 0, CW, 240); g.addColorStop(0, '#123A2D'); g.addColorStop(1, '#2F6E58'); c.fillStyle = g; c.fillRect(0, 0, CW, 240);
  c.save(); c.beginPath(); c.rect(0, 0, CW, 240); c.clip(); c.fillStyle = 'rgba(255,255,255,.045)';
  for (let x = -260; x < CW; x += 90) { c.beginPath(); c.moveTo(x, 240); c.lineTo(x + 45, 240); c.lineTo(x + 165, 0); c.lineTo(x + 120, 0); c.fill(); }
  c.restore(); c.fillStyle = '#FEBD01'; c.fillRect(0, 240, CW, 9); c.fillStyle = col; c.fillRect(0, 249, CW, 5);
  // logo (v5.2: bisa beberapa logo sesuai pengaturan Logo & Identitas)
  const lgs = (logoIds('idcard', ev.ID) || []).filter(i => S_IMG[i]), multi = lgs.length > 1;
  if (multi) { c.fillStyle = '#fff'; const lw = drawLogos(c, lgs, 0, 0, 54, 440, 'left', true); rr(22, c, 16, lw + 24, 72, 16); c.fill(); drawLogos(c, lgs, 34, 25, 54, 440, 'left'); }
  c.save(); c.beginPath(); c.arc(86, 104, 56, 0, Math.PI * 2); c.fillStyle = '#fff'; if (!multi) c.fill(); c.clip();
  const lg = multi ? null : lgs.length ? S_IMG[lgs[0]] : (logoId && S_IMG[logoId]) || S_IMG.__logo;
  if (lg) { const s = Math.max(112 / lg.width, 112 / lg.height); c.drawImage(lg, 86 - lg.width * s / 2, 104 - lg.height * s / 2, lg.width * s, lg.height * s); }
  else if (!multi) { c.lineWidth = 8; c.strokeStyle = '#C8102E'; c.beginPath(); c.arc(86, 104, 44, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#C8102E'; c.font = '700 40px ' + B; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POI', 86, 106); }
  c.restore();
  // judul event
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
  const qrTxt = card.No ? qrUrl(card.No, card.Kode) : '', adaQr = !!(qrTxt && window.qrcode), TX = multi ? 28 : 158, TW = multi ? (adaQr ? 450 : 580) : adaQr ? 326 : 452;
  if (adaQr) { c.fillStyle = '#fff'; rr(494, c, multi ? 98 : 52, 128, 128, 14); c.fill(); drawQR(c, qrTxt, 500, multi ? 104 : 58, 116); }
  c.fillStyle = '#fff';
  let fs = 36, lines; do { fs -= 2; c.font = '700 ' + fs + 'px ' + B; lines = wrapC(c, String(ev.Nama || set('nama_situs') || '').toUpperCase(), TW, 3); } while (fs > 22 && lines.length === 3 && /…$/.test(lines[2]));
  const sub = [frange(ev.TglMulai, ev.TglSelesai), ev.Lokasi].filter(Boolean).join(' • ');
  const lh = fs + 6, top = (multi ? 166 : 120) - (lines.length * lh + (sub ? 30 : 0)) / 2 + lh - 4;
  lines.forEach((l, i) => c.fillText(l, TX, top + i * lh));
  if (sub) { c.font = '600 19px ' + I; c.fillStyle = '#D6EADF'; c.fillText(ellip(c, sub, TW), TX, top + lines.length * lh + 6); }
  // foto
  const px = 169, py = 286, pw = 300, ph = 380;
  c.save(); rr(px, c, py, pw, ph, 22); c.fillStyle = '#F1EEE8'; c.fill(); c.clip();
  const im = card.Foto && S_IMG[card.Foto];
  if (im) drawFotoKartu(c, im, px, py, pw, ph, card);
  else { c.fillStyle = '#1F4A3A'; c.font = '700 130px ' + B; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(card.Nama || '?').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(), px + pw / 2, py + ph / 2 + 6); }
  c.restore(); c.lineWidth = 8; c.strokeStyle = col; rr(px, c, py, pw, ph, 22); c.stroke();
  // nama, jabatan, instansi
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#1A1A1A';
  const nm = String(card.Nama || '').toUpperCase(); let y = 734;
  fitLine(c, nm, '700 #px ' + B, 60, 40, 590);
  if (c.measureText(nm).width > 590) { c.font = '700 44px ' + B; wrapC(c, nm, 590, 2).forEach((l, i) => c.fillText(l, CW / 2, y - 18 + i * 44)); y += 30; } else c.fillText(nm, CW / 2, y);
  c.font = '600 23px ' + I; c.fillStyle = col === '#FEBD01' ? '#7A5900' : col;
  wrapC(c, card.Jabatan, 590, 2).forEach((l, i) => { c.fillText(l, CW / 2, y + 40 + i * 28); if (i) y += 28; });
  c.font = '600 22px ' + I; c.fillStyle = '#1F4A3A'; c.fillText(ellip(c, card.Instansi, 590), CW / 2, y + 74);
  if (card.Sub) { c.font = '400 19px ' + I; c.fillStyle = '#5B6470'; c.fillText(ellip(c, card.Sub, 590), CW / 2, y + 100); }
  // barcode + nomor
  const bars = c128(card.No || ''), mods = bars.split('').reduce((a, b) => a + +b, 0), m = Math.max(2, Math.min(3, Math.floor(400 / mods))), bw = mods * m;
  let bx = Math.round((CW - bw) / 2); c.fillStyle = '#111';
  bars.split('').forEach((d, i) => { const w = +d * m; if (i % 2 === 0) c.fillRect(bx, 848, w, 40); bx += w; });
  c.font = '600 18px ' + I; c.fillStyle = '#1A1A1A'; c.fillText(card.No || '', CW / 2, 912);
  // pita kategori
  c.fillStyle = col; c.fillRect(0, 926, CW, CH - 926);
  c.fillStyle = fg; c.font = '700 ' + fitLine(c, card.Kategori, '700 #px ' + B, 66, 40, 560) + 'px ' + B; c.textBaseline = 'middle'; c.fillText(card.Kategori, CW / 2, 970);
  if (card.Status === 'batal') { c.save(); c.translate(CW / 2, 520); c.rotate(-0.5); c.font = '700 120px ' + B; c.fillStyle = 'rgba(200,16,46,.55)'; c.fillText('BATAL', 0, 0); c.restore(); }
  c.strokeStyle = '#E4E0D8'; c.lineWidth = 2; c.strokeRect(1, 1, CW - 2, CH - 2);
  return cv;
}
async function idFonts() { try { await Promise.all(['700 40px "Barlow Condensed"', '600 20px Inter', '400 20px Inter'].map(f => document.fonts.load(f))); } catch (e) {} }
async function idLoadImgs(ids, fetcher, onProg) {
  const need = Array.from(new Set(ids.filter(i => i && !S_IMG[i]))), N = 12;
  for (let i = 0; i < need.length; i += N) {
    if (S.idAbort) return;
    let r = {}; try { r = await fetcher(need.slice(i, i + N)) || {}; } catch (e) { r = {}; }
    await Promise.all(Object.keys(r).map(id => new Promise(ok => { const im = new Image(); im.onload = () => { S_IMG[id] = im; ok(); }; im.onerror = () => ok(); im.src = r[id]; })));
    if (onProg) onProg(Math.min(need.length, i + N), need.length);
  }
}
function idLogo() { const l = set('logo_url') || ''; return /^[\w-]{10,80}$/.test(l) ? l : ''; }
/* PDF minimal: halaman berisi gambar JPEG (DCTDecode) + garis potong */
function makePdf(pages) {
  const te = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = x => { const b = typeof x === 'string' ? te.encode(x) : x; parts.push(b); len += b.length; };
  const imgs = [], refs = new Map(); pages.forEach(p => p.items.forEach(it => { if (!refs.has(it.img)) { refs.set(it.img, imgs.length); imgs.push(it.img); } }));
  const first = 3, pageObj = i => first + imgs.length + i * 2;
  put(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34, 0x0A, 0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
  const obj = (id, body) => { offs[id] = len; put(id + ' 0 obj\n'); body(); put('\nendobj\n'); };
  obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => put('<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map((p, i) => pageObj(i) + ' 0 R').join(' ') + '] >>'));
  imgs.forEach((im, i) => obj(first + i, () => { put('<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n'); put(im.bytes); put('\nendstream'); }));
  const f = v => (Math.round(v * 100) / 100).toString();
  pages.forEach((p, i) => {
    let cs = 'q 0.6 G 0.5 w\n'; (p.marks || []).forEach(l => { cs += f(l[0]) + ' ' + f(p.H - l[1]) + ' m ' + f(l[2]) + ' ' + f(p.H - l[3]) + ' l S\n'; }); cs += 'Q\n';
    p.items.forEach(it => { cs += 'q ' + f(it.w) + ' 0 0 ' + f(it.h) + ' ' + f(it.x) + ' ' + f(p.H - it.y - it.h) + ' cm /Im' + refs.get(it.img) + ' Do Q\n'; });
    const csb = te.encode(cs);
    obj(pageObj(i), () => put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(p.W) + ' ' + f(p.H) + '] /Resources << /XObject << ' + Array.from(new Set(p.items.map(it => refs.get(it.img)))).map(k => '/Im' + k + ' ' + (first + k) + ' 0 R').join(' ') + ' >> >> /Contents ' + (pageObj(i) + 1) + ' 0 R >>'));
    obj(pageObj(i) + 1, () => { put('<< /Length ' + csb.length + ' >>\nstream\n'); put(csb); put('\nendstream'); });
  });
  const n = pageObj(pages.length - 1) + 2, xref = len;
  put('xref\n0 ' + n + '\n0000000000 65535 f \n'); for (let i = 1; i < n; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  put('trailer\n<< /Size ' + n + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return new Blob(parts, { type: 'application/pdf' });
}
const MM = 72 / 25.4;
function layoutPdf(jpgs, mode) {
  const cw = 54 * MM, ch = 85.6 * MM;
  if (mode === 'kartu') return jpgs.map(j => ({ W: cw, H: ch, items: [{ img: j, x: 0, y: 0, w: cw, h: ch }] }));
  const W = 210 * MM, H = 297 * MM, mx = (W - 3 * cw) / 2, my = (H - 3 * ch) / 2, pages = [];
  for (let i = 0; i < jpgs.length; i += 9) {
    const items = jpgs.slice(i, i + 9).map((j, k) => ({ img: j, x: mx + (k % 3) * cw, y: my + Math.floor(k / 3) * ch, w: cw, h: ch })), marks = [];
    for (let k = 0; k <= 3; k++) { const x = mx + k * cw, y = my + k * ch; marks.push([x, my - 22, x, my - 6], [x, H - my + 6, x, H - my + 22], [mx - 22, y, mx - 6, y], [W - mx + 6, y, W - mx + 22, y]); }
    pages.push({ W, H, items, marks });
  }
  return pages;
}
async function idGenerate(cards, mode, fetcher, fileName) {
  if (!cards.length) { toast('Tidak ada kartu untuk dibuat.', 'bad'); return; }
  S.idAbort = false;
  modal('Membuat ID card', '<p id="idTxt">Menyiapkan…</p><div class="bar" style="height:10px"><i id="idBar" style="width:2%"></i></div><p class="muted" style="font-size:12px;margin-top:10px">Jangan tutup halaman. ' + cards.length + ' kartu • ' + (mode === 'kartu' ? 'ukuran kartu (printer PVC)' : 'A4, 9 kartu per halaman') + '</p>', { noFocus: true, onClose: () => { S.idAbort = true; } });
  const prog = (p, t) => { const b = $('#idBar'), x = $('#idTxt'); if (b) b.style.width = Math.max(2, Math.round(p * 100)) + '%'; if (x) x.textContent = t; };
  try {
    await idFonts(); await Promise.all([needLib('qr').catch(() => {}), logoImg()]);
    const ids = cards.map(c => c.Foto).concat(idLogo() ? [idLogo()] : []);
    await idLoadImgs(ids, fetcher, (a, b) => prog(0.4 * a / b, 'Mengambil foto ' + a + ' / ' + b));
    prog(0.4, 'Menyiapkan logo & posisi foto…'); await idSiapkan(cards);
    const jpgs = [];
    for (let i = 0; i < cards.length; i++) {
      if (S.idAbort) return;
      const cv = drawCard(cards[i], evOfCard(cards[i].EventID), idLogo());
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.9));
      jpgs.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: CW, h: CH });
      prog(0.4 + 0.58 * (i + 1) / cards.length, 'Menggambar kartu ' + (i + 1) + ' / ' + cards.length);
      if (i % 6 === 5) await new Promise(r => setTimeout(r, 0));
    }
    const pdf = makePdf(layoutPdf(jpgs, mode));
    S.mClose = null; closeModal(); saveBlob(pdf, fileName); toast(cards.length + ' ID card diunduh (' + (pdf.size / 1048576).toFixed(1) + ' MB).', 'ok');
  } catch (e) { S.mClose = null; closeModal(); toast('Gagal membuat ID card: ' + e.message, 'bad'); }
}
const evOfCard = id => (S.a && S.a.Event.find(e => e.ID === id)) || IX.ev[id] || {};

/* — Panel admin: ID Card — */
const idFetchAdm = ids => api('idcard.photos', { ids }).then(r => r.success ? r.data : {});
function idRows() {
  const f = S.ui.idc, q = (f.q || '').toLowerCase(), ord = Object.keys(ID_KAT);
  return (S.a.IDCard || []).filter(c => c.EventID === f.ev && (f.batal ? c.Status === 'batal' : c.Status !== 'batal') && (!f.kat || c.Kategori === f.kat) && (!f.inst || c.Instansi === f.inst) && (!q || (c.Nama + ' ' + c.No + ' ' + c.Instansi + ' ' + c.Jabatan).toLowerCase().includes(q)))
    .sort((a, b) => (ord.indexOf(a.Kategori) - ord.indexOf(b.Kategori)) || String(a.No).localeCompare(String(b.No)));
}
ROUTES['a-idcard'] = {
  admin: true, roles: ALLR, title: 'ID Card',
  render(el) {
    const f = S.ui.idc = S.ui.idc || { ev: '', kat: '', inst: '', q: '', page: 1, mode: 'a4', batal: false };
    if (!f.ev) f.ev = (activeEvent() || S.a.Event[0] || {}).ID || ''; S.idSel = S.idSel || {};
    const all = (S.a.IDCard || []).filter(c => c.EventID === f.ev && c.Status === 'aktif'), cnt = {}; all.forEach(c => cnt[c.Kategori] = (cnt[c.Kategori] || 0) + 1);
    const inst = Array.from(new Set(all.map(c => c.Instansi).filter(Boolean))).sort(), tanpaFoto = all.filter(c => !c.Foto).length;
    el.innerHTML = '<div class="adm-h"><div><h1>ID card peserta & panitia</h1><div class="muted">Kartu atlet & official dibuat otomatis saat pendaftaran disetujui. Panitia, wasit, juri, medis, media, atau official tambahan ditambahkan manual.</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="idSync">' + ic('arrow-repeat') + ' Sinkronkan pendaftar</button><button class="btn-sk btn-red" data-act="idNew">' + ic('plus-lg') + ' Tambah manual</button></div></div>' +
      '<div class="kpis" style="margin-bottom:14px"><div class="kpi"><small>Total kartu aktif</small><b>' + all.length + '</b></div><div class="kpi" style="border-left:3px solid #C8102E"><small>Atlet</small><b>' + (cnt.ATLET || 0) + '</b></div><div class="kpi" style="border-left:3px solid #1D4ED8"><small>Official</small><b>' + (cnt.OFFICIAL || 0) + '</b></div><div class="kpi" style="border-left:3px solid #D4A017"><small>Panitia & lainnya</small><b>' + (all.length - (cnt.ATLET || 0) - (cnt.OFFICIAL || 0)) + '</b>' + (tanpaFoto ? '<span class="muted" style="font-size:12px">' + tanpaFoto + ' kartu tanpa foto</span>' : '') + '</div></div>' +
      '<div class="filters"><select class="in" data-ch="idf" data-k="ev" aria-label="Event">' + selOpts(evOpts(), f.ev, '') + '</select><select class="in" data-ch="idf" data-k="kat" aria-label="Kategori">' + selOpts(Object.keys(ID_KAT).map(k => [k, k[0] + k.slice(1).toLowerCase() + (cnt[k] ? ' (' + cnt[k] + ')' : '')]), f.kat, 'Semua kategori') + '</select><select class="in" data-ch="idf" data-k="inst" aria-label="Kontingen / instansi">' + selOpts(inst.map(x => [x, x]), f.inst, 'Semua kontingen / instansi') + '</select><input class="in" type="search" placeholder="Cari nama / nomor kartu…" data-in="idq" value="' + esc(f.q) + '" aria-label="Cari"></div>' +
      '<div class="card-sk" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><span id="idSelInfo" class="muted"></span><span class="sp"></span><label class="chk" style="font-size:13px"><input type="checkbox" data-ch="idBatal"' + (f.batal ? ' checked' : '') + '><span>Tampilkan kartu batal</span></label><select class="in" style="max-width:260px" data-ch="idMode" aria-label="Format cetak"><option value="a4"' + (f.mode === 'a4' ? ' selected' : '') + '>A4 — 9 kartu / halaman</option><option value="kartu"' + (f.mode === 'kartu' ? ' selected' : '') + '>Ukuran kartu 54×86 mm (printer PVC)</option></select><button class="btn-sk btn-navy" data-act="idPdf">' + ic('file-earmark-pdf') + ' Unduh PDF</button></div><div id="idBody"></div>';
    idBody();
  }
};
function idBody() {
  const b = $('#idBody'); if (!b) return; const f = S.ui.idc, l = idRows(), pages = Math.max(1, Math.ceil(l.length / 40)); if (f.page > pages) f.page = 1;
  const nSel = l.filter(c => S.idSel[c.ID]).length; $('#idSelInfo').innerHTML = nSel ? '<b>' + nSel + ' kartu dipilih</b> — PDF berisi kartu terpilih' : '<b>' + l.length + ' kartu</b> sesuai filter — PDF berisi semua kartu ini';
  b.innerHTML = !l.length ? empty('person-badge', 'Belum ada kartu. Kartu atlet & official muncul setelah pengajuan disetujui, atau klik "Tambah manual".') : '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th><input type="checkbox" data-ch="idAll" aria-label="Pilih semua" style="width:18px;height:18px"></th><th>No. kartu</th><th>Nama</th><th>Kategori</th><th>Jabatan / nomor</th><th>Instansi</th><th>Foto</th><th></th></tr></thead><tbody>' +
    l.slice((f.page - 1) * 40, f.page * 40).map(c => { const [col, fg] = ID_KAT[c.Kategori] || ID_KAT.TAMU; return '<tr><td data-l=""><input type="checkbox" data-ch="idSel" data-id="' + esc(c.ID) + '"' + (S.idSel[c.ID] ? ' checked' : '') + ' aria-label="Pilih ' + esc(c.Nama) + '" style="width:18px;height:18px"></td><td data-l="No. kartu" style="white-space:nowrap"><b class="tab-num">' + esc(c.No || '…') + '</b>' + (c.Status === 'batal' ? ' <span class="pill pill-bad">batal</span>' : '') + '</td><td data-l="Nama"><b>' + esc(c.Nama) + '</b>' + (c.RefTipe === 'manual' ? ' <span class="pill pill-gray">manual</span>' : '') + '</td><td data-l="Kategori"><span class="pill" style="background:' + col + ';color:' + fg + '">' + esc(c.Kategori) + '</span></td><td data-l="Jabatan" style="font-size:13px">' + esc(c.Jabatan) + '</td><td data-l="Instansi" style="font-size:13px">' + esc(c.Instansi) + (c.Sub ? '<div class="muted">' + esc(c.Sub) + '</div>' : '') + '</td><td data-l="Foto">' + (c.Foto ? '<span style="color:var(--ok-fg)" aria-label="Ada foto">' + ic('check-circle-fill') + '</span>' : '<span class="muted" aria-label="Tanpa foto">—</span>') + '</td><td data-l="" class="r" style="white-space:nowrap"><button class="btn-sk btn-ghost btn-sm" data-act="idLihat" data-id="' + esc(c.ID) + '">' + ic('eye') + ' Pratinjau</button>' + (c.RefTipe === 'manual' ? '<button class="icon-btn" style="color:var(--navy)" data-act="idEdit" data-id="' + esc(c.ID) + '" aria-label="Ubah">' + ic('pencil-square') + '</button><button class="icon-btn" style="color:var(--red)" data-act="idDel" data-id="' + esc(c.ID) + '" aria-label="Hapus">' + ic('trash3') + '</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' + pager(f.page, pages, 'idPg');
}
INP.idf = el => { S.ui.idc[el.dataset.k] = el.value; S.ui.idc.page = 1; if (el.dataset.k === 'ev') { S.ui.idc.inst = ''; S.idSel = {}; } mount('a-idcard', true); };
INP.idq = debounce(el => { S.ui.idc.q = el.value; S.ui.idc.page = 1; idBody(); }, 150);
INP.idMode = el => { S.ui.idc.mode = el.value; };
INP.idBatal = el => { S.ui.idc.batal = el.checked; S.idSel = {}; idBody(); };
INP.idSel = el => { S.idSel[el.dataset.id] = el.checked; idBody(); };
INP.idAll = el => { idRows().forEach(c => S.idSel[c.ID] = el.checked); idBody(); };
ACT.idPg = el => { S.ui.idc.page = +el.dataset.p; idBody(); };
ACT.idSync = el => { const d = busy(el, 'Menyinkronkan…'); persist('idcard.sync', { eventId: S.ui.idc.ev }, { ok: r => { d(); S.a.IDCard = r.data.rows; afterLocal(); toast(r.message, 'ok'); }, rollback: d }); };
ACT.idPdf = () => { const l = idRows(), sel = l.filter(c => S.idSel[c.ID]), cards = sel.length ? sel : l, ev = evOfCard(S.ui.idc.ev); idGenerate(cards, S.ui.idc.mode, idFetchAdm, 'IDCard_' + (ev.Kode || 'event') + (S.ui.idc.kat ? '_' + S.ui.idc.kat : '') + '_' + cards.length + '.pdf'); };
ACT.idLihat = async el => {
  const c = S.a.IDCard.find(x => x.ID === el.dataset.id); if (!c) return;
  modal('Pratinjau ' + (c.No || ''), '<div id="idPrev" style="text-align:center"><div class="skel" style="height:420px;max-width:270px;margin:auto"></div></div>', { noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Tutup</button>' + (c.Foto ? '<button class="btn-sk btn-ghost" data-act="idPos" data-id="' + esc(c.ID) + '">' + ic('crop') + ' Atur posisi foto</button>' : '') + '<button class="btn-sk btn-ghost" data-act="idPng" data-id="' + esc(c.ID) + '">' + ic('image') + ' Unduh PNG</button><button class="btn-sk btn-navy" data-act="idPdf1" data-id="' + esc(c.ID) + '">' + ic('file-earmark-pdf') + ' Unduh PDF</button>' });
  await idFonts(); await idLoadImgs([c.Foto, idLogo()].filter(Boolean), idFetchAdm); await idSiapkan([c]);
  const box = $('#idPrev'); if (!box) return; const cv = drawCard(c, evOfCard(c.EventID), idLogo()); cv.style.cssText = 'width:100%;max-width:340px;height:auto;border-radius:12px;box-shadow:var(--shadow2)'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'ID card ' + c.Nama); box.innerHTML = ''; box.appendChild(cv);
};
ACT.idPng = async el => { const c = S.a.IDCard.find(x => x.ID === el.dataset.id); await idLoadImgs([c.Foto, idLogo()].filter(Boolean), idFetchAdm); await idSiapkan([c]); const cv = drawCard(c, evOfCard(c.EventID), idLogo()); cv.toBlob(b => saveBlob(b, (c.No || 'kartu') + '.png'), 'image/png'); };
ACT.idPdf1 = el => { const c = S.a.IDCard.find(x => x.ID === el.dataset.id); S.mClose = null; closeModal(); idGenerate([c], S.ui.idc.mode, idFetchAdm, (c.No || 'kartu') + '.pdf'); };
function idForm(c) {
  c = c ? Object.assign({}, c) : { EventID: S.ui.idc.ev, Kategori: 'PANITIA' }; S.idF = c;
  modal(c.ID ? 'Ubah kartu ' + c.No : 'Tambah kartu manual', '<div class="grid g2"><div class="fld"><label for="ff_Kategori">Kategori <span class="req">*</span></label><select id="ff_Kategori" class="in">' + selOpts(ID_MANUAL.map(k => [k, k[0] + k.slice(1).toLowerCase()]), c.Kategori, '') + '</select><span class="help">Ganti kategori = nomor kartu baru.</span></div>' + fieldHtml({ k: 'Nama', l: 'Nama lengkap', req: 1 }, c.Nama || '') + fieldHtml({ k: 'Jabatan', l: 'Jabatan / tugas' }, c.Jabatan || '') + fieldHtml({ k: 'Instansi', l: 'Instansi / kontingen' }, c.Instansi || '') + fieldHtml({ k: 'Sub', l: 'Keterangan (mis. Tatami 2, Hari 1–2)' }, c.Sub || '') + fieldHtml({ k: 'Foto', l: 'Pas foto', t: 'file', folder: 'foto' }, c.Foto || '') + '</div><p class="muted" style="font-size:12px">Contoh: panitia tambahan, wasit/juri, tim medis, media, keamanan, tamu, atau official sekolah yang menyusul di lokasi.</p>',
    { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="idSave">' + ic('check-lg') + ' Simpan kartu</button>' });
}
ACT.idNew = () => { if (!S.ui.idc.ev) { toast('Pilih event dulu.', 'bad'); return; } idForm(null); };
ACT.idEdit = el => idForm(S.a.IDCard.find(x => x.ID === el.dataset.id));
ACT.idSave = () => {
  const c = S.idF; ['Kategori', 'Nama', 'Jabatan', 'Instansi', 'Sub', 'Foto'].forEach(k => c[k] = ($('#ff_' + k).value || '').trim());
  if (!c.Nama) { toast('Nama wajib diisi.', 'bad'); return; }
  const rec = Object.assign({ ID: c.ID || uid('IDC'), RefTipe: 'manual', Status: 'aktif', No: c.No || '' }, c);
  closeModal(); const rb = localUpsert('IDCard', rec);
  persist('idcard.save', rec, { rollback: rb, ok: r => { const i = S.a.IDCard.findIndex(x => x.ID === rec.ID); if (i >= 0) S.a.IDCard[i] = r.data.rec; else S.a.IDCard.push(r.data.rec); afterLocal(); toast(r.message, 'ok'); } });
};
ACT.idDel = el => { const c = S.a.IDCard.find(x => x.ID === el.dataset.id); confirmBox('Hapus kartu ' + c.No + ' (' + c.Nama + ')?', () => { S.a.IDCard = S.a.IDCard.filter(x => x.ID !== c.ID); afterLocal(); persist('idcard.delete', { id: c.ID }, { rollback: () => { S.a.IDCard.push(c); afterLocal(); }, ok: r => toast(r.message, 'ok') }); }, 'Hapus'); };


/* ══ PANEL ADMIN: Akun Peserta — ubah, reset kata sandi, hapus ══ */
const TIPE_PILL = { sekolah: 'Sekolah', dojo: 'Dojo', mandiri: 'Mandiri' };
/* v5.3.3 — hitungan per akun dari server (lengkap walau panel admin dibatasi per event): atlet, official, pengajuan, pendaftaran, berkas. */
S.akRekap = null;
const akRk = id => (S.akRekap && S.akRekap.rekap && S.akRekap.rekap[id]) || null;
const akSudah = id => { const r = akRk(id); return !!r && (r.pengajuan > 0 || r.pendaftaran > 0); };
function akRows() {
  const f = S.ui.akl, q = (f.q || '').toLowerCase(), dk = S.akRekap && f.daftar;
  return (S.a.Akun || []).filter(a => (!f.tipe || a.Tipe === f.tipe) && (!f.st || a.Status === f.st) && (!dk || (dk === 'sudah') === akSudah(a.ID)) && (!q || (a.Nama + ' ' + a.Email + ' ' + a.Telp + ' ' + a.Wilayah).toLowerCase().includes(q))).sort((a, b) => a.Nama.localeCompare(b.Nama));
}
function akKpi() {
  const all = S.a.Akun || [], n = t => all.filter(a => a.Tipe === t).length, rk = S.akRekap, sudah = rk ? all.filter(a => akSudah(a.ID)).length : '…';
  return '<div class="kpi"><small>Total akun</small><b>' + all.length + '</b></div><div class="kpi"><small>Sudah mendaftar</small><b>' + sudah + '</b></div><div class="kpi"><small>Sekolah / Dojo / Mandiri</small><b>' + n('sekolah') + ' / ' + n('dojo') + ' / ' + n('mandiri') + '</b></div><div class="kpi"><small>Nonaktif</small><b>' + all.filter(a => a.Status === 'nonaktif').length + '</b></div>';
}
async function akRekapMuat() {
  try { const r = await api('akun.rekap', {}); if (r && r.success) S.akRekap = r.data; } catch (e) { /* daftar tetap tampil dengan hitungan lokal */ }
  const k = $('#aklKpi'); if (k) k.innerHTML = akKpi(); aklBody();
}
ROUTES['a-akun'] = {
  admin: true, roles: ['super'], title: 'Akun Peserta',
  render(el) {
    const f = S.ui.akl = S.ui.akl || { q: '', tipe: '', st: '', daftar: '', page: 1 };
    el.innerHTML = '<div class="adm-h"><div><h1>Akun peserta</h1><div class="muted">Lihat atlet &amp; berkas tiap akun yang sudah mendaftar, ubah data akun, reset kata sandi, nonaktifkan atau hapus akun.</div></div></div>' +
      '<div class="kpis" style="margin-bottom:14px" id="aklKpi">' + akKpi() + '</div>' +
      '<div class="filters f5"><input class="in" type="search" placeholder="Cari nama, email, WhatsApp…" data-in="aklq" value="' + esc(f.q) + '" aria-label="Cari akun" style="grid-column:span 2"><select class="in" data-ch="aklf" data-k="tipe" aria-label="Jenis akun">' + selOpts(Object.keys(TIPE_PILL).map(k => [k, TIPE_PILL[k]]), f.tipe, 'Semua jenis') + '</select><select class="in" data-ch="aklf" data-k="daftar" aria-label="Status pendaftaran">' + selOpts([['sudah', 'Sudah mendaftar'], ['belum', 'Belum mendaftar']], f.daftar, 'Semua pendaftaran') + '</select><select class="in" data-ch="aklf" data-k="st" aria-label="Status akun">' + selOpts([['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']], f.st, 'Semua status') + '</select></div><div id="aklBody"></div>';
    aklBody(); akRekapMuat();
  }
};
function aklBody() {
  const b = $('#aklBody'); if (!b) return; const f = S.ui.akl, l = akRows(), pages = Math.max(1, Math.ceil(l.length / 30)); if (f.page > pages) f.page = 1;
  b.innerHTML = !l.length ? empty('people', 'Tidak ada akun.') : '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Akun</th><th>Jenis</th><th>Wilayah</th><th class="r">Atlet</th><th class="r">Berkas</th><th>Pendaftaran</th><th>Status</th><th></th></tr></thead><tbody>' +
    l.slice((f.page - 1) * 30, f.page * 30).map(a => {
      const rk = akRk(a.ID), pg = (S.a.Pengajuan || []).filter(g => g.AkunID === a.ID), c = s => rk ? rk[s] : pg.filter(g => g.Status === s).length, nAtl = rk ? rk.atlet : S.a.Peserta.filter(p => p.AkunID === a.ID).length, daftar = rk ? akSudah(a.ID) : pg.length > 0;
      return '<tr><td data-l="Akun"><b>' + esc(a.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(a.Email) + ' • ' + esc(a.Telp) + '</div></td><td data-l="Jenis"><span class="pill pill-gold">' + esc(TIPE_PILL[a.Tipe] || a.Tipe) + (a.Tingkat ? ' ' + esc(a.Tingkat) : '') + '</span></td><td data-l="Wilayah">' + esc(a.Wilayah) + '</td><td data-l="Atlet" class="r tab-num">' + nAtl + '</td><td data-l="Berkas" class="r tab-num">' + (rk ? rk.berkas : '…') + '</td><td data-l="Pendaftaran">' + (daftar ? (c('menunggu') ? '<span class="pill pill-warn">' + c('menunggu') + ' menunggu</span> ' : '') + (c('disetujui') ? '<span class="pill pill-ok">' + c('disetujui') + ' disetujui</span> ' : '') + (c('ditolak') ? '<span class="pill pill-bad">' + c('ditolak') + ' ditolak</span>' : '') + (rk && !rk.pengajuan ? '<span class="pill pill-up">' + rk.pendaftaran + ' pendaftaran</span>' : '') : '<span class="pill pill-gray">Belum mendaftar</span>') + '</td><td data-l="Status">' + (a.Status === 'aktif' ? '<span class="pill pill-ok">Aktif</span>' : '<span class="pill pill-gray">Nonaktif</span>') + '</td><td data-l="" class="r"><div class="row-act"><button class="btn-sk btn-red btn-sm" data-act="aklBerkas" data-id="' + esc(a.ID) + '">' + ic('folder2-open') + ' Atlet &amp; berkas</button><button class="btn-sk btn-ghost btn-sm" data-act="aklKelola" data-id="' + esc(a.ID) + '">' + ic('pencil-square') + ' Kelola</button></div></td></tr>'; }).join('') + '</tbody></table></div></div>' + pager(f.page, pages, 'aklPg');
}
ACT.aklBerkas = el => { closeModal(); navigateTo('a-akunberkas', { id: el.dataset.id }); };
INP.aklq = debounce(el => { S.ui.akl.q = el.value; S.ui.akl.page = 1; aklBody(); }, 150);
INP.aklf = el => { S.ui.akl[el.dataset.k] = el.value; S.ui.akl.page = 1; aklBody(); };
ACT.aklPg = el => { S.ui.akl.page = +el.dataset.p; aklBody(); };
ACT.aklKelola = el => {
  const a = (S.a.Akun || []).find(x => x.ID === el.dataset.id); if (!a) return; S.aklF = a;
  const atl = S.a.Peserta.filter(p => p.AkunID === a.ID), off = (S.a.Official || []).filter(o => o.AkunID === a.ID), pg = (S.a.Pengajuan || []).filter(g => g.AkunID === a.ID);
  modal('Kelola akun', '<div class="grid g2"><div class="fld"><label for="akTp">Jenis akun</label><select id="akTp" class="in" data-ch="akTp">' + selOpts(Object.keys(TIPE_PILL).map(k => [k, TIPE_PILL[k]]), a.Tipe, '') + '</select></div><div class="fld"><label for="akNm">' + (a.Tipe === 'sekolah' ? 'Nama sekolah' : a.Tipe === 'dojo' ? 'Nama dojo' : 'Nama pendaftar') + ' <span class="req">*</span></label><input id="akNm" class="in" value="' + esc(a.Nama) + '"></div>' +
    '<div class="fld"><label for="akEm">Email login <span class="req">*</span></label><input id="akEm" class="in" type="email" value="' + esc(a.Email) + '"><span class="help">Pemilik akun diberi tahu lewat email baru.</span></div><div class="fld"><label for="akTl">No. WhatsApp</label><input id="akTl" class="in" inputmode="tel" value="' + esc(a.Telp) + '"></div>' +
    '<div class="fld"><label for="akWl">Wilayah</label><select id="akWl" class="in">' + selOpts(wilayahList().map(w => [w, w]), a.Wilayah, '-- Pilih --') + '</select></div><div class="fld" id="akTkF"' + (a.Tipe === 'sekolah' ? '' : ' hidden') + '><label for="akTk">Tingkat sekolah <span class="req">*</span></label><select id="akTk" class="in">' + selOpts([['SD', 'SD'], ['SMP', 'SMP'], ['SMA', 'SMA / SMK']], a.Tingkat, '-- Pilih --') + '</select></div>' +
    '<div class="fld"><label for="akSt">Status</label><select id="akSt" class="in">' + selOpts([['aktif', 'Aktif — bisa masuk'], ['nonaktif', 'Nonaktif — tidak bisa masuk']], a.Status, '') + '</select></div></div><div class="fld"><label for="akAl">Alamat</label><textarea id="akAl" class="in" rows="2">' + esc(a.Alamat) + '</textarea></div>' +
    '<div class="box-soft"><div class="eyebrow" style="margin-bottom:6px">Data milik akun ini</div><div style="font-size:13px">' + (akRk(a.ID) ? akRk(a.ID).atlet + ' atlet • ' + akRk(a.ID).official + ' official • ' + akRk(a.ID).pengajuan + ' pengajuan • ' + akRk(a.ID).berkas + ' berkas' : atl.length + ' atlet • ' + off.length + ' official • ' + pg.length + ' pengajuan') + '</div>' + (atl.length ? '<div class="muted" style="font-size:12px;margin-top:4px">' + atl.slice(0, 12).map(p => esc(p.Nama)).join(', ') + (atl.length > 12 ? ', …' : '') + '</div>' : '') + '<p style="margin:8px 0 0"><button class="btn-sk btn-ghost btn-sm" data-act="aklBerkas" data-id="' + esc(a.ID) + '">' + ic('folder2-open') + ' Lihat semua atlet &amp; berkas akun ini</button></p><p class="muted" style="font-size:12px;margin:8px 0 0">Mengganti nama atau wilayah akun sekolah/dojo ikut memperbarui nama sekolah/dojo di data atlet & ID card.</p></div>',
    { lg: true, foot: '<button class="btn-sk btn-out" style="border-color:var(--red);color:var(--red);margin-right:auto" data-act="aklHapus" data-id="' + esc(a.ID) + '">' + ic('trash3') + ' Hapus akun</button><button class="btn-sk btn-ghost" data-act="aklReset" data-id="' + esc(a.ID) + '">' + ic('key') + ' Reset kata sandi</button><button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="aklSimpan">' + ic('check-lg') + ' Simpan</button>' });
};
INP.akTp = el => { const f = $('#akTkF'); if (f) f.hidden = el.value !== 'sekolah'; };
ACT.aklSimpan = async el => {
  const g = id => ($('#' + id) || {}).value || '', rec = { ID: S.aklF.ID, Tipe: g('akTp'), Nama: g('akNm').trim(), Email: g('akEm').trim(), Telp: g('akTl').trim(), Wilayah: g('akWl'), Tingkat: g('akTk'), Status: g('akSt'), Alamat: g('akAl').trim() };
  if (!rec.Nama || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rec.Email)) { toast('Nama dan email valid wajib diisi.', 'bad'); return; }
  if (rec.Tipe === 'sekolah' && !rec.Tingkat) { toast('Pilih tingkat sekolah.', 'bad'); return; }
  const d = busy(el, 'Menyimpan…');
  try { const r = await api('akun.save', rec); if (!r.success) { toast(r.message, 'bad'); return; } closeModal(); toast(r.message, 'ok'); await reloadAdmin(); }
  catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
ACT.aklReset = el => {
  const a = S.a.Akun.find(x => x.ID === el.dataset.id);
  confirmBox('Reset kata sandi akun "' + a.Nama + '"? Kata sandi sementara dikirim ke ' + a.Email + ' dan semua sesi akun ini keluar.', async () => {
    try {
      const r = await api('akun.reset', { id: a.ID }); if (!r.success) { toast(r.message, 'bad'); return; }
      modal('Kata sandi sementara', '<p>Kata sandi baru untuk <b>' + esc(a.Nama) + '</b>:</p><div class="score" id="akPw" style="font-size:30px;letter-spacing:2px;text-align:center;background:var(--inset);border-radius:10px;padding:14px;user-select:all">' + esc(r.data.sandi) + '</div><p class="muted" style="font-size:13px">Sudah dikirim ke <b>' + esc(r.data.email) + '</b>. Bila email tidak sampai, sampaikan lewat WhatsApp (' + esc(a.Telp) + '). Kata sandi ini hanya ditampilkan sekali; minta pemilik akun menggantinya setelah masuk.</p>',
        { noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="aklSalin">' + ic('clipboard') + ' Salin</button><button class="btn-sk btn-navy" data-act="mclose">Selesai</button>' });
    } catch (x) { toast(x.message, 'bad'); }
  }, 'Reset kata sandi', false);
};
ACT.aklSalin = () => { const t = ($('#akPw') || {}).textContent || ''; try { navigator.clipboard.writeText(t).then(() => toast('Disalin.', 'ok'), () => toast('Salin manual: pilih teksnya.', '')); } catch (e) { toast('Salin manual: pilih teksnya.', ''); } };
ACT.aklHapus = async el => {
  const id = el.dataset.id, d = busy(el, 'Memeriksa…'); let r;
  try { r = await api('akun.info', { id }); } catch (x) { toast(x.message, 'bad'); return; } finally { d(); }
  if (!r.success) { toast(r.message, 'bad'); return; }
  const a = r.data.akun, i = r.data.info, st = i.statusPengajuan || {}; S.aklDel = a;
  modal('Hapus akun', '<div class="card-sk edge-red" style="margin-bottom:12px"><b>' + esc(a.Nama) + '</b><div class="muted" style="font-size:13px">' + esc(a.Email) + ' • ' + esc(TIPE_PILL[a.Tipe] || a.Tipe) + '</div></div>' +
    '<p style="margin-top:0">Yang akan dihapus:</p><ul style="margin-top:0;line-height:24px"><li><b>' + (i.atlet - i.atletDisimpan.length) + '</b> atlet beserta datanya</li><li><b>' + i.official + '</b> official</li><li><b>' + i.pengajuan + '</b> pengajuan (' + (st.disetujui || 0) + ' disetujui, ' + (st.menunggu || 0) + ' menunggu) dan <b>' + i.pendaftaran + '</b> pendaftaran nomor lomba</li><li><b>' + i.kartu + '</b> ID card</li><li><b>' + i.berkas + '</b> berkas di Drive dipindah ke Sampah (bisa dipulihkan dari Sampah Drive selama 30 hari)</li></ul>' +
    (i.atletDisimpan.length ? '<div class="box-warm"><b>' + i.atletDisimpan.length + ' atlet tetap disimpan</b> karena sudah punya jadwal/hasil pertandingan: ' + esc(i.atletDisimpan.join(', ')) + '. Riwayat & medalinya tetap ada, tetapi dokumen pribadi & kontaknya dihapus.</div>' : '') +
    ((st.disetujui || 0) ? '<div class="box-warm" style="border-color:var(--bad-fg);background:var(--bad-bg);color:var(--bad-fg)"><b>Perhatian:</b> akun ini punya pendaftaran yang sudah disetujui. Atletnya akan keluar dari daftar peserta & kuota event. Bila hanya ingin memblokir login, pilih <b>Nonaktifkan</b> saja.</div>' : '') +
    '<p class="muted" style="font-size:12px">Cadangan database dibuat otomatis sebelum penghapusan.</p><div class="fld"><label for="akDelK">Ketik nama akun <b>' + esc(a.Nama) + '</b> untuk konfirmasi</label><input id="akDelK" class="in" autocomplete="off"></div>',
    { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-ghost" data-act="aklNonaktif">' + ic('slash-circle') + ' Nonaktifkan saja</button><button class="btn-sk btn-red" data-act="aklHapusGo">' + ic('trash3') + ' Hapus permanen</button>' });
};
ACT.aklNonaktif = async el => { const a = S.aklDel, d = busy(el, 'Menyimpan…'); try { const full = S.a.Akun.find(x => x.ID === a.ID); const r = await api('akun.save', Object.assign({}, full, { Status: 'nonaktif' })); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { closeModal(); await reloadAdmin(); } } finally { d(); } };
ACT.aklHapusGo = async el => {
  const a = S.aklDel, k = $('#akDelK').value.trim();
  if (k.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() !== a.Nama.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()) { toast('Nama konfirmasi tidak sama.', 'bad'); $('#akDelK').classList.add('err'); return; }
  const d = busy(el, 'Menghapus…');
  try { const r = await api('akun.delete', { id: a.ID, konfirmasi: k }); if (!r.success) { toast(r.message, 'bad'); return; } closeModal(); const h = r.data.hasil; toast(r.message + ' ' + h.atletDihapus + ' atlet, ' + h.pengajuan + ' pengajuan, ' + h.berkas + ' berkas ke Sampah' + (h.atletDisimpan ? '; ' + h.atletDisimpan + ' atlet berhasil disimpan' : '') + '.', 'ok'); await reloadAdmin(); }
  catch (x) { toast(x.message, 'bad'); } finally { d(); }
};


/* ══ DASHBOARD SUPER ADMIN: Rekap pendaftaran ══ */
const RK_TABS = [['nomor', 'Nomor lomba', 'list-ol'], ['kelompok', 'Kelompok', 'diagram-3'], ['kelas', 'Kelas', 'mortarboard'], ['dojo', 'Dojo', 'house-door'], ['jk', 'Jenis kelamin', 'gender-ambiguous'], ['nominal', 'Nominal', 'cash-coin']];
const RK_BASIS = [['aktif', 'Disetujui + menunggu'], ['disetujui', 'Disetujui saja'], ['menunggu', 'Menunggu saja'], ['semua', 'Semua (termasuk ditolak)']];
const JK_L = { L: 'Putra', P: 'Putri' };
function rkHitung(evId, basis) {
  const a = S.a, kat = {}; a.Kategori.forEach(k => kat[k.ID] = k);
  const pes = {}; a.Peserta.forEach(p => pes[p.ID] = p);
  const ok = r => r.EventID === evId && (basis === 'semua' || (basis === 'aktif' ? r.Status !== 'ditolak' : r.Status === basis));
  const regs = a.Pendaftaran.filter(ok);
  const nomor = {}, kel = {}, kls = {}, doj = {}, jk = { L: { a: 0, e: 0 }, P: { a: 0, e: 0 } }, mx = {};
  nomorEvent(evId).forEach(k => { nomor[k.ID] = { k, n: 0, L: 0, P: 0, wil: {}, tim: {}, st: { menunggu: 0, disetujui: 0, ditolak: 0 } }; });
  regs.forEach(r => {
    const p = pes[r.PesertaID] || {}, g = p.JK === 'P' ? 'P' : 'L', ks = String(r.KategoriIDs).split(',').filter(Boolean);
    let tm = {}; try { tm = JSON.parse(r.Tim || '{}'); } catch (e) {}
    const grup = (kat[ks[0]] || {}).Grup || 'Lainnya', kl = p.Kelas ? 'Kelas ' + p.Kelas : 'Tanpa kelas';
    const dn = p.DojoNama || (IX.doj[p.DojoID] || {}).Nama || 'Tanpa dojo';
    ks.forEach(kid => {
      const o = nomor[kid] || (nomor[kid] = { k: kat[kid] || { Kode: '?', Nama: kid }, n: 0, L: 0, P: 0, wil: {}, tim: {}, st: { menunggu: 0, disetujui: 0, ditolak: 0 } });
      o.n++; o[g]++; o.st[r.Status] = (o.st[r.Status] || 0) + 1; if (p.Wilayah) o.wil[p.Wilayah] = 1; if (tm[kid]) o.tim[(r.AkunID || '') + '|' + tm[kid]] = 1;
    });
    const K = kel[grup] || (kel[grup] = { a: 0, L: 0, P: 0, e: 0, nom: {} }); K.a++; K[g]++; K.e += ks.length; ks.forEach(x => K.nom[x] = 1);
    const C = kls[kl] || (kls[kl] = { a: 0, L: 0, P: 0, e: 0, t: p.Tingkat || '', o: +p.Kelas || 99 }); C.a++; C[g]++; C.e += ks.length;
    const D = doj[dn] || (doj[dn] = { a: 0, L: 0, P: 0, e: 0, sek: {}, wil: p.Wilayah || '' }); D.a++; D[g]++; D.e += ks.length; if (p.SekolahNama) D.sek[p.SekolahNama] = 1;
    jk[g].a++; jk[g].e += ks.length; (mx[grup] = mx[grup] || { L: 0, P: 0 })[g]++;
  });
  // nominal: dari tagihan & pembayaran (modul keuangan); data lama tanpa tagihan memakai pengajuan
  const akun = {}; (a.Akun || []).forEach(x => akun[x.ID] = x); const Z = () => ({ n: 0, atl: 0, tag: 0, tr: 0 });
  const nom = { disetujui: Z(), menunggu: Z(), belum: Z(), ditolak: Z() }, beda = [], perAkun = [], pgs = {}; (a.Pengajuan || []).forEach(g => pgs[g.ID] = g);
  const tgs = (a.Tagihan || []).filter(t => t.EventID === evId), pbs = a.Pembayaran || [], kunci = t => t.Status === 'Lunas' || t.Status === 'Gratis' ? 'disetujui' : t.Status === 'Menunggu Verifikasi' ? 'menunggu' : t.Status === 'Batal' ? 'ditolak' : 'belum';
  tgs.forEach(t => { const k = kunci(t), s = nom[k], pg = pgs[t.PengajuanID] || {}, paid = pbs.filter(p => p.TagihanID === t.ID && p.Status !== 'Ditolak').reduce((z, p) => z + num(p.Jumlah), 0); s.n++; s.atl += num(pg.JumlahAtlet); s.tag += num(t.Jumlah); s.tr += paid; if (paid && paid !== num(t.Jumlah)) beda.push({ ID: t.ID, Nominal: paid, Tagihan: t.Jumlah }); perAkun.push({ g: { ID: t.ID, PG: t.PengajuanID, Status: k, JumlahAtlet: pg.JumlahAtlet || '-', Tagihan: t.Jumlah, Nominal: paid, Waktu: t.TanggalTerbit }, ak: akun[t.SubjekID] || { Nama: t.SubjekID } }); });
  if (!tgs.length) (a.Pengajuan || []).filter(g => g.EventID === evId).forEach(g => { const k = g.Status === 'disetujui' ? 'disetujui' : g.Status === 'ditolak' ? 'ditolak' : 'menunggu', s = nom[k]; s.n++; s.atl += num(g.JumlahAtlet); s.tag += num(g.Tagihan); s.tr += num(g.Nominal); perAkun.push({ g: { ID: g.ID, PG: g.ID, Status: k, JumlahAtlet: g.JumlahAtlet, Tagihan: g.Tagihan, Nominal: g.Nominal, Waktu: g.Waktu }, ak: akun[g.AkunID] || { Nama: g.AkunID } }); });
  return { regs, nomor, kel, kls, doj, jk, mx, nom, beda, perAkun, atlet: regs.length };
}
const rkBar = (v, max, col) => '<div class="rk-bar" aria-hidden="true"><i style="width:' + (max ? Math.max(2, Math.round(v / max * 100)) : 0) + '%;' + (col ? 'background:' + col : '') + '"></i></div>';
const rkJU = o => o.n >= 5 && Object.keys(o.wil).length >= 3 ? '<span class="pill pill-ok">Dihitung</span>' : o.n === 0 ? '<span class="pill pill-gray">Kosong</span>' : '<span class="pill pill-warn" title="Juara umum butuh ≥5 peserta & ≥3 wilayah">' + (o.n < 5 ? '&lt;5 peserta' : '&lt;3 wilayah') + '</span>';
function rekapRender() {
  const box = $('#rekapBox'); if (!box) return;
  const f = S.ui.rk = S.ui.rk || { ev: '', basis: 'aktif', tab: 'nomor', q: '', isi: false };
  if (!f.ev || !S.a.Event.some(e => e.ID === f.ev)) f.ev = (activeEvent() || S.a.Event[0] || {}).ID || '';
  const ev = S.a.Event.find(e => e.ID === f.ev) || {}, R = rkHitung(f.ev, f.basis); S.rkData = R;
  const N = R.nom, masuk = N.disetujui.tr, tunggu = N.menunggu.tag + N.belum.tag;
  box.innerHTML = '<div class="adm-h" style="margin-bottom:12px"><div><div class="eyebrow">Khusus Super Admin</div><h2 style="font-size:26px">Rekap pendaftaran</h2></div><div class="adm-actions rk-f"><select class="in" data-ch="rkf" data-k="ev" aria-label="Event">' + selOpts(evOpts(), f.ev, '') + '</select><select class="in" data-ch="rkf" data-k="basis" aria-label="Status yang dihitung">' + selOpts(RK_BASIS, f.basis, '') + '</select></div></div>' +
    '<div class="kpis" style="margin-bottom:14px"><div class="kpi"><small>Atlet terdaftar</small><b>' + R.atlet + '</b><span class="muted" style="font-size:12px">' + R.jk.L.a + ' putra • ' + R.jk.P.a + ' putri' + (num(ev.Kuota) ? ' • kuota ' + esc(ev.Kuota) : '') + '</span></div><div class="kpi"><small>Entri nomor lomba</small><b>' + (R.jk.L.e + R.jk.P.e) + '</b><span class="muted" style="font-size:12px">' + Object.values(R.nomor).filter(o => o.n).length + ' dari ' + Object.keys(R.nomor).length + ' nomor terisi</span></div>' +
    '<div class="kpi" style="border-left:3px solid var(--ok-fg)"><small>Nominal masuk (terverifikasi)</small><b style="font-size:26px">' + fmtRp(masuk) + '</b><span class="muted" style="font-size:12px">' + N.disetujui.n + ' tagihan lunas</span></div><div class="kpi" style="border-left:3px solid var(--gold)"><small>Belum lunas (piutang)</small><b style="font-size:26px" class="gold-t">' + fmtRp(tunggu) + '</b><span class="muted" style="font-size:12px">' + N.menunggu.n + ' menunggu verifikasi • ' + N.belum.n + ' belum bayar</span></div></div>' +
    '<div class="tabs" role="tablist">' + RK_TABS.map(t => '<button role="tab" class="' + (f.tab === t[0] ? 'on' : '') + '" data-act="rkTab" data-v="' + t[0] + '">' + ic(t[2]) + ' ' + t[1] + '</button>').join('') + '</div><div id="rkBody"></div>';
  rkBody();
}
function rkBody() {
  const b = $('#rkBody'); if (!b) return; const f = S.ui.rk, R = S.rkData, q = (f.q || '').toLowerCase();
  const tools = (ph, extra) => '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">' + (ph ? '<input class="in" style="max-width:300px" type="search" placeholder="' + ph + '" data-in="rkq" value="' + esc(f.q) + '" aria-label="' + ph + '">' : '') + (extra || '') + '<span class="sp"></span><button class="btn-sk btn-ghost btn-sm" data-act="rkCsv">' + ic('download') + ' Ekspor CSV</button></div>';
  const tbl = (head, rows) => rows.length ? '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr>' + head.map(h => '<th' + (h[1] ? ' class="r"' : '') + '>' + h[0] + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div></div>' : empty('inbox', 'Belum ada data untuk filter ini.');
  const td = (l, v, r) => '<td data-l="' + l + '"' + (r ? ' class="r tab-num"' : '') + '>' + v + '</td>';
  let h = '', csv = null;
  if (f.tab === 'nomor') {
    let l = Object.values(R.nomor).filter(o => (f.isi ? o.n : true) && (!q || (o.k.Kode + ' ' + o.k.Nama).toLowerCase().includes(q))).sort((x, y) => (+x.k.Urut || 999) - (+y.k.Urut || 999));
    const mx = Math.max(1, ...l.map(o => o.n));
    h = tools('Cari nomor…', '<label class="chk" style="font-size:13px"><input type="checkbox" data-ch="rkIsi"' + (f.isi ? ' checked' : '') + '><span>Hanya nomor terisi</span></label>') + tbl([['No'], ['Nomor lomba'], ['Peserta', 1], ['Putra/Putri', 1], ['Tim', 1], ['Wilayah', 1], ['Menunggu / Setuju', 1], ['Juara umum'], ['']],
      l.map(o => '<tr>' + td('No', '<b class="tab-num">' + esc(o.k.Kode) + '</b>') + td('Nomor', '<b>' + esc(String(o.k.Nama).split(' · ').pop()) + '</b><div class="muted" style="font-size:12px">' + esc(o.k.Grup || '') + '</div>') + td('Peserta', '<b>' + o.n + '</b>', 1) + td('Putra/Putri', o.L + ' / ' + o.P, 1) + td('Tim', isTim(o.k) ? Object.keys(o.tim).length : '—', 1) + td('Wilayah', Object.keys(o.wil).length, 1) + td('Status', o.st.menunggu + ' / ' + o.st.disetujui, 1) + td('Juara umum', rkJU(o)) + td('', rkBar(o.n, mx), 0) + '</tr>'));
    csv = ['rekap_nomor', ['No', 'Nomor', 'Kelompok', 'Peserta', 'Putra', 'Putri', 'Tim', 'Wilayah', 'Menunggu', 'Disetujui', 'Ditolak', 'Dihitung juara umum'], l.map(o => [o.k.Kode, String(o.k.Nama).split(' · ').pop(), o.k.Grup || '', o.n, o.L, o.P, isTim(o.k) ? Object.keys(o.tim).length : '', Object.keys(o.wil).length, o.st.menunggu, o.st.disetujui, o.st.ditolak, o.n >= 5 && Object.keys(o.wil).length >= 3 ? 'Ya' : 'Tidak'])];
  }
  if (f.tab === 'kelompok') {
    const urut = Array.from(new Set(nomorEvent(f.ev).map(k => k.Grup))), tot = {}; nomorEvent(f.ev).forEach(k => tot[k.Grup] = (tot[k.Grup] || 0) + 1);
    const l = Object.keys(R.kel).sort((x, y) => (urut.indexOf(x) + 99) % 99 - (urut.indexOf(y) + 99) % 99), mx = Math.max(1, ...l.map(k => R.kel[k].a));
    h = tools('', '') + tbl([['Kelompok'], ['Atlet', 1], ['Putra', 1], ['Putri', 1], ['Entri nomor', 1], ['Nomor terisi', 1], ['']],
      l.map(k => { const o = R.kel[k]; return '<tr>' + td('Kelompok', '<b>' + esc(k) + '</b>') + td('Atlet', '<b>' + o.a + '</b>', 1) + td('Putra', o.L, 1) + td('Putri', o.P, 1) + td('Entri', o.e, 1) + td('Terisi', Object.keys(o.nom).length + (tot[k] ? ' / ' + tot[k] : ''), 1) + td('', rkBar(o.a, mx)) + '</tr>'; }));
    csv = ['rekap_kelompok', ['Kelompok', 'Atlet', 'Putra', 'Putri', 'Entri nomor', 'Nomor terisi', 'Total nomor'], l.map(k => { const o = R.kel[k]; return [k, o.a, o.L, o.P, o.e, Object.keys(o.nom).length, tot[k] || '']; })];
  }
  if (f.tab === 'kelas') {
    const l = Object.keys(R.kls).sort((x, y) => R.kls[x].o - R.kls[y].o), mx = Math.max(1, ...l.map(k => R.kls[k].a));
    h = tools('', '') + tbl([['Kelas'], ['Jenjang'], ['Atlet', 1], ['Putra', 1], ['Putri', 1], ['Entri nomor', 1], ['']],
      l.map(k => { const o = R.kls[k]; return '<tr>' + td('Kelas', '<b>' + esc(k) + '</b>') + td('Jenjang', esc(o.t || (o.o <= 6 ? 'SD' : o.o <= 9 ? 'SMP' : o.o <= 12 ? 'SMA' : '-'))) + td('Atlet', '<b>' + o.a + '</b>', 1) + td('Putra', o.L, 1) + td('Putri', o.P, 1) + td('Entri', o.e, 1) + td('', rkBar(o.a, mx)) + '</tr>'; }));
    csv = ['rekap_kelas', ['Kelas', 'Jenjang', 'Atlet', 'Putra', 'Putri', 'Entri nomor'], l.map(k => { const o = R.kls[k]; return [k, o.t, o.a, o.L, o.P, o.e]; })];
  }
  if (f.tab === 'dojo') {
    const l = Object.keys(R.doj).filter(k => !q || k.toLowerCase().includes(q)).sort((x, y) => R.doj[y].a - R.doj[x].a || x.localeCompare(y)), mx = Math.max(1, ...l.map(k => R.doj[k].a));
    h = tools('Cari dojo…', '<span class="muted" style="font-size:13px">' + Object.keys(R.doj).length + ' dojo</span>') + tbl([['#', 1], ['Dojo'], ['Atlet', 1], ['Putra', 1], ['Putri', 1], ['Entri nomor', 1], ['Sekolah', 1], ['']],
      l.map((k, i) => { const o = R.doj[k]; return '<tr>' + td('#', i + 1, 1) + td('Dojo', '<b>' + esc(k) + '</b>' + (o.wil ? '<div class="muted" style="font-size:12px">' + esc(o.wil) + '</div>' : '')) + td('Atlet', '<b>' + o.a + '</b>', 1) + td('Putra', o.L, 1) + td('Putri', o.P, 1) + td('Entri', o.e, 1) + td('Sekolah', Object.keys(o.sek).length, 1) + td('', rkBar(o.a, mx)) + '</tr>'; }));
    csv = ['rekap_dojo', ['Dojo', 'Wilayah', 'Atlet', 'Putra', 'Putri', 'Entri nomor', 'Jumlah sekolah', 'Sekolah'], l.map(k => { const o = R.doj[k]; return [k, o.wil, o.a, o.L, o.P, o.e, Object.keys(o.sek).length, Object.keys(o.sek).join('; ')]; })];
  }
  if (f.tab === 'jk') {
    const urJ = Array.from(new Set(nomorEvent(f.ev).map(k => k.Grup))), t = R.jk.L.a + R.jk.P.a || 1, kel = Object.keys(R.mx).sort((x, y) => (urJ.indexOf(x) + 99) % 99 - (urJ.indexOf(y) + 99) % 99), mx = Math.max(1, ...kel.map(k => R.mx[k].L + R.mx[k].P));
    h = tools('', '') + '<div class="grid g2" style="margin-bottom:14px">' + ['L', 'P'].map(g => '<div class="card-sk" style="border-left:4px solid ' + (g === 'L' ? '#1D4ED8' : '#C8102E') + '"><div class="eyebrow">' + JK_L[g] + '</div><b style="font:700 40px/44px \'Barlow Condensed\'">' + R.jk[g].a + '</b> <span class="muted">atlet (' + Math.round(R.jk[g].a / t * 100) + '%) • ' + R.jk[g].e + ' entri nomor</span>' + rkBar(R.jk[g].a, t, g === 'L' ? '#1D4ED8' : '#C8102E') + '</div>').join('') + '</div>' +
      tbl([['Kelompok'], ['Putra', 1], ['Putri', 1], ['Total', 1], ['Komposisi']], kel.map(k => { const o = R.mx[k], s = o.L + o.P; return '<tr>' + td('Kelompok', '<b>' + esc(k) + '</b>') + td('Putra', o.L, 1) + td('Putri', o.P, 1) + td('Total', '<b>' + s + '</b>', 1) + td('Komposisi', '<div class="rk-split" style="width:' + Math.max(8, Math.round(s / mx * 100)) + '%" aria-label="' + o.L + ' putra, ' + o.P + ' putri"><i style="flex:' + o.L + ';background:#1D4ED8"></i><i style="flex:' + o.P + ';background:#C8102E"></i></div>') + '</tr>'; }));
    csv = ['rekap_jenis_kelamin', ['Kelompok', 'Putra', 'Putri', 'Total'], kel.map(k => [k, R.mx[k].L, R.mx[k].P, R.mx[k].L + R.mx[k].P]).concat([['TOTAL', R.jk.L.a, R.jk.P.a, R.jk.L.a + R.jk.P.a]])];
  }
  if (f.tab === 'nominal') {
    const N = R.nom, all = { n: 0, atl: 0, tag: 0, tr: 0 }; ['disetujui', 'menunggu', 'belum'].forEach(s => Object.keys(all).forEach(k => all[k] += N[s][k]));
    const L = { disetujui: ['Lunas (terverifikasi)', 'var(--ok-fg)'], menunggu: ['Menunggu verifikasi', 'var(--gold)'], belum: ['Belum dibayar', '#E4572E'], ditolak: ['Batal', 'var(--muted)'] }, TGS = { disetujui: '<span class="pill pill-ok">Lunas</span>', menunggu: '<span class="pill pill-up">Menunggu verifikasi</span>', belum: '<span class="pill pill-warn">Belum bayar</span>', ditolak: '<span class="pill pill-gray">Batal</span>' };
    const pa = R.perAkun.filter(x => !q || String(x.ak.Nama).toLowerCase().includes(q)).sort((x, y) => (x.g.Status === y.g.Status ? 0 : x.g.Status === 'menunggu' ? -1 : 1) || String(y.g.Waktu).localeCompare(String(x.g.Waktu)));
    h = '<div class="tbl-wrap" style="margin-bottom:14px"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Status</th><th class="r">Tagihan</th><th class="r">Atlet</th><th class="r">Nilai tagihan</th><th class="r">Nominal masuk</th></tr></thead><tbody>' +
      ['disetujui', 'menunggu', 'belum', 'ditolak'].map(s => '<tr>' + td('Status', '<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + L[s][1] + ';margin-right:6px"></span><b>' + L[s][0] + '</b>') + td('Pengajuan', N[s].n, 1) + td('Atlet', N[s].atl, 1) + td('Tagihan', fmtRp(N[s].tag), 1) + td('Transfer', '<b>' + fmtRp(N[s].tr) + '</b>', 1) + '</tr>').join('') +
      '<tr class="top1">' + td('Status', '<b>TOTAL</b>') + td('Pengajuan', all.n, 1) + td('Atlet', all.atl, 1) + td('Tagihan', fmtRp(all.tag), 1) + td('Transfer', '<b>' + fmtRp(all.tr) + '</b>', 1) + '</tr></tbody></table></div></div>' +
      (R.beda.length ? '<div class="box-warm" style="border-color:var(--bad-fg);background:var(--bad-bg);color:var(--bad-fg)">' + ic('exclamation-triangle') + ' <b>' + R.beda.length + ' pengajuan</b> nominal transfernya berbeda dari tagihan: ' + R.beda.slice(0, 6).map(g => esc(g.ID) + ' (' + fmtRp(g.Nominal) + ' / ' + fmtRp(g.Tagihan) + ')').join(', ') + '</div>' : '') +
      tools('Cari akun…', '<span class="muted" style="font-size:13px">Rincian per pengajuan</span>') + tbl([['Pengajuan'], ['Akun'], ['Atlet', 1], ['Tagihan', 1], ['Transfer', 1], ['Status'], ['']],
        pa.map(x => '<tr>' + td('Pengajuan', '<b class="tab-num">' + esc(x.g.ID) + '</b><div class="muted" style="font-size:12px">' + esc(String(x.g.Waktu || '').slice(0, 16)) + '</div>') + td('Akun', '<b>' + esc(x.ak.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(x.ak.Tipe || '') + '</div>') + td('Atlet', x.g.JumlahAtlet, 1) + td('Tagihan', fmtRp(x.g.Tagihan), 1) + td('Transfer', '<span class="' + (num(x.g.Tagihan) !== num(x.g.Nominal) ? 'err-t' : '') + '">' + fmtRp(x.g.Nominal) + '</span>', 1) + td('Status', TGS[x.g.Status] || '') + td('', x.g.PG ? '<button class="btn-sk btn-ghost btn-sm" data-act="pgDetail" data-id="' + esc(x.g.PG) + '">Periksa</button>' : '') + '</tr>'));
    csv = ['rekap_nominal', ['Pengajuan', 'Waktu', 'Akun', 'Jenis akun', 'Atlet', 'Tagihan', 'Nominal transfer', 'Status'], pa.map(x => [x.g.ID, x.g.Waktu, x.ak.Nama, x.ak.Tipe || '', x.g.JumlahAtlet, num(x.g.Tagihan), num(x.g.Nominal), x.g.Status]).concat([['TOTAL MASUK (disetujui)', '', '', '', N.disetujui.atl, N.disetujui.tag, N.disetujui.tr, 'disetujui'], ['MENUNGGU', '', '', '', N.menunggu.atl, N.menunggu.tag, N.menunggu.tr, 'menunggu']])];
  }
  b.innerHTML = h; S.rkCsv = csv;
}
ACT.rkTab = el => { S.ui.rk.tab = el.dataset.v; S.ui.rk.q = ''; rekapRender(); };
INP.rkf = el => { S.ui.rk[el.dataset.k] = el.value; rekapRender(); };
INP.rkq = debounce(el => { S.ui.rk.q = el.value; rkBody(); const i = $('#rkBody input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200);
INP.rkIsi = el => { S.ui.rk.isi = el.checked; rkBody(); };
ACT.rkCsv = () => { const c = S.rkCsv; if (!c) return; const ev = S.a.Event.find(e => e.ID === S.ui.rk.ev) || {}; downloadCsv(c[0] + '_' + (ev.Kode || 'event') + '_' + S.ui.rk.basis + '_' + today() + '.csv', c[1], c[2]); };
const _dashRender = ROUTES['a-dashboard'].render;
ROUTES['a-dashboard'].render = function (el) { _dashRender(el); if (S.me.role === 'super') { el.insertAdjacentHTML('beforeend', '<section class="card-sk" id="rekapBox" style="margin-top:16px"></section>'); rekapRender(); } };

/* ══ BAGIAN 5b — JADWAL & HASIL ══ */
const BABAK = ['Penyisihan', 'Perempat Final', 'Semifinal', 'Perebutan Juara 3', 'Final'];
ROUTES['a-jadwal'] = {
  admin: true, roles: ['super', 'pengisi'], title: 'Jadwal & Hasil',
  render(el) {
    const f = S.ui.jh = S.ui.jh || {}; if (f.ev === undefined) f.ev = (activeEvent() || {}).ID || '';
    const ms = S.a.Pertandingan.filter(m => !f.ev || m.EventID === f.ev), hari = Array.from(new Set(ms.map(m => m.Hari).filter(Boolean))).sort((a, b) => a - b), kats = S.a.Kategori.filter(k => !f.ev || k.EventID === f.ev);
    const sel = (k, all, opts) => '<select class="in" data-ch="jhf" data-k="' + k + '" aria-label="' + all + '"><option value="">' + all + '</option>' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(f[k]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    const sel_n = ms.filter(m => m.Status === 'selesai').length, live = ms.filter(m => m.Status === 'live').length;
    el.innerHTML = '<div class="adm-h"><div><h1>Kelola jadwal & hasil</h1><div class="muted">Skor yang disimpan langsung tampil di situs publik dan klasemen.</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="podiumOpen">' + ic('trophy') + ' Tetapkan podium</button><button class="btn-sk btn-red" data-act="mfNew">' + ic('plus-lg') + ' Jadwal baru</button></div></div>' +
      '<div class="kpis" style="margin-bottom:14px"><div class="kpi"><small>Total partai</small><b>' + ms.length + '</b></div><div class="kpi"><small>Selesai</small><b>' + sel_n + '</b></div><div class="kpi"><small>Berlangsung</small><b style="color:var(--red)">' + live + '</b></div><div class="kpi"><small>Menunggu</small><b>' + (ms.length - sel_n - live) + '</b></div></div>' +
      '<div class="filters">' + sel('ev', 'Semua event', evOpts()) + sel('hari', 'Semua hari', hari.map(h => [h, 'Hari ' + h])) + sel('kat', 'Semua nomor', kats.map(k => [k.ID, k.Nama])) + sel('tatami', 'Semua tatami', ['1', '2', '3', '4'].map(t => [t, 'Tatami ' + t])) + '</div><div id="jhBody"></div>';
    jhBody();
  }
};
function jhBody() {
  const f = S.ui.jh, b = $('#jhBody'); if (!b) return;
  const l = S.a.Pertandingan.filter(m => (!f.ev || m.EventID === f.ev) && (!f.hari || m.Hari === f.hari) && (!f.kat || m.KategoriID === f.kat) && (!f.tatami || m.Tatami === f.tatami)).sort((a, c) => (a.Tanggal + a.Jam + String(a.No).padStart(4, '0')) < (c.Tanggal + c.Jam + String(c.No).padStart(4, '0')) ? -1 : 1);
  b.innerHTML = !l.length ? empty('calendar-x', 'Belum ada jadwal. Tambahkan lewat "Jadwal baru".') : '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>#</th><th>Waktu</th><th>Tatami</th><th>Nomor & babak</th><th>Aka</th><th>Shiro</th><th class="r">Skor</th><th>Status</th><th></th></tr></thead><tbody>' + l.map(m => '<tr><td data-l="#" class="tab-num">' + esc(m.No) + '</td><td data-l="Waktu" class="tab-num">' + esc(fdate(m.Tanggal)) + ' ' + esc(m.Jam) + '</td><td data-l="Tatami">T' + esc(m.Tatami) + '</td><td data-l="Nomor"><b>' + esc(katOf(m.KategoriID).Nama) + '</b><div class="muted" style="font-size:12px">' + esc(m.Babak) + '</div></td><td data-l="Aka">' + esc(sideName(m, 'Aka')) + '</td><td data-l="Shiro">' + esc(sideName(m, 'Shiro')) + '</td><td data-l="Skor" class="r">' + mScore(m) + '</td><td data-l="Status">' + mStatus(m) + '</td><td data-l="" class="r" style="white-space:nowrap"><button class="btn-sk btn-navy btn-sm" data-act="scOpen" data-id="' + esc(m.ID) + '">' + ic('stopwatch') + ' Skor</button><button class="icon-btn" style="color:var(--navy)" data-act="mfEdit" data-id="' + esc(m.ID) + '" aria-label="Ubah jadwal">' + ic('pencil-square') + '</button>' + (S.me.role === 'super' ? '<button class="icon-btn" style="color:var(--red)" data-act="mfDel" data-id="' + esc(m.ID) + '" aria-label="Hapus">' + ic('trash3') + '</button>' : '') + '</td></tr>').join('') + '</tbody></table></div></div>';
}
INP.jhf = el => { S.ui.jh[el.dataset.k] = el.value; if (el.dataset.k === 'ev') { S.ui.jh.kat = ''; S.ui.jh.hari = ''; } mount('a-jadwal', true); };
function pesOpts(katId) {
  const ids = {}; S.a.Pendaftaran.forEach(r => { if (r.Status !== 'ditolak' && r.KategoriIDs.split(',').indexOf(katId) >= 0) ids[r.PesertaID] = 1; });
  let l = S.a.Peserta.filter(p => ids[p.ID]); if (!l.length) l = S.a.Peserta; return l.sort((a, b) => a.Nama.localeCompare(b.Nama)).map(p => [p.ID, p.Nama + (p.SekolahID ? ' — ' + ((IX.sek[p.SekolahID] || {}).Nama || '') : '')]);
}
function openMatch(rec) {
  const f = S.ui.jh, isNew = !rec; rec = rec ? Object.assign({}, rec) : { ID: uid('MCH'), EventID: f.ev, KategoriID: f.kat || '', Status: 'terjadwal', Hari: f.hari || '1', Tatami: '1', Babak: 'Penyisihan', Tanggal: today() };
  if (!rec.EventID) { toast('Pilih event pada filter terlebih dahulu.', 'bad'); return; }
  const kats = S.a.Kategori.filter(k => k.EventID === rec.EventID), I = (id, l, v, t) => '<div class="fld"><label for="mf_' + id + '">' + l + '</label><input id="mf_' + id + '" class="in" type="' + (t || 'text') + '" value="' + esc(v) + '"></div>';
  modal(isNew ? 'Jadwal baru' : 'Ubah jadwal', '<div class="grid g2"><div class="fld"><label for="mf_KategoriID">Nomor pertandingan *</label><select id="mf_KategoriID" class="in" data-ch="mfKat">' + selOpts(kats.map(k => [k.ID, k.Nama]), rec.KategoriID, 'Pilih nomor…') + '</select></div><div class="fld"><label for="mf_Babak">Babak</label><select id="mf_Babak" class="in">' + selOpts(BABAK.map(b => [b, b]), rec.Babak, '') + '</select></div>' + I('No', 'Nomor partai', rec.No || '', 'number') + I('Hari', 'Hari ke-', rec.Hari, 'number') + I('Tanggal', 'Tanggal', rec.Tanggal, 'date') + I('Jam', 'Jam', rec.Jam || '', 'time') + I('Tatami', 'Tatami', rec.Tatami, 'number') + '<div class="fld"><label for="mf_Status">Status</label><select id="mf_Status" class="in">' + selOpts([['terjadwal', 'Terjadwal'], ['live', 'Live'], ['selesai', 'Selesai'], ['wo', 'W.O']], rec.Status, '') + '</select></div>' +
    '<div class="fld"><label for="mf_AkaID">Sudut merah (Aka)</label><select id="mf_AkaID" class="in">' + selOpts(pesOpts(rec.KategoriID), rec.AkaID, 'Pilih atlet…') + '</select></div><div class="fld"><label for="mf_ShiroID">Sudut putih (Shiro)</label><select id="mf_ShiroID" class="in">' + selOpts(pesOpts(rec.KategoriID), rec.ShiroID, 'Pilih atlet…') + '</select></div>' + I('AkaLabel', 'Label tim Aka (embu/beregu)', rec.AkaLabel || '') + I('ShiroLabel', 'Label tim Shiro (embu/beregu)', rec.ShiroLabel || '') + '</div>', { lg: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="mfSave">' + ic('check-lg') + ' Simpan</button>' });
  S.mf = rec;
}
INP.mfKat = el => { const o = selOpts(pesOpts(el.value), '', 'Pilih atlet…'); $('#mf_AkaID').innerHTML = o; $('#mf_ShiroID').innerHTML = o; };
ACT.mfNew = () => openMatch(null);
ACT.mfEdit = el => openMatch(S.a.Pertandingan.find(m => m.ID === el.dataset.id));
ACT.mfDel = el => delRec('Pertandingan', el.dataset.id, 'partai ini');
ACT.mfSave = () => {
  const r = S.mf; ['KategoriID', 'Babak', 'No', 'Hari', 'Tanggal', 'Jam', 'Tatami', 'Status', 'AkaID', 'ShiroID', 'AkaLabel', 'ShiroLabel'].forEach(k => r[k] = $('#mf_' + k).value.trim());
  if (!r.KategoriID) { toast('Pilih nomor pertandingan.', 'bad'); return; } if (r.AkaID && r.AkaID === r.ShiroID) { toast('Aka dan Shiro tidak boleh atlet yang sama.', 'bad'); return; }
  r.SkorAka = r.SkorAka || ''; r.SkorShiro = r.SkorShiro || ''; closeModal(); saveRec('Pertandingan', r, 'Jadwal disimpan.');
};
/* — Papan skor cepat — */
ACT.scOpen = el => {
  const m = S.a.Pertandingan.find(x => x.ID === el.dataset.id), k = katOf(m.KategoriID), rand = k.Jenis === 'Randori'; S.sc = { m: Object.assign({}, m), a: num(m.SkorAka), s: num(m.SkorShiro), rand };
  const box = (side, cls, nm) => '<div class="' + cls + '"><div class="eyebrow">Sudut ' + (side === 'a' ? 'merah (Aka)' : 'putih (Shiro)') + '</div><b>' + esc(nm) + '</b>' + (rand ? '<div class="big tab-num" id="sc_' + side + '">' + S.sc[side] + '</div><div class="btns"><button data-act="scAdd" data-side="' + side + '" data-n="1">+1 YUKO</button><button data-act="scAdd" data-side="' + side + '" data-n="2">+2 WAZA</button><button data-act="scAdd" data-side="' + side + '" data-n="-1" aria-label="Kurangi satu">−1</button></div>' : '<div class="fld" style="margin-top:8px"><input class="in" id="sc_' + side + '" type="number" step="0.5" value="' + S.sc[side] + '" data-in="scIn" data-side="' + side + '" aria-label="Nilai ' + side + '"></div>') + '</div>';
  modal('Papan skor — ' + k.Nama, '<p class="muted">' + esc(m.Babak) + ' • Tatami ' + esc(m.Tatami) + '</p><div class="scorebox">' + box('a', 'sc-aka', sideName(m, 'Aka')) + box('s', 'sc-shiro', sideName(m, 'Shiro')) + '</div><div class="grid g2" style="margin-top:14px"><div class="fld"><label for="sc_st">Status pertandingan</label><select id="sc_st" class="in">' + selOpts([['terjadwal', 'Terjadwal'], ['live', 'Live — sedang bertanding'], ['selesai', 'Selesai'], ['wo', 'W.O']], m.Status, '') + '</select></div><div class="fld"><label for="sc_cat">Catatan wasit</label><input id="sc_cat" class="in" value="' + esc(m.Catatan) + '"></div></div><label class="chk"><input type="checkbox" id="sc_ok"><span>Hasil telah disahkan oleh Shushin / wasit utama meja.</span></label>', { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="scSave">' + ic('cloud-arrow-up') + ' Simpan & publikasikan</button>' });
};
ACT.scAdd = el => { const s = el.dataset.side; S.sc[s] = Math.max(0, S.sc[s] + num(el.dataset.n)); $('#sc_' + s).textContent = S.sc[s]; };
INP.scIn = el => { S.sc[el.dataset.side] = num(el.value); };
ACT.scSave = () => {
  const { m, a, s } = S.sc, st = $('#sc_st').value; if ((st === 'selesai' || st === 'wo') && !$('#sc_ok').checked) { toast('Centang pengesahan hasil oleh wasit.', 'bad'); return; }
  const r = Object.assign({}, m, { Status: st, SkorAka: String(a), SkorShiro: String(s), Catatan: $('#sc_cat').value.trim() });
  r.PemenangID = st === 'selesai' ? (a > s ? m.AkaID : s > a ? m.ShiroID : '') : '';
  closeModal(); saveRec('Pertandingan', r, st === 'selesai' ? 'Hasil dipublikasikan.' : 'Skor diperbarui.');
};
/* — Podium — */
ACT.podiumOpen = () => {
  const f = S.ui.jh, kats = S.a.Kategori.filter(k => !f.ev || k.EventID === f.ev); if (!kats.length) { toast('Belum ada nomor pertandingan.', 'bad'); return; }
  S.pd = { kat: f.kat || kats[0].ID }; podiumRender(true);
};
function podiumRender(first) {
  const k = IX.kat[S.pd.kat] || S.a.Kategori.find(x => x.ID === S.pd.kat), n = Math.max(1, Math.max.apply(null, sizesOf(k)) || 1), exist = {}, opts = pesOpts(k.ID);
  S.a.Hasil.filter(h => h.KategoriID === k.ID).forEach(h => { const key = h.TimID || h.ID; (exist[key] = exist[key] || { p: +h.Peringkat, ids: [] }).ids.push(h.PesertaID); });
  const slots = { '1': [], '2': [], '3a': [], '3b': [] }, tiga = []; Object.values(exist).forEach(x => { if (x.p === 1) slots['1'] = x.ids; else if (x.p === 2) slots['2'] = x.ids; else if (x.p === 3) tiga.push(x.ids); }); slots['3a'] = tiga[0] || []; slots['3b'] = tiga[1] || [];
  if (S.pd.pre) { Object.assign(slots, S.pd.pre); S.pd.pre = null; }
  const row = (key, label) => '<div class="card-sk" style="margin-bottom:10px"><b>' + label + '</b><div class="grid ' + (n > 2 ? 'g2' : 'g2') + '" style="margin-top:8px">' + Array.from({ length: n }, (_, i) => '<select class="in pd-s" data-slot="' + key + '" aria-label="' + label + ' anggota ' + (i + 1) + '">' + selOpts(opts, slots[key][i] || '', '— kosong —') + '</select>').join('') + '</div></div>';
  const body = '<div class="fld"><label for="pdK">Nomor pertandingan</label><select id="pdK" class="in" data-ch="pdKat">' + selOpts(S.a.Kategori.filter(x => !S.ui.jh.ev || x.EventID === S.ui.jh.ev).map(x => [x.ID, x.Nama]), k.ID, '') + '</select></div><button class="btn-sk btn-ghost btn-sm" data-act="pdAuto" style="margin-bottom:12px">' + ic('magic') + ' Isi dari partai Final</button>' + row('1', '🥇 Juara 1 (Emas)') + row('2', '🥈 Juara 2 (Perak)') + row('3a', '🥉 Juara 3 (Perunggu)') + row('3b', '🥉 Juara 3 kedua (opsional)');
  if (first) modal('Tetapkan podium', body, { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="pdSave">' + ic('check-lg') + ' Simpan podium</button>' }); else $('#modalRoot .modal-b').innerHTML = body;
}
INP.pdKat = el => { S.pd.kat = el.value; podiumRender(false); };
ACT.pdAuto = () => {
  const fin = S.a.Pertandingan.find(m => m.KategoriID === S.pd.kat && m.Babak === 'Final' && m.Status === 'selesai' && m.PemenangID); if (!fin) { toast('Belum ada partai Final selesai dengan pemenang.', 'bad'); return; }
  const kalah = fin.PemenangID === fin.AkaID ? fin.ShiroID : fin.AkaID; S.pd.pre = { '1': [fin.PemenangID], '2': kalah ? [kalah] : [] }; podiumRender(false);
};
ACT.pdSave = () => {
  const places = [], map = { '1': 1, '2': 2, '3a': 3, '3b': 3 }; Object.keys(map).forEach(k => { const ids = $$('.pd-s[data-slot="' + k + '"]').map(s => s.value).filter(Boolean); if (ids.length) places.push({ peringkat: map[k], pesertaIds: ids }); });
  const all = [].concat.apply([], places.map(p => p.pesertaIds)); if (new Set(all).size !== all.length) { toast('Satu atlet tidak boleh menempati dua posisi.', 'bad'); return; }
  const kat = S.pd.kat, ev = (S.a.Kategori.find(x => x.ID === kat) || {}).EventID, prev = S.a.Hasil.slice();
  const tm = {}; S.a.Hasil.forEach(h => { if (h.KategoriID === kat && String(h.Peringkat) === '3' && h.Catatan === HASIL_TM) tm[h.PesertaID] = 1; });   // juara 3 tanpa medali tetap bertanda; peringkat 4 dst. tidak ikut diganti
  S.a.Hasil = S.a.Hasil.filter(h => h.KategoriID !== kat || +h.Peringkat > 3); places.forEach(p => { const tim = p.pesertaIds.length > 1 ? uid('TIM') : ''; p.pesertaIds.forEach(pid => S.a.Hasil.push({ ID: uid('HSL'), EventID: ev, KategoriID: kat, PesertaID: pid, TimID: tim, Peringkat: String(p.peringkat), Nilai: '', Catatan: p.peringkat === 3 && tm[pid] ? HASIL_TM : '' })); });
  closeModal(); afterLocal(); persist('podium.save', { eventId: ev, kategoriId: kat, places }, { rollback: () => { S.a.Hasil = prev; afterLocal(); }, ok: r => toast(r.message, 'ok') });
};

/* ══ DATA MASTER, GALERI, BERITA, ADMIN ══ */
ROUTES['a-master'] = {
  admin: true, roles: ALLR, title: 'Data Master',
  render(el) {
    const tab = S.ui.mst || 'Peserta';
    el.innerHTML = '<div class="adm-h"><div><h1>Data master</h1><div class="muted">Atlet, sekolah, dan dojo. Deteksi duplikat KTA/NISN otomatis.</div></div></div><div class="seg" style="margin-bottom:14px">' + ['Peserta', 'Sekolah', 'Dojo'].map(t => '<button class="' + (tab === t ? 'on' : '') + '" data-act="admTab" data-k="mst" data-v="' + t + '" data-view="a-master">' + (t === 'Peserta' ? 'Atlet (' + S.a.Peserta.length + ')' : t === 'Akun' ? 'Akun peserta (' + (S.a.Akun || []).length + ')' : t + ' (' + S.a[t].length + ')') + '</button>').join('') + '</div>' + crudHtml(tab);
    crudBody(tab);
  }
};
ROUTES['a-galeri'] = { admin: true, roles: ['super', 'pengisi'], title: 'Galeri', render(el) { el.innerHTML = '<div class="adm-h"><div><h1>Galeri dokumentasi</h1><div class="muted">Foto dikompres otomatis sebelum diunggah ke Drive.</div></div></div>' + crudHtml('Dokumentasi'); crudBody('Dokumentasi'); } };
ROUTES['a-berita'] = { admin: true, roles: ['super'], title: 'Berita', render(el) { el.innerHTML = '<div class="adm-h"><div><h1>Berita & pengumuman</h1><div class="muted">Hanya berita berstatus "Terbit" tampil di situs publik.</div></div></div>' + crudHtml('Berita'); crudBody('Berita'); } };

/* ══ SERTIFIKAT ══ */
const nrm = s => String(s || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '');
function matchFile(name) {
  const fn = nrm(name), toks = String(name).toLowerCase().replace(/\.[a-z0-9]+$/, '').split(/[^a-z0-9]+/).filter(t => t.length > 1);
  let p = S.a.Peserta.find(x => x.NoKTA && fn.includes(nrm(x.NoKTA))) || S.a.Peserta.find(x => fn.includes(nrm(x.ID)));
  if (!p) p = S.a.Peserta.find(x => { const t = x.Nama.toLowerCase().split(/\s+/); return t.length && t.every(w => fn.includes(nrm(w))); });
  return p ? p.ID : '';
}
ROUTES['a-sert'] = {
  admin: true, roles: ['super', 'pengisi'], title: 'Sertifikat', keep: true,
  render(el) {
    const C = S.cert = S.cert || { files: [], ev: (activeEvent() || {}).ID || '', jenis: 'prestasi' };
    el.innerHTML = '<div class="adm-h"><div><h1>Sertifikat</h1><div class="muted">Unggah berkas; sistem mencocokkan nama berkas dengan No. KTA / ID / nama atlet.</div></div></div><div class="card-sk edge-red" style="margin-bottom:16px"><div class="grid g3"><div class="fld"><label for="ctEv">Event</label><select id="ctEv" class="in" data-ch="ctF" data-k="ev">' + selOpts(evOpts(), C.ev, 'Pilih event…') + '</select></div><div class="fld"><label for="ctJ">Jenis</label><select id="ctJ" class="in" data-ch="ctF" data-k="jenis">' + selOpts([['prestasi', 'Prestasi (juara)'], ['partisipasi', 'Partisipasi']], C.jenis, '') + '</select></div><div class="fld"><label for="ctFiles">Berkas (PDF/JPG/PNG, boleh banyak)</label><input id="ctFiles" class="in" type="file" multiple accept="application/pdf,image/*" data-ch="ctPick"></div></div><div id="ctPrev"></div></div><div id="sertKelola"></div>';
    ctPrev(); sertKelolaRender();
  }
};
INP.ctF = el => { S.cert[el.dataset.k] = el.value; };
INP.ctPick = el => { S.cert.files = Array.from(el.files).map(f => ({ f, pid: matchFile(f.name), st: '' })); ctPrev(); };
function ctPrev() {
  const b = $('#ctPrev'); if (!b) return; const C = S.cert; if (!C.files.length) { b.innerHTML = ''; return; }
  const opts = S.a.Peserta.slice().sort((a, c) => a.Nama.localeCompare(c.Nama)).map(p => [p.ID, p.Nama + ' (' + (p.NoKTA || p.ID) + ')']);
  b.innerHTML = '<div class="tbl-scroll"><table class="t"><thead><tr><th>Berkas</th><th>Dicocokkan dengan</th><th>Status</th></tr></thead><tbody>' + C.files.map((x, i) => '<tr><td>' + esc(x.f.name) + '</td><td><select class="in" data-ch="ctMap" data-i="' + i + '" aria-label="Atlet untuk ' + esc(x.f.name) + '">' + selOpts(opts, x.pid, '— pilih atlet —') + '</select></td><td id="ctS' + i + '">' + (x.st || (x.pid ? '<span class="pill pill-ok">Cocok</span>' : '<span class="pill pill-warn">Belum cocok</span>')) + '</td></tr>').join('') + '</tbody></table></div><button class="btn-sk btn-red" style="margin-top:12px" data-act="ctGo">' + ic('cloud-arrow-up') + ' Unggah ' + C.files.filter(x => x.pid).length + ' sertifikat</button>';
}
INP.ctMap = el => { S.cert.files[+el.dataset.i].pid = el.value; ctPrev(); };
ACT.ctGo = async el => {
  const C = S.cert; if (!C.ev) { toast('Pilih event.', 'bad'); return; } const todo = C.files.filter(x => x.pid); if (!todo.length) { toast('Belum ada berkas yang cocok.', 'bad'); return; }
  const done = busy(el, 'Mengunggah…'); let ok = 0;
  for (const x of todo) {
    const i = C.files.indexOf(x), st = $('#ctS' + i); if (st) st.textContent = 'Mengunggah…';
    try { const b = await fileToB64(x.f, 1800, .85), r = await api('cert.save', { pesertaId: x.pid, eventId: C.ev, jenis: C.jenis, file: b }); if (!r.success) throw new Error(r.message); ok++; x.st = '<span class="pill pill-ok">Terunggah</span>'; } catch (e) { x.st = '<span class="pill pill-bad">' + esc(e.message).slice(0, 60) + '</span>'; }
    if (st) st.innerHTML = x.st;
  }
  done(); toast(ok + ' sertifikat terunggah.', ok ? 'ok' : 'bad'); C.files = []; await reloadAdmin(); mount('a-sert', true);
};

/* ══ PENGATURAN & KEAMANAN ══ */
const AKM_OPT = [['otomatis', 'Otomatis — terbatas bila semua pendaftaran ditutup'], ['normal', 'Selalu normal (peserta bebas mengubah data)'], ['terbatas', 'Selalu terbatas (hanya unduh & ajukan perubahan)']];
const SET_F = [['akun_mode', 'Akun peserta setelah pendaftaran ditutup', 'sel'], ['info_rekening', 'Info rekening pembayaran (tercetak di invoice)'], ['kelompok_kelas', 'Kelompok umur untuk tim (rentang kelas dipisah koma, mis. 1-2,3-4,5-6,7-9,10-12)'], ['dok_wajib', 'Berkas wajib atlet (kode: foto,akte,kk,raport,kartu,sehat,tingkatan,bpjs,pernyataan)'], ['nama_situs', 'Nama website'], ['tagline', 'Tagline'], ['tentang_teks', 'Tentang penyelenggara', 'ta'], ['visi_misi', 'Visi & misi', 'ta'], ['legalitas', 'Legalitas (akta, SK Kemenkumham, NPWP)', 'ta'], ['tahun_berdiri', 'Tahun berdiri'], ['kontak_kerjasama', 'Teks ajakan kerja sama sponsor', 'ta'], ['ttd_nama', 'Nama penanda tangan sertifikat/kwitansi'], ['ttd_jabatan', 'Jabatan penanda tangan'], ['ttd_kota', 'Kota penandatanganan'], ['url_verifikasi', 'URL verifikasi QR (kosongkan = URL web app)'], ['instagram', 'Tautan Instagram'], ['youtube', 'Tautan YouTube'], ['tiktok', 'Tautan TikTok'], ['logo_url', 'Logo (unggah)', 'file'], ['pengumuman', 'Pengumuman singkat'], ['kontak_email', 'Email kontak'], ['kontak_wa', 'WhatsApp (format 62812…)'], ['kontak_telp', 'Telepon'], ['alamat_sekretariat', 'Alamat sekretariat'], ['jam_layanan', 'Jam layanan'], ['teks_transportasi', 'Teks panduan transportasi', 'ta'], ['footer_teks', 'Teks footer'], ['poin_emas', 'Poin emas'], ['poin_perak', 'Poin perak'], ['poin_perunggu', 'Poin perunggu'], ['poin_partisipasi', 'Poin partisipasi'], ['email_nama_pengirim', 'Nama pengirim email'], ['email_notifikasi', 'Email penerima pesan kontak'], ['wilayah_list', 'Daftar wilayah (pisahkan dengan koma)', 'ta'], ['faq_json', 'FAQ (JSON: [{"q":"…","a":"…"}])', 'ta']];
ROUTES['a-set'] = {
  admin: true, roles: ['super'], title: 'Pengaturan', keep: true,
  render(el) {
    const s = S.a.Settings || {};
    el.innerHTML = '<div class="adm-h"><div><h1>Pengaturan website & sistem</h1><div class="muted">Perubahan langsung tampil di situs publik.</div></div><div class="adm-actions"><span class="pill pill-gray">' + ic('envelope') + ' Sisa kuota email hari ini: ' + esc(S.a.sisaEmail) + '</span></div></div><div class="split"><div class="card-sk"><h3>Konten & kontak</h3><div class="grid g2">' + SET_F.map(f => f[2] === 'ta' ? '' : f[2] === 'sel' ? fieldHtml({ k: 's_' + f[0], l: f[1], t: 'select', opts: () => AKM_OPT }, s[f[0]] || 'otomatis') : fieldHtml({ k: 's_' + f[0], l: f[1], t: f[2] === 'file' ? 'file' : 'text', folder: 'foto' }, s[f[0]] || '')).join('') + '</div>' + SET_F.filter(f => f[2] === 'ta').map(f => fieldHtml({ k: 's_' + f[0], l: f[1], t: 'textarea', rows: 5 }, s[f[0]] || '')).join('') + '<button class="btn-sk btn-red" data-act="setSave">' + ic('check-lg') + ' Simpan pengaturan</button></div>' +
      '<div><div class="card-sk" style="margin-bottom:16px"><h3>Pemeliharaan</h3><div style="display:grid;gap:8px"><button class="btn-sk btn-ghost" data-act="maint" data-op="purge">' + ic('lightning-charge') + ' Segarkan semua cache</button><button class="btn-sk btn-ghost" data-act="maint" data-op="medali">' + ic('calculator') + ' Hitung ulang medali</button><button class="btn-sk btn-ghost" data-act="maint" data-op="antrean">' + ic('envelope-arrow-up') + ' Kirim antrean email sekarang</button><button class="btn-sk btn-navy" data-act="maint" data-op="backup">' + ic('safe') + ' Cadangkan database</button></div></div>' +
      '<div class="card-sk edge-red"><h3>Akses darurat meja</h3><p class="muted" style="font-size:13px">Ganti kata sandi akses darurat (min. 12 karakter, huruf + angka). Semua sesi darurat berakhir.</p><div class="fld"><label for="drP">Kata sandi baru</label><input id="drP" type="password" class="in" autocomplete="new-password"></div><button class="btn-sk btn-red btn-block" data-act="drRot">' + ic('key') + ' Perbarui kata sandi darurat</button></div></div></div>';
  }
};
ACT.setSave = () => {
  const pairs = {}; SET_F.forEach(f => { const el = $('#ff_s_' + f[0]); if (el) pairs[f[0]] = String(el.value).trim(); });
  try { JSON.parse(pairs.faq_json || '[]'); } catch (e) { toast('Format FAQ (JSON) tidak valid.', 'bad'); return; }
  const prev = Object.assign({}, S.a.Settings); S.a.Settings = Object.assign({}, S.a.Settings, pairs); afterLocal(); applyBrand();
  persist('settings.save', { pairs }, { rollback: () => { S.a.Settings = prev; afterLocal(); applyBrand(); }, ok: () => toast('Pengaturan disimpan.', 'ok') });
};
ACT.maint = el => { const done = busy(el, 'Memproses…'); persist('maint.run', { op: el.dataset.op }, { ok: r => { done(); toast(r.message, 'ok'); if (el.dataset.op === 'medali') reloadAdmin(); }, rollback: done }); };
ACT.drRot = el => { const p = $('#drP').value; if (p.length < 12) { toast('Minimal 12 karakter.', 'bad'); return; } const done = busy(el, 'Menyimpan…'); persist('darurat.rotate', { password: p }, { ok: r => { done(); $('#drP').value = ''; toast(r.message, 'ok'); }, rollback: done }); };

const MATRIX = [['Mengelola event, cabor, nomor & pengaturan', 1, 0, 0, 0], ['Mengelola admin & akses', 1, 0, 0, 0], ['Verifikasi berkas pelajar (ok / revisi / tolak)', 1, 1, 0, 0], ['Verifikasi pembayaran, potongan, kwitansi', 1, 0, 0, 1], ['Start list, bagan, skor lapangan & podium', 1, 0, 1, 0], ['E-sertifikat & dokumentasi', 1, 0, 1, 0], ['Mengelola data master atlet', 1, 1, 1, 0], ['Laporan & ekspor', 1, 1, 1, 1], ['Menghapus data & melihat log', 1, 0, 0, 0]];
ROUTES['a-admin'] = {
  admin: true, roles: ['super'], title: 'Admin & Akses',
  render(el) {
    el.innerHTML = '<div class="adm-h"><div><h1>Admin & hak akses</h1><div class="muted">Admin masuk dengan kode verifikasi yang dikirim ke email Google terdaftar.</div></div></div>' + crudHtml('Admin') + '<div class="card-sk" style="margin-top:16px"><h3>Matriks hak akses</h3><div class="tbl-scroll"><table class="t"><thead><tr><th>Fitur</th><th>Super Admin</th><th>Verifikator</th><th>Operator Skor</th><th>Keuangan</th></tr></thead><tbody>' + MATRIX.map(r => '<tr><td>' + r[0] + '</td>' + r.slice(1).map(v => '<td>' + (v ? '<span style="color:var(--ok-fg)">' + ic('check-circle-fill') + '</span>' : '<span class="muted">—</span>') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></div>'; crudBody('Admin');
  }
};
ROUTES['a-log'] = {
  admin: true, roles: ['super'], title: 'Log Aktivitas',
  render(el) {
    const q = (S.ui.lq || '').toLowerCase(), l = (S.a.Log || []).filter(x => !q || (x.Email + x.Aksi + x.Detail + x.Entitas).toLowerCase().includes(q));
    el.innerHTML = '<div class="adm-h"><div><h1>Log aktivitas</h1><div class="muted">Catatan perubahan data dan aktivitas keamanan (400 terbaru).</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="reloadAdm">' + ic('arrow-repeat') + ' Muat ulang</button><button class="btn-sk btn-ghost" data-act="exportLog">' + ic('download') + ' Ekspor CSV</button></div></div><div class="fld" style="max-width:380px"><input class="in" type="search" placeholder="Cari email, aksi, detail…" data-in="lq" value="' + esc(S.ui.lq || '') + '" aria-label="Cari log"></div>' + (l.length ? '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Waktu</th><th>Admin</th><th>Aksi</th><th>Entitas</th><th>Detail</th></tr></thead><tbody>' + l.slice(0, 200).map(x => '<tr><td data-l="Waktu" class="tab-num">' + esc(x.Waktu) + '</td><td data-l="Admin">' + esc(x.Email) + '</td><td data-l="Aksi"><span class="pill pill-gray">' + esc(x.Aksi) + '</span></td><td data-l="Entitas">' + esc(x.Entitas) + '</td><td data-l="Detail" class="muted" style="font-size:12px;word-break:break-all">' + esc(x.Detail) + '</td></tr>').join('') + '</tbody></table></div></div>' : empty('journal', 'Belum ada log.'));
  }
};
INP.lq = debounce(el => { S.ui.lq = el.value; mount('a-log', true); const i = $('#v-a-log input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200);
ACT.exportLog = () => downloadCsv('log_' + today() + '.csv', ['Waktu', 'Email', 'Aksi', 'Entitas', 'Detail'], (S.a.Log || []).map(x => [x.Waktu, x.Email, x.Aksi, x.Entitas, x.Detail]));

/* ══ POLLING ADAPTIF & INISIALISASI ══
 * Aktif: 15–20 dtk · diam > 2 menit: 90 dtk · tab tersembunyi: berhenti (hemat kuota eksekusi).
 */
let aktifTerakhir = Date.now();
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(t => addEventListener(t, () => { const diam = Date.now() - aktifTerakhir > 120000; aktifTerakhir = Date.now(); if (diam) jadwalPoll(true); }, { passive: true, capture: true }));
function jadwalPoll(segera) {
  clearTimeout(S.pollT); if (document.hidden || S.tayang) return;           // layar tayang punya putaran sendiri (tayang.js)
  const diam = Date.now() - aktifTerakhir > 120000;
  const ms = segera ? 600 : diam ? 90000 : S.me ? 20000 : sbConf() ? 15000 : 30000;
  S.pollT = setTimeout(() => { pollNow(); jadwalPoll(); }, ms);
}
function pollNow() {
  if (document.hidden) return;
  if (S.me && S.a) { if (S.pend) return; api('admin.ver').then(r => { if (r && r.success && r.data.ver !== S.ver && !S.pend && !$('#modalRoot .modal-bg')) reloadAdmin(); }).catch(() => {}); }
  else ambilBoot(S.ver).then(r => { if (r && r.boot) { bootSimpan(r.boot); setData(r.boot); } }).catch(() => {});
}
function cekDariUrl() {
  let k = ''; try { k = new URLSearchParams(location.search).get('cek') || ''; } catch (e) {}
  if (!k) { const m = /[#&]cek=([^&]+)/.exec(location.hash || ''); if (m) k = decodeURIComponent(m[1]); }
  return String(k).replace(/[^\w.\-\/]/g, '').slice(0, 80);
}
function layarKonfigurasi() {
  $('#app').innerHTML = '<div class="wrap" style="padding:48px 16px"><div class="card-sk edge-red" style="max-width:640px;margin:auto"><h2>' + ic('plug') + ' Konfigurasi belum lengkap</h2><p>Buka berkas <b>js/config.js</b> lalu isi <code>GAS_URL</code> dengan URL Web App Apps Script yang berakhiran <code>/exec</code>.</p><pre style="white-space:pre-wrap;background:var(--inset);padding:12px;border-radius:8px">window.APP_CONFIG = {\n  GAS_URL: \'https://script.google.com/macros/s/ID_DEPLOYMENT/exec\'\n};</pre><p class="muted">Setelah disimpan dan di-push ke GitHub, muat ulang halaman ini (Ctrl + Shift + R).</p></div></div>';
}
async function init() {
  document.documentElement.dataset.theme = lsGet('skp_theme') || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  if (!KONFIG_OK) { layarKonfigurasi(); return; }
  const ck = cekDariUrl(), ty = tayangDariUrl();
  if (ty) tayangMulai(ty);
  let mulai = false;
  const start = b => {
    mulai = true; $$('#app > :not(section.view)').forEach(n => n.remove());   // buang kerangka muat awal
    setData(b); navigateTo(ty ? 'tayang' : ck ? 'verifikasi' : 'beranda', ck ? { id: ck } : {}, { noHist: true });
    if (S.token && !ty) api('auth.me').then(r => { if (r && r.success) { S.me = r.data.me; const bt = $('.nav-tools [data-nav="login"]'); if (bt) bt.setAttribute('aria-label', 'Buka panel panitia'); } else if (r && r.code === 'AUTH') { S.token = null; lsDel('skp_tok'); } }).catch(() => {});
  };
  // 1) Tampil instan dari salinan lokal (0 ms), 2) segarkan di latar dari Supabase / Apps Script
  lsDel(BOOTK);                                          // salinan lama v5.0 di localStorage
  const lokal = await bootLokal();
  if (lokal) start(lokal);
  else $('#app').innerHTML = '<div class="wrap"><div class="skel" style="height:220px"></div><div class="skel" style="height:120px;margin-top:16px"></div><div class="skel" style="height:120px;margin-top:16px"></div></div>';
  const muatBoot = () => ambilBoot(lokal ? lokal.ver : '').then(r => {
    if (r.boot) { bootSimpan(r.boot); if (mulai) setData(r.boot); else start(r.boot); }
  }).catch(e => {
    if (mulai) return;
    $('#app').innerHTML = '<div class="wrap">' + empty('wifi-off', e.message) + '<div style="text-align:center;margin-top:12px"><button class="btn-sk btn-navy" data-act="muatUlangBoot">' + ic('arrow-repeat') + ' Coba lagi</button></div></div>';
  });
  ACT.muatUlangBoot = () => { $('#app').innerHTML = '<div class="wrap"><div class="skel" style="height:220px"></div></div>'; muatBoot(); };
  muatBoot();
  if (S.ak.token && !ty) akLoad().then(ok => { if (!ok) akClear(); });
  jadwalPoll();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { pollNow(); jadwalPoll(); } else clearTimeout(S.pollT); });
}

/* ════════════════════════════════════════════════════════════════════
   PENGGERAK OLAHRAGA INDONESIA — modul multi-cabor (publik)
   ════════════════════════════════════════════════════════════════════ */

/* ── Pustaka pihak ketiga dimuat saat dibutuhkan (QR, Excel) ── */
const LIBS = { qr: ['https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', () => window.qrcode], xlsx: ['https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', () => window.XLSX] };
const _libP = {};
function needLib(n) {
  const L = LIBS[n]; if (L[1]()) return Promise.resolve(L[1]());
  return _libP[n] = _libP[n] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = L[0]; s.async = true; s.onload = () => L[1]() ? ok(L[1]()) : no(new Error('Pustaka ' + n + ' gagal dimuat.')); s.onerror = () => { delete _libP[n]; no(new Error('Tidak dapat memuat pustaka ' + n + '. Periksa koneksi internet.')); }; document.head.appendChild(s); });
}
function logoImg() { if (S_IMG.__logo || !LOGO_L) return Promise.resolve(); return new Promise(ok => { const im = new Image(); im.onload = () => { S_IMG.__logo = im; ok(); }; im.onerror = () => ok(); im.src = LOGO_L; }); }
const appUrl = () => set('url_verifikasi') || (S.d && S.d.appUrl) || (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : '');
function qrUrl(no, kode) { const c = no + (kode ? '.' + kode : ''), b = appUrl(); return b ? b + (b.indexOf('?') >= 0 ? '&' : '?') + 'cek=' + encodeURIComponent(c) : c; }
function drawQR(c, text, x, y, size) {
  if (!window.qrcode || !text) return;
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), m = size / (n + 2);
  c.save(); c.fillStyle = '#fff'; c.fillRect(x, y, size, size); c.fillStyle = '#111';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(Math.floor(x + (k + 1) * m), Math.floor(y + (r + 1) * m), Math.ceil(m), Math.ceil(m));
  c.restore();
}
function qrSvg(text, px) { if (!window.qrcode) return ''; const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); return q.createSvgTag({ cellSize: Math.max(2, Math.floor((px || 160) / (n + 4))), margin: 2, scalable: true }); }

/* ── Domain multi-cabor ── */
const FMT_L = { terukur: 'Terukur (waktu/jarak/beban)', bracket: 'Sistem gugur (bagan)', skor: 'Penilaian juri / poin', liga: 'Kompetisi / liga' };
const FMT_I = { terukur: 'stopwatch', bracket: 'diagram-3', skor: 'clipboard2-data', liga: 'table' };
const JENJANG = [['SD', 'SD', 1, 6], ['SMP', 'SMP', 7, 9], ['SMA', 'SMA/SMK', 10, 12]];
const cabOf = k => (k && IX.cab && IX.cab[k.CaborID]) || {};
function fmtOf(k) {
  if (!k) return 'bracket'; if (k.Format) return k.Format; const c = cabOf(k), t = c.Tipe || '';
  if (t === 'campuran' || !t) return /randori|kumite|kyorugi|tanding|sanda|judo/i.test(k.Jenis + ' ' + k.Nama) ? 'bracket' : 'skor';
  return t;
}
const satuanOf = k => k.Satuan || cabOf(k).Satuan || (fmtOf(k) === 'terukur' ? 'waktu' : 'poin');
const arahOf = k => k.Arah || (satuanOf(k) === 'waktu' ? 'asc' : cabOf(k).Arah || 'desc');
const nomorNama = k => String((k && k.Nama) || '').split(' · ').pop();
const arenaOf = k => { const m = /arena:(\S+)/.exec(cabOf(k).Atribut || ''); return m ? m[1] : 'Arena'; };
const cabIcon = c => ic((c && c.Ikon) || 'trophy');
const cabPill = c => c && c.ID ? '<span class="cab-pill" style="--cc:' + esc(c.Warna || '#2F7A5C') + '">' + cabIcon(c) + ' ' + esc(c.Nama) + '</span>' : '';
const evKats = e => S.d.kategori.filter(k => k.EventID === e.ID);
function evCabor(e) { const ids = String(e.CaborIDs || '').split(',').map(x => x.trim()).filter(Boolean); if (ids.length) return ids; return Array.from(new Set(evKats(e).map(k => k.CaborID).filter(Boolean))); }
function evJenjang(e) {
  const j = String(e.Jenjang || '').split(',').map(x => x.trim()).filter(Boolean); if (j.length) return j;
  const o = {}; evKats(e).forEach(k => JENJANG.forEach(J => { if (+(k.KelasMin || 1) <= J[3] && +(k.KelasMax || 12) >= J[2]) o[J[0]] = 1; })); return JENJANG.map(J => J[0]).filter(x => o[x]);
}
const evStat = e => e.Status === 'berlangsung' ? 'live' : e.Status === 'selesai' ? 'arsip' : regOpen(e) ? 'open' : 'akan';
const sisaKuota = e => num(e.Kuota) ? Math.max(0, num(e.Kuota) - (S.d.reg[e.ID] || 0)) : null;
const mapsUrl = e => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(e.Lat && e.Lng ? e.Lat + ',' + e.Lng : (e.Alamat || e.Lokasi || ''));
function fmtWaktu(s) { s = num(s); const m = Math.floor(s / 60), r = s - m * 60; return m ? m + ':' + r.toFixed(2).padStart(5, '0') : r.toFixed(2); }
function fmtHasil(x, k) { if (x.HasilNum === '' || x.HasilNum === undefined) return x.Hasil || ''; const st = satuanOf(k); return st === 'waktu' ? fmtWaktu(x.HasilNum) : st === 'jarak' ? num(x.HasilNum).toFixed(2) + ' m' : st === 'beban' ? num(x.HasilNum) + ' kg' : String(+num(x.HasilNum).toFixed(3)); }
const instOf = p => p ? ((IX.sek[p.SekolahID] || {}).Nama || '') : '';
const klubOf = p => p ? ((IX.doj[p.DojoID] || {}).Nama || '') : '';
function parseJ(s) { try { return JSON.parse(s || '{}') || {}; } catch (e) { return {}; } }

/** Entri sah per nomor (perorangan atau tim) — sumber publik (ikut) atau panel (Pendaftaran). */
function entriesOf(kid, admin, inclMenunggu) {
  const k = katOf(kid), tim = isTim(k), out = {}, akunNm = {};
  const src = admin ? S.a.Pendaftaran.filter(r => r.Status === 'disetujui' || (inclMenunggu && (r.Status === 'menunggu' || r.Status === 'revisi'))).map(r => ({ p: r.PesertaID, k: r.KategoriIDs, t: r.Tim, ai: r.AkunID, a: ((S.a.Akun || []).find(x => x.ID === r.AkunID) || {}).Nama || '', n: r.Entry, r: r.Roster })) : (S.d.ikut || []);
  src.forEach(r => {
    if (String(r.k).split(',').indexOf(kid) < 0) return; const p = IX.pes[r.p] || (admin ? S.a.Peserta.find(x => x.ID === r.p) : null) || { ID: r.p, Nama: r.p }, en = parseJ(r.n)[kid] || '';
    if (tim) { const lb = parseJ(r.t)[kid] || 'A', key = 'T:' + (r.ai || r.a) + ':' + lb; akunNm[key] = r.a; const o = out[key] = out[key] || { key, nama: (r.a || 'Tim') + (/^Luar:/.test(lb) ? '' : ' ' + lb), inst: r.a || '', members: [], entry: '', tim: lb, roster: {} }; o.members.push(p.ID); if (en && !o.entry) o.entry = en; o.roster[p.ID] = parseJ(r.r)[kid] || {}; }
    else out[p.ID] = { key: p.ID, nama: p.Nama, inst: instOf(p) || p.SekolahNama || '', klub: klubOf(p), members: [p.ID], entry: en, tim: '' };
  });
  return Object.values(out);
}
const entryName = (key, m, side) => { if (m && m[side + 'Label']) return m[side + 'Label']; const p = IX.pes[key]; return p ? p.Nama : key ? String(key).replace(/^T:[^:]*:/, 'Tim ') : '—'; };
const skNama = x => x.Tim || entryName(x.PesertaID);
const entryInst = key => { const p = IX.pes[key]; return p ? [instOf(p), klubOf(p)].filter(Boolean).join(' • ') : ''; };

/* ── Hitung mundur & kalender (.ics) ── */
const cdHtml = (end, big) => '<span class="cd-mini' + (big ? ' big' : '') + '" data-cd="' + esc(end) + '"><b>--</b>h <b>--</b>j <b>--</b>m <b>--</b>d</span>';
function tickCd() {
  $$('[data-cd]').forEach(el => {
    const end = new Date(el.dataset.cd + (el.dataset.cd.length <= 10 ? 'T23:59:59+07:00' : '')).getTime(); let s = Math.max(0, Math.floor((end - Date.now()) / 1000));
    const b = el.querySelectorAll('b'); if (b.length < 4) return; const p = n => String(n).padStart(2, '0');
    b[0].textContent = Math.floor(s / 86400); b[1].textContent = p(Math.floor(s % 86400 / 3600)); b[2].textContent = p(Math.floor(s % 3600 / 60)); b[3].textContent = p(s % 60);
    if (!s) el.classList.add('done');
  });
}
const cdStart = () => { tickCd(); every(tickCd, 1000); };
ACT.ics = el => {
  const e = IX.ev[el.dataset.id]; if (!e) return; const d = x => String(x || '').replace(/-/g, ''), nx = x => { const t = new Date((x || e.TglMulai) + 'T12:00:00'); t.setDate(t.getDate() + 1); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
  const q = s => String(s || '').replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const ev = (uid, a, b, sum, desc) => ['BEGIN:VEVENT', 'UID:' + uid + '@penggerakolahraga', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART;VALUE=DATE:' + d(a), 'DTEND;VALUE=DATE:' + nx(b || a), 'SUMMARY:' + q(sum), 'LOCATION:' + q(e.Lokasi + (e.Alamat ? ', ' + e.Alamat : '')), 'DESCRIPTION:' + q(desc), 'END:VEVENT'];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Penggerak Olahraga Indonesia//ID', 'CALSCALE:GREGORIAN'].concat(ev(e.ID, e.TglMulai, e.TglSelesai, e.Nama, (e.Deskripsi || '') + '\n' + mapsUrl(e)));
  if (e.DaftarSampai && regOpen(e)) lines.push.apply(lines, ev(e.ID + '-reg', e.DaftarSampai, e.DaftarSampai, 'Batas pendaftaran: ' + e.Nama, 'Daftar melalui ' + (set('nama_situs') || SITE)));
  if (e.TglTM) lines.push.apply(lines, ev(e.ID + '-tm', e.TglTM, e.TglTM, 'Technical Meeting: ' + e.Nama, ''));
  lines.push('END:VCALENDAR'); saveBlob(new Blob([lines.join('\r\n')], { type: 'text/calendar' }), (e.Kode || 'event') + '.ics'); toast('File kalender diunduh — buka untuk menambahkan ke Google/Apple Calendar.', 'ok');
};

/* ── Kartu event (hub) ── */
function evCard(e) {
  const cab = evCabor(e).map(id => IX.cab[id]).filter(Boolean), jj = evJenjang(e), st = evStat(e), sisa = sisaKuota(e);
  return '<article class="card-sk hov ev-card" data-st="' + st + '">' + (e.Poster ? '<div class="ev-poster"><img alt="" loading="lazy" src="' + esc(imgUrl(e.Poster, 640)) + '"></div>' : '') +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + evBadge(e) + regBadge(e) + (e.Tingkat ? '<span class="pill pill-gray">' + esc(e.Tingkat) + '</span>' : '') + '</div>' +
    '<h3>' + esc(e.Nama) + '</h3><div class="ev-cabs">' + cab.slice(0, 4).map(cabPill).join('') + (cab.length > 4 ? '<span class="cab-pill">+' + (cab.length - 4) + '</span>' : '') + jj.map(j => '<span class="pill pill-gray">' + esc(j) + '</span>').join('') + '</div>' +
    '<div class="muted" style="font-size:13px;display:grid;gap:4px">' + '<span>' + ic('calendar3') + ' ' + esc(frange(e.TglMulai, e.TglSelesai)) + '</span><a class="ev-loc" href="' + esc(mapsUrl(e)) + '" target="_blank" rel="noopener">' + ic('geo-alt') + ' ' + esc(e.Lokasi) + ' ' + ic('box-arrow-up-right') + '</a></div>' +
    (st === 'open' && e.DaftarSampai ? '<div class="ev-cd"><span class="muted">Pendaftaran ditutup dalam</span>' + cdHtml(e.DaftarSampai) + '</div>' : '') +
    (sisa !== null && st !== 'arsip' ? '<div>' + quotaBar(e) + '<div class="muted" style="font-size:12px;margin-top:4px">Sisa kuota <b>' + sisa + '</b> atlet</div></div>' : '') +
    '<div style="margin-top:auto;display:flex;gap:8px;flex-wrap:wrap"><button class="btn-sk btn-ghost btn-sm" style="flex:1" data-nav="event-detail" data-id="' + esc(e.ID) + '">Detail ' + ic('chevron-right') + '</button>' + (st === 'open' ? '<button class="btn-sk btn-red btn-sm" data-nav="daftar" data-ev="' + esc(e.ID) + '">Daftar</button>' : st === 'live' || st === 'arsip' ? '<button class="btn-sk btn-green btn-sm" data-nav="jadwal" data-ev="' + esc(e.ID) + '">' + ic('broadcast') + ' Hasil</button>' : '') + '<button class="icon-btn sm" data-act="ics" data-id="' + esc(e.ID) + '" aria-label="Tambah ke kalender" title="Tambah ke kalender">' + ic('calendar-plus') + '</button></div></article>';
}

/* ── Ticker hasil terbaru lintas cabor ── */
function tickerItems(n) {
  const it = [];
  S.d.pertandingan.filter(m => m.Status === 'selesai' || m.Status === 'live').forEach(m => { const k = katOf(m.KategoriID); it.push({ t: (m.Tanggal || '') + (m.Jam || ''), live: m.Status === 'live', h: '<b>' + esc(cabOf(k).Nama || nomorNama(k)) + '</b> ' + esc(nomorNama(k)) + ' · ' + esc(entryName(m.AkaID, m, 'Aka')) + ' <span class="tk-sc">' + esc(m.SkorAka || 0) + '–' + esc(m.SkorShiro || 0) + '</span> ' + esc(entryName(m.ShiroID, m, 'Shiro')) }); });
  (S.d.skor || []).filter(x => x.Rank === '1').forEach(x => { const k = katOf(x.KategoriID); it.push({ t: x.Diperbarui || '', h: '<b>' + esc(cabOf(k).Nama || '') + '</b> ' + esc(nomorNama(k)) + ' ' + esc(k.Grup || '') + ' · 🥇 ' + esc(skNama(x)) + ' <span class="tk-sc">' + esc(fmtHasil(x, k)) + '</span>' + (x.Rekor ? ' <span class="mr">MR</span>' : '') }); });
  return it.sort((a, b) => (b.live - a.live) || (b.t < a.t ? -1 : 1)).slice(0, n || 14);
}
function tickerHtml() { const it = tickerItems(); if (!it.length) return ''; const row = it.map(x => '<span class="tk-i">' + (x.live ? '<span class="pill pill-live"><span class="dot"></span>Live</span> ' : '') + x.h + '</span>').join(''); return '<div class="ticker" role="marquee" aria-label="Hasil terbaru"><span class="tk-lbl">' + ic('broadcast') + ' HASIL TERKINI</span><div class="tk-vp"><div class="tk-tr">' + row + row + '</div></div></div>'; }

/* ══ BERANDA — Event Hub ══ */
ROUTES.beranda = {
  title: 'Beranda',
  render(el) {
    const d = S.d, all = d.event.slice().sort((a, b) => a.TglMulai < b.TglMulai ? -1 : 1);
    const hl = all.filter(e => evStat(e) === 'open').sort((a, b) => (a.DaftarSampai || a.TglMulai) < (b.DaftarSampai || b.TglMulai) ? -1 : 1)[0] || all.find(e => evStat(e) === 'live') || all.find(e => evStat(e) === 'akan') || all[all.length - 1];
    const f = S.ui.hub = S.ui.hub || { st: '', jj: '', cab: '' };
    const caborAktif = d.cabor.filter(c => all.some(e => evCabor(e).indexOf(c.ID) >= 0));
    const news = d.berita.slice().sort((a, b) => (b.Sematkan === 'TRUE') - (a.Sematkan === 'TRUE') || (b.Tanggal < a.Tanggal ? -1 : 1)).slice(0, 3);
    const nAtlet = new Set((d.ikut || []).map(x => x.p)).size || d.peserta.length, nSek = new Set((d.ikut || []).map(x => (IX.pes[x.p] || {}).SekolahID).filter(Boolean)).size || d.sekolah.length;
    const rek = (d.rekor || []).filter(r => r.Status === 'aktif').sort((a, b) => b.Tanggal < a.Tanggal ? -1 : 1).slice(0, 4);
    const sisa = hl ? sisaKuota(hl) : null;
    el.innerHTML = '<section class="hero hero-poi"><div class="hero-in"><div><div class="hero-brand"><img alt="" src="' + esc(LOGO_L) + '"><span class="pill pill-gold">Kejuaraan Olahraga Pelajar</span></div><h1 style="margin-top:14px">' + esc(set('nama_situs') || SITE) + '<em>Saatnya pelajar beraksi</em></h1><p>' + esc(set('tagline')) + '</p><div class="actions">' +
      (hl && evStat(hl) === 'open' ? '<button class="btn-sk btn-red" data-nav="daftar" data-ev="' + esc(hl.ID) + '">' + ic('person-plus') + ' Daftar sekarang</button>' : '') + '<button class="btn-sk btn-ghost" data-nav="event">' + ic('calendar3') + ' Kalender event</button><button class="btn-sk btn-ghost" data-nav="jadwal">' + ic('broadcast') + ' Hasil & live</button></div>' +
      '<div class="aud">' + [['mortarboard', 'Guru olahraga', 'Daftarkan siswa sekolah sekaligus'], ['people', 'Pelatih klub', 'Klub, dojo, perguruan'], ['house-heart', 'Orang tua', 'Pendaftaran mandiri'], ['person-badge', 'Pelajar', 'Rekam jejak prestasi']].map(a => '<span>' + ic(a[0]) + '<b>' + a[1] + '</b><small>' + a[2] + '</small></span>').join('') + '</div></div>' +
      (hl ? '<div class="hero-card"><div class="eyebrow" style="color:#FEBD01">' + ic('lightning-charge') + ' Kejuaraan terdekat</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px">' + evBadge(hl) + regBadge(hl) + '</div><h3>' + esc(hl.Nama) + '</h3><div class="ev-cabs">' + evCabor(hl).map(id => cabPill(IX.cab[id])).join('') + '</div><div class="meta"><span>' + ic('calendar3') + ' ' + esc(frange(hl.TglMulai, hl.TglSelesai)) + '</span><a href="' + esc(mapsUrl(hl)) + '" target="_blank" rel="noopener">' + ic('geo-alt') + ' ' + esc(hl.Lokasi) + ' ' + ic('box-arrow-up-right') + '</a></div>' +
        (evStat(hl) === 'open' && hl.DaftarSampai ? '<div class="hc-cd"><small>Penutupan pendaftaran</small>' + cdHtml(hl.DaftarSampai, true) + '</div>' : '') + (sisa !== null ? '<div class="hc-q"><span>Sisa kuota</span><b>' + sisa + '</b><span>dari ' + esc(hl.Kuota) + ' atlet</span></div>' : '') +
        '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn-sk btn-gold btn-sm" data-nav="event-detail" data-id="' + esc(hl.ID) + '">Detail event ' + ic('arrow-right') + '</button><button class="btn-sk btn-ghost btn-sm" data-act="ics" data-id="' + esc(hl.ID) + '">' + ic('calendar-plus') + ' Simpan tanggal</button></div></div>' : '') + '</div></section>' +
      '<div class="stats"><div class="stat"><i class="bi bi-calendar-check"></i><div><b class="tab-num">' + all.length + '</b><span>Event tercatat</span></div></div><div class="stat"><i class="bi bi-grid-3x3-gap"></i><div><b class="tab-num">' + caborAktif.length + '</b><span>Cabang olahraga</span></div></div><div class="stat"><i class="bi bi-people"></i><div><b class="tab-num">' + nAtlet + '</b><span>Atlet pelajar</span></div></div><div class="stat"><i class="bi bi-mortarboard"></i><div><b class="tab-num">' + nSek + '</b><span>Sekolah</span></div></div></div>' + tickerHtml() +
      '<div class="wrap"><div class="sec-h"><div><div class="eyebrow">Event hub</div><h2>Kalender & direktori kejuaraan</h2></div><button class="link" data-nav="event">Semua event ' + ic('arrow-right') + '</button></div>' +
      '<div class="hub-f"><div class="chips">' + [['', 'Semua'], ['open', 'Open registration'], ['live', 'Sedang berlangsung'], ['akan', 'Akan datang'], ['arsip', 'Arsip']].map(x => '<button class="chip ' + (f.st === x[0] ? 'on' : '') + '" data-act="hubF" data-k="st" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div><div class="chips">' + [['', 'Semua jenjang']].concat(JENJANG.map(j => [j[0], j[1]])).map(x => '<button class="chip ' + (f.jj === x[0] ? 'on' : '') + '" data-act="hubF" data-k="jj" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div></div>' +
      (caborAktif.length ? '<div class="cab-grid">' + caborAktif.map(c => '<button class="cab-tile ' + (f.cab === c.ID ? 'on' : '') + '" style="--cc:' + esc(c.Warna || '#2F7A5C') + '" data-act="hubF" data-k="cab" data-v="' + (f.cab === c.ID ? '' : esc(c.ID)) + '">' + cabIcon(c) + '<span>' + esc(c.Nama) + '</span></button>').join('') + '</div>' : '') + '<div id="hubBody"></div>' +
      '<div class="sec-h"><div><div class="eyebrow">Live & hasil</div><h2>Hasil pertandingan terkini</h2></div><button class="link" data-nav="jadwal">Pusat hasil ' + ic('arrow-right') + '</button></div>' + latestResults(6) +
      '<div class="grid g2" style="margin-top:8px;align-items:start"><div><div class="sec-h" style="margin-top:12px"><div><div class="eyebrow">Klasemen</div><h2>Sekolah teratas</h2></div><button class="link" data-nav="klasemen">Lengkap ' + ic('arrow-right') + '</button></div>' + medalTable(sortMedal(standings('', 'sekolah')), 5) + '</div>' +
      '<div><div class="sec-h" style="margin-top:12px"><div><div class="eyebrow">Meet record</div><h2>Rekor kejuaraan</h2></div><button class="link" data-nav="rekor">Semua rekor ' + ic('arrow-right') + '</button></div>' + (rek.length ? '<div class="rek-list">' + rek.map(r => '<div class="rek-i">' + cabIcon(IX.cab[r.CaborID]) + '<div><b>' + esc(r.Nomor) + '</b> <span class="muted">' + esc(r.Grup) + ' · ' + (r.Gender === 'P' ? 'Putri' : r.Gender === 'L' ? 'Putra' : 'Campuran') + '</span><div class="muted" style="font-size:12px">' + esc(r.Atlet) + ' — ' + esc(r.Instansi) + '</div></div><span class="rek-v">' + esc(r.Hasil) + '</span></div>').join('') + '</div>' : empty('stopwatch', 'Rekor akan tercatat otomatis dari hasil cabor terukur.')) + '</div></div>' +
      '<div class="sec-h"><div><div class="eyebrow">Berita & pengumuman teknis</div><h2>Informasi terbaru</h2></div><button class="link" data-nav="berita">Arsip ' + ic('arrow-right') + '</button></div>' + (news.length ? '<div class="grid g3">' + news.map(newsCard).join('') + '</div>' : empty('newspaper', 'Belum ada berita.')) +
      portoTeaser() + unduhTeaser() + sponsorStrip() + '</div>';
    hubBody();
  },
  onShow() { cdStart(); }
};
function hubBody() {
  const b = $('#hubBody'); if (!b) return; const f = S.ui.hub;
  const l = S.d.event.filter(e => (!f.st || evStat(e) === f.st) && (!f.jj || evJenjang(e).indexOf(f.jj) >= 0) && (!f.cab || evCabor(e).indexOf(f.cab) >= 0)).sort((a, c) => { const o = { live: 0, open: 1, akan: 2, arsip: 3 }; return o[evStat(a)] - o[evStat(c)] || (evStat(a) === 'arsip' ? (a.TglMulai < c.TglMulai ? 1 : -1) : (a.TglMulai < c.TglMulai ? -1 : 1)); });
  b.innerHTML = l.length ? '<div class="grid g3">' + l.slice(0, 6).map(evCard).join('') + '</div>' + (l.length > 6 ? '<p style="text-align:center"><button class="btn-sk btn-ghost" data-nav="event">Lihat ' + (l.length - 6) + ' event lainnya</button></p>' : '') : empty('calendar-x', 'Tidak ada event untuk filter ini.');
  tickCd();
}
ACT.hubF = el => { S.ui.hub[el.dataset.k] = el.dataset.v; $$('[data-act="hubF"][data-k="' + el.dataset.k + '"]').forEach(b => b.classList.toggle('on', b === el && (el.dataset.k !== 'cab' || !!el.dataset.v))); if (el.dataset.k === 'cab') mount('beranda', true); else hubBody(); };
function latestResults(n) {
  const ms = recentMatches('', n), sk = (S.d.skor || []).filter(x => x.Rank && +x.Rank <= 3).sort((a, b) => b.Diperbarui < a.Diperbarui ? -1 : 1);
  const kat = {}; sk.forEach(x => { (kat[x.KategoriID] = kat[x.KategoriID] || []).push(x); });
  const kc = Object.keys(kat).slice(0, 3);
  return (kc.length ? '<div class="grid g3" style="margin-bottom:14px">' + kc.map(kid => { const k = katOf(kid), l = kat[kid].sort((a, b) => +a.Rank - +b.Rank); return '<div class="card-sk res-mini"><div style="display:flex;justify-content:space-between;gap:8px">' + cabPill(cabOf(k)) + '<span class="pill pill-gray">' + esc(k.Grup || '') + '</span></div><h3 style="font-size:18px;margin:8px 0">' + esc(nomorNama(k)) + '</h3>' + l.map(x => '<div class="sum-row"><span><span class="rank g' + x.Rank + '">' + x.Rank + '</span> ' + esc(skNama(x)) + '</span><b class="tab-num">' + esc(fmtHasil(x, k)) + (x.Rekor ? ' <span class="mr">MR</span>' : '') + '</b></div>').join('') + '<button class="link" data-nav="jadwal" data-id="' + esc(kid) + '">Hasil lengkap ' + ic('arrow-right') + '</button></div>'; }).join('') + '</div>' : '') + (ms.length ? resultRows(ms) : kc.length ? '' : empty('clipboard-data', 'Belum ada hasil pertandingan.'));
}
function unduhTeaser() {
  const u = (S.d.unduhan || []).slice().sort((a, b) => (+a.Urut || 99) - (+b.Urut || 99) || (b.Tanggal < a.Tanggal ? -1 : 1)).slice(0, 4); if (!u.length) return '';
  return '<div class="sec-h"><div><div class="eyebrow">Download center</div><h2>Regulasi & dokumen resmi</h2></div><button class="link" data-nav="unduhan">Pusat unduhan ' + ic('arrow-right') + '</button></div><div class="grid g4 dl-grid">' + u.map(dlCard).join('') + '</div>';
}
function sponsorStrip() {
  const sp = (S.d.sponsor || []).slice().sort((a, b) => (+a.Urut || 99) - (+b.Urut || 99)); if (!sp.length) return '';
  return '<div class="sec-h"><div><div class="eyebrow">Mitra & sponsor</div><h2>Didukung oleh</h2></div><button class="link" data-nav="tentang" data-tab="mitra">Kerja sama ' + ic('arrow-right') + '</button></div><div class="sp-strip">' + sp.map(x => '<a class="sp-i t-' + esc(x.Tier) + '" ' + (x.Url ? 'href="' + esc(x.Url) + '" target="_blank" rel="noopener"' : '') + ' title="' + esc(x.Nama) + '">' + (x.Logo ? '<img alt="' + esc(x.Nama) + '" loading="lazy" src="' + esc(imgUrl(x.Logo, 240)) + '">' : '<b>' + esc(x.Nama) + '</b>') + '</a>').join('') + '</div>';
}

/* ══ KALENDER & DIREKTORI EVENT ══ */
ROUTES.event = {
  title: 'Kalender Event',
  render(el) {
    const f = S.ui.evf = S.ui.evf || { st: '', jj: '', cab: '', q: '', view: 'list', bln: ((S.d.event.filter(e => (e.TglSelesai || e.TglMulai) >= today()).sort((a, b) => a.TglMulai < b.TglMulai ? -1 : 1)[0] || {}).TglMulai || today()).slice(0, 7) };
    const cabs = S.d.cabor.filter(c => S.d.event.some(e => evCabor(e).indexOf(c.ID) >= 0));
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('calendar3') + ' ' + S.d.event.length + ' event</div><h1>Kalender & direktori event</h1><p>Filter kejuaraan berdasarkan status, jenjang pendidikan, dan cabang olahraga.</p></div>' +
      '<div class="card-sk" style="margin-bottom:16px;display:grid;gap:10px"><div class="filters" style="margin:0"><input class="in" type="search" placeholder="Cari nama event / lokasi…" data-in="evq" value="' + esc(f.q) + '" aria-label="Cari event"><select class="in" data-ch="evf" data-k="st" aria-label="Status">' + selOpts([['open', 'Open registration'], ['live', 'Sedang berlangsung (Live)'], ['akan', 'Akan datang'], ['arsip', 'Arsip / selesai']], f.st, 'Semua status') + '</select><select class="in" data-ch="evf" data-k="jj" aria-label="Jenjang">' + selOpts(JENJANG.map(j => [j[0], j[1]]), f.jj, 'Semua jenjang') + '</select><select class="in" data-ch="evf" data-k="cab" aria-label="Cabang olahraga">' + selOpts(cabs.map(c => [c.ID, c.Nama]), f.cab, 'Semua cabor') + '</select></div>' +
      '<div class="seg" role="tablist"><button class="' + (f.view === 'list' ? 'on' : '') + '" data-act="evView" data-v="list">' + ic('grid') + ' Direktori</button><button class="' + (f.view === 'cal' ? 'on' : '') + '" data-act="evView" data-v="cal">' + ic('calendar-month') + ' Kalender</button></div></div><div id="evBody"></div></div>';
    evBody();
  },
  onShow() { cdStart(); }
};
const evFilt = () => { const f = S.ui.evf, q = f.q.toLowerCase(); return S.d.event.filter(e => (!f.st || evStat(e) === f.st) && (!f.jj || evJenjang(e).indexOf(f.jj) >= 0) && (!f.cab || evCabor(e).indexOf(f.cab) >= 0) && (!q || (e.Nama + ' ' + e.Lokasi + ' ' + (e.Seri || '')).toLowerCase().includes(q))); };
function evBody() {
  const b = $('#evBody'); if (!b) return; const f = S.ui.evf, l = evFilt();
  if (f.view === 'cal') { b.innerHTML = calHtml(l, f.bln); return; }
  const grp = {}; l.sort((a, c) => a.TglMulai < c.TglMulai ? -1 : 1).forEach(e => { const k = evStat(e) === 'arsip' ? 'arsip' : (e.TglMulai || '').slice(0, 7); (grp[k] = grp[k] || []).push(e); });
  const keys = Object.keys(grp).filter(k => k !== 'arsip').sort().concat(grp.arsip ? ['arsip'] : []);
  b.innerHTML = l.length ? keys.map(k => '<div class="sec-h" style="margin-top:10px"><h2 style="font-size:22px">' + (k === 'arsip' ? 'Arsip kejuaraan' : esc(BLN_P[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4))) + '</h2><span class="muted">' + grp[k].length + ' event</span></div><div class="grid g3">' + (k === 'arsip' ? grp[k].reverse() : grp[k]).map(evCard).join('') + '</div>').join('') : empty('calendar-x', 'Tidak ada event yang cocok.');
  tickCd();
}
const BLN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function calHtml(list, ym) {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1, first = new Date(y, m, 1), start = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), td = today();
  const iso = d => y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  let cells = ''; for (let i = 0; i < start; i++) cells += '<div class="cal-c off"></div>';
  for (let d = 1; d <= days; d++) {
    const t = iso(d), evs = list.filter(e => e.TglMulai <= t && (e.TglSelesai || e.TglMulai) >= t), dl = list.filter(e => e.DaftarSampai === t && regOpen(e));
    cells += '<div class="cal-c' + (t === td ? ' now' : '') + '"><span class="cal-d">' + d + '</span>' + evs.map(e => '<button class="cal-e s-' + evStat(e) + '" data-nav="event-detail" data-id="' + esc(e.ID) + '" title="' + esc(e.Nama) + '">' + esc(e.Kode || e.Nama) + '</button>').join('') + dl.map(e => '<span class="cal-dl" title="Batas pendaftaran ' + esc(e.Nama) + '">' + ic('alarm') + ' tutup daftar</span>').join('') + '</div>';
  }
  const pv = new Date(y, m - 1, 1), nx = new Date(y, m + 1, 1), k = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  return '<div class="card-sk"><div class="cal-h"><button class="icon-btn" data-act="calNav" data-v="' + k(pv) + '" aria-label="Bulan sebelumnya">' + ic('chevron-left') + '</button><h3>' + BLN_P[m] + ' ' + y + '</h3><button class="icon-btn" data-act="calNav" data-v="' + k(nx) + '" aria-label="Bulan berikutnya">' + ic('chevron-right') + '</button></div><div class="cal-g">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(x => '<div class="cal-w">' + x + '</div>').join('') + cells + '</div><div class="cal-lg"><span class="cal-e s-open">Open registration</span><span class="cal-e s-live">Live</span><span class="cal-e s-akan">Akan datang</span><span class="cal-e s-arsip">Arsip</span></div></div>';
}
INP.evf = el => { S.ui.evf[el.dataset.k] = el.value; evBody(); };
INP.evq = debounce(el => { S.ui.evf.q = el.value; evBody(); }, 180);
ACT.evView = el => { S.ui.evf.view = el.dataset.v; mount('event', true); };
ACT.calNav = el => { S.ui.evf.bln = el.dataset.v; evBody(); };

/* ══ DETAIL EVENT ══ */
ROUTES['event-detail'] = {
  title: 'Detail Event', fresh: true,
  render(el, p) {
    const e = IX.ev[p.id || S.ui.evId]; if (!e) { el.innerHTML = '<div class="wrap">' + empty('calendar-x', 'Event tidak ditemukan.') + '</div>'; return; }
    S.ui.evId = e.ID; const tab = p.tab || (S.ui.evdFor === e.ID && S.ui.evdTab) || 'info'; S.ui.evdTab = tab; S.ui.evdFor = e.ID;
    const kats = evKats(e), st = evStat(e), sisa = sisaKuota(e), cabs = evCabor(e).map(id => IX.cab[id]).filter(Boolean), dl = (S.d.unduhan || []).filter(u => u.EventID === e.ID);
    const tabs = [['info', 'Info & regulasi'], ['nomor', 'Nomor pertandingan'], ['unduh', 'Unduhan' + (dl.length ? ' (' + dl.length + ')' : '')], ['acara', 'Jadwal acara'], ['hasil', 'Start list & hasil'], ['klasemen', 'Klasemen'], ['peta', 'Venue & akses'], ['galeri', 'Galeri']];
    let body = '';
    if (tab === 'info') body = '<div class="card-sk" style="margin-bottom:16px"><h3>Ketentuan umum</h3><div class="kv-grid">' + [['Penyelenggara', e.Penyelenggara || set('nama_situs')], ['Tingkat', e.Tingkat], ['Jenjang', evJenjang(e).join(', ')], ['Batas usia', (e.UsiaMin || 6) + '–' + (e.UsiaMax || 18) + ' tahun'], ['Maks. nomor / atlet', e.MaksNomor || 2], ['Nomor wajib', e.WajibJenis || '—'], ['Batas pendaftaran', e.DaftarSampai ? fdate(e.DaftarSampai) + ' 23.59 WIB' : '—'], ['Batas pembayaran', e.BayarSampai ? fdate(e.BayarSampai) : 'Mengikuti jatuh tempo tagihan'], ['Technical meeting', e.TglTM ? fdate(e.TglTM) : 'Diumumkan kemudian']].map(x => '<div><small>' + x[0] + '</small><b>' + esc(x[1] || '—') + '</b></div>').join('') + '</div></div><div class="card-sk"><h3>Pedoman resmi</h3><div class="prose">' + esc(e.Pedoman || 'Belum ada pedoman.') + '</div></div>';
    if (tab === 'nomor') body = nomorTable(kats);
    if (tab === 'acara') body = acaraPublikHtml(e);
    if (tab === 'unduh') body = dl.length ? '<div class="grid g2 dl-grid">' + dl.map(dlCard).join('') + '</div>' : empty('folder2-open', 'Belum ada dokumen untuk event ini.');
    if (tab === 'hasil') { S.ui.hz = S.ui.hz || {}; S.ui.hz.ev = e.ID; body = '<div class="hz-body"></div>'; }
    if (tab === 'klasemen') body = '<div class="seg" style="margin-bottom:12px">' + [['sekolah', 'Sekolah'], ['dojo', 'Klub / dojo'], ['atlet', 'Atlet']].map(x => '<button class="' + ((S.ui.evdBy || 'sekolah') === x[0] ? 'on' : '') + '" data-act="evdBy" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' + medalTable(sortMedal(standings(e.ID, S.ui.evdBy || 'sekolah')), 30);
    if (tab === 'peta') { const dest = e.Lat && e.Lng ? e.Lat + ',' + e.Lng : e.Alamat || e.Lokasi; body = '<div class="split"><div><iframe class="map" loading="lazy" title="Peta lokasi ' + esc(e.Lokasi) + '" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=' + encodeURIComponent(dest) + '&output=embed"></iframe></div><div class="card-sk"><h3>Venue</h3><p><b>' + esc(e.Lokasi) + '</b><br><span class="muted">' + esc(e.Alamat) + '</span></p><p class="prose muted">' + esc(set('teks_transportasi')) + '</p><a class="btn-sk btn-navy btn-block" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest) + '">' + ic('sign-turn-right') + ' Rute dari lokasi Anda</a><a class="btn-sk btn-out btn-block" style="margin-top:8px" target="_blank" rel="noopener" href="' + esc(mapsUrl(e)) + '">' + ic('map') + ' Buka di Google Maps</a></div></div>'; }
    if (tab === 'galeri') { const g = S.d.dokumentasi.filter(x => x.EventID === e.ID); body = g.length ? galGrid(g) : empty('images', 'Belum ada dokumentasi untuk event ini.'); }
    el.innerHTML = '<div class="hero" style="padding:0"><div class="hero-in" style="padding-bottom:36px;grid-template-columns:1fr"><div><div class="crumb" style="color:#D6EADF"><a data-act="back" href="javascript:void(0)" style="color:#D6EADF">' + ic('arrow-left') + ' Kembali</a></div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">' + (e.Seri ? '<span class="pill pill-gold">' + esc(e.Seri) + '</span>' : '') + evBadge(e) + regBadge(e) + '</div><h1>' + esc(e.Nama) + '</h1><div class="ev-cabs" style="margin-top:10px">' + cabs.map(cabPill).join('') + evJenjang(e).map(j => '<span class="pill pill-gold">' + esc(j) + '</span>').join('') + '</div><div style="display:flex;gap:18px;flex-wrap:wrap;margin-top:14px;color:#D6EADF"><span>' + ic('calendar3') + ' ' + esc(frange(e.TglMulai, e.TglSelesai)) + '</span><a style="color:#D6EADF" target="_blank" rel="noopener" href="' + esc(mapsUrl(e)) + '">' + ic('geo-alt') + ' ' + esc(e.Lokasi) + ' ' + ic('box-arrow-up-right') + '</a></div></div></div></div>' +
      '<div class="wrap"><div class="split"><div><div class="tabs" role="tablist">' + tabs.map(t => '<button role="tab" class="' + (tab === t[0] ? 'on' : '') + '" data-act="evdTab" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' + (e.Deskripsi && tab === 'info' ? '<p class="prose" style="margin-top:0">' + esc(e.Deskripsi) + '</p>' : '') + body + '</div>' +
      '<aside><div class="card-sk edge-red reg-box"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">' + regBadge(e) + evBadge(e) + '</div>' + (st === 'open' && e.DaftarSampai ? '<div class="hc-cd light"><small>Pendaftaran ditutup dalam</small>' + cdHtml(e.DaftarSampai, true) + '</div>' : '') +
      (num(e.BiayaAtlet) ? '<div class="sum-row"><span>Kontribusi per atlet</span><b class="tab-num">' + fmtRp(e.BiayaAtlet) + '</b></div>' : '') + (kats.some(k => num(k.Biaya)) ? '<div class="sum-row"><span>Biaya per nomor</span><b>lihat tab Nomor</b></div>' : '') + '<div class="sum-row"><span>Nomor dipertandingkan</span><b>' + kats.length + '</b></div>' + (sisa !== null ? '<div class="sum-row"><span>Sisa kuota</span><b>' + sisa + ' / ' + esc(e.Kuota) + ' atlet</b></div>' : '') + '<div style="margin:14px 0">' + quotaBar(e) + '</div>' +
      (st === 'open' ? '<button class="btn-sk btn-red btn-block" data-nav="daftar" data-ev="' + esc(e.ID) + '">' + ic('person-plus') + ' Daftar untuk event ini</button>' : '<button class="btn-sk btn-ghost btn-block" disabled>Pendaftaran ' + (st === 'akan' ? 'belum dibuka' : 'ditutup') + '</button>') + '<button class="btn-sk btn-out btn-block" style="margin-top:8px" data-act="ics" data-id="' + esc(e.ID) + '">' + ic('calendar-plus') + ' Tambah ke kalender</button>' + (set('kontak_wa') ? '<a class="btn-sk btn-out btn-block" style="margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/' + esc(set('kontak_wa').replace(/\D/g, '')) + '">' + ic('whatsapp') + ' Hubungi panitia</a>' : '') + '</div></aside></div></div>';
    if (tab === 'hasil') hzRender();
  },
  onShow() { cdStart(); }
};
ACT.evdTab = el => { S.ui.evdTab = el.dataset.v; navigateTo('event-detail', { id: S.ui.evId, tab: el.dataset.v }, { noHist: true }); };
ACT.evdBy = el => { S.ui.evdBy = el.dataset.v; mount('event-detail', true); };
function nomorTable(kats) {
  if (!kats.length) return empty('list-check', 'Belum ada nomor pertandingan.');
  const byC = {}; kats.slice().sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999)).forEach(k => { const c = k.CaborID || '-'; (byC[c] = byC[c] || {}); (byC[c][k.Grup || 'Nomor'] = byC[c][k.Grup || 'Nomor'] || []).push(k); });
  return Object.keys(byC).map(cid => { const c = IX.cab[cid] || { Nama: 'Nomor pertandingan' }; return '<div class="card-sk" style="margin-bottom:14px"><h3 style="display:flex;gap:8px;align-items:center">' + cabPill(c) + ' <span class="muted" style="font:500 13px Inter;text-transform:none">' + esc(c.Federasi || '') + '</span></h3>' + Object.keys(byC[cid]).map(g => '<details class="faq-g" open><summary><b>' + esc(g) + '</b> <span class="muted">(' + byC[cid][g].length + ' nomor)</span></summary><div class="tbl-scroll"><table class="t rt"><thead><tr><th>No</th><th>Nomor</th><th>Format</th><th>Syarat</th><th class="r">Biaya</th><th class="r">Terisi</th></tr></thead><tbody>' + byC[cid][g].map(k => { const t = S.d.regKat[k.ID] || 0, kq = num(k.Kuota), sy = [k.Gender === 'L' ? 'Putra' : k.Gender === 'P' ? 'Putri' : 'Campuran', k.UsiaMin || k.UsiaMax ? 'KU ' + (k.UsiaMin || '…') + '–' + (k.UsiaMax || '…') + ' th' : '', k.KyuMin || k.KyuMax ? (k.KyuMax === k.KyuMin ? 'Tingkat ' + k.KyuMin : 'Tingkat ' + k.KyuMax + '→' + k.KyuMin) : '', k.BeratMax ? (k.BeratMin ? k.BeratMin + '–' : '≤') + k.BeratMax + ' kg' : k.BeratMin ? '>' + k.BeratMin + ' kg' : k.Kelas || '', isTim(k) ? 'Tim ' + sizeTxt(k) : ''].filter(Boolean).join(' • '); return '<tr><td data-l="No" class="tab-num">' + esc(k.Kode) + '</td><td data-l="Nomor"><b>' + esc(nomorNama(k)) + '</b></td><td data-l="Format"><span class="pill pill-gray">' + ic(FMT_I[fmtOf(k)]) + ' ' + esc(FMT_L[fmtOf(k)].split(' (')[0]) + '</span></td><td data-l="Syarat" class="muted" style="font-size:12px">' + esc(sy) + '</td><td data-l="Biaya" class="r tab-num">' + (num(k.Biaya) ? fmtRp(k.Biaya) : '—') + '</td><td data-l="Terisi" class="r tab-num">' + t + (kq ? ' / ' + kq : '') + '</td></tr>'; }).join('') + '</tbody></table></div></details>').join('') + '</div>'; }).join('');
}
function dlCard(u) {
  const href = u.Url || (u.FileID ? 'https://drive.google.com/file/d/' + encodeURIComponent(u.FileID) + '/view' : '#'), ext = u.FileID ? 'PDF' : 'Tautan';
  return '<a class="card-sk hov dl-card" href="' + esc(href) + '" target="_blank" rel="noopener"><span class="dl-ic">' + ic(DL_IC[u.Jenis] || 'file-earmark-text') + '</span><div style="min-width:0"><span class="pill pill-gray">' + esc(u.Jenis || 'Dokumen') + '</span><b>' + esc(u.Judul) + '</b><small class="muted">' + esc(u.EventID ? ((IX.ev[u.EventID] || {}).Nama || '') : 'Umum') + (u.Tanggal ? ' • ' + esc(fdate(u.Tanggal)) : '') + ' • ' + ext + '</small></div>' + ic('download') + '</a>';
}
const DL_JENIS = ['Technical Handbook', 'Surat Undangan', 'Rekomendasi Pengprov', 'Formulir Keabsahan', 'Hasil Technical Meeting', 'Jadwal', 'Buku Hasil', 'Proposal Kerja Sama', 'Lainnya'];
const DL_IC = { 'Technical Handbook': 'book', 'Surat Undangan': 'envelope-paper', 'Rekomendasi Pengprov': 'patch-check', 'Formulir Keabsahan': 'file-earmark-person', 'Hasil Technical Meeting': 'people', 'Jadwal': 'calendar-week', 'Buku Hasil': 'journal-richtext', 'Proposal Kerja Sama': 'briefcase' };

/* ══ PUSAT UNDUHAN ══ */
ROUTES.unduhan = {
  title: 'Pusat Unduhan',
  render(el) {
    const f = S.ui.dl = S.ui.dl || { ev: '', j: '', q: '' }, q = f.q.toLowerCase();
    const l = (S.d.unduhan || []).filter(u => (!f.ev || u.EventID === f.ev || (f.ev === '-' && !u.EventID)) && (!f.j || u.Jenis === f.j) && (!q || (u.Judul + ' ' + u.Deskripsi).toLowerCase().includes(q))).sort((a, b) => (+a.Urut || 99) - (+b.Urut || 99) || (b.Tanggal < a.Tanggal ? -1 : 1));
    const grp = {}; l.forEach(u => (grp[u.Jenis || 'Lainnya'] = grp[u.Jenis || 'Lainnya'] || []).push(u));
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('cloud-download') + ' Download center</div><h1>Pusat unduhan regulasi</h1><p>Technical handbook, surat undangan resmi, rekomendasi Pengprov, formulir keabsahan pelajar, dan hasil technical meeting.</p></div>' +
      '<div class="filters"><input class="in" type="search" placeholder="Cari dokumen…" data-in="dlq" value="' + esc(f.q) + '" aria-label="Cari dokumen"><select class="in" data-ch="dlf" data-k="ev" aria-label="Event">' + selOpts([['-', 'Umum (semua event)']].concat(S.d.event.map(e => [e.ID, e.Nama])), f.ev, 'Semua event') + '</select><select class="in" data-ch="dlf" data-k="j" aria-label="Jenis">' + selOpts(DL_JENIS.map(x => [x, x]), f.j, 'Semua jenis') + '</select></div>' +
      (l.length ? Object.keys(grp).sort((a, b) => DL_JENIS.indexOf(a) - DL_JENIS.indexOf(b)).map(g => '<div class="sec-h" style="margin-top:8px"><h2 style="font-size:22px">' + ic(DL_IC[g] || 'folder2') + ' ' + esc(g) + '</h2><span class="muted">' + grp[g].length + ' dokumen</span></div><div class="grid g2 dl-grid">' + grp[g].map(dlCard).join('') + '</div>').join('') : empty('folder2-open', 'Belum ada dokumen.')) + '</div>';
  }
};
INP.dlf = el => { S.ui.dl[el.dataset.k] = el.value; mount('unduhan', true); };
INP.dlq = debounce(el => { S.ui.dl.q = el.value; mount('unduhan', true); const i = $('#v-unduhan input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200);

/* ══ HASIL ADAPTIF (Hasil & Live) ══ */
ROUTES.jadwal = {
  title: 'Hasil & Live', fresh: true,
  render(el, p) {
    const f = S.ui.hz = S.ui.hz || {}; if (p && p.ev) f.ev = p.ev; if (p && p.id) { f.kat = p.id; f.ev = (IX.kat[p.id] || {}).EventID || f.ev; }
    if (f.ev === undefined || (f.ev && !IX.ev[f.ev])) f.ev = (activeEvent() || {}).ID || '';
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('broadcast') + ' Diperbarui otomatis</div><h1>Hasil & live score</h1><p>Start list, bagan, nilai juri, dan klasemen grup — tampilan menyesuaikan cabang olahraga.</p></div><div class="hz-body"></div></div>';
    hzRender();
  }
};
function hzRender() {
  const host = $('#v-' + S.view), b = host && host.querySelector('.hz-body'); if (!b) return; const f = S.ui.hz, inEv = S.view === 'event-detail';
  if (inEv) f.ev = S.ui.evId;
  const kats = S.d.kategori.filter(k => k.EventID === f.ev && (!f.cab || k.CaborID === f.cab)).sort((a, c) => (+a.Urut || 999) - (+c.Urut || 999));
  if (f.kat && !kats.some(k => k.ID === f.kat)) f.kat = '';
  const cabs = S.d.cabor.filter(c => S.d.kategori.some(k => k.EventID === f.ev && k.CaborID === c.ID));
  const has = kid => S.d.pertandingan.some(m => m.KategoriID === kid) || (S.d.skor || []).some(x => x.KategoriID === kid), live = kid => S.d.pertandingan.some(m => m.KategoriID === kid && m.Status === 'live');
  const sel = '<div class="filters">' + (inEv ? '' : '<select class="in" data-ch="hzf" data-k="ev" aria-label="Event">' + selOpts(S.d.event.slice().sort((a, c) => a.TglMulai < c.TglMulai ? 1 : -1).map(e => [e.ID, e.Nama]), f.ev, 'Pilih event') + '</select>') + '<select class="in" data-ch="hzf" data-k="cab" aria-label="Cabor">' + selOpts(cabs.map(c => [c.ID, c.Nama]), f.cab, 'Semua cabor') + '</select><select class="in" data-ch="hzf" data-k="kat" aria-label="Nomor">' + selOpts(kats.map(k => [k.ID, (k.Kode ? k.Kode + ' · ' : '') + nomorNama(k) + (k.Grup ? ' — ' + k.Grup : '') + (live(k.ID) ? ' ● LIVE' : has(k.ID) ? ' ✓' : '')]), f.kat, 'Ringkasan semua nomor') + '</select></div>';
  if (!f.kat) {
    const lv = S.d.pertandingan.filter(m => m.EventID === f.ev && m.Status === 'live'), withRes = kats.filter(k => has(k.ID));
    b.innerHTML = sel + (lv.length ? '<div class="sec-h"><h2>' + ic('broadcast') + ' Sedang berlangsung</h2></div>' + resultRows(lv) : '') +
      '<div class="sec-h"><h2>Nomor pertandingan</h2><span class="muted">' + withRes.length + ' dari ' + kats.length + ' nomor sudah ada start list/hasil</span></div>' +
      (kats.length ? '<div class="grid g3">' + kats.map(k => { const fm = fmtOf(k), top = (S.d.skor || []).filter(x => x.KategoriID === k.ID && x.Rank === '1')[0], fin = S.d.pertandingan.find(m => m.KategoriID === k.ID && /final/i.test(m.Babak) && !/semi|perempat/i.test(m.Babak) && m.Status === 'selesai'); const w = top ? skNama(top) : fin ? entryName(fin.PemenangID, fin, fin.PemenangID === fin.AkaID ? 'Aka' : 'Shiro') : ''; return '<button class="card-sk hov nm-card" data-act="hzKat" data-id="' + esc(k.ID) + '"><div style="display:flex;justify-content:space-between;gap:6px">' + cabPill(cabOf(k)) + (live(k.ID) ? '<span class="pill pill-live"><span class="dot"></span>Live</span>' : has(k.ID) ? '<span class="pill pill-ok">Ada hasil</span>' : '<span class="pill pill-gray">Belum mulai</span>') + '</div><b>' + esc(nomorNama(k)) + '</b><small class="muted">' + esc(k.Grup || '') + ' • ' + ic(FMT_I[fm]) + ' ' + esc(FMT_L[fm].split(' (')[0]) + '</small>' + (w ? '<small>🥇 ' + esc(w) + '</small>' : '') + '</button>'; }).join('') + '</div>' : empty('list-check', 'Belum ada nomor pertandingan.'));
    return;
  }
  b.innerHTML = sel + hasilView(f.kat);
}
INP.hzf = el => { const f = S.ui.hz; f[el.dataset.k] = el.value; if (el.dataset.k === 'ev') { f.cab = ''; f.kat = ''; } if (el.dataset.k === 'cab') f.kat = ''; hzRender(); };
ACT.hzKat = el => { S.ui.hz.kat = el.dataset.id; hzRender(); };

function hasilView(kid) {
  const k = katOf(kid), fm = fmtOf(k), c = cabOf(k);
  const head = '<div class="card-sk nm-head"><div>' + cabPill(c) + ' <span class="pill pill-gray">' + ic(FMT_I[fm]) + ' ' + esc(FMT_L[fm]) + '</span></div><h2>' + esc(nomorNama(k)) + '</h2><div class="muted">' + esc([k.Grup, k.Gender === 'L' ? 'Putra' : k.Gender === 'P' ? 'Putri' : 'Campuran', (IX.ev[k.EventID] || {}).Nama].filter(Boolean).join(' • ')) + '</div></div>';
  const ms = S.d.pertandingan.filter(m => m.KategoriID === kid), sk = (S.d.skor || []).filter(x => x.KategoriID === kid);
  let body = '';
  if (fm === 'terukur') body = terukurView(k, sk);
  else if (fm === 'skor') body = skorView(k, sk) + (ms.length ? '<div class="sec-h"><h2>Partai</h2></div>' + resultRows(ms) : '');
  else if (fm === 'liga') body = ligaView(k, ms);
  else body = bracketView(k, ms);
  const pod = podiumOf(kid); if (pod) body = pod + body;
  if (!ms.length && !sk.length) { const en = entriesOf(kid); body += '<div class="card-sk" style="margin-top:12px"><h3>Peserta terdaftar (' + en.length + ')</h3>' + (en.length ? '<div class="tbl-scroll"><table class="t rt"><thead><tr><th>#</th><th>Atlet / tim</th><th>Sekolah / klub</th>' + (fm === 'terukur' ? '<th class="r">Entry</th>' : '') + '</tr></thead><tbody>' + en.map((x, i) => '<tr><td data-l="#">' + (i + 1) + '</td><td data-l="Atlet"><b>' + esc(x.nama) + '</b>' + (x.members.length > 1 ? '<div class="muted" style="font-size:12px">' + x.members.map(m => esc((IX.pes[m] || {}).Nama || '')).join(', ') + '</div>' : '') + '</td><td data-l="Instansi">' + esc([x.inst, x.klub].filter(Boolean).join(' • ')) + '</td>' + (fm === 'terukur' ? '<td data-l="Entry" class="r tab-num">' + esc(x.entry || 'NT') + '</td>' : '') + '</tr>').join('') + '</tbody></table></div>' : '<p class="muted">Peserta tampil setelah pendaftaran disahkan.</p>') + '</div>'; }
  return head + body;
}
function podiumOf(kid) {
  const all = S.d.hasil.filter(x => x.KategoriID === kid && +x.Peringkat >= 1), h = all.filter(isPod); if (!all.length) return '';
  const grp = rows => { const g = {}; rows.forEach(x => { const key = (x.TimID || x.PesertaID) + '|' + x.Peringkat; (g[key] = g[key] || { pr: +x.Peringkat, tm: x.Catatan === HASIL_TM, ids: [] }).ids.push(x.PesertaID); }); return Object.values(g).sort((a, b) => a.pr - b.pr); };
  const l = grp(h), lain = grp(all.filter(x => !isPod(x)));
  return (l.length ? '<div class="podium">' + l.map(x => '<div class="pd pd' + x.pr + '"><span class="pd-m">' + (x.tm ? '🏅' : x.pr === 1 ? '🥇' : x.pr === 2 ? '🥈' : '🥉') + '</span><b>' + x.ids.map(i => esc((IX.pes[i] || {}).Nama || i)).join(', ') + '</b><small>' + esc(entryInst(x.ids[0])) + (x.tm ? ' • tanpa medali' : '') + '</small></div>').join('') + '</div>' : '')
    + (lain.length ? '<details class="pd-lain" style="margin-top:10px"><summary class="muted" style="cursor:pointer;font-size:13px">Peringkat ' + lain[0].pr + '–' + lain[lain.length - 1].pr + ' (' + lain.length + ' ' + (lain.some(x => x.ids.length > 1) ? 'tim/pasangan' : 'peserta') + ')</summary><ul style="margin:6px 0 0;padding-left:20px;font-size:13.5px">' + lain.map(x => '<li><b>' + x.pr + '.</b> ' + x.ids.map(i => esc((IX.pes[i] || {}).Nama || i)).join(', ') + ' <span class="muted">' + esc(entryInst(x.ids[0])) + '</span></li>').join('') + '</ul></details>' : '');
}
function terukurView(k, sk) {
  if (!sk.length) return '<div class="card-sk" style="margin-top:12px">' + empty('stopwatch', 'Start list belum diterbitkan.') + '</div>';
  const fases = Array.from(new Set(sk.map(x => x.Fase || 'final'))).sort((a, b) => (a === 'final') - (b === 'final')), arah = arahOf(k), lint = fmtOf(k) === 'terukur' && satuanOf(k) === 'waktu';
  const rek = (S.d.rekor || []).find(r => r.Status === 'aktif' && r.CaborID === k.CaborID && r.Nomor === nomorNama(k) && r.Gender === (k.Gender || 'C') && r.Grup === (k.Grup || ''));
  return (rek ? '<div class="rek-bar">' + ic('award') + ' Rekor kejuaraan: <b>' + esc(rek.Hasil) + '</b> — ' + esc(rek.Atlet) + ' (' + esc(rek.Instansi || '') + ', ' + esc(fdate(rek.Tanggal)) + ')</div>' : '') + fases.map(fs => {
    const l = sk.filter(x => (x.Fase || 'final') === fs), adaHasil = l.some(x => x.Hasil || x.Status !== 'OK'), best = l.filter(x => x.Rank === '1')[0];
    const sorted = adaHasil ? l.slice().sort((a, b) => (+a.Rank || 999) - (+b.Rank || 999) || (+a.Seri - +b.Seri) || (+a.Lintasan - +b.Lintasan)) : l.slice().sort((a, b) => (+a.Seri - +b.Seri) || (+a.Lintasan - +b.Lintasan));
    const gap = x => best && x !== best && x.HasilNum !== '' && best.HasilNum !== '' ? (arah === 'asc' ? '+' : '−') + Math.abs(num(x.HasilNum) - num(best.HasilNum)).toFixed(2) : '';
    return '<div class="sec-h"><h2>' + esc(fs === 'final' ? (adaHasil ? 'Hasil resmi' : 'Start list') : fs) + '</h2><span class="muted">' + l.length + ' atlet' + (adaHasil ? '' : ' • ' + new Set(l.map(x => x.Seri)).size + ' seri') + '</span></div><div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt res-t"><thead><tr>' + (adaHasil ? '<th>Rank</th>' : '') + '<th>Seri / ' + esc(lint ? 'Lint.' : 'Urut') + '</th><th>Atlet</th><th>Sekolah / klub</th><th class="r">Entry</th>' + (adaHasil ? '<th class="r">Hasil</th><th class="r">Selisih</th><th>Status</th>' : '') + '</tr></thead><tbody>' +
      sorted.map(x => '<tr class="' + (x.Rank === '1' ? 'top1' : '') + '">' + (adaHasil ? '<td data-l="Rank">' + (x.Rank ? '<span class="rank ' + (+x.Rank <= 3 ? 'g' + x.Rank : '') + '">' + esc(x.Rank) + '</span>' : '—') + '</td>' : '') + '<td data-l="Seri" class="tab-num">' + esc(x.Seri || '-') + ' / ' + esc(x.Lintasan || '-') + '</td><td data-l="Atlet"><b>' + esc(skNama(x)) + '</b></td><td data-l="Instansi" class="muted" style="font-size:12px">' + esc(entryInst(x.PesertaID)) + '</td><td data-l="Entry" class="r tab-num">' + esc(x.Entry || 'NT') + '</td>' + (adaHasil ? '<td data-l="Hasil" class="r"><b class="tab-num">' + esc(x.Status === 'OK' ? fmtHasil(x, k) : '') + '</b>' + (x.Rekor ? ' <span class="mr" title="Rekor kejuaraan baru">MR</span>' : '') + '</td><td data-l="Selisih" class="r tab-num muted">' + gap(x) + '</td><td data-l="Status">' + (x.Status === 'OK' ? '<span class="pill pill-ok">OK</span>' : '<span class="pill pill-bad">' + esc(x.Status) + '</span>') + '</td>' : '') + '</tr>').join('') + '</tbody></table></div></div>';
  }).join('');
}
function komponenOf(k, n) { const kp = String(k.Komponen || cabOf(k).Komponen || '').split(',').map(s => s.trim()).filter(Boolean); if (kp.length) return kp; const j = +(k.Juri || cabOf(k).Juri || n || 5); return Array.from({ length: j }, (_, i) => 'J' + (i + 1)); }
function skorView(k, sk) {
  if (!sk.length) return '<div class="card-sk" style="margin-top:12px">' + empty('clipboard2-data', 'Nilai belum diumumkan.') + '</div>';
  const buang = String(k.Buang || cabOf(k).Buang) === 'TRUE';
  const rows = sk.map(x => { let v = []; try { v = JSON.parse(x.Nilai || '[]'); } catch (e) {} return { x, v }; }), n = Math.max(1, ...rows.map(r => r.v.length)), kp = komponenOf(k, n);
  rows.sort((a, b) => (+a.x.Rank || 999) - (+b.x.Rank || 999));
  return '<div class="tbl-wrap" style="margin-top:12px"><div class="tbl-scroll"><table class="t rt res-t matrix"><thead><tr><th>Rank</th><th>Atlet / tim</th>' + kp.map(h => '<th class="r">' + esc(h) + '</th>').join('') + '<th class="r">Total</th></tr></thead><tbody>' + rows.map(({ x, v }) => {
    const nums = v.map(Number).filter(z => !isNaN(z) && v.length), mx = buang && nums.length >= 4 ? Math.max(...nums) : null, mn = buang && nums.length >= 4 ? Math.min(...nums) : null; let dMx = false, dMn = false;
    return '<tr class="' + (x.Rank === '1' ? 'top1' : '') + '"><td data-l="Rank">' + (x.Rank ? '<span class="rank ' + (+x.Rank <= 3 ? 'g' + x.Rank : '') + '">' + esc(x.Rank) + '</span>' : '—') + '</td><td data-l="Atlet"><b>' + esc(skNama(x)) + '</b><div class="muted" style="font-size:12px">' + esc(entryInst(x.PesertaID)) + '</div></td>' +
      kp.map((h, i) => { const z = v[i]; let cls = ''; if (mx !== null && +z === mx && !dMx) { cls = 'drop'; dMx = true; } else if (mn !== null && +z === mn && !dMn) { cls = 'drop'; dMn = true; } return '<td data-l="' + esc(h) + '" class="r tab-num ' + cls + '">' + (z === '' || z === undefined ? '—' : esc(z)) + '</td>'; }).join('') + '<td data-l="Total" class="r"><b class="score">' + esc(x.Status === 'OK' ? fmtHasil(x, k) : x.Status) + '</b></td></tr>';
  }).join('') + '</tbody></table></div></div>' + (buang ? '<p class="muted" style="font-size:12px">' + ic('info-circle') + ' Nilai tertinggi dan terendah (dicoret) tidak dihitung.</p>' : '');
}
/* — Bagan sistem gugur — */
const RONDE_L = (r, R) => R - r === 0 ? 'Final' : R - r === 1 ? 'Semifinal' : R - r === 2 ? 'Perempat Final' : (Math.pow(2, R - r + 1)) + ' Besar';
function bracketView(k, ms) {
  if (!ms.length) return '<div class="card-sk" style="margin-top:12px">' + empty('diagram-3', 'Bagan belum diundi.') + '</div>';
  const br = ms.filter(m => m.Ronde && !m.Grup);
  if (!br.length) return '<div style="margin-top:12px">' + resultRows(ms.slice().sort((a, b) => (a.Tanggal + a.Jam + a.No) < (b.Tanggal + b.Jam + b.No) ? -1 : 1)) + '</div>';
  return bracketTree(br, k) + nextMatches(ms);
}
function bracketTree(br, k, adm) {
  const R = Math.max(...br.map(m => +m.Ronde)), cols = [];
  for (let r = 1; r <= R; r++) cols.push(br.filter(m => +m.Ronde === r).sort((a, b) => +a.Slot - +b.Slot));
  const side = (m, s) => { const id = m[s + 'ID'], win = m.PemenangID && m.PemenangID === id; return '<div class="bk-s' + (win ? ' win' : '') + (s === 'Aka' ? ' aka' : ' shiro') + '"><span class="bk-n">' + esc(id ? entryName(id, m, s) : m.Status === 'bye' && s === 'Shiro' ? 'BYE' : '—') + '</span><span class="bk-sc">' + esc(m.Status === 'selesai' || m.Status === 'live' || m.Status === 'wo' ? m['Skor' + s] : '') + '</span></div>'; };
  return '<div class="bk-wrap" role="region" aria-label="Bagan pertandingan" tabindex="0"><div class="bk" style="--R:' + R + '">' + cols.map((c, i) => '<div class="bk-col"><div class="bk-h">' + RONDE_L(i + 1, R) + '</div><div class="bk-ms">' + c.map(m => '<' + (adm ? 'button data-act="bkScore" data-id="' + esc(m.ID) + '"' : 'div') + ' class="bk-m st-' + esc(m.Status) + '">' + side(m, 'Aka') + side(m, 'Shiro') + '<div class="bk-meta">' + (m.Status === 'live' ? '<span class="pill pill-live"><span class="dot"></span>Live</span>' : '') + esc([m.No ? '#' + m.No : '', m.Tanggal ? fdate(m.Tanggal).slice(0, -5) : '', m.Jam, m.Tatami ? arenaOf(k) + ' ' + m.Tatami : ''].filter(Boolean).join(' · ')) + (m.Detail ? ' <span class="muted">(' + esc(m.Detail) + ')</span>' : '') + '</div></' + (adm ? 'button' : 'div') + '>').join('') + '</div></div>').join('') + '</div></div>';
}
function nextMatches(ms) { const nx = ms.filter(m => (m.Status === 'terjadwal' || m.Status === 'live') && m.AkaID && m.ShiroID).sort((a, b) => (a.Tanggal + a.Jam) < (b.Tanggal + b.Jam) ? -1 : 1).slice(0, 6); return nx.length ? '<div class="sec-h"><h2>' + ic('clock-history') + ' Partai berikutnya</h2></div>' + resultRows(nx) : ''; }
/* — Liga / round robin — */
function ligaTable(ms) {
  const t = {}, row = (id, m, s) => t[id] = t[id] || { id, nama: entryName(id, m, s), P: 0, M: 0, S: 0, K: 0, GM: 0, GK: 0, Pts: 0, form: [] };
  ms.forEach(m => { if (m.AkaID) row(m.AkaID, m, 'Aka'); if (m.ShiroID) row(m.ShiroID, m, 'Shiro'); });
  ms.filter(m => m.Status === 'selesai' || m.Status === 'wo').forEach(m => {
    const a = t[m.AkaID], b = t[m.ShiroID]; if (!a || !b) return; const x = num(m.SkorAka), y = num(m.SkorShiro);
    a.P++; b.P++; a.GM += x; a.GK += y; b.GM += y; b.GK += x;
    if (x > y) { a.M++; b.K++; a.Pts += 3; a.form.push('M'); b.form.push('K'); } else if (y > x) { b.M++; a.K++; b.Pts += 3; b.form.push('M'); a.form.push('K'); } else { a.S++; b.S++; a.Pts++; b.Pts++; a.form.push('S'); b.form.push('S'); }
  });
  const h2h = (p, q) => { const m = ms.find(z => (z.Status === 'selesai') && ((z.AkaID === p.id && z.ShiroID === q.id) || (z.AkaID === q.id && z.ShiroID === p.id))); if (!m) return 0; const pa = m.AkaID === p.id ? num(m.SkorAka) - num(m.SkorShiro) : num(m.SkorShiro) - num(m.SkorAka); return -pa; };
  return Object.values(t).sort((p, q) => q.Pts - p.Pts || h2h(p, q) || (q.GM - q.GK) - (p.GM - p.GK) || q.GM - p.GM || p.nama.localeCompare(q.nama));
}
function ligaView(k, ms) {
  if (!ms.length) return '<div class="card-sk" style="margin-top:12px">' + empty('table', 'Undian grup belum dilakukan.') + '</div>';
  const grups = Array.from(new Set(ms.filter(m => m.Grup).map(m => m.Grup))).sort(), ko = ms.filter(m => !m.Grup && m.Ronde);
  return '<div class="grid g2" style="margin-top:12px;align-items:start">' + grups.map(g => { const gm = ms.filter(m => m.Grup === g), tb = ligaTable(gm); return '<div class="card-sk"><h3>Grup ' + esc(g) + '</h3><div class="tbl-scroll"><table class="t liga"><thead><tr><th>#</th><th>Tim</th><th class="r" title="Main">Mn</th><th class="r" title="Menang">M</th><th class="r" title="Seri">S</th><th class="r" title="Kalah">K</th><th class="r" title="Selisih">SG</th><th class="r">Poin</th></tr></thead><tbody>' + tb.map((r, i) => '<tr class="' + (i < 2 ? 'lolos' : '') + '"><td>' + (i + 1) + '</td><td><b>' + esc(r.nama) + '</b><div class="form">' + r.form.slice(-5).map(f => '<i class="f-' + f + '">' + f + '</i>').join('') + '</div></td><td class="r tab-num">' + r.P + '</td><td class="r tab-num">' + r.M + '</td><td class="r tab-num">' + r.S + '</td><td class="r tab-num">' + r.K + '</td><td class="r tab-num">' + (r.GM - r.GK > 0 ? '+' : '') + (r.GM - r.GK) + '</td><td class="r"><b class="score">' + r.Pts + '</b></td></tr>').join('') + '</tbody></table></div><details style="margin-top:8px"><summary class="muted">Match log (' + gm.length + ' partai)</summary>' + resultRows(gm.slice().sort((a, b) => (+a.Ronde - +b.Ronde) || (a.Tanggal + a.Jam < b.Tanggal + b.Jam ? -1 : 1))) + '</details></div>'; }).join('') + '</div>' +
    (ko.length ? '<div class="sec-h"><h2>' + ic('diagram-3') + ' Fase knockout</h2></div>' + bracketTree(ko, k) : '') + nextMatches(ms);
}

/* ══ KLASEMEN (per event / akumulasi tahunan / per cabor) ══ */
function standingsF(f) {
  const H = S.d.hasil, P = S.d.pertandingan, ok = h => (!f.ev || h.EventID === f.ev) && (!f.th || ((IX.ev[h.EventID] || {}).TglMulai || '').slice(0, 4) === f.th) && (!f.cab || (IX.kat[h.KategoriID] || {}).CaborID === f.cab);
  S.d.hasil = H.filter(ok); S.d.pertandingan = P.filter(ok);
  try { return standings('', f.by); } finally { S.d.hasil = H; S.d.pertandingan = P; }
}
ROUTES.klasemen = {
  title: 'Klasemen & Rekapitulasi',
  render(el) {
    const f = S.ui.kl = S.ui.kl || { ev: '', th: '', cab: '', mode: 'medali', by: 'sekolah' }; if (f.by === undefined) f.by = 'sekolah';
    const rows = (f.mode === 'medali' ? sortMedal : sortPoin)(standingsF(f)), th = Array.from(new Set(S.d.event.map(e => (e.TglMulai || '').slice(0, 4)).filter(Boolean))).sort().reverse();
    const tot = { E: 0, P: 0, B: 0 }; S.d.hasil.forEach(h => { if ((f.ev && h.EventID !== f.ev) || (f.th && ((IX.ev[h.EventID] || {}).TglMulai || '').slice(0, 4) !== f.th) || (f.cab && (IX.kat[h.KategoriID] || {}).CaborID !== f.cab)) return; const p = isMed(h) ? +h.Peringkat : 0; p === 1 ? tot.E++ : p === 2 ? tot.P++ : p === 3 ? tot.B++ : 0; });
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('broadcast') + ' Data resmi dari meja pertandingan</div><h1>Klasemen & rekapitulasi</h1><p>Perolehan medali sekolah, klub, dan atlet — per kejuaraan maupun akumulasi tahunan.</p></div>' +
      '<div class="filters"><select class="in" data-ch="kl" data-k="ev" aria-label="Event">' + selOpts(S.d.event.map(e => [e.ID, e.Nama]), f.ev, 'Semua event') + '</select><select class="in" data-ch="kl" data-k="th" aria-label="Tahun">' + selOpts(th.map(t => [t, 'Akumulasi ' + t]), f.th, 'Semua tahun') + '</select><select class="in" data-ch="kl" data-k="cab" aria-label="Cabor">' + selOpts(S.d.cabor.map(c => [c.ID, c.Nama]), f.cab, 'Semua cabor') + '</select></div>' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px"><div class="seg"><button class="' + (f.mode === 'medali' ? 'on' : '') + '" data-act="klSet" data-k="mode" data-v="medali">Klasemen medali</button><button class="' + (f.mode === 'poin' ? 'on' : '') + '" data-act="klSet" data-k="mode" data-v="poin">Peringkat poin</button></div><div class="seg"><button class="' + (f.by === 'sekolah' ? 'on' : '') + '" data-act="klSet" data-k="by" data-v="sekolah">Sekolah</button><button class="' + (f.by === 'dojo' ? 'on' : '') + '" data-act="klSet" data-k="by" data-v="dojo">Klub / dojo</button><button class="' + (f.by === 'atlet' ? 'on' : '') + '" data-act="klSet" data-k="by" data-v="atlet">Atlet</button></div><span class="sp"></span><button class="btn-sk btn-ghost btn-sm" data-act="klCsv">' + ic('download') + ' CSV</button></div>' +
      '<div class="kpis" style="margin-bottom:16px"><div class="kpi"><small>Medali emas</small><b class="gold-t">' + tot.E + '</b></div><div class="kpi"><small>Medali perak</small><b>' + tot.P + '</b></div><div class="kpi"><small>Medali perunggu</small><b style="color:var(--bronze)">' + tot.B + '</b></div><div class="kpi"><small>' + (f.by === 'atlet' ? 'Atlet' : f.by === 'dojo' ? 'Klub' : 'Sekolah') + ' tercatat</small><b>' + rows.length + '</b></div></div>' +
      '<div class="split"><div>' + medalTable(rows, 100, f.mode === 'poin') + '</div><aside class="card-sk"><h3>' + ic('info-circle') + ' Rumus penilaian</h3>' + (f.mode === 'medali' ? '<p class="muted">Urutan klasemen: emas terbanyak, lalu perak, lalu perunggu. Skor = (Emas × 5) + (Perak × 3) + (Perunggu × 1).</p>' : '<p class="muted">Poin juara umum: Juara 1 = ' + esc(set('poin_emas') || 15) + ', Juara 2 = ' + esc(set('poin_perak') || 12) + ', Juara 3 = ' + esc(set('poin_perunggu') || 9) + '. Nomor dengan peserta kurang dari 5 atau dari kurang 3 wilayah tidak dihitung.</p>') + '<p class="muted" style="font-size:12px">Nomor beregu/berpasangan dihitung satu medali per tim untuk sekolah & klub.</p></aside></div></div>';
  }
};
ACT.klCsv = () => { const f = S.ui.kl, rows = (f.mode === 'medali' ? sortMedal : sortPoin)(standingsF(f)); downloadCsv('klasemen_' + f.by + '_' + (f.ev || f.th || 'semua') + '.csv', ['Pos', 'Nama', 'Keterangan', 'Emas', 'Perak', 'Perunggu', 'Total', 'Poin'], rows.map((r, i) => [i + 1, r.name, r.sub, r.E, r.P, r.B, r.T, r.pts])); };

/* ══ REKOR KEJUARAAN (Meet Record) ══ */
ROUTES.rekor = {
  title: 'Rekor Kejuaraan',
  render(el) {
    const f = S.ui.rk2 = S.ui.rk2 || { cab: '', g: '', lama: false }, all = S.d.rekor || [];
    const l = all.filter(r => (f.lama || r.Status === 'aktif') && (!f.cab || r.CaborID === f.cab) && (!f.g || r.Gender === f.g));
    const byC = {}; l.forEach(r => (byC[r.CaborID] = byC[r.CaborID] || []).push(r));
    const cabs = S.d.cabor.filter(c => all.some(r => r.CaborID === c.ID));
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('award') + ' Meet record</div><h1>Rekor kejuaraan</h1><p>Catatan tercepat, terjauh, dan terberat di setiap nomor, kelompok umur, dan jenjang. Diperbarui otomatis dari hasil resmi.</p></div>' +
      '<div class="filters"><select class="in" data-ch="rk2" data-k="cab" aria-label="Cabor">' + selOpts(cabs.map(c => [c.ID, c.Nama]), f.cab, 'Semua cabor') + '</select><select class="in" data-ch="rk2" data-k="g" aria-label="Gender">' + selOpts([['L', 'Putra'], ['P', 'Putri'], ['C', 'Campuran']], f.g, 'Putra & putri') + '</select><label class="chk" style="align-self:center"><input type="checkbox" data-ch="rk2lama"' + (f.lama ? ' checked' : '') + '><span>Tampilkan rekor lama (riwayat)</span></label></div>' +
      (l.length ? Object.keys(byC).map(cid => { const c = IX.cab[cid] || { Nama: cid }; return '<div class="card-sk" style="margin-bottom:14px"><h3>' + cabPill(c) + '</h3><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Nomor</th><th>KU / jenjang</th><th class="r">Rekor</th><th>Pemegang</th><th>Event</th><th>Tanggal</th><th>Rekor sebelumnya</th></tr></thead><tbody>' + byC[cid].sort((a, b) => a.Nomor.localeCompare(b.Nomor) || a.Grup.localeCompare(b.Grup) || a.Gender.localeCompare(b.Gender) || (a.Status === 'aktif' ? -1 : 1)).map(r => '<tr class="' + (r.Status !== 'aktif' ? 'muted' : '') + '"><td data-l="Nomor"><b>' + esc(r.Nomor) + '</b> <span class="muted">' + (r.Gender === 'L' ? 'Putra' : r.Gender === 'P' ? 'Putri' : '') + '</span>' + (r.Status !== 'aktif' ? ' <span class="pill pill-gray">lama</span>' : '') + '</td><td data-l="KU">' + esc(r.Grup || '—') + '</td><td data-l="Rekor" class="r"><b class="rek-v">' + esc(r.Hasil) + '</b></td><td data-l="Pemegang">' + (r.PesertaID && IX.pes[r.PesertaID] ? '<a href="javascript:void(0)" data-nav="atlet-profil" data-id="' + esc(r.PesertaID) + '">' + esc(r.Atlet) + '</a>' : esc(r.Atlet)) + '<div class="muted" style="font-size:12px">' + esc(r.Instansi) + '</div></td><td data-l="Event">' + esc((IX.ev[r.EventID] || {}).Nama || '—') + '</td><td data-l="Tanggal" class="tab-num">' + esc(fdate(r.Tanggal)) + '</td><td data-l="Sebelumnya" class="muted" style="font-size:12px">' + esc(String(r.Sebelumnya || '').split('|').pop() || '—') + '</td></tr>').join('') + '</tbody></table></div></div>'; }).join('') : empty('stopwatch', 'Belum ada rekor tercatat.')) + '</div>';
  }
};
INP.rk2 = el => { S.ui.rk2[el.dataset.k] = el.value; mount('rekor', true); };
INP.rk2lama = el => { S.ui.rk2.lama = el.checked; mount('rekor', true); };

/* ══ PROFIL ATLET — riwayat, personal best, grafik performa ══ */
const _profRender = ROUTES['atlet-profil'].render;
ROUTES['atlet-profil'].render = function (el, par) {
  _profRender(el, par); const p = IX.pes[par.id || S.ui.pid]; if (!p) return;
  const ik = (S.d.ikut || []).filter(x => x.p === p.ID), sk = (S.d.skor || []).filter(x => x.PesertaID === p.ID && x.Status === 'OK' && x.HasilNum !== '' && fmtOf(katOf(x.KategoriID)) === 'terukur');
  const pb = {}; sk.forEach(x => { const k = katOf(x.KategoriID), key = nomorNama(k); const cur = pb[key]; if (!cur || (arahOf(k) === 'asc' ? num(x.HasilNum) < num(cur.x.HasilNum) : num(x.HasilNum) > num(cur.x.HasilNum))) pb[key] = { x, k }; });
  const keys = Object.keys(pb), sel = S.ui.pbKey && pb[S.ui.pbKey] ? S.ui.pbKey : keys.sort((a, b) => sk.filter(x => nomorNama(katOf(x.KategoriID)) === b).length - sk.filter(x => nomorNama(katOf(x.KategoriID)) === a).length)[0];
  const evs = Array.from(new Set(ik.map(x => x.e).concat(sk.map(x => x.EventID)))).map(id => IX.ev[id]).filter(Boolean).sort((a, b) => a.TglMulai < b.TglMulai ? 1 : -1);
  const box = '<div class="grid g2" style="margin-top:16px;align-items:start"><div class="card-sk"><h3>' + ic('trophy') + ' Riwayat keikutsertaan (' + evs.length + ')</h3>' + (evs.length ? '<div class="timeline">' + evs.map(e => { const ks = ik.filter(x => x.e === e.ID).map(x => x.k).join(',').split(',').filter(Boolean), hs = S.d.hasil.filter(h => h.PesertaID === p.ID && h.EventID === e.ID); return '<div><b>' + esc(e.Nama) + '</b> <span class="muted" style="font-size:12px">' + esc(fdate(e.TglMulai)) + '</span><div class="ev-cabs" style="margin:4px 0">' + Array.from(new Set(ks.map(k => (IX.kat[k] || {}).CaborID))).map(c => cabPill(IX.cab[c])).join('') + '</div>' + ks.map(kid => { const h = hs.find(z => z.KategoriID === kid), s = sk.find(z => z.KategoriID === kid); return '<div style="font-size:13px">' + esc(nomorNama(katOf(kid))) + ' ' + (h ? '<span class="pill ' + (+h.Peringkat === 1 ? 'pill-gold' : 'pill-gray') + '">Juara ' + esc(h.Peringkat) + '</span>' : '') + (s ? ' <b class="tab-num">' + esc(fmtHasil(s, katOf(kid))) + '</b>' : '') + '</div>'; }).join('') + '</div>'; }).join('') + '</div>' : '<p class="muted">Belum ada riwayat.</p>') + '</div>' +
    '<div class="card-sk"><h3>' + ic('graph-up-arrow') + ' Personal best</h3>' + (keys.length ? '<div class="tbl-scroll"><table class="t"><thead><tr><th>Nomor</th><th class="r">PB</th><th>Event</th></tr></thead><tbody>' + keys.map(kk => '<tr><td>' + esc(kk) + '</td><td class="r"><b class="tab-num">' + esc(fmtHasil(pb[kk].x, pb[kk].k)) + '</b>' + (pb[kk].x.Rekor ? ' <span class="mr">MR</span>' : '') + '</td><td class="muted" style="font-size:12px">' + esc((IX.ev[pb[kk].x.EventID] || {}).Nama || '') + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div style="display:flex;gap:8px;align-items:center;margin:12px 0 6px"><b style="font-size:13px">Grafik perkembangan</b><select class="in" style="max-width:240px" data-ch="pbKey" aria-label="Pilih nomor">' + selOpts(keys.map(x => [x, x]), sel, '') + '</select></div><div class="chart-box" style="height:220px"><canvas id="chPB" role="img" aria-label="Grafik perkembangan performa"></canvas></div>' : '<p class="muted">Personal best tercatat untuk cabor terukur (renang, atletik, angkat besi).</p>') + '</div></div>';
  el.querySelector('.split').insertAdjacentHTML('beforebegin', box);
  if (sel) whenChart(() => { const k0 = pb[sel].k, pts = sk.filter(x => nomorNama(katOf(x.KategoriID)) === sel).map(x => ({ e: IX.ev[x.EventID] || {}, x })).sort((a, b) => a.e.TglMulai < b.e.TglMulai ? -1 : 1); mkChart('chPB', { type: 'line', data: { labels: pts.map(z => (z.e.Seri || z.e.Kode || fdate(z.e.TglMulai))), datasets: [{ label: sel, data: pts.map(z => num(z.x.HasilNum)), borderColor: '#2F7A5C', backgroundColor: 'rgba(254,189,1,.25)', pointBackgroundColor: '#FEBD01', pointRadius: 5, fill: true, tension: .25 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => fmtHasil({ HasilNum: c.parsed.y }, k0) } } }, scales: { y: { reverse: arahOf(k0) === 'asc', ticks: { callback: v => satuanOf(k0) === 'waktu' ? fmtWaktu(v) : v } } } } }); });
};
INP.pbKey = el => { S.ui.pbKey = el.value; mount('atlet-profil', true); };

/* ══ TENTANG — legalitas, track record, kurasi & pelaporan, mitra & sponsor ══ */
ROUTES.tentang = {
  title: 'Tentang & Kemitraan', fresh: true,
  render(el, p) {
    const tab = (p && p.tab) || S.ui.tgTab || 'profil'; S.ui.tgTab = tab; const d = S.d;
    const tabs = [['profil', 'Penyelenggara & legalitas'], ['rekam', 'Track record event'], ['kurasi', 'Kurasi & pelaporan'], ['mitra', 'Sponsor & media partner']];
    let body = '';
    if (tab === 'profil') body = '<div class="split"><div class="card-sk"><h3>Tentang penyelenggara</h3><div class="prose">' + esc(set('tentang_teks') || 'Profil penyelenggara belum diisi.') + '</div>' + (set('visi_misi') ? '<h3 style="margin-top:16px">Visi & misi</h3><div class="prose">' + esc(set('visi_misi')) + '</div>' : '') + '</div><aside class="card-sk"><h3>' + ic('patch-check') + ' Legalitas</h3><div class="prose" style="font-size:13px">' + esc(set('legalitas') || 'Data legalitas (akta, SK Kemenkumham, NPWP) dapat diisi admin di Pengaturan.') + '</div>' + (set('tahun_berdiri') ? '<div class="sum-row"><span>Berdiri sejak</span><b>' + esc(set('tahun_berdiri')) + '</b></div>' : '') + '<button class="btn-sk btn-out btn-block" style="margin-top:12px" data-nav="verifikasi">' + ic('qr-code-scan') + ' Cek keaslian dokumen</button></aside></div>' + mitraList(['mitra'], 'Kemitraan institusi (Dispora, Kemenpora, Pengprov cabor)');
    if (tab === 'rekam') {
      const sel = d.event.filter(e => e.Status === 'selesai').sort((a, b) => a.TglMulai < b.TglMulai ? 1 : -1), ik = d.ikut || [], kz = d.kurasi, par = e => kz ? ((kz[e.ID] || {}).n || 0) : new Set(ik.filter(x => x.e === e.ID).map(x => x.p)).size;
      body = '<div class="kpis" style="margin-bottom:16px"><div class="kpi"><small>Event terselenggara</small><b>' + sel.length + '</b></div><div class="kpi"><small>Total partisipan</small><b>' + (kz ? (kz[''] || {}).par || 0 : new Set(ik.map(x => x.e + '|' + x.p)).size) + '</b></div><div class="kpi"><small>Cabang olahraga</small><b>' + new Set(d.kategori.map(k => k.CaborID).filter(Boolean)).size + '</b></div><div class="kpi"><small>Medali diberikan</small><b>' + d.hasil.filter(h => +h.Peringkat >= 1 && +h.Peringkat <= 3).length + '</b></div></div>' +
        (sel.length ? '<div class="card-sk"><h3>Portofolio event</h3><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Event</th><th>Tanggal</th><th>Cabor</th><th class="r">Atlet</th><th class="r">Sekolah</th><th></th></tr></thead><tbody>' + sel.map(e => '<tr><td data-l="Event"><b>' + esc(e.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(e.Lokasi) + '</div></td><td data-l="Tanggal">' + esc(frange(e.TglMulai, e.TglSelesai)) + '</td><td data-l="Cabor">' + evCabor(e).map(c => cabPill(IX.cab[c])).join(' ') + '</td><td data-l="Atlet" class="r tab-num">' + par(e) + '</td><td data-l="Sekolah" class="r tab-num">' + (kz ? ((kz[e.ID] || {}).sek || 0) : new Set(ik.filter(x => x.e === e.ID).map(x => (IX.pes[x.p] || {}).SekolahID).filter(Boolean)).size) + '</td><td><button class="btn-sk btn-ghost btn-sm" data-nav="event-detail" data-id="' + esc(e.ID) + '">Detail</button></td></tr>').join('') + '</tbody></table></div></div>' : empty('calendar-check', 'Event yang selesai akan tercatat di sini.'));
    }
    if (tab === 'kurasi') body = kurasiHtml();
    if (tab === 'mitra') body = mitraList(['utama'], 'Sponsor utama') + mitraList(['pendukung'], 'Sponsor pendukung') + mitraList(['media'], 'Media partner') + '<div class="card-sk edge-red" style="margin-top:16px"><h3>' + ic('briefcase') + ' Kerja sama & sponsorship</h3><p class="muted">' + esc(set('kontak_kerjasama') || 'Hubungi sekretariat untuk paket sponsorship, media partner, dan kemitraan event.') + '</p><div style="display:flex;gap:8px;flex-wrap:wrap">' + (set('kontak_wa') ? '<a class="btn-sk btn-red" target="_blank" rel="noopener" href="https://wa.me/' + esc(set('kontak_wa').replace(/\D/g, '')) + '?text=' + encodeURIComponent('Halo, saya tertarik bekerja sama dengan ' + (set('nama_situs') || SITE)) + '">' + ic('whatsapp') + ' Diskusi kerja sama</a>' : '') + (set('kontak_email') ? '<a class="btn-sk btn-ghost" href="mailto:' + esc(set('kontak_email')) + '?subject=Kerja%20sama%20sponsorship">' + ic('envelope') + ' Email</a>' : '') + (d.unduhan || []).filter(u => u.Jenis === 'Proposal Kerja Sama').slice(0, 2).map(u => '<a class="btn-sk btn-ghost" target="_blank" rel="noopener" href="' + esc(u.Url || 'https://drive.google.com/file/d/' + u.FileID + '/view') + '">' + ic('download') + ' ' + esc(u.Judul) + '</a>').join('') + '</div></div>';
    el.innerHTML = '<div class="wrap"><div class="page-h"><div class="eyebrow">' + ic('building-check') + ' Kredibilitas</div><h1>Tentang & kemitraan</h1><p>Profil penyelenggara, rekam jejak event, statistik untuk kurasi prestasi, serta mitra dan sponsor.</p></div><div class="tabs" role="tablist">' + tabs.map(t => '<button role="tab" class="' + (tab === t[0] ? 'on' : '') + '" data-act="tgTab" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' + body + '</div>';
    if (tab === 'kurasi') kurasiCharts();
  }
};
ACT.tgTab = el => { S.ui.tgTab = el.dataset.v; mount('tentang', true); };
function mitraList(tiers, judul) {
  const l = (S.d.sponsor || []).filter(x => tiers.indexOf(x.Tier) >= 0).sort((a, b) => (+a.Urut || 99) - (+b.Urut || 99)); if (!l.length) return '';
  return '<div class="sec-h"><h2 style="font-size:22px">' + esc(judul) + '</h2></div><div class="grid g4 sp-grid">' + l.map(x => '<a class="card-sk hov sp-card t-' + esc(x.Tier) + '" ' + (x.Url ? 'href="' + esc(x.Url) + '" target="_blank" rel="noopener"' : '') + '><div class="sp-logo">' + (x.Logo ? '<img alt="' + esc(x.Nama) + '" loading="lazy" src="' + esc(imgUrl(x.Logo, 320)) + '">' : ic('building')) + '</div><b>' + esc(x.Nama) + '</b>' + (x.Deskripsi ? '<small class="muted">' + esc(x.Deskripsi) + '</small>' : '') + '</a>').join('') + '</div>';
}
function kurasiData() {
  const f0 = S.ui.kur = S.ui.kur || { ev: '' }, kz = S.d.kurasi && S.d.kurasi[f0.ev || ''];
  if (S.d.kurasi) {                                      // dihitung server (lengkap untuk semua event, tanpa memuat daftar entri)
    const z = kz || { n: 0, sek: 0, klub: 0, wil: {}, jj: {}, jk: { L: 0, P: 0 }, cab: {} };
    return { f: f0, n: z.n, sek: z.sek, klub: z.klub, wil: z.wil, jj: z.jj, jk: z.jk, cab: Object.keys(z.cab).map(c => [(IX.cab[c] || {}).Nama || c, z.cab[c]]).sort((a, b) => b[1] - a[1]), med: S.d.hasil.filter(h => (!f0.ev || h.EventID === f0.ev) && +h.Peringkat >= 1 && +h.Peringkat <= 3).length };
  }
  const f = f0, ik = (S.d.ikut || []).filter(x => !f.ev || x.e === f.ev), at = {}, sek = {}, klub = {}, wil = {}, jj = {}, jk = { L: 0, P: 0 }, cab = {};
  ik.forEach(x => { const p = IX.pes[x.p] || {}; if (!at[x.p]) { at[x.p] = 1; if (p.SekolahID) sek[p.SekolahID] = 1; if (p.DojoID) klub[p.DojoID] = 1; const w = p.Wil || 'Tidak tercatat'; wil[w] = (wil[w] || 0) + 1; const t = p.Tk || 'Lainnya'; jj[t] = (jj[t] || 0) + 1; jk[p.JK === 'P' ? 'P' : 'L']++; } String(x.k).split(',').forEach(kid => { const c = (IX.kat[kid] || {}).CaborID; if (c) cab[c] = cab[c] || {}, (cab[c][x.p] = 1); }); });
  return { f, n: Object.keys(at).length, sek: Object.keys(sek).length, klub: Object.keys(klub).length, wil, jj, jk, cab: Object.keys(cab).map(c => [(IX.cab[c] || {}).Nama || c, Object.keys(cab[c]).length]).sort((a, b) => b[1] - a[1]), med: S.d.hasil.filter(h => (!f.ev || h.EventID === f.ev) && +h.Peringkat >= 1 && +h.Peringkat <= 3).length };
}
function kurasiHtml() {
  const K = kurasiData(), w = Object.entries(K.wil).sort((a, b) => b[1] - a[1]);
  return '<div class="adm-h" style="align-items:center"><select class="in" style="max-width:420px" data-ch="kurEv" aria-label="Event">' + selOpts(S.d.event.map(e => [e.ID, e.Nama]), K.f.ev, 'Semua event (akumulasi)') + '</select><div class="adm-actions"><button class="btn-sk btn-ghost btn-sm" data-act="kurCsv">' + ic('download') + ' Ekspor CSV</button><button class="btn-sk btn-ghost btn-sm" data-act="cetak">' + ic('printer') + ' Cetak laporan</button></div></div>' +
    '<div class="kpis" style="margin-bottom:16px"><div class="kpi"><small>Atlet sah</small><b>' + K.n + '</b><span class="muted" style="font-size:12px">' + K.jk.L + ' putra • ' + K.jk.P + ' putri</span></div><div class="kpi"><small>Sekolah</small><b>' + K.sek + '</b></div><div class="kpi"><small>Klub / dojo</small><b>' + K.klub + '</b></div><div class="kpi"><small>Wilayah</small><b>' + w.length + '</b><span class="muted" style="font-size:12px">' + K.med + ' medali</span></div></div>' +
    '<div class="grid g2" style="align-items:start"><div class="card-sk"><h3>Sebaran wilayah</h3><div class="chart-box" style="height:' + Math.max(220, w.length * 26) + 'px"><canvas id="chWil" role="img" aria-label="Sebaran atlet per wilayah"></canvas></div></div><div><div class="card-sk" style="margin-bottom:16px"><h3>Jenjang pendidikan</h3><div class="chart-box" style="height:220px"><canvas id="chJj" role="img" aria-label="Atlet per jenjang"></canvas></div></div><div class="card-sk"><h3>Atlet per cabang olahraga</h3><div class="tbl-scroll"><table class="t"><tbody>' + K.cab.map(c => '<tr><td>' + esc(c[0]) + '</td><td class="r"><b class="tab-num">' + c[1] + '</b></td></tr>').join('') + '</tbody></table></div></div></div></div><p class="muted" style="font-size:12px">' + ic('info-circle') + ' Hanya pendaftaran berstatus sah yang dihitung. Data dapat dipakai untuk laporan kegiatan ke Dispora/Kemenpora dan kurasi prestasi (Puspresnas).</p>';
}
function kurasiCharts() {
  const K = kurasiData(), w = Object.entries(K.wil).sort((a, b) => b[1] - a[1]), jj = Object.entries(K.jj);
  whenChart(() => { mkChart('chWil', { type: 'bar', data: { labels: w.map(x => x[0]), datasets: [{ label: 'Atlet', data: w.map(x => x[1]), backgroundColor: '#2F7A5C', borderRadius: 6 }] }, options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } }); mkChart('chJj', { type: 'doughnut', data: { labels: jj.map(x => x[0]), datasets: [{ data: jj.map(x => x[1]), backgroundColor: ['#2F7A5C', '#FEBD01', '#1D7FD6', '#9CA3AF'], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } } }); });
}
INP.kurEv = el => { S.ui.kur.ev = el.value; mount('tentang', true); };
ACT.kurCsv = () => { const K = kurasiData(), ev = IX.ev[K.f.ev]; downloadCsv('kurasi_' + ((ev && ev.Kode) || 'semua') + '.csv', ['Indikator', 'Nilai'], [['Event', ev ? ev.Nama : 'Semua event'], ['Atlet sah', K.n], ['Putra', K.jk.L], ['Putri', K.jk.P], ['Sekolah', K.sek], ['Klub/dojo', K.klub], ['Medali', K.med]].concat(Object.entries(K.wil).map(x => ['Wilayah: ' + x[0], x[1]])).concat(Object.entries(K.jj).map(x => ['Jenjang: ' + x[0], x[1]])).concat(K.cab.map(x => ['Cabor: ' + x[0], x[1]]))); };
ACT.cetak = () => { document.body.classList.add('printing'); setTimeout(() => { window.print(); document.body.classList.remove('printing'); }, 100); };

/* ══ VALIDATOR KEASLIAN (QR) ══ */
ROUTES.verifikasi = {
  title: 'Cek Keaslian Dokumen', fresh: true,
  render(el, p) {
    const kode = (p && p.id) || '';
    el.innerHTML = '<div class="wrap" style="max-width:860px"><div class="page-h"><div class="eyebrow">' + ic('shield-check') + ' Anti-pemalsuan</div><h1>Cek keaslian dokumen</h1><p>Verifikasi e-sertifikat, kwitansi pembayaran, dan ID card. Pindai QR pada dokumen dengan kamera ponsel, atau ketik nomornya di bawah.</p></div>' +
      '<div class="card-sk"><div class="fld"><label for="vfK">Nomor dokumen</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="vfK" class="in" style="flex:1;min-width:220px" placeholder="Cth: SRT-JBD26-00012 · KW-2026-000031 · JBD26-A0001" value="' + esc(kode) + '" autocomplete="off"><button class="btn-sk btn-red" data-act="vfCek">' + ic('search') + ' Periksa</button></div><span class="help">Nomor seri tercetak di bawah QR. Huruf besar/kecil tidak berpengaruh.</span></div></div><div id="vfRes" style="margin-top:16px"></div></div>';
    if (kode) setTimeout(() => ACT.vfCek($('[data-act="vfCek"]')), 30);
  }
};
ACT.vfCek = async el => {
  const k = $('#vfK').value.trim(); if (!k) { toast('Masukkan nomor dokumen.', 'bad'); return; }
  const done = busy(el, 'Memeriksa…'), box = $('#vfRes');
  try {
    const r = await call('cekKeaslian', k); if (!r.success) { box.innerHTML = '<div class="card-sk edge-red">' + esc(r.message) + '</div>'; return; }
    const v = r.data;
    box.innerHTML = '<div class="vf-card ' + (v.valid ? 'ok' : 'bad') + '"><div class="vf-ic">' + ic(v.valid ? 'patch-check-fill' : 'x-octagon-fill') + '</div><div style="flex:1;min-width:0"><div class="eyebrow">' + esc(v.jenis || 'Dokumen') + '</div><h2>' + (v.valid ? 'ASLI & TERDAFTAR' : 'TIDAK VALID') + '</h2>' + (v.no ? '<div class="tab-num" style="font-weight:700">' + esc(v.no) + '</div>' : '') + (v.alasan ? '<p>' + esc(v.alasan) + '</p>' : '') + (v.rincian ? '<div class="kv-grid" style="margin-top:12px">' + v.rincian.map(x => '<div><small>' + esc(x[0]) + '</small><b>' + esc(x[1]) + '</b></div>').join('') + '</div>' : '') + (v.valid ? '<p class="muted" style="font-size:12px;margin-top:10px">' + ic(v.viaQr ? 'qr-code' : 'keyboard') + ' ' + (v.viaQr ? 'Tanda tangan digital QR cocok.' : 'Diperiksa dengan nomor. Cocokkan nama di atas dengan dokumen fisik.') + ' Diperiksa ' + new Date().toLocaleString('id-ID') + '.</p>' : '') + '</div></div>';
  } catch (x) { toast(x.message, 'bad'); } finally { done(); }
};

/* ══ PDF dokumen: e-sertifikat, invoice, kwitansi (canvas → JPEG → PDF) ══ */
function pdfCanvas(cv, wmm, hmm, halaman) { return new Promise(ok => cv.toBlob(b => b.arrayBuffer().then(buf => { const pg = { W: wmm * MM, H: hmm * MM, items: [{ img: { bytes: new Uint8Array(buf), w: cv.width, h: cv.height }, x: 0, y: 0, w: wmm * MM, h: hmm * MM }] }; ok(halaman ? pg : makePdf([pg])); }), 'image/jpeg', 0.9)); }   // halaman=true → kembalikan satu halaman (untuk PDF gabungan)
function txtC(c, t, x, y, font, color, align, maxW) { c.font = font; c.fillStyle = color || '#1A1A1A'; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; let s = String(t == null ? '' : t); if (maxW) while (s.length > 3 && c.measureText(s).width > maxW) s = s.slice(0, -2) + '…'; c.fillText(s, x, y); }
/** v5.3.8 — petugas non-atlet: jenis sertifikat → label (disimpan di kolom Jenis). */
const PETUGAS = { panitia: 'Panitia', wasit: 'Wasit', juri: 'Juri', medis: 'Tim Medis' };
const petugasJenis = j => Object.prototype.hasOwnProperty.call(PETUGAS, String(j));
async function sertPdf(g, halaman) {
  if (g.tpl && g.tpl.file) return sertTplPdf(g, halaman);                       // v5.2: template unggahan Super Admin
  const lgs = await siapLogo('sertifikat', g.evId, g.logos);
  await Promise.all([needLib('qr').catch(() => {}), logoImg(), idFonts()]);
  const W = 2339, H = 1654, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), B = '"Barlow Condensed","Arial Narrow",sans-serif', I = 'Inter,Arial,sans-serif';
  c.fillStyle = '#FFFDF6'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#123A2D'; c.fillRect(0, 0, W, 34); c.fillRect(0, H - 34, W, 34); c.fillRect(0, 0, 34, H); c.fillRect(W - 34, 0, 34, H);
  c.strokeStyle = '#FEBD01'; c.lineWidth = 6; c.strokeRect(62, 62, W - 124, H - 124); c.strokeStyle = '#2F7A5C'; c.lineWidth = 2; c.strokeRect(80, 80, W - 160, H - 160);
  const gr = c.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(47,122,92,.08)'); gr.addColorStop(1, 'rgba(254,189,1,.10)'); c.fillStyle = gr; c.beginPath(); c.moveTo(W - 700, 80); c.lineTo(W - 80, 80); c.lineTo(W - 80, 700); c.closePath(); c.fill();
  if (lgs && lgs.length) drawLogos(c, lgs, W / 2, 130, lgs.length > 1 ? 190 : 220, W - 700, 'center');
  else if (S_IMG.__logo) c.drawImage(S_IMG.__logo, W / 2 - 110, 120, 220, 220);
  txtC(c, String(g.situs || '').toUpperCase(), W / 2, 395, '700 44px ' + B, '#1F4A3A', 'center');
  const stf = petugasJenis(g.jenis) ? PETUGAS[g.jenis] : '', pres = g.jenis === 'prestasi';
  txtC(c, 'SERTIFIKAT', W / 2, 540, '700 150px ' + B, '#123A2D', 'center');
  txtC(c, stf ? 'PENGHARGAAN ' + stf.toUpperCase() : pres ? 'PENGHARGAAN PRESTASI' : 'KEIKUTSERTAAN', W / 2, 610, '700 52px ' + B, '#B8860B', 'center');
  txtC(c, 'diberikan kepada', W / 2, 700, '400 40px ' + I, '#5B6470', 'center');
  let fs = 120; c.font = '700 ' + fs + 'px ' + B; while (fs > 70 && c.measureText(String(g.nama).toUpperCase()).width > W - 500) { fs -= 4; c.font = '700 ' + fs + 'px ' + B; }
  txtC(c, String(g.nama).toUpperCase(), W / 2, 830, '700 ' + fs + 'px ' + B, '#1A1A1A', 'center'); c.fillStyle = '#FEBD01'; c.fillRect(W / 2 - 420, 862, 840, 6);
  if (g.instansi) txtC(c, g.instansi, W / 2, 925, '600 40px ' + I, '#1F4A3A', 'center');
  const l1 = stf ? 'sebagai ' + (g.peran || stf) + (g.cabor ? ' cabang olahraga ' + g.cabor : '') : pres ? 'sebagai ' + juaraLabel(g.peringkat).toUpperCase() + (g.nomor ? ' — ' + g.nomor : '') : 'sebagai peserta' + (g.cabor ? ' cabang olahraga ' + g.cabor : ''), tebal = pres || !!stf;
  txtC(c, l1, W / 2, 1010, (tebal ? '700 52px ' : '400 42px ') + (tebal ? B : I), tebal ? '#123A2D' : '#1A1A1A', 'center', W - 400);
  txtC(c, 'pada ' + g.event, W / 2, 1080, '600 40px ' + I, '#1A1A1A', 'center', W - 400);
  txtC(c, [g.tempat, frange(g.tanggal, g.tanggalAkhir)].filter(Boolean).join(' • '), W / 2, 1135, '400 34px ' + I, '#5B6470', 'center', W - 400);
  txtC(c, (g.ttdKota || '') + ', ' + fdate(g.terbit), W - 520, 1270, '400 32px ' + I, '#1A1A1A', 'center'); txtC(c, g.ttdJabatan || 'Ketua Panitia', W - 520, 1315, '600 32px ' + I, '#1A1A1A', 'center');
  c.strokeStyle = '#1A1A1A'; c.lineWidth = 2; c.beginPath(); c.moveTo(W - 760, 1470); c.lineTo(W - 280, 1470); c.stroke(); txtC(c, g.ttdNama || '(.................................)', W - 520, 1510, '700 34px ' + I, '#1A1A1A', 'center');
  const q = qrUrl(g.no, g.kode); if (window.qrcode) { c.fillStyle = '#fff'; c.fillRect(150, 1200, 300, 300); drawQR(c, q, 160, 1210, 280); }
  txtC(c, g.no, 300, 1550, '700 28px ' + I, '#1A1A1A', 'center'); txtC(c, 'Pindai untuk verifikasi keaslian', 300, 1585, '400 22px ' + I, '#5B6470', 'center');
  return pdfCanvas(cv, 297, 210, halaman);
}
/** Invoice (tagihan) dan kwitansi (bukti lunas) A4. */
async function dokPdf(o) {
  const lgs = await siapLogo('dokumen', o.evId);
  await Promise.all([needLib('qr').catch(() => {}), logoImg(), idFonts()]);
  const W = 1654, H = 2339, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), B = '"Barlow Condensed","Arial Narrow",sans-serif', I = 'Inter,Arial,sans-serif';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#123A2D'); g.addColorStop(1, '#2F6E58'); c.fillStyle = g; c.fillRect(0, 0, W, 260); c.fillStyle = '#FEBD01'; c.fillRect(0, 260, W, 12);
  let NX = 280;
  if (lgs && lgs.length) { const h = lgs.length > 1 ? 120 : 160; c.fillStyle = '#fff'; const lw = drawLogos(c, lgs, 0, 0, h, 520, 'left', true); rr(78, c, 130 - h / 2 - 12, lw + 24, h + 24, 18); c.fill(); drawLogos(c, lgs, 90, 130 - h / 2, h, 520, 'left'); NX = 90 + lw + 50; }
  else if (S_IMG.__logo) c.drawImage(S_IMG.__logo, 90, 50, 160, 160);
  c.font = '700 80px ' + B; const tw = c.measureText(o.judul).width, nmW = W - NX - tw - 150; let nf = 54; c.font = '700 ' + nf + 'px ' + B; while (nf > 30 && c.measureText(String(o.situs || SITE).toUpperCase()).width > nmW) { nf -= 2; c.font = '700 ' + nf + 'px ' + B; }
  txtC(c, String(o.situs || SITE).toUpperCase(), NX, 120, '700 ' + nf + 'px ' + B, '#fff', 'left', nmW); txtC(c, o.alamat || '', NX, 170, '400 26px ' + I, '#D6EADF', 'left', nmW);
  txtC(c, o.judul, W - 90, 130, '700 80px ' + B, '#FEBD01', 'right'); txtC(c, o.no, W - 90, 185, '600 30px ' + I, '#fff', 'right');
  let y = 370;
  txtC(c, o.kepadaL || 'Ditagihkan kepada', 90, y, '600 26px ' + I, '#5B6470'); txtC(c, 'Tanggal', W - 560, y, '600 26px ' + I, '#5B6470'); y += 50;
  txtC(c, o.kepada, 90, y, '700 40px ' + I, '#1A1A1A', 'left', 800); txtC(c, fdate(String(o.tanggal || '').slice(0, 10)), W - 560, y, '700 34px ' + I, '#1A1A1A'); y += 44;
  txtC(c, o.kepadaSub || '', 90, y, '400 28px ' + I, '#5B6470', 'left', 800); if (o.jatuhTempo) { txtC(c, 'Jatuh tempo: ' + fdate(o.jatuhTempo), W - 560, y, '600 28px ' + I, '#9F1239'); } y += 80;
  c.fillStyle = '#F1EEE8'; c.fillRect(90, y, W - 180, 70); txtC(c, 'URAIAN', 120, y + 46, '700 28px ' + I, '#1F4A3A'); txtC(c, 'QTY', W - 720, y + 46, '700 28px ' + I, '#1F4A3A', 'right'); txtC(c, 'HARGA', W - 460, y + 46, '700 28px ' + I, '#1F4A3A', 'right'); txtC(c, 'JUMLAH', W - 120, y + 46, '700 28px ' + I, '#1F4A3A', 'right'); y += 70;
  o.baris.forEach((b, i) => { y += 62; if (i % 2) { c.fillStyle = '#FAF9F6'; c.fillRect(90, y - 44, W - 180, 62); } const kw = b.qty === '' ? W - 480 : W - 1000; txtC(c, b.ket, 120, y, '400 28px ' + I, '#1A1A1A', 'left', kw); if (b.sub2) txtC(c, b.sub2, 120, y + 28, '400 22px ' + I, '#5B6470', 'left', kw); txtC(c, b.qty === '' ? '' : b.qty, W - 720, y, '400 28px ' + I, '#1A1A1A', 'right'); txtC(c, b.harga === '' ? '' : fmtRp(b.harga), W - 460, y, '400 28px ' + I, '#1A1A1A', 'right'); txtC(c, fmtRp(b.sub), W - 120, y, '600 28px ' + I, '#1A1A1A', 'right'); if (b.sub2) y += 26; });
  y += 40; c.strokeStyle = '#E4E0D8'; c.lineWidth = 2; c.beginPath(); c.moveTo(90, y); c.lineTo(W - 90, y); c.stroke(); y += 60;
  (o.ringkas || []).forEach(r => { txtC(c, r[0], W - 460, y, '400 30px ' + I, '#5B6470', 'right'); txtC(c, r[1], W - 120, y, '600 30px ' + I, '#1A1A1A', 'right'); y += 50; });
  c.fillStyle = '#123A2D'; c.fillRect(W - 760, y - 10, 670, 90); txtC(c, 'TOTAL', W - 720, y + 50, '700 36px ' + B, '#FEBD01'); txtC(c, fmtRp(o.total), W - 120, y + 52, '700 44px ' + B, '#fff', 'right'); y += 160;
  if (o.cap) { c.save(); c.translate(380, y + 40); c.rotate(-0.18); c.strokeStyle = o.capWarna || '#166534'; c.lineWidth = 8; c.strokeRect(-230, -70, 460, 140); txtC(c, o.cap, 0, 30, '700 90px ' + B, o.capWarna || '#166534', 'center'); c.restore(); }
  if (o.catatan) { let yy = y + 180; o.catatan.forEach((t, i) => { c.font = (i ? '400 26px ' : '700 28px ') + I; wrapC(c, String(t), W - 180, 3).forEach(l => { txtC(c, l, 90, yy, (i ? '400 26px ' : '700 28px ') + I, i ? '#5B6470' : '#1A1A1A'); yy += 36; }); yy += 6; }); }
  if (o.qr && window.qrcode) { c.fillStyle = '#fff'; c.fillRect(W - 420, H - 520, 330, 330); drawQR(c, o.qr, W - 410, H - 510, 310); txtC(c, 'Pindai untuk verifikasi', W - 255, H - 160, '400 22px ' + I, '#5B6470', 'center'); }
  if (o.ttd) { txtC(c, o.ttd[0], 520, H - 480, '400 28px ' + I, '#1A1A1A', 'center'); txtC(c, o.ttd[1], 520, H - 440, '600 28px ' + I, '#1A1A1A', 'center'); c.beginPath(); c.moveTo(330, H - 260); c.lineTo(710, H - 260); c.stroke(); txtC(c, o.ttd[2] || '(..............................)', 520, H - 220, '700 30px ' + I, '#1A1A1A', 'center'); }
  c.fillStyle = '#123A2D'; c.fillRect(0, H - 70, W, 70); txtC(c, o.kaki || 'Dokumen dibuat otomatis oleh sistem ' + (set('nama_situs') || SITE), W / 2, H - 25, '400 24px ' + I, '#D6EADF', 'center');
  return pdfCanvas(cv, 210, 297);
}

/* ════════════════════════════════════════════════════════════════════
   PORTAL AKUN — pendaftaran dinamis per cabor, tagihan & pembayaran
   ════════════════════════════════════════════════════════════════════ */
const ST_BERKAS = { menunggu: ['pill-warn', 'Berkas diperiksa'], revisi: ['pill-revisi', 'Revisi berkas'], ok: ['pill-ok', 'Berkas terverifikasi'], ditolak: ['pill-bad', 'Ditolak'] };
const ST_BAYAR = { belum: ['pill-warn', 'Belum bayar'], menunggu: ['pill-up', 'Bayar diverifikasi'], lunas: ['pill-ok', 'Lunas'], gratis: ['pill-ok', 'Tanpa biaya'] };
const ST_TG = { 'Belum Bayar': 'pill-warn', 'Menunggu Verifikasi': 'pill-up', 'Lunas': 'pill-ok', 'Terlambat': 'pill-bad', 'Gratis': 'pill-ok', 'Batal': 'pill-gray' };
const chip = (m, k) => { const x = m[k] || ['pill-gray', k || '-']; return '<span class="pill ' + x[0] + '">' + esc(x[1]) + '</span>'; };
function syarat(k) { const at = cabOf(k).Atribut || '', fm = fmtOf(k); return { berat: !!(k.BeratMin || k.BeratMax || k.Jenis === 'Randori' || (fm === 'bracket' && /\bberat\b/.test(at))), kta: /\bkta\b/.test(at), entry: fm === 'terukur', roster: /\broster\b/.test(at) }; }
const entryPh = k => ({ waktu: 'mm:ss.dd — cth 0:31.25', jarak: 'meter — cth 5.42', beban: 'kg — cth 120' })[satuanOf(k)] || 'catatan terbaik';
const tingkatanOpts = () => { const o = []; S.d.cabor.forEach(c => String(c.Tingkatan || '').split(',').map(s => s.trim()).filter(Boolean).forEach(t => { if (o.indexOf(t) < 0) o.push(t); })); ['Dan 1', 'Dan 2', 'Dan 3'].forEach(t => { if (o.indexOf(t) < 0) o.push(t); }); return o.sort((a, b) => { const r = s => /^dan|^poom/i.test(s) ? 100 - kyuNum(s) : kyuNum(s); return (a.split(' ')[0] > b.split(' ')[0] ? 1 : a.split(' ')[0] < b.split(' ')[0] ? -1 : 0) || r(b) - r(a); }); };

/* — Ringkasan — */
function akRingkasan() {
  const A = S.ak, offs = A.official || [], at = A.atlet || [], lengkap = at.filter(p => !dokKurang(p).length).length, pg = A.pengajuan || [], tg = (A.tagihan || []).filter(t => t.Status !== 'Batal');
  const blm = tg.filter(t => t.Status === 'Belum Bayar' || t.Status === 'Terlambat'), sisa = blm.reduce((a, t) => a + num(t.Jumlah), 0);
  const st = [
    ['Akun dibuat', true, TIPE_L[A.akun.Tipe], ''],
    ['Official dengan pas foto', offs.some(o => o.Foto), offs.length + ' official' + (offs.some(o => !o.Foto) ? ' • ada yang belum berfoto' : ''), 'official'],
    ['Atlet & berkas keabsahan lengkap', at.length && lengkap === at.length, lengkap + ' dari ' + at.length + ' atlet lengkap', 'atlet'],
    ['Pendaftaran nomor dikirim', pg.length > 0, pg.length + ' pengajuan', 'daftar'],
    ['Berkas diverifikasi', pg.some(x => x.StatusBerkas === 'ok'), pg.filter(x => x.StatusBerkas === 'ok').length + ' terverifikasi' + (pg.some(x => x.Status === 'revisi') ? ' • ' + pg.filter(x => x.Status === 'revisi').length + ' perlu revisi' : ''), 'status'],
    ['Tagihan lunas', tg.length > 0 && !blm.length && !tg.some(t => t.Status === 'Menunggu Verifikasi'), blm.length ? blm.length + ' tagihan • ' + fmtRp(sisa) + ' belum dibayar' : tg.some(t => t.Status === 'Menunggu Verifikasi') ? 'menunggu verifikasi keuangan' : tg.length ? 'semua lunas' : '-', 'tagihan'],
    ['Pendaftaran sah & ID card', pg.some(x => x.Status === 'disetujui'), pg.filter(x => x.Status === 'disetujui').length + ' pengajuan sah', 'status']
  ];
  const next = st.find(x => !x[1]), rev = pg.filter(x => x.Status === 'revisi');
  $('#akBody').innerHTML = (rev.length ? '<div class="card-sk revisi-box" style="margin-bottom:14px">' + ic('exclamation-triangle') + ' <b>' + rev.length + ' pengajuan perlu revisi berkas.</b> ' + rev.map(g => esc(g.Catatan || '')).join(' • ') + ' <button class="btn-sk btn-sm btn-navy" data-act="akGo" data-v="status">Lihat</button></div>' : '') +
    (blm.length ? '<div class="card-sk edge-red" style="margin-bottom:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">' + ic('receipt') + ' <div style="flex:1;min-width:200px"><b>' + blm.length + ' tagihan belum dibayar — ' + fmtRp(sisa) + '</b><div class="muted" style="font-size:12px">Jatuh tempo terdekat ' + esc(fdate(blm.map(t => t.JatuhTempo).sort()[0])) + '</div></div><button class="btn-sk btn-red btn-sm" data-act="akGo" data-v="tagihan">Bayar sekarang</button></div>' : '') +
    '<div class="split"><div class="card-sk"><h3>Progres pendaftaran</h3><ol class="steps-v">' + st.map((x, i) => '<li class="' + (x[1] ? 'ok' : '') + '"><span class="sv-n">' + (x[1] ? '✓' : i + 1) + '</span><div style="flex:1"><b>' + x[0] + '</b><div class="muted" style="font-size:13px">' + esc(x[2]) + '</div></div>' + (x[3] ? '<button class="btn-sk btn-ghost btn-sm" data-act="akGo" data-v="' + x[3] + '">Buka</button>' : '') + '</li>').join('') + '</ol>' + (next && next[3] ? '<button class="btn-sk btn-red" data-act="akGo" data-v="' + next[3] + '">Lanjut: ' + next[0] + ' ' + ic('arrow-right') + '</button>' : '') + '</div>' +
    '<aside class="card-sk"><h3>Event dibuka</h3>' + (regEvent().length ? regEvent().map(e => '<div class="sum-row" style="align-items:flex-start"><span><b>' + esc(e.Nama) + '</b><br><span class="muted" style="font-size:12px">' + evCabor(e).map(id => (IX.cab[id] || {}).Nama).filter(Boolean).join(', ') + '</span></span><span style="text-align:right"><b>' + (num(e.BiayaAtlet) ? fmtRp(e.BiayaAtlet) : 'Gratis') + '</b><br><span class="muted" style="font-size:12px">s.d. ' + esc(fdate(e.DaftarSampai)) + '</span></span></div>').join('') : '<p class="muted">Belum ada event yang membuka pendaftaran.</p>') + '<p class="muted" style="font-size:12px;margin-top:10px">' + ic('bank') + ' ' + esc(set('info_rekening') || '') + '</p></aside></div>';
}

/* — Form atlet (umum lintas cabor) — */
const accRef = () => regEvent()[0] || activeEvent() || {};
function atForm(p) {
  const a = S.ak.akun; p = p ? Object.assign({}, p) : { JK: '', Tingkat: a.Tipe === 'sekolah' ? a.Tingkat : '' };
  if (a.Tipe === 'sekolah') p.Tingkat = a.Tingkat;
  S.atF = p; const dok = dokOf(p), wj = dokWajib(), v = k => esc(p[k] || '');
  const kelasOpts = t => TINGKAT[t] ? Array.from({ length: TINGKAT[t][1] - TINGKAT[t][0] + 1 }, (_, i) => TINGKAT[t][0] + i).map(k => [String(k), 'Kelas ' + k]) : [];
  const tk = tingkatanOpts(); if (p.Sabuk && tk.indexOf(p.Sabuk) < 0) tk.unshift(p.Sabuk);
  const body = '<div class="grid g2"><div class="fld"><label for="aN">Nama lengkap atlet <span class="req">*</span></label><input id="aN" class="in" value="' + v('Nama') + '" data-in="atLive" autocomplete="off"></div><div class="fld"><label for="aNik">NIK <span class="req">*</span></label><input id="aNik" class="in" inputmode="numeric" maxlength="16" value="' + v('NIK') + '" data-in="atNik"><span class="help" id="aNikH">16 digit sesuai KK</span></div></div>' +
    '<div class="grid g3"><div class="fld"><label for="aNisn">NISN <span class="req">*</span></label><input id="aNisn" class="in" inputmode="numeric" maxlength="10" value="' + v('NISN') + '" placeholder="10 digit" data-in="atNisn"><span class="help" id="aNisnH">10 digit — cek di nisn.data.kemdikbud.go.id</span></div><div class="fld"><label for="aTL">Tempat lahir <span class="req">*</span></label><input id="aTL" class="in" value="' + v('TempatLahir') + '"></div><div class="fld"><label for="aTg">Tanggal lahir <span class="req">*</span></label><input id="aTg" type="date" class="in" value="' + v('TglLahir') + '" data-ch="atLive"><span class="help" id="aUH"></span></div></div>' +
    '<div class="box-soft"><div class="eyebrow" style="margin-bottom:8px">' + ic('telephone') + ' Kontak — isi minimal satu nomor HP (atlet atau orang tua/wali)</div><div class="grid g3"><div class="fld" style="margin:0"><label for="aHp">No. HP atlet</label><input id="aHp" class="in" inputmode="tel" value="' + v('Telp') + '" placeholder="08xxxxxxxxxx"></div><div class="fld" style="margin:0"><label for="aOn">Nama orang tua / wali</label><input id="aOn" class="in" value="' + v('NamaOrtu') + '" placeholder="Nama ayah / ibu / wali"></div><div class="fld" style="margin:0"><label for="aOh">No. HP orang tua / wali</label><input id="aOh" class="in" inputmode="tel" value="' + v('TelpOrtu') + '" placeholder="08xxxxxxxxxx"></div></div></div>' +
    '<div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))"><div class="fld"><label for="aJK">Jenis kelamin <span class="req">*</span></label><select id="aJK" class="in" data-ch="atLive">' + selOpts([['L', 'Laki-laki (Putra)'], ['P', 'Perempuan (Putri)']], p.JK, '-- Pilih --') + '</select></div>' +
    '<div class="fld"><label for="aTk">Jenjang sekolah <span class="req">*</span></label><select id="aTk" class="in" data-ch="atTk"' + (a.Tipe === 'sekolah' ? ' disabled' : '') + '>' + selOpts([['SD', 'SD / MI'], ['SMP', 'SMP / MTs'], ['SMA', 'SMA / SMK / MA']], p.Tingkat, '-- Pilih --') + '</select></div>' +
    '<div class="fld"><label for="aKl">Kelas <span class="req">*</span></label><select id="aKl" class="in" data-ch="atLive">' + selOpts(kelasOpts(p.Tingkat), String(p.Kelas || ''), p.Tingkat ? '-- Pilih kelas --' : '-- Pilih jenjang dulu --') + '</select></div>' +
    '<div class="fld"><label for="aBr">Berat badan (kg)</label><input id="aBr" class="in" inputmode="decimal" value="' + v('Berat') + '" placeholder="Wajib untuk kelas tanding"></div></div>' +
    '<div class="box-soft"><div class="eyebrow" style="margin-bottom:8px">' + ic('shield') + ' Khusus beladiri & cabor ber-KTA (opsional untuk cabor lain)</div><div class="grid g2"><div class="fld" style="margin:0"><label for="aSb">Tingkatan / sabuk</label><select id="aSb" class="in" data-ch="atLive">' + selOpts(tk.map(s => [s, s]), p.Sabuk, '— Tidak ada / bukan beladiri —') + '</select></div><div class="fld" style="margin:0"><label for="aNk">No. KTA / anggota federasi</label><input id="aNk" class="in" value="' + v('NIKKenshi') + '" placeholder="Cth: NIK kenshi, No. KTA FORKI"></div></div></div>' +
    (a.Tipe !== 'sekolah' ? '<div class="grid g2"><div class="fld"><label for="aSN">Nama sekolah <span class="req">*</span></label><input id="aSN" class="in" value="' + v('SekolahNama') + '" placeholder="Cth: SMPN 1 JAKARTA"></div><div class="fld"><label for="aSW">Wilayah sekolah <span class="req">*</span></label><select id="aSW" class="in">' + selOpts(wilayahList().map(w => [w, w]), p.Wilayah || a.Wilayah, '-- Pilih wilayah --') + '</select></div></div>' : '') +
    (a.Tipe !== 'dojo' ? '<div class="fld"><label for="aDj">Klub / dojo / perguruan</label><input id="aDj" class="in" value="' + v('DojoNama') + '" placeholder="Opsional — cth: KLUB RENANG TIRTA"></div>' : '') +
    '<div class="box-warm" id="aElig"></div>' +
    '<div class="box-soft"><div class="eyebrow" style="margin-bottom:8px">Berkas keabsahan — maks 2 MB per file (JPG/PNG/PDF)</div><div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">' + Object.keys(DOK).map(k => '<div class="fld"><label>' + DOK[k] + (wj.indexOf(k) >= 0 ? ' <span class="req">*</span>' : ' <span class="muted">(opsional)</span>') + '</label>' + upSlot('d_' + k, k === 'foto' ? p.Foto : dok[k], k === 'foto' ? 'foto' : 'dok', k === 'foto' ? 'image/*' : 'image/*,application/pdf') + '</div>').join('') + '</div><button class="link" data-act="atSurat" data-id="' + esc(p.ID || '') + '">' + ic('download') + ' Unduh template surat pernyataan & pembebasan</button></div>';
  modal(p.ID ? 'Ubah data atlet' : 'Tambah atlet', body, { lg: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="atSave">' + ic('check-lg') + ' Simpan atlet</button>' });
  atLiveUpd();
}
function atVals() {
  const g = id => ($('#' + id) || {}).value || '', a = S.ak.akun;
  return { Nama: g('aN').trim(), NIK: g('aNik').replace(/\D/g, ''), NISN: g('aNisn').replace(/\D/g, ''), Telp: g('aHp').trim(), NamaOrtu: g('aOn').trim(), TelpOrtu: g('aOh').trim(), TempatLahir: g('aTL').trim(), TglLahir: g('aTg'), JK: g('aJK'), Tingkat: a.Tipe === 'sekolah' ? a.Tingkat : g('aTk'), Kelas: g('aKl'), Sabuk: g('aSb'), NIKKenshi: g('aNk').trim(), Berat: g('aBr').trim(), SekolahNama: a.Tipe === 'sekolah' ? a.Nama : g('aSN').trim(), Wilayah: a.Tipe === 'sekolah' ? a.Wilayah : g('aSW'), DojoNama: a.Tipe === 'dojo' ? a.Nama : g('aDj').trim() };
}
function atLiveUpd() {
  const p = atVals(), box = $('#aElig'); if (!box) return; const evs = regEvent();
  const ev0 = evs[0] || accRef(), u = umurPada(p.TglLahir, ev0.TglMulai || today()), uh = $('#aUH');
  if (uh) { const bad = u !== '' && (u < num(ev0.UsiaMin || 6) || u > num(ev0.UsiaMax || 18)); uh.textContent = u === '' ? '' : 'Usia ' + u + ' th pada ' + fdate(ev0.TglMulai || today()) + (bad ? ' — di luar batas' : ''); uh.className = bad ? 'err-t' : 'help'; }
  if (!evs.length) { box.innerHTML = ''; return; }
  if (!p.JK || !p.Kelas) { box.innerHTML = '<b>Nomor yang dapat diikuti</b><div class="muted" style="font-size:13px">Lengkapi jenis kelamin dan kelas untuk melihat nomor yang sesuai di event yang dibuka.</div>'; return; }
  box.innerHTML = '<b>Nomor yang dapat diikuti</b>' + evs.map(e => { const ok = nomorEvent(e.ID).filter(k => !layak(k, p, e)), by = {}; ok.forEach(k => (by[k.CaborID] = by[k.CaborID] || []).push(k)); return '<div style="margin-top:6px;font-size:13px"><b>' + esc(e.Nama) + ':</b> ' + (ok.length ? Object.keys(by).map(c => esc((IX.cab[c] || {}).Nama || 'Nomor') + ' (' + by[c].length + ')').join(', ') : '<span class="err-t">belum ada nomor yang sesuai (cek kelas/jenis kelamin/tingkatan)</span>') + '</div>'; }).join('');
}
INP.atLive = () => atLiveUpd();
INP.atNik = el => { el.value = el.value.replace(/\D/g, '').slice(0, 16); const h = $('#aNikH'); h.textContent = el.value.length + '/16 digit'; h.className = el.value.length === 16 || !el.value ? 'help' : 'err-t'; };
INP.atTk = el => { const t = el.value, s = $('#aKl'); s.innerHTML = selOpts(TINGKAT[t] ? Array.from({ length: TINGKAT[t][1] - TINGKAT[t][0] + 1 }, (_, i) => [String(TINGKAT[t][0] + i), 'Kelas ' + (TINGKAT[t][0] + i)]) : [], '', t ? '-- Pilih kelas --' : '-- Pilih jenjang dulu --'); atLiveUpd(); };
ACT.atNew = () => atForm(null);
ACT.atEdit = el => atForm(S.ak.atlet.find(p => p.ID === el.dataset.id));
ACT.atSave = async el => {
  const p = Object.assign({}, S.atF, atVals()), dok = {};
  Object.keys(DOK).forEach(k => { const v = $('#up_d_' + k).value; if (k === 'foto') p.Foto = v; else if (v) dok[k] = v; });
  p.Dok = dok;
  const miss = []; if (!p.Nama) miss.push('nama'); if (p.NIK.length !== 16) miss.push('NIK 16 digit'); if (p.NISN.length !== 10) miss.push('NISN 10 digit'); if (!hpOk(p.Telp) && !hpOk(p.TelpOrtu)) miss.push('No. HP atlet atau orang tua/wali'); if ((p.Telp && !hpOk(p.Telp)) || (p.TelpOrtu && !hpOk(p.TelpOrtu))) miss.push('format No. HP (08…)'); if (!p.TempatLahir) miss.push('tempat lahir'); if (!p.TglLahir) miss.push('tanggal lahir'); if (!p.JK) miss.push('jenis kelamin'); if (!p.Tingkat) miss.push('jenjang'); if (!p.Kelas) miss.push('kelas'); if (!p.SekolahNama || !p.Wilayah) miss.push('sekolah & wilayah');
  if (miss.length) { toast('Lengkapi: ' + miss.join(', ') + '.', 'bad'); return; }
  const d = busy(el, 'Menyimpan…');
  try {
    const r = await akCall('atletSave', p); if (!r.success) { toast(r.message, 'bad'); return; }
    const i = S.ak.atlet.findIndex(x => x.ID === r.data.rec.ID); if (i >= 0) S.ak.atlet[i] = r.data.rec; else S.ak.atlet.push(r.data.rec);
    closeModal(); const k = dokKurang(r.data.rec); toast(r.message + (k.length ? ' Berkas belum lengkap: ' + k.map(x => DOK[x]).join(', ') + '.' : ''), k.length ? '' : 'ok'); akRender();
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};

/* — Impor atlet dari Excel (SheetJS) — */
const IMP_COL = [['Nama', 'Nama lengkap*'], ['NIK', 'NIK (16 digit)*'], ['NISN', 'NISN (10 digit)*'], ['Telp', 'No HP atlet'], ['NamaOrtu', 'Nama orang tua wali'], ['TelpOrtu', 'No HP orang tua wali'], ['TempatLahir', 'Tempat lahir*'], ['TglLahir', 'Tanggal lahir (YYYY-MM-DD)*'], ['JK', 'JK (L/P)*'], ['Tingkat', 'Jenjang (SD/SMP/SMA)*'], ['Kelas', 'Kelas (1-12)*'], ['SekolahNama', 'Nama sekolah*'], ['Wilayah', 'Wilayah sekolah*'], ['DojoNama', 'Klub / dojo'], ['Sabuk', 'Tingkatan / sabuk'], ['NIKKenshi', 'No. KTA federasi'], ['Berat', 'Berat (kg)']];
ACT.atImpor = () => {
  S.imp = { rows: [], hasil: null };
  modal('Impor atlet dari Excel', '<ol class="steps-v"><li><span class="sv-n">1</span><div style="flex:1"><b>Unduh template</b><div class="muted" style="font-size:13px">Isi satu baris per atlet. Kolom bertanda * wajib. ' + (S.ak.akun.Tipe === 'sekolah' ? 'Kolom sekolah & jenjang otomatis memakai data akun.' : '') + '</div><button class="btn-sk btn-ghost btn-sm" style="margin-top:6px" data-act="impTpl">' + ic('download') + ' Template Excel (.xlsx)</button></div></li><li><span class="sv-n">2</span><div style="flex:1"><b>Pilih file yang sudah diisi</b><label class="drop" for="impF" style="padding:14px;margin-top:6px">' + ic('file-earmark-spreadsheet') + ' <b>Pilih file .xlsx / .xls / .csv</b></label><input id="impF" type="file" hidden accept=".xlsx,.xls,.csv" data-ch="impFile"></div></li><li><span class="sv-n">3</span><div style="flex:1"><b>Periksa & impor</b><div id="impPv" class="muted" style="font-size:13px">Pratinjau tampil di sini.</div></div></li></ol><p class="muted" style="font-size:12px">' + ic('info-circle') + ' Atlet dengan NIK yang sudah ada akan diperbarui. Berkas (foto, akta, rapor) diunggah per atlet setelah impor.</p>', { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Tutup</button><button class="btn-sk btn-red" data-act="impGo" disabled id="impGoBtn">' + ic('cloud-upload') + ' Impor</button>' });
};
ACT.impTpl = async el => {
  const d = busy(el, 'Menyiapkan…');
  try {
    const X = await needLib('xlsx'), a = S.ak.akun, ex = { Nama: 'AHMAD FAUZI', NIK: '3174011405090001', NISN: '0091234567', Telp: '081234567890', NamaOrtu: 'BUDI SANTOSO', TelpOrtu: '081298765432', TempatLahir: 'Jakarta', TglLahir: '2010-05-14', JK: 'L', Tingkat: a.Tipe === 'sekolah' ? a.Tingkat : 'SMP', Kelas: a.Tipe === 'sekolah' ? String(TINGKAT[a.Tingkat] ? TINGKAT[a.Tingkat][0] : 7) : '8', SekolahNama: a.Tipe === 'sekolah' ? a.Nama : 'SMPN 1 JAKARTA', Wilayah: a.Wilayah || wilayahList()[0], DojoNama: a.Tipe === 'dojo' ? a.Nama : '', Sabuk: '', NIKKenshi: '', Berat: '' };
    const ws = X.utils.aoa_to_sheet([IMP_COL.map(c => c[1]), IMP_COL.map(c => ex[c[0]])]); ws['!cols'] = IMP_COL.map(c => ({ wch: Math.max(14, c[1].length + 2) }));
    const pt = X.utils.aoa_to_sheet([['Petunjuk pengisian'], ['• Hapus baris contoh, isi 1 baris per atlet (maks 300).'], ['• Tanggal lahir format YYYY-MM-DD (cth 2010-05-14) atau tanggal Excel biasa.'], ['• JK: L (putra) atau P (putri). Jenjang: SD, SMP, atau SMA.'], ['• NISN wajib 10 digit. Isi minimal satu No HP: atlet atau orang tua/wali (format 08…). Format kolom No HP sebagai Teks agar angka 0 di depan tidak hilang.'], ['• Wilayah: ' + wilayahList().join(', ')], ['• Tingkatan/sabuk & No. KTA hanya untuk beladiri/cabor ber-KTA (cth Kyu 5, Geup 3).']]); pt['!cols'] = [{ wch: 110 }];
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Atlet'); X.utils.book_append_sheet(wb, pt, 'Petunjuk');
    const out = X.write(wb, { type: 'array', bookType: 'xlsx' }); saveBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Template_Impor_Atlet.xlsx');
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
function impTgl(v) {
  if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
  const s = String(v || '').trim(); let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s); if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  if (/^\d{5}$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + (+s) * 864e5); return d.toISOString().slice(0, 10); }
  return '';
}
INP.impFile = async el => {
  const f = el.files[0]; if (!f) return; const pv = $('#impPv'); pv.textContent = 'Membaca file…';
  try {
    const X = await needLib('xlsx'), wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
    const aoa = X.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }); if (aoa.length < 2) throw new Error('File kosong.');
    const head = aoa[0].map(h => String(h).toLowerCase().replace(/[^a-z]/g, '')), a = S.ak.akun;
    const idx = IMP_COL.map(c => { const want = c[1].toLowerCase().replace(/[^a-z]/g, ''), k = c[0].toLowerCase(); let i = head.findIndex(h => h && (h === want || h.indexOf(want.slice(0, 8)) === 0)); if (i < 0) i = head.findIndex(h => h === k); return i; });
    const rows = aoa.slice(1).map((r, n) => { const o = { _baris: n + 2 }; IMP_COL.forEach((c, j) => { o[c[0]] = idx[j] >= 0 ? r[idx[j]] : ''; }); return o; }).filter(o => String(o.Nama || '').trim());
    rows.forEach(o => {
      Object.keys(o).forEach(k => { if (k !== 'TglLahir' && k !== '_baris') o[k] = String(o[k] == null ? '' : o[k]).trim(); });
      o.NIK = o.NIK.replace(/\D/g, ''); o.NISN = o.NISN.replace(/\D/g, ''); o.TglLahir = impTgl(o.TglLahir); o.JK = /^p/i.test(o.JK) ? 'P' : /^l/i.test(o.JK) ? 'L' : ''; o.Tingkat = /sd|mi/i.test(o.Tingkat) ? 'SD' : /smp|mts/i.test(o.Tingkat) ? 'SMP' : /sma|smk|ma/i.test(o.Tingkat) ? 'SMA' : '';
      if (a.Tipe === 'sekolah') { o.Tingkat = a.Tingkat; o.SekolahNama = a.Nama; o.Wilayah = a.Wilayah; }
      const e = []; if (o.NIK.length !== 16) e.push('NIK'); if (o.NISN.length !== 10) e.push('NISN'); if (!hpOk(o.Telp) && !hpOk(o.TelpOrtu)) e.push('No HP atlet/ortu'); if (!o.TglLahir) e.push('tgl lahir'); if (!o.JK) e.push('JK'); if (!o.TempatLahir) e.push('tempat lahir'); if (!TINGKAT[o.Tingkat]) e.push('jenjang'); else if (+o.Kelas < TINGKAT[o.Tingkat][0] || +o.Kelas > TINGKAT[o.Tingkat][1]) e.push('kelas'); if (!o.SekolahNama || !o.Wilayah) e.push('sekolah/wilayah');
      o._err = e;
    });
    S.imp.rows = rows; const ok = rows.filter(o => !o._err.length).length;
    pv.innerHTML = '<div style="margin:6px 0"><span class="pill pill-ok">' + ok + ' siap</span> ' + (rows.length - ok ? '<span class="pill pill-bad">' + (rows.length - ok) + ' perlu diperbaiki</span>' : '') + '</div><div class="tbl-scroll" style="max-height:300px"><table class="t"><thead><tr><th>Baris</th><th>Nama</th><th>NIK</th><th>Lahir</th><th>JK</th><th>Kelas</th><th>Status</th></tr></thead><tbody>' + rows.map(o => '<tr><td>' + o._baris + '</td><td>' + esc(o.Nama) + '</td><td class="tab-num">' + esc(o.NIK) + '</td><td>' + esc(o.TglLahir) + '</td><td>' + esc(o.JK) + '</td><td>' + esc(o.Tingkat + ' ' + o.Kelas) + '</td><td>' + (o._err.length ? '<span class="err-t">Periksa: ' + esc(o._err.join(', ')) + '</span>' : '<span class="pill pill-ok">OK</span>') + '</td></tr>').join('') + '</tbody></table></div>';
    const b = $('#impGoBtn'); if (b) { b.disabled = !ok; b.innerHTML = ic('cloud-upload') + ' Impor ' + ok + ' atlet'; }
  } catch (x) { pv.innerHTML = '<span class="err-t">' + esc(x.message) + '</span>'; }
};
ACT.impGo = async el => {
  const rows = S.imp.rows.filter(o => !o._err.length); if (!rows.length) return;
  const d = busy(el, 'Mengimpor ' + rows.length + ' atlet…');
  try {
    const r = await akCall('atletBulk', { rows: rows.map(o => { const x = Object.assign({}, o); delete x._err; return x; }) }); if (!r.success) { toast(r.message, 'bad'); return; }
    S.ak.atlet = r.data.atlet; const bad = r.data.hasil.filter(h => !h.ok);
    $('#impPv').innerHTML = '<p><b>' + esc(r.message) + '</b></p>' + (bad.length ? '<ul class="err-t">' + bad.map(h => '<li>Baris ' + h.baris + ' (' + esc(h.nama) + '): ' + esc(h.pesan) + '</li>').join('') + '</ul>' : '<p class="muted">Lanjutkan dengan mengunggah berkas tiap atlet di tab Atlet.</p>');
    el.hidden = true; toast(r.message, bad.length ? '' : 'ok'); S.mClose = () => akRender();
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};

/* — Wizard pendaftaran multi-cabor — */
const DR0 = () => ({ step: 1, ev: '', sel: [], it: {}, tim: {}, roster: {}, luar: {}, luarOk: {}, off: [], done: null });
function drState() {
  if (S.ui.dr && S.ui.dr.akun === S.ak.akun.ID) return S.ui.dr;
  let x = null; try { x = JSON.parse(lsGet('poi_dr_' + S.ak.akun.ID) || 'null'); } catch (e) {}
  S.ui.dr = Object.assign(DR0(), x || {}, { akun: S.ak.akun.ID, done: null }); return S.ui.dr;
}
const drSave = debounce(() => { const r = S.ui.dr; if (r && !r.done) lsSet('poi_dr_' + r.akun, JSON.stringify({ step: r.step, ev: r.ev, sel: r.sel, it: r.it, tim: r.tim, roster: r.roster, luar: r.luar, luarOk: r.luarOk, off: r.off })); }, 300);
const pesAk = id => (S.ak.atlet || []).find(x => x.ID === id) || {};
const itOf = (r, pid) => r.it[pid] = r.it[pid] || { nomor: [], entry: {}, berat: {} };
/** Atlet yang sudah punya pendaftaran aktif di event ini. */
function sudahDaftar(evId) { const s = {}; (S.ak.pendaftaran || []).forEach(x => { if (x.EventID === evId && x.Status !== 'ditolak') s[x.PesertaID] = 1; }); return s; }
/** Alasan atlet tidak bisa didaftarkan ke event (string kosong = boleh). Dipakai kartu pilihan dan pembersih draf. */
function alasanAtlet(ev, p, sudah) {
  const kur = dokKurang(p), bk = bioKurang(p), u = umurPada(p.TglLahir, ev.TglMulai), el = eligibleNomor(ev, p), wjOk = !ev.WajibJenis || el.some(k => k.Jenis === ev.WajibJenis);
  return sudah[p.ID] ? 'Sudah terdaftar di event ini' : kur.length ? 'Berkas belum lengkap: ' + kur.map(k => DOK[k]).join(', ') : bk.length ? 'Lengkapi data: ' + bk.join(' & ') : (u < num(ev.UsiaMin || 6) || u > num(ev.UsiaMax || 18)) ? 'Usia ' + u + ' tahun di luar batas event' : !el.length ? 'Tidak ada nomor yang sesuai jenis kelamin/kelas/tingkatan' : !wjOk ? 'Tidak ada nomor wajib ' + ev.WajibJenis + ' yang sesuai' : '';
}
/** Draf tersimpan di browser dan bisa basi: atlet dihapus/diganti, sudah terdaftar, berkas berubah, nomor tidak sesuai lagi.
 *  Entri basi ini tidak tampil di layar tetapi tetap ikut divalidasi ("undefined: No. KTA ..."), jadi dibuang di sini.
 *  Mengembalikan jumlah atlet yang dibuang dari pilihan. */
function drBersih(r) {
  const ev = IX.ev[r.ev], ada = {}; (S.ak.atlet || []).forEach(p => { ada[p.ID] = p; });
  const sudah = ev ? sudahDaftar(r.ev) : {}, lama = (r.sel || []).filter((id, i, a) => a.indexOf(id) === i).length;
  r.sel = (r.sel || []).filter((id, i, a) => a.indexOf(id) === i && ada[id] && (!ev || !alasanAtlet(ev, ada[id], sudah)));
  Object.keys(r.it).forEach(pid => { if (r.sel.indexOf(pid) < 0) delete r.it[pid]; });
  r.sel.forEach(pid => {
    const it = itOf(r, pid), el = ev ? eligibleNomor(ev, ada[pid]) : [];
    it.nomor = (it.nomor || []).filter((kid, i, a) => a.indexOf(kid) === i && IX.kat[kid] && (!ev || el.some(k => k.ID === kid)));
    ['entry', 'berat'].forEach(f => { it[f] = it[f] || {}; Object.keys(it[f]).forEach(kid => { if (it.nomor.indexOf(kid) < 0) delete it[f][kid]; }); });
  });
  const tim = drTeams(r);
  ['tim', 'roster'].forEach(f => { r[f] = r[f] || {}; Object.keys(r[f]).forEach(kid => { if (!tim[kid]) delete r[f][kid]; else Object.keys(r[f][kid]).forEach(pid => { if (tim[kid].indexOf(pid) < 0) delete r[f][kid][pid]; }); }); });
  ['luar', 'luarOk'].forEach(f => { r[f] = r[f] || {}; Object.keys(r[f]).forEach(kid => { if (!tim[kid]) delete r[f][kid]; }); });
  r.off = (r.off || []).filter((id, i, a) => a.indexOf(id) === i && (S.ak.official || []).some(o => o.ID === id && o.Foto));
  return lama - r.sel.length;
}
/* ── Aturan tim (v5.2.3): 1 sekolah & 1 kelompok umur, kecuali nomor "mix kelompok" ── */
const kelompokList = () => { const o = []; String(set('kelompok_kelas') || '1-2,3-4,5-6,7-9,10-12').split(',').forEach(x => { const m = /^\s*(\d{1,2})\s*(?:-|–)\s*(\d{1,2})\s*$/.exec(x) || /^\s*(\d{1,2})\s*$/.exec(x); if (m) { const a = +m[1], b = +(m[2] || m[1]); o.push({ a: Math.min(a, b), b: Math.max(a, b) }); } }); return o; };
const kelompokUmur = kl => { kl = +kl || 0; if (!(kl > 0)) return ''; const g = kelompokList().find(r => kl >= r.a && kl <= r.b); return g ? (g.a === g.b ? 'Kelas ' + g.a : 'Kelas ' + g.a + '–' + g.b) : 'Kelas ' + kl; };
const kunciSek = p => p.SekolahID ? 'id:' + p.SekolahID : 'nm:' + String(p.SekolahNama || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const namaSek = p => p.SekolahNama || p.SekolahID || 'tanpa sekolah';
const mixNomor = k => String(k.MixKelompok || '').toUpperCase() === 'TRUE';
const aturanTim = k => '1 sekolah' + (mixNomor(k) ? ' • boleh campur kelompok umur (mix)' : ' • 1 kelompok umur');
/** Periksa satu tim terhadap nomor k → daftar pesan galat (kembar dengan cekAnggotaTim_ di backend). */
function cekTim(k, ps, lb) {
  const e = [], tag = nomorNama(k) + (lb ? ' tim ' + lb : ''), sek = {};
  ps.forEach(p => (sek[kunciSek(p)] = sek[kunciSek(p)] || { n: namaSek(p), l: [] }).l.push(p.Nama));
  const ks = Object.keys(sek);
  if (ks.indexOf('nm:') >= 0) e.push(tag + ': nama sekolah anggota belum diisi di data atlet.');
  else if (ks.length > 1) e.push(tag + ': semua anggota harus dari 1 sekolah yang sama (' + ks.map(x => sek[x].n + ' — ' + sek[x].l.join(', ')).join('; ') + ').');
  if (!mixNomor(k)) { const kel = {}; ps.forEach(p => { const g = kelompokUmur(p.Kelas) || 'tanpa kelas'; (kel[g] = kel[g] || []).push(p.Nama); }); const kg = Object.keys(kel); if (kg.length > 1) e.push(tag + ': semua anggota harus dari kelompok umur yang sama (' + kg.map(g => g + ' — ' + kel[g].join(', ')).join('; ') + '). Nomor ini bukan nomor mix kelompok.'); }
  return e;
}
/** Akun mandiri: anggota lain ditulis terstruktur [{nama, kelas}] dan diasumsikan 1 sekolah dengan atlet. */
const luarOf = (r, kid) => { if (!Array.isArray(r.luar[kid])) r.luar[kid] = []; const mn = Math.min.apply(null, sizesOf(IX.kat[kid])) - 1; while (r.luar[kid].length < mn) r.luar[kid].push({ nama: '', kelas: '' }); return r.luar[kid]; };
function cekLuar(k, p, L, ok) {
  const e = [], tag = nomorNama(k), sz = sizesOf(k), lain = L.filter(x => x.nama.trim() || x.kelas);
  if (sz.indexOf(lain.length + 1) < 0) e.push(tag + ': tim harus berisi ' + sizeTxt(k) + ' atlet (termasuk atlet ini); anggota lain baru ' + lain.length + '.');
  lain.forEach((x, i) => {
    if (x.nama.trim().length < 3) e.push(tag + ': nama anggota ke-' + (i + 2) + ' belum diisi.');
    const kl = +x.kelas; if (!(kl >= 1 && kl <= 12)) { e.push(tag + ': pilih kelas anggota "' + (x.nama.trim() || i + 2) + '".'); return; }
    if (kl < +(k.KelasMin || 0) || kl > +(k.KelasMax || 99)) e.push(tag + ': "' + x.nama.trim() + '" kelas ' + kl + ' di luar kelompok nomor (kelas ' + (k.KelasMin || 1) + '–' + (k.KelasMax || 12) + ').');
    if (!mixNomor(k) && kelompokUmur(kl) !== kelompokUmur(p.Kelas)) e.push(tag + ': "' + x.nama.trim() + '" (' + kelompokUmur(kl) + ') beda kelompok umur dengan ' + p.Nama + ' (' + (kelompokUmur(p.Kelas) || 'tanpa kelas') + '). Nomor ini bukan nomor mix kelompok.');
  });
  if (!ok) e.push(tag + ': centang pernyataan bahwa semua anggota tim berasal dari sekolah yang sama (' + namaSek(p) + ').');
  return e;
}
function drTeams(r) { const out = {}; r.sel.forEach(pid => itOf(r, pid).nomor.forEach(kid => { const k = IX.kat[kid]; if (k && isTim(k)) (out[kid] = out[kid] || []).push(pid); })); return out; }
function eligibleNomor(ev, p) { return nomorEvent(ev.ID).filter(k => !layak(k, p, ev)); }
function rincianEst(r, ev) {
  const lines = [], ba = num(ev.BiayaAtlet), per = {};
  if (ba) lines.push(['Kontribusi peserta / atlet', r.sel.length, ba]);
  r.sel.forEach(pid => itOf(r, pid).nomor.forEach(kid => { const k = IX.kat[kid]; if (!k || !num(k.Biaya)) return; const key = isTim(k) ? 'T|' + ((r.tim[kid] || {})[pid] || pid) : pid; (per[kid] = per[kid] || {})[key] = 1; }));
  Object.keys(per).forEach(kid => { const k = IX.kat[kid]; lines.push([(k.Kode ? k.Kode + ' · ' : '') + nomorNama(k) + (isTim(k) ? ' (per tim)' : ''), Object.keys(per[kid]).length, num(k.Biaya)]); });
  return { lines, total: lines.reduce((a, l) => a + l[1] * l[2], 0) };
}
function akDaftar() {
  const r = drState(), evs = regEvent(); if (S.ui.akEv && (!r.ev || r.ev !== S.ui.akEv) && evs.some(e => e.ID === S.ui.akEv)) { r.ev = S.ui.akEv; r.sel = []; r.it = {}; r.step = 1; } S.ui.akEv = null;
  if (!r.ev && evs.length === 1) r.ev = evs[0].ID; if (r.ev && !evs.some(e => e.ID === r.ev)) { r.ev = ''; r.step = 1; }
  if (!r.done) { const x = drBersih(r); if (x > 0) { drSave(); if (r.step > 1 && !r.sel.length) r.step = 1; toast(x + ' atlet dari draf lama dibuang dari pilihan (sudah tidak ada, sudah terdaftar, atau belum memenuhi syarat). Periksa pilihan atlet Anda.', ''); } }
  const b = $('#akBody');
  if (r.done) { const t = r.done; b.innerHTML = '<div class="card-sk edge-navy" style="text-align:center;padding:32px"><div style="font-size:52px;color:var(--ok-fg)">' + ic('check-circle-fill') + '</div><h2>Pendaftaran terkirim</h2><p class="muted">Nomor pengajuan</p><div class="score" style="font-size:32px">' + esc(t.id) + '</div><p>' + t.jumlah + ' atlet • <span class="pill pill-warn">Berkas diperiksa verifikator</span></p>' + (t.tagihan ? '<div class="inv-mini"><span>Invoice ' + esc(t.tagihanId) + '</span><b>' + fmtRp(t.tagihan) + '</b><span>Jatuh tempo ' + esc(fdate(t.jatuhTempo)) + '</span></div>' : '<p class="pill pill-ok">Event tanpa biaya</p>') + '<p class="muted">Konfirmasi dikirim ke email akun.</p><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">' + (t.tagihan ? '<button class="btn-sk btn-red" data-act="akGo" data-v="tagihan">' + ic('credit-card') + ' Bayar sekarang</button><button class="btn-sk btn-ghost" data-act="tgInv" data-id="' + esc(t.tagihanId) + '">' + ic('file-earmark-pdf') + ' Unduh invoice</button>' : '') + '<button class="btn-sk btn-navy" data-act="akGo" data-v="status">Lihat status</button><button class="btn-sk btn-ghost" data-act="drBaru">Daftarkan atlet lain</button></div></div>'; return; }
  if (akBatas() || !evs.length) { b.innerHTML = empty('calendar-x', akBatas() ? 'Pendaftaran sudah ditutup. Pendaftaran nomor baru tidak dapat dilakukan; status pengajuan, ID card, dan kwitansi ada di tab Status dan Tagihan.' : 'Belum ada event yang membuka pendaftaran.'); return; }
  const ev = IX.ev[r.ev], teams = drTeams(r), steps = ['Event & atlet', 'Nomor & isian cabor', 'Tim & roster', 'Official & kirim'];
  let body = '';
  if (r.step === 1) {
    const at = S.ak.atlet || [], sudah = sudahDaftar(r.ev);
    body = '<div class="fld"><label for="drEv">Event <span class="req">*</span></label><select id="drEv" class="in" data-ch="drEv">' + selOpts(evs.map(e => [e.ID, e.Nama + ' — ' + evCabor(e).map(id => (IX.cab[id] || {}).Nama).filter(Boolean).join(', ')]), r.ev, '-- Pilih event --') + '</select></div>' +
      (ev ? '<div class="ev-strip">' + evCabor(ev).map(id => cabPill(IX.cab[id])).join('') + '<span class="muted">Maks. ' + esc(ev.MaksNomor || 2) + ' nomor/atlet' + (ev.WajibJenis ? ' • wajib 1 nomor ' + esc(ev.WajibJenis) : '') + ' • usia ' + esc(ev.UsiaMin || 6) + '–' + esc(ev.UsiaMax || 18) + ' th</span></div><div class="eyebrow" style="margin:10px 0">Pilih atlet yang didaftarkan</div>' + (at.length ? at.map(p => {
        const kur = dokKurang(p), bk = bioKurang(p), u = umurPada(p.TglLahir, ev.TglMulai), el = eligibleNomor(ev, p), why = alasanAtlet(ev, p, sudah);
        const on = r.sel.indexOf(p.ID) >= 0 && !why;
        return '<label class="pick ' + (on ? 'on' : '') + (why ? ' off' : '') + '"><input type="checkbox" ' + (on ? 'checked' : '') + (why ? ' disabled' : '') + ' data-ch="drSel" data-id="' + esc(p.ID) + '"><div style="flex:1"><b>' + esc(p.Nama) + '</b> <span class="muted" style="font-size:12px">' + esc(p.Tingkat) + ' kelas ' + esc(p.Kelas) + (p.Sabuk ? ' • ' + esc(p.Sabuk) : '') + ' • ' + (p.JK === 'P' ? 'Putri' : 'Putra') + ' • ' + u + ' th</span>' + (why ? '<div class="err-t">' + esc(why) + '</div>' : '<div class="muted" style="font-size:12px">' + el.length + ' nomor tersedia</div>') + '</div>' + ((kur.length || bk.length) && !sudah[p.ID] ? '<button class="btn-sk btn-ghost btn-sm" data-act="atEdit" data-id="' + esc(p.ID) + '">Lengkapi</button>' : '') + '</label>';
      }).join('') : empty('person-vcard', 'Belum ada atlet. Tambahkan di tab Atlet.')) + (S.ak.akun.Tipe === 'mandiri' ? '<p class="muted" style="font-size:12px">Akun mandiri: 1 atlet.</p>' : '') : '');
  }
  if (r.step === 2) {
    const maks = num(ev.MaksNomor || 2);
    body = '<p class="muted">Pilih maksimal <b>' + maks + '</b> nomor per atlet' + (ev.WajibJenis ? ', termasuk tepat 1 nomor <b>' + esc(ev.WajibJenis) + '</b>' : '') + '. Hanya nomor yang sesuai jenis kelamin, kelas, usia, dan tingkatan yang tampil. Isian tambahan muncul sesuai cabor.</p>' + r.sel.map(pid => {
      const p = pesAk(pid); if (!p.ID) return ''; const it = itOf(r, pid), el = eligibleNomor(ev, p), by = {}; el.forEach(k => (by[k.CaborID || '-'] = by[k.CaborID || '-'] || []).push(k));
      it.nomor = it.nomor.filter(kid => el.some(k => k.ID === kid));
      return '<div class="card-sk dr-at" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + esc(p.Nama) + '</b><span class="muted" style="font-size:12px">' + esc(p.Tingkat) + ' kelas ' + esc(p.Kelas) + (p.Sabuk ? ' • ' + esc(p.Sabuk) : '') + ' • ' + (p.JK === 'P' ? 'Putri' : 'Putra') + ' • <b class="' + (it.nomor.length > maks ? 'err-t' : '') + '">' + it.nomor.length + '/' + maks + ' nomor</b></span></div>' +
        Object.keys(by).map(cid => '<div class="dr-cab"><div class="eyebrow">' + cabPill(IX.cab[cid]) + '</div><div class="dr-noms">' + by[cid].map(k => { const on = it.nomor.indexOf(k.ID) >= 0, sy = syarat(k); return '<div class="dr-nom ' + (on ? 'on' : '') + '"><label class="chk"><input type="checkbox" ' + (on ? 'checked' : '') + ' data-ch="drNom" data-id="' + pid + '" data-k="' + esc(k.ID) + '"><span><b>' + esc(k.Kode ? k.Kode + ' · ' : '') + esc(nomorNama(k)) + '</b> <small class="muted">' + esc(k.Grup || '') + (isTim(k) ? ' • tim ' + sizeTxt(k) + ' (' + aturanTim(k) + ')' : '') + (num(k.Biaya) ? ' • ' + fmtRp(k.Biaya) : '') + (ev.WajibJenis && k.Jenis === ev.WajibJenis ? ' • WAJIB' : '') + '</small></span></label>' +
          (on && sy.entry ? '<div class="fld" style="margin:6px 0 0"><label>Entry time / catatan terbaik</label><input class="in tab-num" value="' + esc(it.entry[k.ID] || '') + '" placeholder="' + esc(entryPh(k)) + '" data-in="drEntry" data-id="' + pid + '" data-k="' + esc(k.ID) + '"><span class="help">Untuk seeding seri & lintasan. Kosongkan bila belum punya (NT).</span></div>' : '') +
          (on && sy.berat ? '<div class="fld" style="margin:6px 0 0"><label>Berat badan saat ini (kg) <span class="req">*</span></label><input class="in" inputmode="decimal" value="' + esc(it.berat[k.ID] || p.Berat || '') + '" data-in="drBerat" data-id="' + pid + '" data-k="' + esc(k.ID) + '"><span class="help">' + esc(k.BeratMax ? 'Kelas ' + (k.BeratMin ? k.BeratMin + '–' : '≤ ') + k.BeratMax + ' kg' : k.BeratMin ? 'Kelas > ' + k.BeratMin + ' kg' : k.Kelas || 'Sesuai kelas tanding') + ' — dicek ulang saat timbang badan.</span></div>' : '') +
          (on && sy.kta && !p.NIKKenshi ? '<div class="err-t" style="margin-top:4px">No. KTA ' + esc(cabOf(k).Federasi || 'federasi') + ' wajib — <a href="javascript:void(0)" data-act="atEdit" data-id="' + esc(pid) + '">lengkapi data atlet</a></div>' : '') + '</div>'; }).join('') + '</div></div>').join('') + '</div>';
    }).join('');
  }
  if (r.step === 3) {
    const mand = S.ak.akun.Tipe === 'mandiri';
    body = !Object.keys(teams).length ? '<div class="card-sk">' + empty('people', 'Tidak ada nomor beregu/berpasangan/permainan yang dipilih. Lanjutkan ke langkah berikutnya.') + '</div>' : '<p class="muted">' + (mand ? 'Akun mandiri hanya memiliki 1 atlet: tuliskan anggota tim lainnya. Mereka harus bersekolah di sekolah yang sama dengan atlet Anda (diverifikasi panitia).' : 'Kelompokkan atlet ke dalam tim: atlet dalam satu tim diberi huruf tim yang sama. Untuk cabor permainan, tentukan pemain utama/cadangan dan nomor punggung.') + '</p><div class="box-soft" style="margin:8px 0 14px"><b>Aturan tim:</b> semua anggota harus dari <b>1 sekolah yang sama</b> dan <b>1 kelompok umur yang sama</b>, kecuali nomor bertanda <b>mix kelompok</b> (boleh campur kelompok umur, tetap 1 sekolah).</div>' + Object.keys(teams).map(kid => {
      const k = IX.kat[kid], sz = sizesOf(k), ids = teams[kid], cnt = {}, grp = {}, ro = syarat(k).roster; ids.forEach(pid => { const lb = (r.tim[kid] || {})[pid]; if (lb) { cnt[lb] = (cnt[lb] || 0) + 1; (grp[lb] = grp[lb] || []).push(pesAk(pid)); } });
      const stat = Object.keys(cnt).sort().map(lb => '<span class="pill ' + (sz.indexOf(cnt[lb]) >= 0 && !cekTim(k, grp[lb], lb).length ? 'pill-ok' : 'pill-bad') + '">Tim ' + lb + ': ' + cnt[lb] + '</span>').join(' '), galat = Object.keys(grp).sort().reduce((a, lb) => a.concat(cekTim(k, grp[lb], lb)), []);
      const head = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' + cabPill(cabOf(k)) + '<b>' + esc((k.Kode ? k.Kode + ' · ' : '') + nomorNama(k)) + '</b><span class="muted" style="font-size:12px">' + esc(k.Grup || '') + ' • ukuran tim ' + sizeTxt(k) + ' atlet • ' + esc(aturanTim(k)) + '</span></div>';
      if (mand) {
        const p0 = pesAk(ids[0]), L = luarOf(r, kid), mn = Math.min.apply(null, sz) - 1, mx = Math.max.apply(null, sz) - 1, klOpts = []; for (let i = +(k.KelasMin || 1); i <= +(k.KelasMax || 12); i++) klOpts.push([String(i), 'Kelas ' + i]);
        return '<div class="card-sk" style="margin-bottom:12px">' + head + '<div class="box-soft" style="margin:10px 0">Atlet Anda: <b>' + esc(p0.Nama) + '</b> • ' + esc(namaSek(p0)) + ' • ' + esc(kelompokUmur(p0.Kelas) || 'kelas belum diisi') + '</div>' +
          L.map((x, i) => '<div class="grid g2" style="margin-top:8px;align-items:end"><div class="fld" style="margin:0"><label>Anggota ' + (i + 2) + ' — nama lengkap <span class="req">*</span></label><input class="in" value="' + esc(x.nama) + '" data-in="drLuarNm" data-id="' + kid + '" data-i="' + i + '" autocomplete="off"></div><div class="fld" style="margin:0"><label>Kelas <span class="req">*</span></label><div style="display:flex;gap:6px"><select class="in" data-ch="drLuarKl" data-id="' + kid + '" data-i="' + i + '" aria-label="Kelas anggota ' + (i + 2) + '">' + selOpts(klOpts, x.kelas, 'Pilih') + '</select>' + (i >= mn ? '<button class="btn-sk btn-ghost btn-sm" data-act="drLuarHapus" data-id="' + kid + '" data-i="' + i + '" aria-label="Hapus anggota ' + (i + 2) + '">' + ic('x-lg') + '</button>' : '') + '</div></div></div>').join('') +
          (L.length < mx ? '<button class="btn-sk btn-ghost btn-sm" style="margin-top:8px" data-act="drLuarTambah" data-id="' + kid + '">' + ic('plus-lg') + ' Tambah anggota</button>' : '') +
          '<label class="chk" style="margin-top:12px"><input type="checkbox" ' + (r.luarOk[kid] ? 'checked' : '') + ' data-ch="drLuarOk" data-id="' + kid + '"><span>Saya menyatakan semua anggota tim ini berasal dari <b>' + esc(namaSek(p0)) + '</b> (sekolah yang sama).</span></label></div>';
      }
      return '<div class="card-sk" style="margin-bottom:12px">' + head + '<div style="margin:8px 0">' + stat + '</div>' + galat.map(g => '<div class="err-t" style="margin:2px 0 6px">' + esc(g) + '</div>').join('') + '<div class="tbl-scroll"><table class="t"><thead><tr><th>Atlet</th><th>Sekolah</th><th>Kelompok</th><th>Tim</th>' + (ro ? '<th>Peran</th><th>No. punggung</th>' : '') + '</tr></thead><tbody>' + ids.map(pid => { const rr = ((r.roster[kid] || {})[pid]) || {}, pa = pesAk(pid); return '<tr><td>' + esc(pa.Nama) + '</td><td>' + esc(namaSek(pa)) + '</td><td>' + esc(kelompokUmur(pa.Kelas) || '—') + '</td><td><select class="in" style="min-width:110px" data-ch="drTim" data-k="' + kid + '" data-id="' + pid + '" aria-label="Tim">' + selOpts('ABCDEF'.split('').map(x => [x, 'Tim ' + x]), (r.tim[kid] || {})[pid], 'Pilih') + '</select></td>' + (ro ? '<td><select class="in" style="min-width:120px" data-ch="drRo" data-f="p" data-k="' + kid + '" data-id="' + pid + '" aria-label="Peran">' + selOpts([['U', 'Pemain utama'], ['C', 'Cadangan']], rr.p || 'U', '') + '</select></td><td><input class="in tab-num" style="max-width:90px" inputmode="numeric" maxlength="3" value="' + esc(rr.no || '') + '" data-in="drRoNo" data-k="' + kid + '" data-id="' + pid + '" aria-label="Nomor punggung"></td>' : '') + '</tr>'; }).join('') + '</tbody></table></div></div>';
    }).join('');
  }
  if (r.step === 4) {
    const offs = S.ak.official || [], est = rincianEst(r, ev);
    body = '<div class="split"><div><div class="card-sk" style="margin-bottom:12px"><h3>Official pendamping</h3><p class="muted" style="font-size:13px">Pilih 1–10 official (guru, pelatih, manajer). Official tanpa pas foto tidak dapat dipilih.</p>' + (offs.length ? offs.map(o => '<label class="pick ' + (r.off.indexOf(o.ID) >= 0 ? 'on' : '') + (!o.Foto ? ' off' : '') + '"><input type="checkbox" ' + (r.off.indexOf(o.ID) >= 0 && o.Foto ? 'checked' : '') + (!o.Foto ? ' disabled' : '') + ' data-ch="drOff" data-id="' + esc(o.ID) + '"><div><b>' + esc(o.Nama) + '</b> <span class="muted" style="font-size:12px">' + esc(o.Jabatan) + ' • ' + esc(o.WA) + '</span>' + (!o.Foto ? '<div class="err-t">Belum ada pas foto</div>' : '') + '</div></label>').join('') : '') + '<button class="link" data-act="akGo" data-v="official">' + ic('pencil') + ' Kelola official</button></div>' +
      '<div class="card-sk"><h3>Ringkasan nomor</h3>' + r.sel.map(pid => { const p = pesAk(pid), it = itOf(r, pid); return '<div class="sum-row" style="align-items:flex-start"><span><b>' + esc(p.Nama) + '</b><br>' + it.nomor.map(kid => { const k = IX.kat[kid] || {}; return '<span class="muted" style="font-size:12px">' + esc((k.Kode ? k.Kode + ' ' : '') + nomorNama(k)) + (it.entry[kid] ? ' • entry ' + esc(it.entry[kid]) : '') + (it.berat[kid] ? ' • ' + esc(it.berat[kid]) + ' kg' : '') + ((r.tim[kid] || {})[pid] ? ' • tim ' + esc(r.tim[kid][pid]) : '') + '</span>'; }).join('<br>') + '</span></div>'; }).join('') + '</div></div>' +
      '<aside><div class="card-sk edge-red"><h3>Perkiraan invoice</h3>' + (est.lines.length ? est.lines.map(l => '<div class="sum-row"><span>' + esc(l[0]) + ' <span class="muted">× ' + l[1] + '</span></span><b class="tab-num">' + fmtRp(l[1] * l[2]) + '</b></div>').join('') : '<p class="muted">Event tanpa biaya.</p>') + '<div class="sum-total"><span>TOTAL</span><span>' + fmtRp(est.total) + '</span></div><p class="muted" style="font-size:12px;margin:10px 0">' + ic('info-circle') + ' Invoice resmi terbit otomatis setelah dikirim. Pembayaran diunggah di tab <b>Tagihan & bayar</b> — tidak perlu membayar sekarang.</p>' +
      '<label class="chk" style="margin:10px 0"><input type="checkbox" id="drOk"><span style="font-size:13px">Saya menyatakan data atlet, tingkatan, dan nomor pertandingan benar sesuai regulasi, dan bersedia diverifikasi panitia.</span></label><input class="hp" id="drHp" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn-sk btn-red btn-block" data-act="drKirim">' + ic('send') + ' Kirim pendaftaran</button></div></aside></div>';
  }
  b.innerHTML = '<div class="steps">' + steps.map((s, i) => '<div class="step ' + (r.step === i + 1 ? 'on' : r.step > i + 1 ? 'done' : '') + '"><b>' + (r.step > i + 1 ? '✓' : i + 1) + '</b>' + s + '</div>').join('') + '</div>' + body +
    '<div style="display:flex;justify-content:space-between;gap:10px;margin-top:16px"><button class="btn-sk btn-ghost" data-act="drPrev" ' + (r.step === 1 ? 'disabled' : '') + '>' + ic('arrow-left') + ' Sebelumnya</button>' + (r.step < 4 ? '<button class="btn-sk btn-red" data-act="drNext">Lanjut ' + ic('arrow-right') + '</button>' : '') + '</div>';
}
INP.drEv = el => { const r = drState(); r.ev = el.value; r.sel = []; r.it = {}; r.tim = {}; r.roster = {}; r.luar = {}; r.luarOk = {}; drSave(); akDaftar(); };
INP.drSel = el => { const r = drState(), id = el.dataset.id; if (el.checked) { if (S.ak.akun.Tipe === 'mandiri' && r.sel.length >= 1) { el.checked = false; toast('Akun mandiri hanya 1 atlet.', 'bad'); return; } r.sel.push(id); } else r.sel = r.sel.filter(x => x !== id); drSave(); akDaftar(); };
INP.drNom = el => {
  const r = drState(), it = itOf(r, el.dataset.id), kid = el.dataset.k, ev = IX.ev[r.ev], k = IX.kat[kid];
  if (el.checked) {
    if (it.nomor.length >= num(ev.MaksNomor || 2)) { el.checked = false; toast('Maksimal ' + (ev.MaksNomor || 2) + ' nomor per atlet.', 'bad'); return; }
    if (ev.WajibJenis && k.Jenis === ev.WajibJenis && it.nomor.some(x => (IX.kat[x] || {}).Jenis === ev.WajibJenis)) { el.checked = false; toast('Hanya boleh 1 nomor ' + ev.WajibJenis + '.', 'bad'); return; }
    it.nomor.push(kid);
  } else it.nomor = it.nomor.filter(x => x !== kid);
  drSave(); akDaftar();
};
INP.drEntry = el => { itOf(drState(), el.dataset.id).entry[el.dataset.k] = el.value.trim(); drSave(); };
INP.drBerat = el => { itOf(drState(), el.dataset.id).berat[el.dataset.k] = el.value.trim(); drSave(); };
INP.drTim = el => { const r = drState(); (r.tim[el.dataset.k] = r.tim[el.dataset.k] || {})[el.dataset.id] = el.value; drSave(); akDaftar(); };
INP.drRo = el => { const r = drState(), o = (r.roster[el.dataset.k] = r.roster[el.dataset.k] || {}); (o[el.dataset.id] = o[el.dataset.id] || {}).p = el.value; drSave(); };
INP.drRoNo = el => { el.value = el.value.replace(/\D/g, '').slice(0, 3); const r = drState(), o = (r.roster[el.dataset.k] = r.roster[el.dataset.k] || {}); (o[el.dataset.id] = o[el.dataset.id] || {}).no = el.value; drSave(); };
INP.drLuarNm = el => { luarOf(drState(), el.dataset.id)[+el.dataset.i].nama = el.value; drSave(); };
INP.drLuarKl = el => { luarOf(drState(), el.dataset.id)[+el.dataset.i].kelas = el.value; drSave(); };
INP.drLuarOk = el => { drState().luarOk[el.dataset.id] = el.checked; drSave(); };
ACT.drLuarTambah = el => { const r = drState(); luarOf(r, el.dataset.id).push({ nama: '', kelas: '' }); drSave(); akDaftar(); };
ACT.drLuarHapus = el => { const r = drState(); luarOf(r, el.dataset.id).splice(+el.dataset.i, 1); drSave(); akDaftar(); };
INP.drOff = el => { const r = drState(), id = el.dataset.id; if (el.checked) { if (r.off.length >= 10) { el.checked = false; toast('Maksimal 10 official.', 'bad'); return; } r.off.push(id); } else r.off = r.off.filter(x => x !== id); drSave(); el.closest('.pick').classList.toggle('on', el.checked); };
const entryOk = (v, k) => !v || (satuanOf(k) === 'waktu' ? /^\d+(:\d{1,2})*(\.\d+)?$/.test(v) : !isNaN(parseFloat(String(v).replace(',', '.'))));
function drValid(r) {
  const ev = IX.ev[r.ev]; drBersih(r);
  if (r.step === 1) { if (!r.ev) return 'Pilih event.'; if (!r.sel.length) return 'Pilih minimal 1 atlet.'; }
  if (r.step === 2) for (const pid of r.sel) {
    const it = itOf(r, pid), p = pesAk(pid); if (!it.nomor.length) return p.Nama + ': pilih minimal 1 nomor.';
    if (ev.WajibJenis && it.nomor.filter(x => (IX.kat[x] || {}).Jenis === ev.WajibJenis).length !== 1) return p.Nama + ': wajib 1 nomor ' + ev.WajibJenis + '.';
    for (const kid of it.nomor) { const k = IX.kat[kid], sy = syarat(k); if (sy.berat) { if (!it.berat[kid] && p.Berat) it.berat[kid] = p.Berat; if (!(num(it.berat[kid]) > 0)) return p.Nama + ': isi berat badan untuk ' + nomorNama(k) + '.'; const why = layak(k, p, ev, it.berat[kid]); if (why) return p.Nama + ': berat ' + it.berat[kid] + ' kg tidak sesuai ' + nomorNama(k) + '.'; } if (sy.kta && !p.NIKKenshi) return p.Nama + ': No. KTA federasi wajib untuk ' + nomorNama(k) + '.'; if (sy.entry && !entryOk(it.entry[kid], k)) return p.Nama + ': format entry ' + nomorNama(k) + ' tidak valid (' + entryPh(k) + ').'; }
  }
  if (r.step === 3) { const teams = drTeams(r); for (const kid of Object.keys(teams)) { const k = IX.kat[kid], sz = sizesOf(k); if (S.ak.akun.Tipe === 'mandiri') { const e = cekLuar(k, pesAk(teams[kid][0]), luarOf(r, kid), r.luarOk[kid]); if (e.length) return e[0]; continue; } const cnt = {}, grp = {}; for (const pid of teams[kid]) { const lb = (r.tim[kid] || {})[pid]; if (!lb) return 'Pilih tim untuk setiap atlet di ' + nomorNama(k) + '.'; cnt[lb] = (cnt[lb] || 0) + 1; (grp[lb] = grp[lb] || []).push(pesAk(pid)); } for (const lb of Object.keys(cnt)) { if (sz.indexOf(cnt[lb]) < 0) return nomorNama(k) + ' Tim ' + lb + ' berisi ' + cnt[lb] + ' atlet; harus ' + sizeTxt(k) + '.'; const e = cekTim(k, grp[lb], lb); if (e.length) return e[0]; } } }
  return '';
}
ACT.drNext = () => { const r = drState(), m = drValid(r); if (m) { toast(m, 'bad'); return; } r.step++; if (r.step === 3 && !Object.keys(drTeams(r)).length) r.step = 4; drSave(); akDaftar(); window.scrollTo(0, 0); };
ACT.drPrev = () => { const r = drState(); if (r.step > 1) { r.step--; if (r.step === 3 && !Object.keys(drTeams(r)).length) r.step = 2; akDaftar(); window.scrollTo(0, 0); } };
ACT.drBaru = () => { lsDel('poi_dr_' + S.ak.akun.ID); S.ui.dr = null; akDaftar(); };
ACT.drKirim = async el => {
  const r = drState();
  drBersih(r); if (!r.sel.length) { r.step = 1; drSave(); akDaftar(); toast('Pilih minimal 1 atlet.', 'bad'); return; }
  if (!r.off.length) { toast('Pilih minimal 1 official.', 'bad'); return; }
  if (!$('#drOk').checked) { toast('Centang pernyataan kebenaran data.', 'bad'); return; }
  const d = busy(el, 'Mengirim…');
  try {
    const res = await akCall('submit', { eventId: r.ev, items: r.sel.map(pid => { const it = itOf(r, pid); return { pesertaId: pid, nomor: it.nomor, entry: it.entry, beratNomor: it.berat }; }), tim: r.tim, roster: r.roster, timLuar: r.luar, timLuarSetuju: r.luarOk, officialIds: r.off, setuju: true, website: $('#drHp').value });
    if (!res.success) { if (res.errors && res.errors.length > 1) modal('Perbaiki sebelum mengirim', '<ul>' + res.errors.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>'); else toast(res.message, 'bad'); return; }
    r.done = res.data; lsDel('poi_dr_' + S.ak.akun.ID); await akLoad(true); S.ver = '0'; pollNow(); akRender();
  } catch (x) { toast(x.message + ' Draft tetap tersimpan.', 'bad'); } finally { d(); }
};

/* — Status pengajuan (berkas × pembayaran) — */
function akStatus() {
  const pg = (S.ak.pengajuan || []).slice().sort((a, b) => a.Waktu < b.Waktu ? 1 : -1);
  $('#akBody').innerHTML = pg.length ? pg.map(g => {
    const regs = (S.ak.pendaftaran || []).filter(x => x.PengajuanID === g.ID), tg = (S.ak.tagihan || []).find(t => t.ID === g.TagihanID || t.PengajuanID === g.ID);
    return '<div class="card-sk ' + (g.Status === 'disetujui' ? 'edge-navy' : g.Status === 'ditolak' ? 'edge-red' : '') + '" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b class="tab-num">' + esc(g.ID) + '</b><div class="muted" style="font-size:12px">' + esc((IX.ev[g.EventID] || {}).Nama || '') + ' • ' + esc(g.Waktu) + '</div></div><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + (ST_PILL[g.Status] || '') + chip(ST_BERKAS, g.StatusBerkas || 'menunggu') + chip(ST_BAYAR, g.StatusBayar || 'belum') + '</div></div>' +
      '<div class="flow">' + [['Dikirim', true], ['Berkas OK', g.StatusBerkas === 'ok'], ['Lunas', g.StatusBayar === 'lunas' || g.StatusBayar === 'gratis'], ['Sah', g.Status === 'disetujui']].map(x => '<span class="' + (x[1] ? 'on' : '') + '">' + ic(x[1] ? 'check-circle-fill' : 'circle') + ' ' + x[0] + '</span>').join('<i></i>') + '</div>' +
      (g.Status === 'revisi' ? '<div class="revisi-box">' + ic('exclamation-triangle') + ' <b>Verifikator meminta revisi:</b> ' + esc(g.Catatan) + '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn-sk btn-ghost btn-sm" data-act="akGo" data-v="atlet">' + ic('pencil') + ' Perbaiki berkas atlet</button><button class="btn-sk btn-navy btn-sm" data-act="akRevisi" data-id="' + esc(g.ID) + '">' + ic('send') + ' Kirim ulang untuk diperiksa</button></div></div>' : g.Catatan && g.Status === 'ditolak' ? '<p class="err-t">Alasan: ' + esc(g.Catatan) + '</p>' : '') +
      '<div class="tbl-scroll" style="margin-top:10px"><table class="t rt"><thead><tr><th>Atlet</th><th>Nomor</th><th>Status</th></tr></thead><tbody>' + regs.map(x => { const p = pesAk(x.PesertaID), tm = parseJ(x.Tim), en = parseJ(x.Entry), ro = parseJ(x.Roster); return '<tr><td data-l="Atlet"><b>' + esc(p.Nama || x.PesertaID) + '</b></td><td data-l="Nomor">' + String(x.KategoriIDs).split(',').map(k => '<div>' + esc(((IX.kat[k] || {}).Kode || '') + ' ' + nomorNama(IX.kat[k])) + (tm[k] ? ' <span class="pill pill-gray">tim ' + esc(String(tm[k]).slice(0, 30)) + '</span>' : '') + (en[k] ? ' <span class="pill pill-gray">entry ' + esc(en[k]) + '</span>' : '') + (ro[k] && ro[k].no ? ' <span class="pill pill-gray">#' + esc(ro[k].no) + (ro[k].p === 'C' ? ' cad.' : '') + '</span>' : '') + '</div>').join('') + '</td><td data-l="Status">' + (ST_PILL[x.Status] || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;margin-top:10px"><span class="muted" style="font-size:13px">' + (tg ? 'Invoice ' + esc(tg.ID) + ' • <b>' + fmtRp(tg.Jumlah) + '</b> • <span class="pill ' + (ST_TG[tg.Status] || 'pill-gray') + '">' + esc(tg.Status) + '</span>' : '') + '</span><span style="display:flex;gap:8px;flex-wrap:wrap">' + (tg ? '<button class="btn-sk btn-ghost btn-sm" data-act="tgInv" data-id="' + esc(tg.ID) + '">' + ic('file-earmark-pdf') + ' Invoice</button>' : '') + (tg && (tg.Status === 'Belum Bayar' || tg.Status === 'Terlambat') ? '<button class="btn-sk btn-red btn-sm" data-act="akGo" data-v="tagihan">' + ic('credit-card') + ' Bayar</button>' : '') + (g.Status === 'disetujui' ? '<button class="btn-sk btn-navy btn-sm" data-act="akIdc" data-ev="' + esc(g.EventID) + '">' + ic('person-badge') + ' ID card QR</button>' : '') + '</span></div></div>';
  }).join('') : empty('clipboard', 'Belum ada pengajuan. Daftarkan atlet di tab "Daftar nomor".');
}
ACT.akRevisi = async el => { const d = busy(el, 'Mengirim…'); try { const r = await akCall('revisiKirim', { id: el.dataset.id }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { await akLoad(true); akRender(); } } catch (x) { toast(x.message, 'bad'); } finally { d(); } };

/* — Tagihan & pembayaran (1 bukti untuk banyak tagihan) — */
function akTagihanTab() {
  const tg = (S.ak.tagihan || []).slice().sort((a, b) => String(a.JatuhTempo).localeCompare(String(b.JatuhTempo))), pb = S.ak.pembayaran || [], f = S.ui.tgSel = S.ui.tgSel || {};
  const bisa = t => t.Status === 'Belum Bayar' || t.Status === 'Terlambat', sel = tg.filter(t => f[t.ID] && bisa(t)), tot = sel.reduce((a, t) => a + num(t.Jumlah), 0);
  const grp = {}; pb.forEach(p => (grp[p.GrupBayar] = grp[p.GrupBayar] || []).push(p));
  $('#akBody').innerHTML = !tg.length ? empty('receipt', 'Belum ada tagihan. Invoice terbit otomatis saat Anda mengirim pendaftaran.') :
    '<div class="split"><div><div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th></th><th>Tagihan</th><th class="r">Jumlah</th><th>Jatuh tempo</th><th>Status</th><th></th></tr></thead><tbody>' + tg.map(t => '<tr><td data-l="">' + (bisa(t) ? '<input type="checkbox" style="width:20px;height:20px" data-ch="tgPick" data-id="' + esc(t.ID) + '"' + (f[t.ID] ? ' checked' : '') + ' aria-label="Pilih tagihan">' : '') + '</td><td data-l="Tagihan"><b>' + esc(t.NamaTagihan) + '</b><div class="muted tab-num" style="font-size:12px">' + esc(t.ID) + ' • ' + esc(t.KodeTagihan) + '</div></td><td data-l="Jumlah" class="r"><b class="tab-num">' + fmtRp(t.Jumlah) + '</b>' + (num(t.Potongan) ? '<div class="muted" style="font-size:12px"><s>' + fmtRp(t.JumlahAsal) + '</s> • ' + esc(t.AlasanPotongan) + '</div>' : '') + '</td><td data-l="Jatuh tempo">' + esc(fdate(t.JatuhTempo)) + (bisa(t) ? '<div>' + cdHtml(t.JatuhTempo) + '</div>' : '') + '</td><td data-l="Status"><span class="pill ' + (ST_TG[t.Status] || 'pill-gray') + '">' + esc(t.Status) + '</span></td><td data-l="" class="r"><button class="btn-sk btn-ghost btn-sm" data-act="tgInv" data-id="' + esc(t.ID) + '">' + ic('file-earmark-pdf') + ' Invoice</button></td></tr>').join('') + '</tbody></table></div></div>' +
      '<div class="sec-h" style="margin-top:16px"><h2 style="font-size:22px">Riwayat pembayaran</h2></div>' + (Object.keys(grp).length ? Object.keys(grp).map(gid => { const r = grp[gid], s = r[0].Status, j = r.reduce((a, x) => a + num(x.Jumlah), 0); return '<div class="card-sk" style="margin-bottom:10px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b class="tab-num">' + fmtRp(j) + '</b> <span class="muted" style="font-size:12px">' + r.length + ' tagihan • ' + esc(r[0].Metode) + ' • ' + esc(String(r[0].TanggalBayar).slice(0, 16)) + '</span>' + (s === 'Ditolak' && r[0].Catatan ? '<div class="err-t">Ditolak: ' + esc(r[0].Catatan) + '</div>' : r[0].Catatan ? '<div class="muted" style="font-size:12px">' + esc(r[0].Catatan) + '</div>' : '') + '</div><span class="pill ' + (s === 'Terverifikasi' ? 'pill-ok' : s === 'Ditolak' ? 'pill-bad' : 'pill-up') + '">' + esc(s === 'Menunggu' ? 'Menunggu verifikasi' : s) + '</span>' + (s === 'Terverifikasi' ? '<button class="btn-sk btn-navy btn-sm" data-act="akKw" data-id="' + esc(gid) + '">' + ic('patch-check') + ' Kwitansi ' + esc(r[0].NoKwitansi) + '</button>' : '') + '</div>'; }).join('') : '<p class="muted">Belum ada pembayaran.</p>') + '</div>' +
      '<aside>' + lynkBoxHtml(sel, tot) + '<div class="card-sk edge-red pay-box"><h3>Bayar tagihan</h3><p class="muted" style="font-size:13px;margin-top:0">Centang satu atau beberapa tagihan, transfer sekali, lalu unggah satu bukti.</p><div class="sum-row"><span>Tagihan dipilih</span><b>' + sel.length + '</b></div><div class="sum-total"><span>TOTAL</span><span>' + fmtRp(tot) + '</span></div><div class="box-soft" style="font-size:13px;margin:10px 0">' + ic('bank') + ' ' + esc(set('info_rekening') || 'Hubungi panitia untuk info rekening.') + '</div>' +
      '<div class="fld"><label for="pyN">Nominal transfer (Rp) <span class="req">*</span></label><input id="pyN" class="in tab-num" inputmode="numeric" value="' + (tot || '') + '" data-in="pyNom"><span class="help">Minimal sama dengan total. Kelebihan dicatat.</span></div><div class="grid g2"><div class="fld"><label for="pyM">Metode</label><select id="pyM" class="in">' + selOpts([['Transfer bank', 'Transfer bank'], ['QRIS', 'QRIS'], ['Virtual account', 'Virtual account'], ['Tunai di sekretariat', 'Tunai di sekretariat']], 'Transfer bank', '') + '</select></div><div class="fld"><label for="pyR">No. referensi</label><input id="pyR" class="in" placeholder="Opsional"></div></div>' +
      '<div class="fld"><label>Bukti transfer <span class="req">*</span> <span class="err-t">(maks 2 MB)</span></label><label class="drop" for="pyB" style="padding:14px">' + ic('cloud-arrow-up') + ' <b id="pyBn">' + (S.pyBukti ? esc(S.pyBukti.name) + ' (siap)' : 'Pilih JPG / PNG / PDF') + '</b></label><input id="pyB" type="file" hidden accept="image/*,application/pdf" data-ch="pyBk"></div><button class="btn-sk btn-red btn-block" data-act="pyKirim"' + (sel.length ? '' : ' disabled') + '>' + ic('send') + ' Kirim bukti pembayaran</button></div></aside></div>';
  tickCd();
}
INP.tgPick = el => { S.ui.tgSel[el.dataset.id] = el.checked; akTagihanTab(); };
INP.pyNom = el => { el.value = el.value.replace(/\D/g, ''); };
INP.pyBk = async el => { const f = el.files[0]; if (!f) return; if (f.type === 'application/pdf' && f.size > 2 * 1024 * 1024) { toast('PDF maksimal 2 MB.', 'bad'); return; } try { const b = await fileToB64(f, 1400, .78); if (b.b64.length > 2.75 * 1024 * 1024) throw new Error('Ukuran berkas maksimal 2 MB.'); S.pyBukti = b; $('#pyBn').textContent = b.name + ' (siap)'; toast('Bukti siap dikirim.', 'ok'); } catch (x) { toast(x.message, 'bad'); } };
ACT.pyKirim = async el => {
  const ids = Object.keys(S.ui.tgSel).filter(k => S.ui.tgSel[k]); if (!ids.length) { toast('Pilih tagihan.', 'bad'); return; }
  if (!S.pyBukti) { toast('Unggah bukti transfer.', 'bad'); return; }
  const d = busy(el, 'Mengirim…');
  try { const r = await akCall('bayar', { tagihanIds: ids, jumlah: $('#pyN').value, metode: $('#pyM').value, noRef: $('#pyR').value, bukti: S.pyBukti }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.pyBukti = null; S.ui.tgSel = {}; await akLoad(true); akRender(); } } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
function invBaris(t) { let l = []; try { l = JSON.parse(t.Rincian || '[]'); } catch (e) {} if (!l.length) l = [{ ket: t.NamaTagihan, qty: 1, harga: num(t.JumlahAsal || t.Jumlah), sub: num(t.JumlahAsal || t.Jumlah) }]; return l.map(x => ({ ket: x.ket, qty: x.qty, harga: x.harga, sub: x.sub })); }
async function invoicePdf(t, akun) {
  const e = IX.ev[t.EventID] || {}, lunas = t.Status === 'Lunas' || t.Status === 'Gratis';
  return dokPdf({ judul: 'INVOICE', no: t.ID, kepada: akun.Nama, kepadaSub: [TIPE_L[akun.Tipe], akun.Wilayah, akun.Email].filter(Boolean).join(' • '), tanggal: t.TanggalTerbit, jatuhTempo: lunas ? '' : t.JatuhTempo, baris: invBaris(t), ringkas: [['Subtotal', fmtRp(t.JumlahAsal || t.Jumlah)]].concat(num(t.Potongan) ? [['Potongan (' + (t.AlasanPotongan || '-') + ')', '− ' + fmtRp(t.Potongan)]] : []), total: t.Jumlah, cap: lunas ? 'LUNAS' : t.Status === 'Batal' ? 'BATAL' : '', capWarna: t.Status === 'Batal' ? '#991B1B' : '#166534', alamat: set('alamat_sekretariat'), situs: set('nama_situs'),
    catatan: ['Pembayaran untuk: ' + (e.Nama || t.NamaTagihan), 'Kode tagihan ' + t.KodeTagihan + '. Transfer ke: ' + (set('info_rekening') || '-'), 'Unggah bukti melalui Akun Saya → Tagihan & bayar. Satu bukti dapat melunasi beberapa tagihan.'] });
}
ACT.tgInv = async el => { const t = (S.ak.tagihan || []).find(x => x.ID === el.dataset.id); if (!t) { toast('Tagihan tidak ditemukan. Muat ulang.', 'bad'); return; } const d = busy(el, 'Menyiapkan…'); try { saveBlob(await invoicePdf(t, S.ak.akun), 'Invoice_' + t.ID + '.pdf'); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };
async function kwitansiPdf(k) {
  const baris = []; k.item.forEach(i => { baris.push({ ket: i.nama, sub2: i.event + (i.catatan ? ' • ' + i.catatan : ''), qty: '', harga: '', sub: i.jumlah }); });
  return dokPdf({ judul: 'KWITANSI', no: k.no, kepadaL: 'Telah diterima dari', kepada: k.dari, kepadaSub: [TIPE_L[k.tipe] || '', k.wilayah].filter(Boolean).join(' • '), tanggal: k.tanggal, baris, ringkas: [['Metode', k.metode + (k.ref ? ' • ' + k.ref : '')]], total: k.total, cap: 'LUNAS', alamat: k.alamat, situs: k.situs, qr: qrUrl(k.no, k.kode), ttd: [k.ttdKota + ', ' + fdate(String(k.tanggal).slice(0, 10)), k.ttdJabatan || 'Bendahara', k.ttdNama], catatan: ['Kwitansi sah tanpa tanda tangan basah', 'Keaslian dapat dicek dengan memindai QR atau di menu Cek Keaslian (QR).'] });
}
ACT.akKw = async el => { const d = busy(el, 'Menyiapkan…'); try { const r = await akCall('kwitansi', { grup: el.dataset.id }); if (!r.success) { toast(r.message, 'bad'); return; } saveBlob(await kwitansiPdf(r.data), r.data.no + '.pdf'); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };

/* ════════════════════════════════════════════════════════════════════
   BACK-OFFICE — master cabor, verifikasi berkas, keuangan, skor lapangan,
   laporan & ekspor, konten (unduhan/sponsor/rekor), e-sertifikat
   ════════════════════════════════════════════════════════════════════ */
const cabOpts = () => (S.a.Cabor || []).slice().sort((a, b) => (+a.Urut || 99) - (+b.Urut || 99)).map(c => [c.ID, c.Nama]);
const normN = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const FMT_OPTS = () => [['terukur', 'Terukur — waktu/jarak/beban'], ['bracket', 'Sistem gugur (bagan)'], ['skor', 'Penilaian juri / poin'], ['liga', 'Kompetisi / liga (round robin)']];

/* ── Skema CRUD tambahan ── */
(function () {
  const ev = CFG.Event, i = ev.fields.findIndex(f => f.k === 'TglMulai');
  ev.fields.splice(i, 0, { k: 'CaborIDs', l: 'Cabang olahraga', t: 'multi', opts: cabOpts }, { k: 'Jenjang', l: 'Jenjang peserta', t: 'multi', opts: () => JENJANG.map(j => [j[0], j[1]]) }, { k: 'Penyelenggara', l: 'Penyelenggara' });
  const j = ev.fields.findIndex(f => f.k === 'MaksNomor');
  ev.fields.splice(j + 1, 0, { k: 'UsiaMin', l: 'Usia minimum peserta (th)', t: 'number' }, { k: 'UsiaMax', l: 'Usia maksimum peserta (th)', t: 'number' }, { k: 'WajibJenis', l: 'Jenis nomor wajib (opsional, mis. Embu Tandoku)' }, { k: 'BayarSampai', l: 'Batas pembayaran (jatuh tempo invoice)', t: 'date' }, { k: 'TglTM', l: 'Tanggal technical meeting', t: 'date' }, { k: 'Poster', l: 'Poster / banner event', t: 'file', folder: 'foto' });
  const d0 = ev.def; ev.def = () => Object.assign(d0(), { Jenjang: 'SD,SMP,SMA', UsiaMin: '6', UsiaMax: '18', Penyelenggara: set('nama_situs') || SITE });
  ev.cols.splice(1, 0, ['Cabor', r => evCabor(r).map(c => cabPill((S.a.Cabor || []).find(x => x.ID === c))).join(' ') || '<span class="muted">—</span>']);
  ev.check = r => !r.CaborIDs ? 'Pilih minimal satu cabang olahraga.' : '';
  const K = CFG.Kategori;
  K.fields = [{ k: 'EventID', l: 'Event', t: 'select', opts: evOpts, req: 1 }, { k: 'CaborID', l: 'Cabang olahraga', t: 'select', opts: cabOpts, req: 1 }, { k: 'Nama', l: 'Nama nomor (mis. SMP · 50 m Gaya Bebas Putra)', req: 1 }, { k: 'Kode', l: 'Kode' }, { k: 'Jenis', l: 'Jenis / disiplin (mis. Gaya Bebas, Kata, Kumite)', req: 1 }, { k: 'Grup', l: 'Kelompok umur / jenjang (mis. SMP, KU 13–14)' },
    { k: 'Format', l: 'Format hasil', t: 'select', opts: FMT_OPTS }, { k: 'Satuan', l: 'Satuan (terukur)', t: 'select', opts: () => [['waktu', 'Waktu (m:ss.dd)'], ['jarak', 'Jarak (meter)'], ['beban', 'Beban (kg)'], ['poin', 'Poin']] }, { k: 'Arah', l: 'Urutan terbaik', t: 'select', opts: () => [['asc', 'Kecil = terbaik (waktu)'], ['desc', 'Besar = terbaik (jarak/poin)']] }, { k: 'Gender', l: 'Gender', t: 'select', opts: () => [['L', 'Putra'], ['P', 'Putri'], ['C', 'Campuran']] },
    { k: 'KelasMin', l: 'Kelas sekolah min (1–12)', t: 'number' }, { k: 'KelasMax', l: 'Kelas sekolah maks (1–12)', t: 'number' }, { k: 'UsiaMin', l: 'KU: usia min (th)', t: 'number' }, { k: 'UsiaMax', l: 'KU: usia maks (th)', t: 'number' }, { k: 'KyuMin', l: 'Tingkatan tertinggi (angka kecil; kosong = bebas)', t: 'number' }, { k: 'KyuMax', l: 'Tingkatan terendah (angka besar)', t: 'number' }, { k: 'BeratMin', l: 'Berat > (kg, kelas tanding)', t: 'number' }, { k: 'BeratMax', l: 'Berat ≤ (kg)', t: 'number' }, { k: 'Kelas', l: 'Label kelas (mis. -55 kg)' },
    { k: 'Anggota', l: 'Ukuran tim (1; 2; 4,6; atau roster 8-12)' }, { k: 'Juri', l: 'Jumlah juri (penilaian)', t: 'number' }, { k: 'Buang', l: 'Coret nilai tertinggi & terendah', t: 'bool' }, { k: 'Komponen', l: 'Label kolom nilai (mis. R1,R2,R3)' }, { k: 'Lintasan', l: 'Jumlah lintasan (terukur)', t: 'number' }, { k: 'Biaya', l: 'Biaya per entri (Rp)', t: 'number' }, { k: 'Kuota', l: 'Kuota nomor (0 = bebas)', t: 'number' }, { k: 'Urut', l: 'No. urut', t: 'number' }, { k: 'Syarat', l: 'Syarat / catatan', t: 'textarea' }];
  K.def = () => ({ EventID: S.ui.katEv || '', CaborID: S.ui.katCab || '', Anggota: '1', Gender: 'L', KelasMin: '1', KelasMax: '12', Format: '' });
  K.filter = r => (!S.ui.katEv || r.EventID === S.ui.katEv) && (!S.ui.katCab || r.CaborID === S.ui.katCab);
  K.cols = [['No', r => '<b class="tab-num">' + esc(r.Kode) + '</b>'], ['Nomor', r => '<b>' + esc(nomorNama(r)) + '</b><div class="muted" style="font-size:12px">' + esc(r.Grup || (IX.ev[r.EventID] || {}).Nama || '') + '</div>'], ['Cabor', r => cabPill((S.a.Cabor || []).find(c => c.ID === r.CaborID))], ['Format', r => '<span class="pill pill-gray">' + ic(FMT_I[fmtOf(r)]) + ' ' + esc(fmtOf(r)) + '</span>' + (isTim(r) ? ' <span class="pill pill-gray">tim ' + sizeTxt(r) + '</span>' : '')], ['Syarat', r => esc([r.Gender === 'L' ? 'Putra' : r.Gender === 'P' ? 'Putri' : 'Campuran', 'Kelas ' + (r.KelasMin || 1) + '–' + (r.KelasMax || 12), r.UsiaMin || r.UsiaMax ? 'KU ' + (r.UsiaMin || '…') + '–' + (r.UsiaMax || '…') : '', r.BeratMax || r.BeratMin ? (r.BeratMin || '') + '–' + (r.BeratMax || '+') + ' kg' : ''].filter(Boolean).join(' • '))], ['Terisi', r => (S.d.regKat[r.ID] || 0) + ' / ' + (num(r.Kuota) || '∞')]];
  CFG.Cabor = { label: 'Cabor', prefix: 'CBR', roles: ['super'], del: true, q: ['Nama', 'Federasi'], sort: (a, b) => (+a.Urut || 99) - (+b.Urut || 99), def: () => ({ Tipe: 'terukur', Satuan: 'waktu', Arah: 'asc', Aktif: 'TRUE', Ikon: 'trophy', Warna: '#2F7A5C' }),
    fields: [{ k: 'Nama', l: 'Nama cabang olahraga', req: 1 }, { k: 'Federasi', l: 'Federasi / induk (mis. PB PRSI)' }, { k: 'Tipe', l: 'Format hasil bawaan', t: 'select', req: 1, opts: () => FMT_OPTS().concat([['campuran', 'Campuran (juri + bagan, mis. beladiri)']]) }, { k: 'Satuan', l: 'Satuan', t: 'select', opts: () => [['waktu', 'Waktu'], ['jarak', 'Jarak'], ['beban', 'Beban'], ['poin', 'Poin'], ['skor', 'Skor pertandingan']] }, { k: 'Arah', l: 'Urutan terbaik', t: 'select', opts: () => [['asc', 'Kecil = terbaik'], ['desc', 'Besar = terbaik']] }, { k: 'Ikon', l: 'Ikon (nama Bootstrap Icons, mis. water)' }, { k: 'Warna', l: 'Warna', t: 'color' }, { k: 'Urut', l: 'Urutan tampil', t: 'number' },
      { k: 'Atribut', l: 'Isian pendaftaran (kata kunci: entry berat sabuk kta roster arena:Lintasan)' }, { k: 'Tingkatan', l: 'Daftar tingkatan/sabuk (pisahkan koma)', t: 'textarea', rows: 2 }, { k: 'Juri', l: 'Jumlah juri bawaan', t: 'number' }, { k: 'Buang', l: 'Coret nilai tertinggi & terendah', t: 'bool' }, { k: 'Komponen', l: 'Label kolom nilai bawaan' }, { k: 'Aktif', l: 'Aktif', t: 'bool' }, { k: 'Deskripsi', l: 'Catatan', t: 'textarea', rows: 2 }],
    cols: [['Cabor', r => cabPill(r) + '<div class="muted" style="font-size:12px">' + esc(r.Federasi || '') + '</div>'], ['Format', r => esc(r.Tipe)], ['Isian', r => '<span class="muted" style="font-size:12px">' + esc(r.Atribut || '—') + '</span>'], ['Nomor', r => S.a.Kategori.filter(k => k.CaborID === r.ID).length], ['Status', r => r.Aktif === 'FALSE' ? '<span class="pill pill-gray">Nonaktif</span>' : '<span class="pill pill-ok">Aktif</span>']] };
  CFG.Unduhan = { label: 'Dokumen', prefix: 'DLD', roles: ['super'], del: true, q: ['Judul', 'Jenis'], sort: (a, b) => (+a.Urut || 99) - (+b.Urut || 99) || (b.Tanggal < a.Tanggal ? -1 : 1), def: () => ({ Jenis: 'Technical Handbook', Tanggal: today() }),
    fields: [{ k: 'Judul', l: 'Judul dokumen', req: 1 }, { k: 'Jenis', l: 'Jenis', t: 'select', opts: () => DL_JENIS.map(x => [x, x]) }, { k: 'EventID', l: 'Event (kosong = umum)', t: 'select', opts: evOpts }, { k: 'Tanggal', l: 'Tanggal', t: 'date' }, { k: 'FileID', l: 'Unggah PDF', t: 'doc' }, { k: 'Url', l: 'atau tautan (Google Drive/website)', t: 'url' }, { k: 'Urut', l: 'Urutan', t: 'number' }, { k: 'Deskripsi', l: 'Keterangan', t: 'textarea', rows: 2 }],
    cols: [['Dokumen', r => '<b>' + esc(r.Judul) + '</b><div class="muted" style="font-size:12px">' + esc(r.Jenis) + '</div>'], ['Event', r => esc((IX.ev[r.EventID] || {}).Nama || 'Umum')], ['Berkas', r => r.FileID ? '<span class="pill pill-ok">PDF</span>' : r.Url ? '<span class="pill pill-gray">Tautan</span>' : '<span class="pill pill-bad">Kosong</span>'], ['Tanggal', r => esc(fdate(r.Tanggal))]],
    check: r => !r.FileID && !r.Url ? 'Unggah PDF atau isi tautan.' : '' };
  CFG.Sponsor = { label: 'Mitra', prefix: 'SPN', roles: ['super'], del: true, q: ['Nama'], sort: (a, b) => ['utama', 'pendukung', 'media', 'mitra'].indexOf(a.Tier) - ['utama', 'pendukung', 'media', 'mitra'].indexOf(b.Tier) || (+a.Urut || 99) - (+b.Urut || 99), def: () => ({ Tier: 'utama', Aktif: 'TRUE' }),
    fields: [{ k: 'Nama', l: 'Nama', req: 1 }, { k: 'Tier', l: 'Kategori', t: 'select', req: 1, opts: () => [['utama', 'Sponsor utama'], ['pendukung', 'Sponsor pendukung'], ['media', 'Media partner'], ['mitra', 'Mitra institusi (Dispora/Kemenpora/Pengprov)']] }, { k: 'Logo', l: 'Logo', t: 'file', folder: 'foto' }, { k: 'Url', l: 'Tautan situs', t: 'url' }, { k: 'Urut', l: 'Urutan', t: 'number' }, { k: 'Aktif', l: 'Tampilkan', t: 'bool' }, { k: 'Deskripsi', l: 'Keterangan singkat', t: 'textarea', rows: 2 }],
    cols: [['Mitra', r => '<div style="display:flex;gap:10px;align-items:center"><div class="avatar" style="width:44px;height:44px;border-radius:8px">' + (r.Logo ? '<img alt="" src="' + esc(imgUrl(r.Logo, 96)) + '">' : ic('building')) + '</div><b>' + esc(r.Nama) + '</b></div>'], ['Kategori', r => '<span class="pill pill-gold">' + esc(r.Tier) + '</span>'], ['Status', r => r.Aktif === 'FALSE' ? '<span class="pill pill-gray">Disembunyikan</span>' : '<span class="pill pill-ok">Tampil</span>']] };
  CFG.Rekor = { label: 'Rekor', prefix: 'RKR', roles: ['super'], del: true, q: ['Nomor', 'Atlet', 'Instansi'], sort: (a, b) => a.Nomor.localeCompare(b.Nomor), def: () => ({ Status: 'aktif', Gender: 'L', Tanggal: today() }),
    fields: [{ k: 'CaborID', l: 'Cabor', t: 'select', opts: cabOpts, req: 1 }, { k: 'Nomor', l: 'Nomor (sama persis dengan nama nomor, mis. 50 m Gaya Bebas Putra)', req: 1 }, { k: 'Grup', l: 'Kelompok (sama dengan kolom Kelompok nomor)' }, { k: 'Gender', l: 'Gender', t: 'select', opts: () => [['L', 'Putra'], ['P', 'Putri'], ['C', 'Campuran']] }, { k: 'Hasil', l: 'Rekor (cth 0:28.51 / 5.42)', req: 1 }, { k: 'Atlet', l: 'Pemegang rekor' }, { k: 'Instansi', l: 'Sekolah / klub' }, { k: 'Tanggal', l: 'Tanggal', t: 'date' }, { k: 'Status', l: 'Status', t: 'select', opts: () => [['aktif', 'Aktif'], ['lama', 'Lama (riwayat)']] }],
    cols: [['Nomor', r => '<b>' + esc(r.Nomor) + '</b><div class="muted" style="font-size:12px">' + esc(r.Grup) + ' • ' + esc(r.Gender) + '</div>'], ['Rekor', r => '<b class="tab-num">' + esc(r.Hasil) + '</b>'], ['Pemegang', r => esc(r.Atlet) + '<div class="muted" style="font-size:12px">' + esc(r.Instansi) + '</div>'], ['Status', r => r.Status === 'aktif' ? '<span class="pill pill-ok">Aktif</span>' : '<span class="pill pill-gray">Lama</span>']],
    check: r => { const k = { CaborID: r.CaborID, Satuan: ((S.a.Cabor || []).find(c => c.ID === r.CaborID) || {}).Satuan }; r.Kunci = [r.CaborID, normN(r.Nomor), r.Gender || 'C', normN(r.Grup)].join('|'); r.HasilNum = String(hasilNumC(r.Hasil, k.Satuan === 'waktu' ? 'waktu' : 'x')); return r.HasilNum === '' ? 'Format rekor tidak valid.' : ''; } };
})();
function hasilNumC(h, satuan) { h = String(h == null ? '' : h).trim().replace(',', '.'); if (!h) return ''; if (satuan === 'waktu') { if (!/^\d+(:\d{1,2})*(\.\d+)?$/.test(h)) return ''; let s = 0; h.split(':').forEach(x => s = s * 60 + +x); return Math.round(s * 1000) / 1000; } const n = Number(h); return isNaN(n) ? '' : n; }
INP.ffDoc = async el => { const f = el.files[0]; if (!f) return; const k = el.dataset.k, pv = $('#ff_' + k + '_pv'); pv.textContent = 'Mengunggah…'; try { if (f.size > 8 * 1024 * 1024) throw new Error('Maksimal 8 MB.'); const b = f.type === 'application/pdf' ? await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok({ name: f.name, mime: f.type, b64: String(r.result).split(',')[1] }); r.onerror = () => no(new Error('Gagal membaca berkas.')); r.readAsDataURL(f); }) : await fileToB64(f, 1800, .85); const r = await api('doc.upload', b); if (!r.success) throw new Error(r.message); $('#ff_' + k).value = r.data.fileId; pv.className = 'pill pill-ok'; pv.innerHTML = ic('file-earmark-check') + ' ' + esc(f.name.slice(0, 30)); toast('Dokumen terunggah.', 'ok'); } catch (e) { pv.className = 'pill pill-bad'; pv.textContent = e.message; toast(e.message, 'bad'); } };
(function () { const fh = fieldHtml; fieldHtml = function (f, v, locked) { if (f.t === 'color') return '<div class="fld"><label for="ff_' + f.k + '">' + esc(f.l) + '</label><input id="ff_' + f.k + '" class="in" type="color" value="' + esc(v || '#2F7A5C') + '" style="height:44px;padding:4px"></div>'; return fh(f, v, locked); }; })();

/* ══ EVENT, CABOR & NOMOR ══ */
ROUTES['a-event'] = {
  admin: true, roles: ['super'], title: 'Event, Cabor & Nomor',
  render(el) {
    const tab = S.ui.evAdm || 'Event';
    el.innerHTML = '<div class="adm-h"><div><h1>Event, cabor & nomor pertandingan</h1><div class="muted">Master data cabang olahraga, kelompok umur, kuota, biaya, dan buka/tutup pendaftaran.</div></div>' + (tab === 'Kategori' ? '<div class="adm-actions"><button class="btn-sk btn-green" data-act="genOpen">' + ic('magic') + ' Generator nomor</button></div>' : '') + '</div><div class="seg" style="margin-bottom:14px">' + [['Event', 'Event'], ['Cabor', 'Cabang olahraga'], ['Kategori', 'Nomor pertandingan']].map(t => '<button class="' + (tab === t[0] ? 'on' : '') + '" data-act="admTab" data-k="evAdm" data-v="' + t[0] + '" data-view="a-event">' + t[1] + '</button>').join('') + '</div>' +
      crudHtml(tab, tab === 'Kategori' ? '<select class="in" style="max-width:300px" data-ch="katEv" aria-label="Filter event">' + selOpts(evOpts(), S.ui.katEv, 'Semua event') + '</select><select class="in" style="max-width:220px" data-ch="katCab" aria-label="Filter cabor">' + selOpts(cabOpts(), S.ui.katCab, 'Semua cabor') + '</select>' : '') + '<p class="muted" style="font-size:12px;margin-top:10px">' + ic('info-circle') + ' ' + (tab === 'Cabor' ? 'Kata kunci isian: <b>entry</b> (entry time), <b>berat</b> (kelas tanding), <b>sabuk</b>, <b>kta</b> (wajib No. KTA federasi), <b>roster</b> (pemain utama/cadangan), <b>arena:Nama</b> (label arena).' : 'Menghapus event/nomor tidak menghapus pendaftaran terkait. Gunakan status "Selesai" untuk mengarsipkan.') + '</p>';
    crudBody(tab);
  }
};
INP.katCab = el => { S.ui.katCab = el.value; mount('a-event', true); };

/* — Generator nomor dari templat cabor — */
const KG = (arr, g) => arr.map(b => { const s = String(b), plus = s[0] === '+', v = Math.abs(parseFloat(s)); return { n: 'Kelas ' + (plus ? '+' : '-') + v + ' kg', bmax: plus ? '' : String(v), bmin: plus ? String(v) : '', g }; });
const TPL = {
  'CBR-RNG': () => ['50 m Gaya Bebas', '100 m Gaya Bebas', '200 m Gaya Bebas', '50 m Gaya Punggung', '100 m Gaya Punggung', '50 m Gaya Dada', '100 m Gaya Dada', '50 m Gaya Kupu-kupu', '100 m Gaya Kupu-kupu', '200 m Gaya Ganti Perorangan'].map(n => ({ n, f: 'terukur', s: 'waktu', a: 'asc', lin: '8' })).concat([{ n: 'Estafet 4×50 m Gaya Bebas', f: 'terukur', s: 'waktu', a: 'asc', lin: '8', t: '4' }, { n: 'Estafet 4×50 m Gaya Ganti', f: 'terukur', s: 'waktu', a: 'asc', lin: '8', t: '4' }]),
  'CBR-ATL': () => [['Lari 60 m', 'waktu'], ['Lari 100 m', 'waktu'], ['Lari 200 m', 'waktu'], ['Lari 400 m', 'waktu'], ['Lari 800 m', 'waktu'], ['Lari 1.500 m', 'waktu'], ['Lompat Jauh', 'jarak'], ['Lompat Tinggi', 'jarak'], ['Tolak Peluru', 'jarak'], ['Lempar Lembing', 'jarak']].map(x => ({ n: x[0], f: 'terukur', s: x[1], a: x[1] === 'waktu' ? 'asc' : 'desc', lin: x[1] === 'waktu' ? '8' : '' })).concat([{ n: 'Estafet 4×100 m', f: 'terukur', s: 'waktu', a: 'asc', lin: '8', t: '4' }]),
  'CBR-ABS': () => KG([49, 55, 61, 67, 73, '+73'], 'L').concat(KG([45, 49, 55, 59, 64, '+64'], 'P')).map(x => Object.assign(x, { f: 'terukur', s: 'beban', a: 'desc' })),
  'CBR-PNH': () => ['Nasional 20 m', 'Nasional 30 m', 'Recurve 30 m', 'Compound 30 m'].map(n => ({ n, f: 'skor', kp: 'R1,R2,R3,R4,R5,R6', buang: 'FALSE' })),
  'CBR-SNM': () => [{ n: 'Senam Lantai' }, { n: 'Kuda Lompat' }, { n: 'Palang Tunggal', g: 'L' }, { n: 'Balok Keseimbangan', g: 'P' }].map(x => Object.assign(x, { f: 'skor', juri: '4', buang: 'TRUE' })),
  'CBR-SKM': () => [{ n: 'Embu Tandoku', f: 'skor', juri: '5', buang: 'TRUE' }, { n: 'Embu Berpasangan', f: 'skor', juri: '5', buang: 'TRUE', t: '2' }, { n: 'Embu Beregu', f: 'skor', juri: '5', buang: 'TRUE', t: '4,6', g: 'C' }].concat(KG([50, 55, 60, 65, 70], 'L').concat(KG([45, 50, 55, 60, 65], 'P')).map(x => Object.assign(x, { n: 'Randori ' + x.n, f: 'bracket', j: 'Randori' }))),
  'CBR-KRT': () => [{ n: 'Kata Perorangan', f: 'skor', juri: '5', buang: 'TRUE' }, { n: 'Kata Beregu', f: 'skor', juri: '5', buang: 'TRUE', t: '3' }].concat(KG([45, 50, 55, 60, '+60'], 'L').concat(KG([42, 47, 52, '+52'], 'P')).map(x => Object.assign(x, { n: 'Kumite ' + x.n, f: 'bracket', j: 'Kumite' }))),
  'CBR-TKD': () => [{ n: 'Poomsae Perorangan', f: 'skor', juri: '5', buang: 'TRUE' }, { n: 'Poomsae Beregu', f: 'skor', juri: '5', buang: 'TRUE', t: '3' }, { n: 'Poomsae Berpasangan', f: 'skor', juri: '5', buang: 'TRUE', t: '2', g: 'C' }].concat(KG([45, 48, 51, 55, 59, '+59'], 'L').concat(KG([42, 44, 46, 49, 52, '+52'], 'P')).map(x => Object.assign(x, { n: 'Kyorugi ' + x.n, f: 'bracket', j: 'Kyorugi' }))),
  'CBR-PSL': () => [{ n: 'Seni Tunggal', f: 'skor', juri: '5', buang: 'TRUE' }, { n: 'Seni Ganda', f: 'skor', juri: '5', buang: 'TRUE', t: '2' }, { n: 'Seni Regu', f: 'skor', juri: '5', buang: 'TRUE', t: '3' }].concat(['A', 'B', 'C', 'D', 'E', 'F'].map(k => ({ n: 'Tanding Kelas ' + k, f: 'bracket', j: 'Tanding' }))),
  'CBR-JDO': () => KG([46, 50, 55, 60, 66, '+66'], 'L').concat(KG([40, 44, 48, 52, 57, '+57'], 'P')).map(x => Object.assign(x, { f: 'bracket', j: 'Judo' })),
  'CBR-WSU': () => ['Taolu Changquan', 'Taolu Nanquan', 'Taolu Taijiquan'].map(n => ({ n, f: 'skor', juri: '5', buang: 'TRUE' })).concat(KG([48, 52, 56, 60, '+60'], 'L').concat(KG([45, 48, 52, '+52'], 'P')).map(x => Object.assign(x, { n: 'Sanda ' + x.n, f: 'bracket', j: 'Sanda' }))),
  'CBR-BTL': () => [{ n: 'Tunggal', f: 'bracket' }, { n: 'Ganda', f: 'bracket', t: '2' }, { n: 'Ganda Campuran', f: 'bracket', t: '2', g: 'C' }],
  'CBR-TNM': () => [{ n: 'Tunggal', f: 'bracket' }, { n: 'Ganda', f: 'bracket', t: '2' }, { n: 'Beregu', f: 'liga', t: '3-5' }],
  'CBR-TNS': () => [{ n: 'Tunggal', f: 'bracket' }, { n: 'Ganda', f: 'bracket', t: '2' }],
  'CBR-CTR': () => [{ n: 'Catur Cepat', f: 'liga' }, { n: 'Catur Kilat', f: 'liga' }],
  'CBR-FTS': () => [{ n: 'Futsal', f: 'liga', t: '8-12' }],
  'CBR-BSK': () => [{ n: 'Bola Basket 5×5', f: 'liga', t: '8-12' }, { n: 'Bola Basket 3×3', f: 'liga', t: '3-4' }],
  'CBR-VLI': () => [{ n: 'Bola Voli Indoor', f: 'liga', t: '8-12' }, { n: 'Bola Voli Pasir', f: 'liga', t: '2' }],
  'CBR-SBL': () => [{ n: 'Sepak Bola', f: 'liga', t: '14-18' }],
  'CBR-STK': () => [{ n: 'Sepak Takraw Regu', f: 'liga', t: '3-5' }]
};
const JJ_DEF = { SD: [4, 6], SMP: [7, 9], SMA: [10, 12] };
ACT.genOpen = () => {
  const g = S.gen = S.gen || { ev: S.ui.katEv || (activeEvent() || {}).ID || '', cab: S.ui.katCab || '', jj: { SD: 0, SMP: 1, SMA: 1 }, sex: { L: 1, P: 1 }, biaya: '', kuota: '', pick: {} };
  modal('Generator nomor pertandingan', '<div id="genBody"></div>', { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="genGo" id="genBtn">' + ic('magic') + ' Buat nomor</button>' }); genBody();
};
function genItems() { const g = S.gen, f = TPL[g.cab]; return f ? f() : []; }
function genRecs() {
  const g = S.gen, c = (S.a.Cabor || []).find(x => x.ID === g.cab) || {}, items = genItems().filter((x, i) => g.pick[i] !== false), out = [], ada = S.a.Kategori.filter(k => k.EventID === g.ev);
  let urut = Math.max(0, ...ada.map(k => +k.Urut || 0)), n = ada.filter(k => k.CaborID === g.cab).length; const pre = String(c.ID || 'K').slice(4, 7);
  Object.keys(JJ_DEF).filter(j => g.jj[j]).forEach(j => items.forEach(it => {
    const sexes = it.g ? [it.g] : (it.t && /ganda campuran|beregu$/i.test(it.n) ? ['C'] : ['L', 'P'].filter(x => g.sex[x]));
    sexes.forEach(sx => { if (sx !== 'C' && !g.sex[sx]) return; urut++; n++;
      out.push({ ID: uid('KAT'), EventID: g.ev, Kode: pre + String(n).padStart(2, '0'), Nama: j + ' · ' + it.n + (sx === 'L' ? ' Putra' : sx === 'P' ? ' Putri' : ''), Jenis: it.j || it.n.replace(/\s+\d.*$/, ''), Gender: sx, Kelas: it.bmax || it.bmin ? it.n.replace(/^.*Kelas /, '') : '', Biaya: g.biaya || '0', Kuota: g.kuota || '0', Anggota: it.t || '1', Syarat: '', KelasMin: String(JJ_DEF[j][0]), KelasMax: String(JJ_DEF[j][1]), KyuMin: '', KyuMax: '', Urut: String(urut), Grup: j,
        CaborID: g.cab, Format: it.f || c.Tipe, Satuan: it.s || '', Arah: it.a || '', UsiaMin: '', UsiaMax: '', BeratMin: it.bmin || '', BeratMax: it.bmax || '', Juri: it.juri || '', Buang: it.buang || '', Komponen: it.kp || '', Lintasan: it.lin || '' }); });
  }));
  return out;
}
function genBody() {
  const g = S.gen, b = $('#genBody'); if (!b) return; const items = genItems();
  b.innerHTML = '<div class="grid g2"><div class="fld"><label>Event</label><select class="in" data-ch="genF" data-k="ev">' + selOpts(evOpts(), g.ev, 'Pilih event') + '</select></div><div class="fld"><label>Cabang olahraga</label><select class="in" data-ch="genF" data-k="cab">' + selOpts(cabOpts().filter(c => TPL[c[0]]), g.cab, 'Pilih cabor') + '</select></div></div>' +
    '<div class="grid g2"><div class="fld"><label>Jenjang (kelas)</label><div class="multi">' + Object.keys(JJ_DEF).map(j => '<label class="chk"><input type="checkbox" data-ch="genJ" data-v="' + j + '"' + (g.jj[j] ? ' checked' : '') + '><span>' + j + ' (kelas ' + JJ_DEF[j][0] + '–' + JJ_DEF[j][1] + ')</span></label>').join('') + '</div></div><div class="fld"><label>Gender</label><div class="multi">' + [['L', 'Putra'], ['P', 'Putri']].map(x => '<label class="chk"><input type="checkbox" data-ch="genS" data-v="' + x[0] + '"' + (g.sex[x[0]] ? ' checked' : '') + '><span>' + x[1] + '</span></label>').join('') + '</div></div></div>' +
    '<div class="grid g2"><div class="fld"><label>Biaya per entri (Rp, opsional)</label><input class="in" inputmode="numeric" value="' + esc(g.biaya) + '" data-in="genV" data-k="biaya"></div><div class="fld"><label>Kuota per nomor (0 = bebas)</label><input class="in" inputmode="numeric" value="' + esc(g.kuota) + '" data-in="genV" data-k="kuota"></div></div>' +
    (items.length ? '<div class="eyebrow" style="margin:6px 0">Nomor dari templat (' + items.length + ')</div><div class="gen-list">' + items.map((it, i) => '<label class="chk"><input type="checkbox" data-ch="genP" data-i="' + i + '"' + (g.pick[i] === false ? '' : ' checked') + '><span><b>' + esc(it.n) + '</b> <small class="muted">' + esc(FMT_L[it.f] ? FMT_L[it.f].split(' (')[0] : '') + (it.t ? ' • tim ' + it.t : '') + (it.g ? ' • ' + (it.g === 'L' ? 'putra' : it.g === 'P' ? 'putri' : 'campuran') : '') + '</small></span></label>').join('') + '</div>' : '<p class="muted">Pilih cabor untuk melihat templat nomor.</p>') +
    '<div class="box-soft" style="margin-top:10px" id="genSum"></div>';
  genSum();
}
function genSum() { const n = S.gen.ev && S.gen.cab ? genRecs().length : 0, s = $('#genSum'); if (s) s.innerHTML = ic('list-check') + ' Akan dibuat <b>' + n + '</b> nomor. Semua nomor dapat diubah setelahnya (kelompok umur, kelas berat, biaya, kuota).'; const b = $('#genBtn'); if (b) b.disabled = !n; }
INP.genF = el => { S.gen[el.dataset.k] = el.value; if (el.dataset.k === 'cab') S.gen.pick = {}; genBody(); };
INP.genJ = el => { S.gen.jj[el.dataset.v] = el.checked ? 1 : 0; genSum(); };
INP.genS = el => { S.gen.sex[el.dataset.v] = el.checked ? 1 : 0; genSum(); };
INP.genP = el => { S.gen.pick[el.dataset.i] = el.checked; genSum(); };
INP.genV = el => { el.value = el.value.replace(/\D/g, ''); S.gen[el.dataset.k] = el.value; };
ACT.genGo = async el => {
  const recs = genRecs(); if (!recs.length) return; const d = busy(el, 'Menyimpan…');
  try {
    const r = await api('crud.bulk', { sheet: 'Kategori', recs }); if (!r.success) { toast(r.message, 'bad'); return; }
    S.a.Kategori = S.a.Kategori.concat(r.data.recs); const e = S.a.Event.find(x => x.ID === S.gen.ev);
    if (e && evCabor(e).indexOf(S.gen.cab) < 0) await api('crud.save', { sheet: 'Event', rec: Object.assign({}, e, { CaborIDs: evCabor(e).concat([S.gen.cab]).join(',') }) });
    closeModal(); toast(r.message, 'ok'); S.ui.katEv = S.gen.ev; S.ui.katCab = S.gen.cab; await reloadAdmin(); mount('a-event', true);
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};

/* ══ VERIFIKASI BERKAS (Verifikator) ══ */
const _rgRender2 = ROUTES['a-reg'].render;
ROUTES['a-reg'].title = 'Verifikasi Berkas';
ROUTES['a-reg'].render = function (el) {
  if (S.ui.rgMode === 'atlet') { _rgRender2(el); return; }
  const f = S.ui.vb = S.ui.vb || { st: 'menunggu', ev: '', q: '' }, q = f.q.toLowerCase(), ak = id => (S.a.Akun || []).find(a => a.ID === id) || {};
  const all = S.a.Pengajuan || [], l = all.filter(g => (!f.ev || g.EventID === f.ev) && (!f.st || (g.StatusBerkas || 'menunggu') === f.st) && (!q || (ak(g.AkunID).Nama + ' ' + g.ID).toLowerCase().includes(q))).sort((a, b) => (a.Waktu < b.Waktu ? -1 : 1) * (f.st === 'menunggu' ? 1 : -1));
  const c = s => all.filter(g => (!f.ev || g.EventID === f.ev) && (g.StatusBerkas || 'menunggu') === s).length;
  el.innerHTML = '<div class="adm-h"><div><h1>Verifikasi berkas pelajar</h1><div class="muted">Periksa keabsahan (akta, rapor/kartu pelajar, NISN, surat sehat). Pendaftaran sah setelah berkas OK dan pembayaran diverifikasi Admin Keuangan.</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="exportReg">' + ic('download') + ' CSV</button></div></div>' +
    '<div class="seg" style="margin-bottom:14px"><button class="on" data-act="rgMode" data-v="peng">Per pengajuan</button><button data-act="rgMode" data-v="atlet">Per atlet</button></div>' +
    '<div class="kpis" style="margin-bottom:14px">' + [['menunggu', 'Antrean periksa', 'gold-t'], ['revisi', 'Menunggu revisi peserta', ''], ['ok', 'Berkas OK', ''], ['ditolak', 'Ditolak', '']].map(x => '<button class="kpi kpi-btn' + (f.st === x[0] ? ' on' : '') + '" data-act="vbSt" data-v="' + x[0] + '"><small>' + x[1] + '</small><b class="' + x[2] + '">' + c(x[0]) + '</b></button>').join('') + '</div>' +
    '<div class="filters"><select class="in" data-ch="vbf" data-k="ev" aria-label="Event">' + selOpts(evOpts(), f.ev, 'Semua event') + '</select><select class="in" data-ch="vbf" data-k="st" aria-label="Status berkas">' + selOpts([['menunggu', 'Antrean periksa'], ['revisi', 'Revisi'], ['ok', 'Berkas OK'], ['ditolak', 'Ditolak']], f.st, 'Semua status') + '</select><input class="in" type="search" placeholder="Cari akun / ID…" data-in="vbq" value="' + esc(f.q) + '"></div>' +
    (l.length ? '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Pengajuan</th><th>Akun</th><th class="r">Atlet</th><th>Berkas</th><th>Pembayaran</th><th>Status</th><th></th></tr></thead><tbody>' + l.map(g => { const a = ak(g.AkunID), kur = S.a.Pendaftaran.filter(r => r.PengajuanID === g.ID).filter(r => dokKurang(S.a.Peserta.find(p => p.ID === r.PesertaID) || {}).length).length; return '<tr><td data-l="Pengajuan"><b class="tab-num">' + esc(g.ID) + '</b><div class="muted" style="font-size:12px">' + esc(g.Waktu) + '</div></td><td data-l="Akun"><b>' + esc(a.Nama || g.AkunID) + '</b><div class="muted" style="font-size:12px">' + esc(TIPE_L[a.Tipe] || '') + ' • ' + esc(a.Wilayah || '') + '</div></td><td data-l="Atlet" class="r tab-num">' + esc(g.JumlahAtlet) + (kur ? '<div class="err-t">' + kur + ' kurang berkas</div>' : '') + '</td><td data-l="Berkas">' + chip(ST_BERKAS, g.StatusBerkas || 'menunggu') + '</td><td data-l="Bayar">' + chip(ST_BAYAR, g.StatusBayar || 'belum') + '</td><td data-l="Status">' + (REG_ST[g.Status] || '') + '</td><td data-l="" class="r"><button class="btn-sk btn-navy btn-sm" data-act="pgDetail" data-id="' + esc(g.ID) + '">' + ic('search') + ' Periksa</button></td></tr>'; }).join('') + '</tbody></table></div></div>' : empty('inbox', 'Tidak ada pengajuan pada filter ini.'));
};
ACT.vbSt = el => { S.ui.vb.st = S.ui.vb.st === el.dataset.v ? '' : el.dataset.v; mount('a-reg', true); };
INP.vbf = el => { S.ui.vb[el.dataset.k] = el.value; mount('a-reg', true); };
INP.vbq = debounce(el => { S.ui.vb.q = el.value; mount('a-reg', true); const i = $('#v-a-reg input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250);
ACT.pgDetail = el => {
  const g = (S.a.Pengajuan || []).find(x => x.ID === el.dataset.id); if (!g) return; const a = (S.a.Akun || []).find(x => x.ID === g.AkunID) || {}, ev = IX.ev[g.EventID] || {};
  const regs = S.a.Pendaftaran.filter(r => r.PengajuanID === g.ID), offs = (S.a.Official || []).filter(o => String(g.OfficialIDs).split(',').indexOf(o.ID) >= 0), tg = (S.a.Tagihan || []).find(t => t.ID === g.TagihanID || t.PengajuanID === g.ID), pb = tg ? (S.a.Pembayaran || []).filter(p => p.TagihanID === tg.ID) : [];
  const canB = ['super', 'pengecek'].indexOf(S.me.role) >= 0;
  modal('Pengajuan ' + g.ID, '<div class="grid g2"><div class="card-sk"><h3>' + esc(a.Nama) + '</h3><div class="sum-row"><span>Jenis akun</span><b>' + esc(TIPE_L[a.Tipe] || a.Tipe) + '</b></div><div class="sum-row"><span>Kontak</span><b>' + esc(a.Email) + ' • ' + esc(a.Telp) + '</b></div><div class="sum-row"><span>Event</span><b>' + esc(ev.Nama || '') + '</b></div><div class="sum-row"><span>Status</span><b>' + chip(ST_BERKAS, g.StatusBerkas || 'menunggu') + ' ' + chip(ST_BAYAR, g.StatusBayar || 'belum') + '</b></div>' + (g.DiperiksaOleh ? '<div class="muted" style="font-size:12px">Diperiksa ' + esc(g.DiperiksaOleh) + ' • ' + esc(g.DiperiksaPada) + '</div>' : '') + '</div>' +
    '<div class="card-sk edge-red"><h3>Invoice & pembayaran</h3>' + (tg ? '<div class="sum-row"><span>' + esc(tg.ID) + '</span><b>' + fmtRp(tg.Jumlah) + '</b></div><div class="sum-row"><span>Status tagihan</span><b><span class="pill ' + (ST_TG[tg.Status] || '') + '">' + esc(tg.Status) + '</span></b></div>' + pb.map(p => '<div class="sum-row"><span>' + esc(p.Status) + ' • ' + esc(String(p.TanggalBayar).slice(0, 16)) + '</span><b>' + fmtRp(p.Jumlah) + '</b></div>').join('') + (pb.filter(p => p.BuktiID).length && S.me.role !== 'pengecek' ? '<div class="doc-grid" style="margin-top:8px">' + Array.from(new Set(pb.map(p => p.BuktiID).filter(Boolean))).map(b => docTile(b, 'Bukti transfer')).join('') + '</div>' : '') + '<p class="muted" style="font-size:12px">Pembayaran diverifikasi oleh Admin Keuangan.</p>' : '<p class="muted">Tagihan belum terbit.</p>') + '</div></div>' +
    '<h3 style="margin:14px 0 6px">Official (' + offs.length + ')</h3><div class="doc-grid">' + offs.map(o => '<div data-who="Official ' + esc(o.Nama) + '" style="display:contents">' + docTile(o.Foto, 'Pas foto · ' + o.Nama + ' (' + (o.WA || '-') + ')', true) + '</div>').join('') + '</div>' +
    '<h3 style="margin:14px 0 6px">Atlet (' + regs.length + ')</h3>' + regs.map(r => { const p = S.a.Peserta.find(x => x.ID === r.PesertaID) || { Nama: r.PesertaID }, u = umurPada(p.TglLahir, ev.TglMulai), tm = parseJ(r.Tim), en = parseJ(r.Entry), ro = parseJ(r.Roster); return '<div class="card-sk" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + esc(p.Nama) + '</b>' + (REG_ST[r.Status] || '') + '</div><div class="muted" style="font-size:12px">NIK ' + esc(p.NIK) + (p.NISN ? ' • NISN ' + esc(p.NISN) : ' • <span class="err-t">tanpa NISN</span>') + (p.NIKKenshi ? ' • KTA ' + esc(p.NIKKenshi) : '') + ' • ' + esc(p.JK === 'P' ? 'Putri' : 'Putra') + ' • lahir ' + esc(p.TempatLahir) + ', ' + esc(fdate(p.TglLahir)) + ' (' + u + ' th) • ' + esc(p.Tingkat) + ' kelas ' + esc(p.Kelas) + (p.Sabuk ? ' • ' + esc(p.Sabuk) : '') + ' • ' + esc(p.SekolahNama) + ' (' + esc(p.Wilayah) + ')' + (p.DojoNama ? ' • ' + esc(p.DojoNama) : '') + (r.Berat ? ' • ' + esc(r.Berat) + ' kg' : '') + '</div><div style="margin-top:6px">' + String(r.KategoriIDs).split(',').map(k => { const kk = katOf(k), why = layak(kk, p, ev, r.Berat); return '<span class="pill ' + (why ? 'pill-bad' : 'pill-gray') + '" title="' + esc(why ? 'Tidak sesuai: ' + why : 'Sesuai syarat') + '">' + esc((kk.Kode || '') + ' ' + nomorNama(kk)) + (tm[k] ? ' · tim ' + esc(tm[k]) : '') + (en[k] ? ' · ' + esc(en[k]) : '') + (ro[k] && ro[k].no ? ' · #' + esc(ro[k].no) : '') + (why ? ' ⚠' : '') + '</span> '; }).join('') + '</div><div data-who="' + esc(p.Nama) + '">' + docsHtml(p) + '</div></div>'; }).join('') +
    (canB ? '<div class="fld"><label for="pgCat">Catatan untuk peserta (wajib untuk revisi/tolak)</label><textarea id="pgCat" class="in" rows="2" placeholder="Cth: Rapor AHMAD buram, unggah ulang halaman identitas.">' + esc(g.StatusBerkas === 'ok' ? '' : g.Catatan) + '</textarea></div>' : ''),
    { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Tutup</button>' + (canB ? '<button class="btn-sk btn-danger" data-act="vbSet" data-id="' + esc(g.ID) + '" data-v="ditolak">' + ic('x-circle') + ' Tolak</button><button class="btn-sk btn-ghost" data-act="vbSet" data-id="' + esc(g.ID) + '" data-v="revisi" style="color:var(--revisi-fg)">' + ic('arrow-counterclockwise') + ' Minta revisi</button><button class="btn-sk btn-green" data-act="vbSet" data-id="' + esc(g.ID) + '" data-v="ok">' + ic('check2-circle') + ' Berkas OK</button>' : '') + (S.me.role === 'super' && g.Status !== 'disetujui' ? '<button class="btn-sk btn-navy" data-act="pgSet" data-id="' + esc(g.ID) + '" data-v="disetujui" title="Sahkan berkas & pembayaran sekaligus">' + ic('shield-check') + ' Sahkan manual</button>' : '') });
  docLoad();
};
ACT.vbSet = el => {
  const id = el.dataset.id, st = el.dataset.v, cat = (($('#pgCat') || {}).value || '').trim();
  if ((st === 'revisi' || st === 'ditolak') && !cat) { toast('Tulis catatan untuk peserta.', 'bad'); $('#pgCat').focus(); return; }
  const g = S.a.Pengajuan.find(x => x.ID === id), prev = Object.assign({}, g); closeModal();
  g.StatusBerkas = st; if (cat) g.Catatan = cat; afterLocal();
  persist('berkas.status', { id, status: st, catatan: cat }, { rollback: () => { Object.assign(g, prev); afterLocal(); }, ok: r => { toast(r.message, 'ok'); reloadAdmin(); } });
};

/* ══ KEUANGAN & TAGIHAN (Admin Keuangan) ══ */
ROUTES['a-keu'] = {
  admin: true, roles: ['super', 'keuangan'], title: 'Keuangan & Tagihan',
  render(el) {
    const f = S.ui.keu = S.ui.keu || { tab: 'antrean', ev: '', st: '', q: '' }, T = (S.a.Tagihan || []).filter(t => !f.ev || t.EventID === f.ev), P = S.a.Pembayaran || [];
    const sum = (arr, k) => arr.reduce((a, x) => a + num(x[k]), 0), aktif = T.filter(t => t.Status !== 'Batal'), lunas = T.filter(t => t.Status === 'Lunas'), blm = T.filter(t => t.Status === 'Belum Bayar' || t.Status === 'Terlambat'), tlt = T.filter(t => t.Status === 'Terlambat');
    const tIds = {}; T.forEach(t => tIds[t.ID] = 1); const grp = {}; P.filter(p => p.Status === 'Menunggu' && tIds[p.TagihanID]).forEach(p => (grp[p.GrupBayar] = grp[p.GrupBayar] || []).push(p));
    const masuk = P.filter(p => p.Status === 'Terverifikasi' && tIds[p.TagihanID]);
    el.innerHTML = '<div class="adm-h"><div><h1>Keuangan & tagihan</h1><div class="muted">Verifikasi per bukti (semua-atau-tidak) • satu klik = satu nomor kwitansi ber-QR.</div></div><div class="adm-actions"><select class="in" style="max-width:300px" data-ch="keuF" data-k="ev" aria-label="Event">' + selOpts(evOpts(), f.ev, 'Semua event') + '</select><button class="btn-sk btn-ghost" data-act="keuXls">' + ic('file-earmark-spreadsheet') + ' Excel</button></div></div>' +
      '<div class="kpis" style="margin-bottom:14px"><div class="kpi" style="border-left:3px solid var(--ok-fg)"><small>Uang masuk (terverifikasi)</small><b style="font-size:24px">' + fmtRp(sum(masuk, 'Jumlah')) + '</b><span class="muted" style="font-size:12px">' + lunas.length + ' tagihan lunas</span></div><div class="kpi" style="border-left:3px solid var(--gold)"><small>Antrean verifikasi</small><b class="gold-t">' + Object.keys(grp).length + ' bukti</b><span class="muted" style="font-size:12px">' + fmtRp(sum([].concat.apply([], Object.values(grp)), 'Jumlah')) + '</span></div><div class="kpi"><small>Piutang (belum bayar)</small><b style="font-size:24px">' + fmtRp(sum(blm, 'Jumlah')) + '</b><span class="muted" style="font-size:12px">' + blm.length + ' tagihan • ' + tlt.length + ' terlambat</span></div><div class="kpi"><small>Total tagihan terbit</small><b style="font-size:24px">' + fmtRp(sum(aktif, 'Jumlah')) + '</b><span class="muted" style="font-size:12px">potongan ' + fmtRp(sum(aktif, 'Potongan')) + '</span></div></div>' +
      '<div class="tabs" role="tablist">' + [['antrean', 'Antrean verifikasi', 'hourglass-split'], ['tagihan', 'Daftar tagihan', 'receipt'], ['bayar', 'Riwayat pembayaran', 'clock-history'], ['pengingat', 'Pengingat & tagihan manual', 'bell']].map(t => '<button role="tab" class="' + (f.tab === t[0] ? 'on' : '') + '" data-act="keuTab" data-v="' + t[0] + '">' + ic(t[2]) + ' ' + t[1] + (t[0] === 'antrean' && Object.keys(grp).length ? ' <span class="pill pill-warn" style="height:20px">' + Object.keys(grp).length + '</span>' : '') + '</button>').join('') + '</div><div id="keuBody"></div>';
    keuBody(grp);
  }
};
const akunOf = id => (S.a.Akun || []).find(a => a.ID === id) || { Nama: id };
const tgOf = id => (S.a.Tagihan || []).find(t => t.ID === id) || {};
function keuBody(grp) {
  const b = $('#keuBody'); if (!b) return; const f = S.ui.keu, q = (f.q || '').toLowerCase(), P = S.a.Pembayaran || [];
  if (f.tab === 'antrean') {
    const g = Object.keys(grp).map(k => grp[k]).sort((a, c) => a[0].TanggalBayar < c[0].TanggalBayar ? -1 : 1);
    b.innerHTML = g.length ? g.map(rows => { const a = akunOf(rows[0].SubjekID), tot = rows.reduce((z, r) => z + num(r.Jumlah), 0), tag = rows.reduce((z, r) => z + num(tgOf(r.TagihanID).Jumlah), 0); return '<div class="card-sk q-card"><div class="q-bukti" data-who="Bukti ' + esc(a.Nama) + '">' + docTile(rows[0].BuktiID, 'Bukti transfer') + '</div><div style="flex:1;min-width:240px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>' + esc(a.Nama) + '</b><div class="muted" style="font-size:12px">' + esc(TIPE_L[a.Tipe] || '') + ' • ' + esc(a.Email || '') + '</div></div><div style="text-align:right"><b class="score" style="font-size:26px">' + fmtRp(tot) + '</b><div class="muted" style="font-size:12px">' + esc(rows[0].Metode) + (rows[0].NoReferensi ? ' • ref ' + esc(rows[0].NoReferensi) : '') + ' • ' + esc(String(rows[0].TanggalBayar).slice(0, 16)) + '</div></div></div>' +
      '<div class="tbl-scroll" style="margin:8px 0"><table class="t"><tbody>' + rows.map(r => { const t = tgOf(r.TagihanID); return '<tr><td><b>' + esc(t.NamaTagihan || r.TagihanID) + '</b><div class="muted tab-num" style="font-size:12px">' + esc(t.ID) + '</div></td><td class="r tab-num">' + fmtRp(t.Jumlah) + '</td></tr>'; }).join('') + '</tbody></table></div>' + (tot !== tag ? '<div class="' + (tot < tag ? 'err-t' : 'muted') + '" style="font-size:13px">' + ic('info-circle') + ' Transfer ' + fmtRp(tot) + ' vs tagihan ' + fmtRp(tag) + (tot > tag ? ' (kelebihan ' + fmtRp(tot - tag) + ' dicatat)' : '') + '</div>' : '<div class="ok-t" style="font-size:13px">' + ic('check-circle') + ' Nominal sesuai tagihan</div>') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn-sk btn-green" data-act="byTerima" data-id="' + esc(rows[0].GrupBayar) + '">' + ic('check2-circle') + ' Terima & terbitkan kwitansi</button><button class="btn-sk btn-ghost" data-act="byTolak" data-id="' + esc(rows[0].GrupBayar) + '" style="color:var(--danger)">' + ic('x-circle') + ' Tolak bukti</button></div></div></div>'; }).join('') : empty('check2-all', 'Tidak ada bukti yang menunggu verifikasi.');
    docLoad(b); return;
  }
  if (f.tab === 'tagihan') {
    const l = (S.a.Tagihan || []).filter(t => (!f.ev || t.EventID === f.ev) && (!f.st || t.Status === f.st) && (!q || (akunOf(t.SubjekID).Nama + ' ' + t.ID + ' ' + t.NamaTagihan).toLowerCase().includes(q))).sort((a, c) => String(a.JatuhTempo).localeCompare(String(c.JatuhTempo)));
    b.innerHTML = '<div class="filters"><select class="in" data-ch="keuF" data-k="st" aria-label="Status">' + selOpts(Object.keys(ST_TG).map(s => [s, s]), f.st, 'Semua status') + '</select><input class="in" type="search" placeholder="Cari akun / tagihan…" data-in="keuQ" value="' + esc(f.q || '') + '"></div>' +
      (l.length ? '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Tagihan</th><th>Akun</th><th class="r">Jumlah</th><th>Jatuh tempo</th><th>Status</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(t => { const ub = t.Status === 'Belum Bayar' || t.Status === 'Terlambat' || t.Status === 'Gratis'; return '<tr><td data-l="Tagihan"><b>' + esc(t.NamaTagihan) + '</b><div class="muted tab-num" style="font-size:12px">' + esc(t.ID) + ' • ' + esc(t.KodeTagihan) + '</div></td><td data-l="Akun">' + esc(akunOf(t.SubjekID).Nama) + '</td><td data-l="Jumlah" class="r"><b class="tab-num">' + fmtRp(t.Jumlah) + '</b>' + (num(t.Potongan) ? '<div class="muted" style="font-size:12px">pot. ' + fmtRp(t.Potongan) + ' • ' + esc(t.AlasanPotongan) + '</div>' : '') + '</td><td data-l="Jatuh tempo">' + esc(fdate(t.JatuhTempo)) + '</td><td data-l="Status"><span class="pill ' + (ST_TG[t.Status] || '') + '">' + esc(t.Status) + '</span></td><td data-l="" class="r" style="white-space:nowrap"><button class="icon-btn" data-act="tgInvAdm" data-id="' + esc(t.ID) + '" aria-label="Invoice" title="Invoice PDF">' + ic('file-earmark-pdf') + '</button>' + (ub ? '<button class="icon-btn" data-act="tgUbah" data-id="' + esc(t.ID) + '" aria-label="Potongan / jatuh tempo" title="Potongan / jatuh tempo">' + ic('percent') + '</button><button class="icon-btn" style="color:var(--danger)" data-act="tgBatal" data-id="' + esc(t.ID) + '" aria-label="Batalkan" title="Batalkan">' + ic('slash-circle') + '</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : empty('receipt', 'Tidak ada tagihan.'));
    return;
  }
  if (f.tab === 'bayar') {
    const g = {}; P.forEach(p => { if (f.ev && tgOf(p.TagihanID).EventID !== f.ev) return; (g[p.GrupBayar] = g[p.GrupBayar] || []).push(p); });
    const l = Object.values(g).filter(rows => !q || (akunOf(rows[0].SubjekID).Nama + ' ' + rows[0].NoKwitansi).toLowerCase().includes(q)).sort((a, c) => String(c[0].TanggalBayar).localeCompare(String(a[0].TanggalBayar)));
    b.innerHTML = '<div class="filters"><input class="in" type="search" placeholder="Cari akun / no. kwitansi…" data-in="keuQ" value="' + esc(f.q || '') + '"></div>' + (l.length ? '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Waktu</th><th>Akun</th><th class="r">Jumlah</th><th>Status</th><th>Kwitansi</th><th></th></tr></thead><tbody>' + l.map(rows => { const r = rows[0]; return '<tr><td data-l="Waktu" class="tab-num">' + esc(String(r.TanggalBayar).slice(0, 16)) + '</td><td data-l="Akun"><b>' + esc(akunOf(r.SubjekID).Nama) + '</b><div class="muted" style="font-size:12px">' + rows.length + ' tagihan • ' + esc(r.Metode) + '</div></td><td data-l="Jumlah" class="r tab-num">' + fmtRp(rows.reduce((z, x) => z + num(x.Jumlah), 0)) + '</td><td data-l="Status"><span class="pill ' + (r.Status === 'Terverifikasi' ? 'pill-ok' : r.Status === 'Ditolak' ? 'pill-bad' : 'pill-up') + '">' + esc(r.Status) + '</span>' + (r.Catatan ? '<div class="muted" style="font-size:12px">' + esc(r.Catatan) + '</div>' : '') + '</td><td data-l="Kwitansi" class="tab-num">' + esc(r.NoKwitansi || '—') + '<div class="muted" style="font-size:12px">' + esc(r.VerifiedBy || '') + '</div></td><td data-l="" class="r">' + (r.NoKwitansi ? '<button class="btn-sk btn-ghost btn-sm" data-act="kwAdm" data-id="' + esc(r.GrupBayar) + '">' + ic('download') + ' PDF</button>' : '') + (r.BuktiID ? '<button class="icon-btn" data-act="rgBukti" data-f="' + esc(r.BuktiID) + '" aria-label="Lihat bukti">' + ic('image') + '</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : empty('clock-history', 'Belum ada pembayaran.'));
    return;
  }
  b.innerHTML = '<div class="grid g2" style="align-items:start"><div class="card-sk"><h3>' + ic('bell') + ' Pengingat jatuh tempo</h3><p class="muted" style="font-size:13px">Email otomatis H-3 dan H-0 setiap pagi pukul 07.00 untuk tagihan Belum Bayar; tagihan lewat jatuh tempo ditandai Terlambat. Jalankan manual bila perlu.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-sk btn-ghost" data-act="remRun" data-v="preview">' + ic('eye') + ' Pratinjau</button><button class="btn-sk btn-navy" data-act="remRun" data-v="kirim">' + ic('send') + ' Kirim sekarang</button></div><div id="remOut" style="margin-top:10px"></div></div>' +
    '<div class="card-sk"><h3>' + ic('plus-circle') + ' Terbitkan tagihan manual</h3><p class="muted" style="font-size:13px">Untuk biaya tambahan (official tambahan, denda, pengganti ID card).</p><div class="fld"><label for="tmA">Akun</label><select id="tmA" class="in">' + selOpts((S.a.Akun || []).slice().sort((a, c) => a.Nama.localeCompare(c.Nama)).map(a => [a.ID, a.Nama + ' (' + a.Tipe + ')']), '', 'Pilih akun') + '</select></div><div class="fld"><label for="tmE">Event</label><select id="tmE" class="in">' + selOpts(evOpts(), f.ev, 'Tanpa event') + '</select></div><div class="grid g2"><div class="fld"><label for="tmN">Nama tagihan</label><input id="tmN" class="in" placeholder="Cth: Official tambahan"></div><div class="fld"><label for="tmJ">Jumlah (Rp)</label><input id="tmJ" class="in tab-num" inputmode="numeric"></div></div><div class="grid g2"><div class="fld"><label for="tmT">Jatuh tempo</label><input id="tmT" type="date" class="in"></div><div class="fld"><label for="tmK">Kode (opsional)</label><input id="tmK" class="in"></div></div><button class="btn-sk btn-red" data-act="tmSave">' + ic('receipt') + ' Terbitkan</button></div></div>';
}
ACT.keuTab = el => { S.ui.keu.tab = el.dataset.v; S.ui.keu.q = ''; mount('a-keu', true); };
INP.keuF = el => { S.ui.keu[el.dataset.k] = el.value; mount('a-keu', true); };
INP.keuQ = debounce(el => { S.ui.keu.q = el.value; mount('a-keu', true); const i = $('#v-a-keu input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250);
ACT.byTerima = el => { const g = el.dataset.id; confirmBox('Terima pembayaran ini? Semua tagihan dalam bukti ini menjadi LUNAS dan satu nomor kwitansi diterbitkan.', () => { const prev = (S.a.Pembayaran || []).filter(p => p.GrupBayar === g).map(p => Object.assign({}, p)); (S.a.Pembayaran || []).forEach(p => { if (p.GrupBayar === g) p.Status = 'Terverifikasi'; }); afterLocal(); persist('bayar.verify', { grup: g, aksi: 'terima' }, { rollback: () => { S.a.Pembayaran = S.a.Pembayaran.map(p => prev.find(x => x.ID === p.ID) || p); afterLocal(); }, ok: r => { toast(r.message, 'ok'); reloadAdmin(); } }); }, 'Ya, terima', false); };
ACT.byTolak = el => { S.byG = el.dataset.id; modal('Tolak bukti pembayaran', '<p class="muted">Tagihan kembali ke Belum Bayar dan peserta diminta mengunggah ulang.</p><div class="fld"><label for="byCat">Alasan penolakan</label><textarea id="byCat" class="in" rows="3" placeholder="Cth: nominal tidak sesuai / bukti tidak terbaca / rekening tujuan salah"></textarea></div>', { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-danger" data-act="byTolakGo">Tolak bukti</button>' }); };
ACT.byTolakGo = () => { const c = $('#byCat').value.trim(); if (!c) { toast('Isi alasan.', 'bad'); return; } closeModal(); persist('bayar.verify', { grup: S.byG, aksi: 'tolak', catatan: c }, { ok: r => { toast(r.message, 'ok'); reloadAdmin(); } }); };
ACT.tgUbah = el => { const t = tgOf(el.dataset.id); S.tgU = t.ID; modal('Potongan & jatuh tempo — ' + t.ID, '<p><b>' + esc(t.NamaTagihan) + '</b> • ' + esc(akunOf(t.SubjekID).Nama) + '<br><span class="muted">Jumlah asal ' + fmtRp(t.JumlahAsal || t.Jumlah) + '</span></p><div class="grid g2"><div class="fld"><label for="tuT">Jenis potongan</label><select id="tuT" class="in">' + selOpts([['nominal', 'Nominal (Rp)'], ['persen', 'Persen (%)'], ['gratis', 'Gratis / beasiswa penuh']], 'nominal', '') + '</select></div><div class="fld"><label for="tuV">Nilai</label><input id="tuV" class="in tab-num" inputmode="decimal" value="' + esc(num(t.Potongan) || '') + '"></div></div><div class="fld"><label for="tuA">Alasan potongan</label><input id="tuA" class="in" value="' + esc(t.AlasanPotongan || '') + '" placeholder="Cth: beasiswa prestasi, early bird"></div><div class="fld"><label for="tuJ">Jatuh tempo</label><input id="tuJ" type="date" class="in" value="' + esc(t.JatuhTempo) + '"></div>', { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="tgUbahGo">Simpan</button>' }); };
ACT.tgUbahGo = () => { const d = { id: S.tgU, tipe: $('#tuT').value, potongan: $('#tuV').value, alasan: $('#tuA').value, jatuhTempo: $('#tuJ').value }; closeModal(); persist('tagihan.ubah', d, { ok: r => { toast(r.message, 'ok'); reloadAdmin(); } }); };
ACT.tgBatal = el => { S.tgU = el.dataset.id; modal('Batalkan tagihan', '<div class="fld"><label for="tbA">Alasan pembatalan</label><input id="tbA" class="in"></div>', { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Kembali</button><button class="btn-sk btn-danger" data-act="tgBatalGo">Batalkan tagihan</button>' }); };
ACT.tgBatalGo = () => { const a = $('#tbA').value.trim(); if (!a) { toast('Isi alasan.', 'bad'); return; } closeModal(); persist('tagihan.batal', { id: S.tgU, alasan: a }, { ok: r => { toast(r.message, 'ok'); reloadAdmin(); } }); };
ACT.tgInvAdm = async el => { const t = tgOf(el.dataset.id), d = busy(el, ''); try { saveBlob(await invoicePdf(t, akunOf(t.SubjekID)), 'Invoice_' + t.ID + '.pdf'); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };
ACT.kwAdm = async el => { const d = busy(el, '…'); try { const r = await api('kwitansi.data', { grup: el.dataset.id }); if (!r.success) { toast(r.message, 'bad'); return; } saveBlob(await kwitansiPdf(r.data), r.data.no + '.pdf'); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };
ACT.remRun = el => { const m = el.dataset.v, done = busy(el, '…'); const go = () => persist('reminder.run', { mode: m }, { ok: r => { done(); toast(r.message, 'ok'); const o = $('#remOut'); if (o) o.innerHTML = r.data.pengingat.length ? '<ul style="padding-left:18px">' + r.data.pengingat.map(x => '<li>' + esc(x.jenis) + ' • ' + esc(x.nama) + ' • ' + fmtRp(x.jumlah) + ' • ' + esc(fdate(x.jatuhTempo)) + '</li>').join('') + '</ul>' : '<p class="muted">Tidak ada tagihan H-3/H-0 hari ini.</p>'; if (m === 'kirim') reloadAdmin(); }, rollback: done }); if (m === 'kirim') { done(); confirmBox('Kirim email pengingat sekarang?', () => persist('reminder.run', { mode: m }, { ok: r => toast(r.message, 'ok') }), 'Kirim', false); } else go(); };
ACT.tmSave = el => { const d = { akunId: $('#tmA').value, eventId: $('#tmE').value, nama: $('#tmN').value, jumlah: $('#tmJ').value, jatuhTempo: $('#tmT').value, kode: $('#tmK').value }; if (!d.akunId || !d.nama || !d.jumlah) { toast('Lengkapi akun, nama, dan jumlah.', 'bad'); return; } const done = busy(el, 'Menyimpan…'); persist('tagihan.terbit', d, { ok: r => { done(); toast(r.message, 'ok'); reloadAdmin(); }, rollback: done }); };
/* — Excel keuangan: tautan bukti transfer (v5.3.2) —
   Tautan membuka berkas di Google Drive. Folder "Bukti_Pembayaran" sengaja TIDAK dipublikasikan (rekening & nama peserta),
   jadi hanya akun Google yang punya akses ke folder itu (pemilik / yang diberi izin) yang bisa membukanya. */
const LK_BUKTI = 'Link Bukti Transfer';
const urlBukti = id => id ? 'https://drive.google.com/file/d/' + encodeURIComponent(id) + '/view' : '';
const RANK_BYR = { Terverifikasi: 3, Menunggu: 2, Ditolak: 1 };
/** Ringkas semua pembayaran satu tagihan → bukti yang paling relevan (terverifikasi > menunggu > ditolak, lalu terbaru). */
function ringkasBukti(list) {
  if (!list || !list.length) return { status: 'Belum ada pembayaran', tgl: '', n: 0, url: '' };
  const urut = (a, b) => (RANK_BYR[b.Status] || 0) - (RANK_BYR[a.Status] || 0) || String(b.TanggalBayar || '').localeCompare(String(a.TanggalBayar || '')), ada = list.filter(p => p.BuktiID).sort(urut), best = ada[0] || list.slice().sort(urut)[0];
  return { status: best.Status + (best.BuktiID ? '' : ' (tanpa berkas bukti' + (best.Metode ? ' — ' + best.Metode : '') + ')'), tgl: String(best.TanggalBayar || '').slice(0, 16), n: new Set(ada.map(p => p.BuktiID)).size, url: urlBukti(best.BuktiID) };
}
/** Jadikan sel kolom `kolom` tautan yang bisa diklik & atur lebar kolom. */
function xlsRapi(X, ws, kolom) {
  if (!ws || !ws['!ref']) return; const r = X.utils.decode_range(ws['!ref']), lebar = [];
  for (let c = r.s.c; c <= r.e.c; c++) {
    const h = ws[X.utils.encode_cell({ r: 0, c })]; let w = h ? String(h.v).length : 8;
    for (let i = 1; i <= r.e.r; i++) { const x = ws[X.utils.encode_cell({ r: i, c })]; if (!x || x.v == null) continue; if (h && h.v === kolom && /^https?:/.test(String(x.v))) { x.l = { Target: String(x.v), Tooltip: 'Buka bukti transfer' }; w = Math.max(w, 24); } else w = Math.max(w, Math.min(40, String(x.v).length)); }
    lebar.push({ wch: Math.min(60, w + 2) });
  }
  ws['!cols'] = lebar;
}
ACT.keuXls = async el => {
  const d = busy(el, '…'); try {
    const X = await needLib('xlsx'), k0 = S.ui.keu || {}, dariLap = !!el.closest('#v-a-laporan'), f = { ev: dariLap ? ((S.ui.lap || {}).ev || '') : (k0.ev || '') }, T = (S.a.Tagihan || []).filter(t => !f.ev || t.EventID === f.ev), wb = X.utils.book_new(), byT = {};
    (S.a.Pembayaran || []).forEach(p => (byT[p.TagihanID] = byT[p.TagihanID] || []).push(p));
    const tg = X.utils.json_to_sheet(T.length ? T.map(t => { const b = ringkasBukti(byT[t.ID]); return { ID: t.ID, Akun: akunOf(t.SubjekID).Nama, Event: (IX.ev[t.EventID] || {}).Nama || '', Tagihan: t.NamaTagihan, Kode: t.KodeTagihan, JumlahAsal: num(t.JumlahAsal), Potongan: num(t.Potongan), Jumlah: num(t.Jumlah), Alasan: t.AlasanPotongan, Status: t.Status, Terbit: t.TanggalTerbit, JatuhTempo: t.JatuhTempo, Lunas: t.TanggalLunas, 'Status Bukti': b.status, 'Tgl Bukti': b.tgl, 'Jumlah Bukti': b.n, [LK_BUKTI]: b.url }; }) : [{ Info: 'Tidak ada tagihan' }]);
    xlsRapi(X, tg, LK_BUKTI); X.utils.book_append_sheet(wb, tg, 'Tagihan');
    const PB = (S.a.Pembayaran || []).filter(p => !f.ev || tgOf(p.TagihanID).EventID === f.ev);
    const pb = X.utils.json_to_sheet(PB.length ? PB.map(p => ({ ID: p.ID, Grup: p.GrupBayar, Kwitansi: p.NoKwitansi, Akun: akunOf(p.SubjekID).Nama, Tagihan: p.TagihanID, Jumlah: num(p.Jumlah), Metode: p.Metode, Ref: p.NoReferensi, Status: p.Status, Dibayar: p.TanggalBayar, Verifikator: p.VerifiedBy, Diverifikasi: p.VerifiedAt, Catatan: p.Catatan, [LK_BUKTI]: urlBukti(p.BuktiID) })) : [{ Info: 'Tidak ada pembayaran' }]);
    xlsRapi(X, pb, LK_BUKTI); X.utils.book_append_sheet(wb, pb, 'Pembayaran');
    const ev = f.ev ? (IX.ev[f.ev] || {}).Nama || f.ev : 'Semua event', info = X.utils.aoa_to_sheet([['Rekap keuangan — ' + (set('nama_situs') || SITE)], ['Event', ev], ['Jumlah tagihan', T.length], ['Jumlah pembayaran', PB.length], ['Diunduh', new Date().toLocaleString('id-ID') + ' oleh ' + (S.me.nama || S.me.email || '')], ['Kolom "' + LK_BUKTI + '"', 'Membuka berkas bukti yang diunggah peserta di Google Drive. Berkas tidak dipublikasikan demi privasi, jadi hanya akun Google yang punya akses ke folder "Bukti_Pembayaran" yang dapat membukanya (pemilik Drive atau akun yang dibagikan folder itu).'], ['Kosong?', 'Tagihan belum dibayar, atau dilunasi manual / lewat Lynk.id tanpa berkas bukti (lihat kolom "Status Bukti").'], ['Satu bukti, banyak tagihan', 'Satu bukti transfer dapat melunasi beberapa tagihan sekaligus; tautan yang sama muncul di tiap tagihan itu (kolom Grup di sheet Pembayaran).']]);
    info['!cols'] = [{ wch: 28 }, { wch: 100 }]; X.utils.book_append_sheet(wb, info, 'Catatan');
    saveBlob(new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/octet-stream' }), 'Keuangan_' + today() + '.xlsx');
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};

/* ══ SKOR LAPANGAN (Field of Play) — 4 format hasil ══ */
ROUTES['a-skor'] = {
  admin: true, roles: ['super', 'pengisi'], title: 'Skor Lapangan',
  render(el) {
    const f = S.ui.fop = S.ui.fop || {}; if (f.ev === undefined) f.ev = (activeEvent() || {}).ID || '';
    const kats = S.a.Kategori.filter(k => k.EventID === f.ev && (!f.cab || k.CaborID === f.cab)).sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999)); if (f.kat && !kats.some(k => k.ID === f.kat)) f.kat = '';
    const cabs = cabOpts().filter(c => S.a.Kategori.some(k => k.EventID === f.ev && k.CaborID === c[0]));
    el.innerHTML = '<div class="adm-h"><div><h1>Skor lapangan (FOP)</h1><div class="muted">Start list, seeding, bagan, nilai juri, dan klasemen grup. Hasil langsung tampil di situs publik.</div></div></div><div class="filters"><select class="in" data-ch="fopF" data-k="ev" aria-label="Event">' + selOpts(evOpts(), f.ev, 'Pilih event') + '</select><select class="in" data-ch="fopF" data-k="cab" aria-label="Cabor">' + selOpts(cabs, f.cab, 'Semua cabor') + '</select><select class="in" data-ch="fopF" data-k="kat" aria-label="Nomor">' + selOpts(kats.map(k => [k.ID, (k.Kode ? k.Kode + ' · ' : '') + nomorNama(k) + (k.Grup ? ' — ' + k.Grup : '') + ' [' + fmtOf(k) + ']']), f.kat, 'Pilih nomor pertandingan') + '</select></div><div id="fopBody"></div>';
    fopBody();
  }
};
INP.fopF = el => { S.ui.fop[el.dataset.k] = el.value; if (el.dataset.k === 'ev') { S.ui.fop.cab = ''; S.ui.fop.kat = ''; } if (el.dataset.k === 'cab') S.ui.fop.kat = ''; mount('a-skor', true); };
function fopBody() {
  const b = $('#fopBody'); if (!b) return; const f = S.ui.fop;
  if (!f.kat) { b.innerHTML = empty('stopwatch', 'Pilih nomor pertandingan untuk mulai.'); return; }
  const k = katOf(f.kat), fm = fmtOf(k), en = entriesOf(k.ID, true, f.incl), sk = (S.a.Skor || []).filter(x => x.KategoriID === k.ID), ms = S.a.Pertandingan.filter(m => m.KategoriID === k.ID);
  const head = '<div class="card-sk fop-head"><div style="flex:1;min-width:220px">' + cabPill(cabOf(k)) + ' <span class="pill pill-gray">' + ic(FMT_I[fm]) + ' ' + esc(FMT_L[fm]) + '</span><h2 style="margin-top:6px">' + esc(nomorNama(k)) + '</h2><div class="muted">' + esc([k.Grup, k.Gender === 'L' ? 'Putra' : k.Gender === 'P' ? 'Putri' : 'Campuran'].filter(Boolean).join(' • ')) + ' • ' + en.length + ' entri sah</div></div><div class="adm-actions"><label class="chk" style="font-size:13px"><input type="checkbox" data-ch="fopIncl"' + (f.incl ? ' checked' : '') + '><span>Ikutkan yang belum sah</span></label><button class="btn-sk btn-gold" data-act="fopPodium">' + ic('trophy') + ' Tetapkan podium</button><button class="btn-sk btn-ghost" data-act="tyNomor">' + ic('tv') + ' Tayangkan nomor ini</button><button class="btn-sk btn-ghost" data-nav="jadwal" data-id="' + esc(k.ID) + '">' + ic('eye') + ' Lihat publik</button></div></div>';
  let body = '';
  if (fm === 'terukur') body = fopTerukur(k, en, sk);
  else if (fm === 'skor') body = fopSkor(k, en, sk);
  else if (fm === 'liga') body = fopLiga(k, en, ms);
  else body = fopBracket(k, en, ms);
  b.innerHTML = head + body;
}
INP.fopIncl = el => { S.ui.fop.incl = el.checked; fopBody(); };
const LANE_ORDER = L => { const c = Math.ceil(L / 2), o = [c]; for (let i = 1; o.length < L; i++) { if (c + i <= L) o.push(c + i); if (c - i >= 1 && o.length < L) o.push(c - i); } return o; };
function seedEntries(k, en) {
  const st = satuanOf(k), asc = arahOf(k) === 'asc', v = e => { const x = hasilNumC(e.entry, st); return x === '' ? null : x; };
  return en.slice().sort((a, b) => { const x = v(a), y = v(b); if (x === null && y === null) return a.nama.localeCompare(b.nama); if (x === null) return 1; if (y === null) return -1; return asc ? x - y : y - x; });
}
function heatPlan(n, L) { const H = Math.max(1, Math.ceil(n / L)), sz = Array(H).fill(L); sz[0] = n - L * (H - 1); if (H > 1 && sz[0] < 3) { const need = 3 - sz[0]; sz[0] += need; sz[1] -= need; } return sz; }
function fopTerukur(k, en, sk) {
  const lane = satuanOf(k) === 'waktu', L = +(k.Lintasan || 8) || 8;
  const tools = '<div class="adm-actions" style="margin:12px 0"><button class="btn-sk btn-navy" data-act="slGen">' + ic('shuffle') + ' ' + (sk.length ? 'Buat ulang start list' : 'Buat start list (seeding)') + '</button>' + '<button class="btn-sk btn-ghost" data-act="manOpen">' + ic('sliders') + ' Atur manual</button>' + (sk.length ? '<button class="btn-sk btn-ghost" data-act="slPrint">' + ic('printer') + ' Cetak start list</button><button class="btn-sk btn-ghost" style="color:var(--danger)" data-act="slClear">' + ic('trash3') + ' Hapus</button>' : '') + '<span class="muted" style="font-size:12px;align-self:center">' + (lane ? 'Seeding lintasan ' + L + ' jalur: tercepat di seri terakhir, lintasan tengah (' + LANE_ORDER(L).join('-') + ').' : 'Urutan tampil: entry terendah tampil lebih dulu.') + '</span></div>';
  if (!sk.length) return tools + (en.length ? '<div class="card-sk"><h3>Entri (' + en.length + ')</h3><div class="tbl-scroll"><table class="t"><thead><tr><th>#</th><th>Atlet / tim</th><th>Instansi</th><th class="r">Entry</th></tr></thead><tbody>' + seedEntries(k, en).map((e, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(e.nama) + '</td><td class="muted">' + esc(e.inst) + '</td><td class="r tab-num">' + esc(e.entry || 'NT') + '</td></tr>').join('') + '</tbody></table></div></div>' : empty('people', 'Belum ada entri sah untuk nomor ini.'));
  const rows = sk.slice().sort((a, b) => (+a.Seri - +b.Seri) || (+a.Lintasan - +b.Lintasan));
  return tools + '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t fop-t"><thead><tr><th>Seri</th><th>' + (lane ? 'Lint.' : 'Urut') + '</th><th>Atlet / tim</th><th class="r">Entry</th><th>Hasil</th><th>Status</th><th class="r">Rank</th></tr></thead><tbody>' + rows.map(x => '<tr data-id="' + esc(x.ID) + '"' + (x.Rank === '1' ? ' class="top1"' : '') + '><td class="tab-num">' + esc(x.Seri) + '</td><td class="tab-num">' + esc(x.Lintasan) + '</td><td><b>' + esc(skNama(x)) + '</b><div class="muted" style="font-size:12px">' + esc(entryInst(x.PesertaID)) + '</div></td><td class="r tab-num">' + esc(x.Entry || 'NT') + '</td><td><input class="in tab-num sk-h" style="min-width:110px" value="' + esc(x.Hasil) + '" placeholder="' + esc(entryPh(k).split(' — ')[0]) + '" aria-label="Hasil ' + esc(skNama(x)) + '"></td><td><select class="in sk-s" aria-label="Status">' + selOpts([['OK', 'OK'], ['DQ', 'DQ'], ['DNS', 'DNS'], ['DNF', 'DNF'], ['NM', 'NM']], x.Status || 'OK', '') + '</select></td><td class="r">' + (x.Rank ? '<b>' + esc(x.Rank) + '</b>' : '—') + (x.Rekor ? ' <span class="mr">MR</span>' : '') + '</td></tr>').join('') + '</tbody></table></div></div><div class="sticky-save"><button class="btn-sk btn-red" data-act="skSave">' + ic('cloud-arrow-up') + ' Simpan & publikasikan hasil</button></div>';
}
function slPlan(k, en) {
  const lane = satuanOf(k) === 'waktu', L = +(k.Lintasan || 8) || 8, s = seedEntries(k, en), rows = [];
  if (lane) { const sz = heatPlan(s.length, L), H = sz.length; let i = 0; for (let h = H; h >= 1; h--) { const grp = s.slice(i, i + sz[h - 1]); i += sz[h - 1]; const lo = LANE_ORDER(L); grp.forEach((e, j) => rows.push({ e, Seri: String(h), Lintasan: String(lo[j]) })); } }
  else s.slice().reverse().forEach((e, j) => rows.push({ e, Seri: '1', Lintasan: String(j + 1) }));
  return rows;
}
ACT.slGen = () => {
  const k = katOf(S.ui.fop.kat), en = entriesOf(k.ID, true, S.ui.fop.incl); if (!en.length) { toast('Belum ada entri.', 'bad'); return; }
  const ada = (S.a.Skor || []).some(x => x.KategoriID === k.ID && x.Hasil);
  const go = () => {
    const rows = slPlan(k, en);
    const recs = rows.map(r => ({ PesertaID: r.e.key, Tim: r.e.members.length > 1 || /^T:/.test(r.e.key) ? r.e.nama : '', Fase: 'final', Seri: r.Seri, Lintasan: r.Lintasan, Entry: r.e.entry || '', Hasil: '', Status: 'OK' }));
    persist('skor.save', { kategoriId: k.ID, replace: true, rows: recs }, { ok: r => { S.a.Skor = (S.a.Skor || []).filter(x => x.KategoriID !== k.ID).concat(r.data.rows); afterLocal(); toast('Start list dibuat: ' + recs.length + ' atlet, ' + new Set(recs.map(x => x.Seri)).size + ' seri.', 'ok'); } });
  };
  ada ? confirmBox('Hasil yang sudah diisi akan dihapus. Buat ulang start list?', go, 'Buat ulang') : go();
};
ACT.slClear = () => confirmBox('Hapus start list & hasil nomor ini?', () => { const kid = S.ui.fop.kat, prev = (S.a.Skor || []).slice(); S.a.Skor = prev.filter(x => x.KategoriID !== kid); afterLocal(); persist('skor.clear', { kategoriId: kid }, { rollback: () => { S.a.Skor = prev; afterLocal(); } }); }, 'Hapus');
ACT.skSave = el => {
  const k = katOf(S.ui.fop.kat), rows = $$('#fopBody tr[data-id]').map(tr => { const x = (S.a.Skor || []).find(s => s.ID === tr.dataset.id); return Object.assign({}, x, { Hasil: tr.querySelector('.sk-h').value.trim(), Status: tr.querySelector('.sk-s').value }); });
  const bad = rows.filter(r => r.Status === 'OK' && r.Hasil && hasilNumC(r.Hasil, satuanOf(k)) === ''); if (bad.length) { toast('Format hasil tidak valid: ' + bad.map(r => skNama(r)).slice(0, 3).join(', ') + ' (' + entryPh(k) + ').', 'bad'); return; }
  const done = busy(el, 'Menyimpan…');
  persist('skor.save', { kategoriId: k.ID, rows }, { ok: r => { done(); S.a.Skor = (S.a.Skor || []).filter(x => x.KategoriID !== k.ID).concat(r.data.rows); if (r.data.rekor && r.data.rekor.length) { S.a.Rekor = (S.a.Rekor || []).filter(x => x.Kunci !== r.data.rekor[0].Kunci || x.EventID !== k.EventID).concat(r.data.rekor); } afterLocal(); toast(r.message, 'ok'); if (r.data.rekor && r.data.rekor.length) reloadAdmin(); }, rollback: done });
};
function fopSkor(k, en, sk) {
  const n = +(k.Juri || cabOf(k).Juri || 0), kp = komponenOf(k, n || 5), buang = String(k.Buang || cabOf(k).Buang) === 'TRUE';
  const tools = '<div class="adm-actions" style="margin:12px 0"><button class="btn-sk btn-navy" data-act="skPrep">' + ic('list-ol') + ' ' + (sk.length ? 'Susun ulang urutan tampil (acak)' : 'Siapkan urutan tampil') + '</button>' + '<button class="btn-sk btn-ghost" data-act="manOpen">' + ic('sliders') + ' Atur urutan manual</button>' + (sk.length ? '<button class="btn-sk btn-ghost" data-act="slPrint">' + ic('printer') + ' Cetak urutan tampil</button><button class="btn-sk btn-ghost" style="color:var(--danger)" data-act="slClear">' + ic('trash3') + ' Hapus</button>' : '') + '<span class="muted" style="font-size:12px;align-self:center">' + kp.length + ' kolom nilai' + (buang ? ' • tertinggi & terendah dicoret' : '') + '</span></div>';
  if (!sk.length) return tools + (en.length ? '' : empty('people', 'Belum ada entri sah.'));
  const rows = sk.slice().sort((a, b) => +a.Lintasan - +b.Lintasan);
  return tools + '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t fop-t"><thead><tr><th>Urut</th><th>Atlet / tim</th>' + kp.map(h => '<th class="r">' + esc(h) + '</th>').join('') + '<th class="r">Total</th><th>Status</th><th class="r">Rank</th></tr></thead><tbody>' + rows.map(x => { let v = []; try { v = JSON.parse(x.Nilai || '[]'); } catch (e) {} return '<tr data-id="' + esc(x.ID) + '"><td class="tab-num">' + esc(x.Lintasan) + '</td><td><b>' + esc(skNama(x)) + '</b><div class="muted" style="font-size:12px">' + esc(entryInst(x.PesertaID)) + '</div></td>' + kp.map((h, i) => '<td><input class="in tab-num sk-v" style="width:76px;text-align:right" inputmode="decimal" value="' + esc(v[i] === undefined || v[i] === null ? '' : v[i]) + '" aria-label="' + esc(h) + '" data-in="skLive"></td>').join('') + '<td class="r"><b class="sk-t score">' + esc(x.Hasil || '—') + '</b></td><td><select class="in sk-s" aria-label="Status">' + selOpts([['OK', 'OK'], ['DQ', 'DQ'], ['DNS', 'DNS']], x.Status || 'OK', '') + '</select></td><td class="r"><b>' + esc(x.Rank || '—') + '</b></td></tr>'; }).join('') + '</tbody></table></div></div><div class="sticky-save"><button class="btn-sk btn-red" data-act="skSaveJ">' + ic('cloud-arrow-up') + ' Simpan & publikasikan nilai</button></div>';
}
const totalC = (v, buang) => { const a = v.map(Number).filter(x => !isNaN(x)); if (!a.length) return ''; let t = a.reduce((x, y) => x + y, 0); if (buang && a.length >= 4) t -= Math.max(...a) + Math.min(...a); return Math.round(t * 1000) / 1000; };
INP.skLive = el => { const tr = el.closest('tr'), k = katOf(S.ui.fop.kat), v = $$('.sk-v', tr).map(i => i.value.trim()).filter(x => x !== '').map(x => x.replace(',', '.')); tr.querySelector('.sk-t').textContent = v.length ? totalC(v, String(k.Buang || cabOf(k).Buang) === 'TRUE') : '—'; };
ACT.skPrep = () => {
  const k = katOf(S.ui.fop.kat), en = entriesOf(k.ID, true, S.ui.fop.incl); if (!en.length) { toast('Belum ada entri.', 'bad'); return; }
  const go = () => { const s = en.slice().sort(() => Math.random() - .5), recs = s.map((e, i) => ({ PesertaID: e.key, Tim: e.members.length > 1 || /^T:/.test(e.key) ? e.nama : '', Fase: 'final', Seri: '1', Lintasan: String(i + 1), Nilai: '[]', Status: 'OK' })); persist('skor.save', { kategoriId: k.ID, replace: true, rows: recs }, { ok: r => { S.a.Skor = (S.a.Skor || []).filter(x => x.KategoriID !== k.ID).concat(r.data.rows); afterLocal(); toast('Urutan tampil diundi: ' + recs.length + ' peserta.', 'ok'); } }); };
  (S.a.Skor || []).some(x => x.KategoriID === k.ID && x.Hasil) ? confirmBox('Nilai yang sudah diisi akan dihapus. Lanjutkan?', go, 'Lanjutkan') : go();
};
ACT.skSaveJ = el => {
  const k = katOf(S.ui.fop.kat), rows = $$('#fopBody tr[data-id]').map(tr => { const x = (S.a.Skor || []).find(s => s.ID === tr.dataset.id); return Object.assign({}, x, { Nilai: JSON.stringify($$('.sk-v', tr).map(i => i.value.trim() === '' ? '' : Number(i.value.replace(',', '.')))), Status: tr.querySelector('.sk-s').value }); });
  if (rows.some(r => JSON.parse(r.Nilai).some(v => v !== '' && isNaN(v)))) { toast('Nilai harus angka.', 'bad'); return; }
  const done = busy(el, 'Menyimpan…'); persist('skor.save', { kategoriId: k.ID, rows }, { ok: r => { done(); S.a.Skor = (S.a.Skor || []).filter(x => x.KategoriID !== k.ID).concat(r.data.rows); afterLocal(); toast(r.message, 'ok'); }, rollback: done });
};
/* — Bagan sistem gugur — */
function seedOrder(n) { let o = [1]; while (o.length < n) { const m = o.length * 2; o = [].concat.apply([], o.map(x => [x, m + 1 - x])); } return o; }
function spreadInst(es) { const by = {}; es.forEach(e => (by[e.inst || e.key] = by[e.inst || e.key] || []).push(e)); const g = Object.values(by).sort((a, b) => b.length - a.length), out = []; let i = 0; while (out.length < es.length) { g.forEach(x => { if (x[i]) out.push(x[i]); }); i++; } return out; }
function bracketRecs(k, ordered, opt) {
  const n = ordered.length, size = opt.slots ? opt.slots.length : Math.max(2, Math.pow(2, Math.ceil(Math.log2(Math.max(2, n))))), R = Math.log2(size), so = seedOrder(size), recs = [], ev = k.EventID, lbl = e => e && (e.members.length > 1 || /^T:/.test(e.key)) ? e.nama : '';
  const slot = opt.slots || so.map(sd => ordered[sd - 1] || null); let no = opt.no || 1;
  for (let r = 1; r <= R; r++) for (let j = 0; j < size / Math.pow(2, r); j++) recs.push({ ID: uid('MCH'), EventID: ev, KategoriID: k.ID, No: String(no++), Hari: '1', Tanggal: '', Jam: '', Tatami: '', Babak: RONDE_L(r, R), AkaID: '', ShiroID: '', AkaLabel: '', ShiroLabel: '', Status: 'terjadwal', SkorAka: '', SkorShiro: '', PemenangID: '', Catatan: '', Grup: '', Ronde: String(r), Slot: String(j), Detail: '' });
  const at = (r, j) => recs.find(m => +m.Ronde === r && +m.Slot === j);
  for (let j = 0; j < size / 2; j++) { const m = at(1, j), a = slot[2 * j], b = slot[2 * j + 1]; if (a) { m.AkaID = a.key; m.AkaLabel = lbl(a); } if (b) { m.ShiroID = b.key; m.ShiroLabel = lbl(b); } if (!a || !b) { m.Status = 'bye'; const w = a || b; if (w) { m.PemenangID = w.key; advance(recs, m, w.key, lbl(w)); } } }
  return recs;
}
function advance(recs, m, wid, wl) { const nx = recs.find(x => !x.Grup && +x.Ronde === +m.Ronde + 1 && +x.Slot === Math.floor(+m.Slot / 2)); if (!nx) return null; const s = +m.Slot % 2 === 0 ? 'Aka' : 'Shiro'; nx[s + 'ID'] = wid || ''; nx[s + 'Label'] = wl || ''; return nx; }
function fopBracket(k, en, ms) {
  const br = ms.filter(m => m.Ronde && !m.Grup);
  const tools = '<div class="adm-actions" style="margin:12px 0"><button class="btn-sk btn-navy" data-act="bkGen">' + ic('diagram-3') + ' ' + (br.length ? 'Undi ulang bagan' : 'Undi bagan') + '</button><button class="btn-sk btn-ghost" data-act="manOpen">' + ic('sliders') + ' Atur bagan manual</button><label class="chk" style="font-size:13px"><input type="checkbox" id="bkSep" checked><span>Pisahkan atlet satu instansi</span></label>' + (br.length ? '<button class="btn-sk btn-ghost" data-act="slPrint">' + ic('printer') + ' Cetak bagan</button>' : '') + '<span class="muted" style="font-size:12px;align-self:center">Klik partai untuk mengisi skor; pemenang otomatis maju ke babak berikutnya.</span></div>';
  if (!br.length) return tools + (ms.length ? '<div class="card-sk"><p class="muted">Partai lama tanpa bagan (dari menu Jadwal partai):</p>' + resultRows(ms) + '</div>' : en.length ? '<p class="muted">' + en.length + ' entri siap diundi.</p>' : empty('people', 'Belum ada entri sah.'));
  return tools + bracketTree(br, k, true);
}
ACT.bkGen = () => {
  const k = katOf(S.ui.fop.kat), en = entriesOf(k.ID, true, S.ui.fop.incl); if (en.length < 2) { toast('Minimal 2 entri.', 'bad'); return; }
  const old = S.a.Pertandingan.filter(m => m.KategoriID === k.ID), sep = ($('#bkSep') || {}).checked !== false;
  const go = () => { let es = en.slice().sort(() => Math.random() - .5); if (sep) es = spreadInst(es); const recs = bracketRecs(k, es, {}); const prev = S.a.Pertandingan.slice(); S.a.Pertandingan = S.a.Pertandingan.filter(m => m.KategoriID !== k.ID).concat(recs); afterLocal(); persist('match.bulk', { kategoriId: k.ID, recs, hapusIds: old.map(m => m.ID) }, { rollback: () => { S.a.Pertandingan = prev; afterLocal(); }, ok: () => toast('Bagan ' + en.length + ' peserta diundi.', 'ok') }); };
  old.some(m => m.Status === 'selesai' || m.Status === 'live') ? confirmBox('Sudah ada partai selesai/berlangsung. Undi ulang akan menghapus semua partai nomor ini. Lanjutkan?', go, 'Undi ulang') : go();
};
ACT.bkScore = el => {
  const m = S.a.Pertandingan.find(x => x.ID === el.dataset.id); if (!m) return; if (!m.AkaID || !m.ShiroID) { toast('Partai belum lengkap — menunggu pemenang babak sebelumnya.', ''); return; }
  S.bk = Object.assign({}, m); const k = katOf(m.KategoriID), nm = s => esc(entryName(m[s + 'ID'], m, s));
  modal('Skor — ' + (m.Babak || '') + ' #' + (m.No || ''), '<div class="scorebox"><div class="sc-aka"><div class="eyebrow">' + (fmtOf(k) === 'liga' ? 'Tuan rumah' : 'Sudut merah / A') + '</div><b>' + nm('Aka') + '</b><div class="fld" style="margin-top:8px"><input class="in tab-num" id="bkA" type="number" step="any" value="' + esc(m.SkorAka) + '" aria-label="Skor A"></div></div><div class="sc-shiro"><div class="eyebrow">' + (fmtOf(k) === 'liga' ? 'Tamu' : 'Sudut biru/putih / B') + '</div><b>' + nm('Shiro') + '</b><div class="fld" style="margin-top:8px"><input class="in tab-num" id="bkB" type="number" step="any" value="' + esc(m.SkorShiro) + '" aria-label="Skor B"></div></div></div>' +
    '<div class="grid g2" style="margin-top:12px"><div class="fld"><label for="bkD">Detail set / gim / ronde</label><input id="bkD" class="in" value="' + esc(m.Detail) + '" placeholder="Cth: 21-15, 18-21, 21-19"></div><div class="fld"><label for="bkSt">Status</label><select id="bkSt" class="in">' + selOpts([['terjadwal', 'Terjadwal'], ['live', 'Live'], ['selesai', 'Selesai'], ['wo', 'W.O / diskualifikasi']], m.Status === 'bye' ? 'selesai' : m.Status, '') + '</select></div><div class="fld"><label for="bkW">Pemenang</label><select id="bkW" class="in">' + selOpts([['', 'Otomatis dari skor'], [m.AkaID, entryName(m.AkaID, m, 'Aka')], [m.ShiroID, entryName(m.ShiroID, m, 'Shiro')]], m.PemenangID, '') + '</select></div><div class="fld"><label for="bkJ">Jadwal (tanggal, jam, ' + esc(arenaOf(k).toLowerCase()) + ')</label><div style="display:flex;gap:6px"><input id="bkTg" type="date" class="in" value="' + esc(m.Tanggal) + '"><input id="bkJ" type="time" class="in" value="' + esc(m.Jam) + '"><input id="bkAr" class="in" style="max-width:80px" value="' + esc(m.Tatami) + '" placeholder="' + esc(arenaOf(k)) + '"></div></div></div>', { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="bkSave">' + ic('cloud-arrow-up') + ' Simpan</button>' });
};
ACT.bkSave = () => {
  const m = S.bk, a = $('#bkA').value, b = $('#bkB').value, st = $('#bkSt').value, w0 = $('#bkW').value;
  Object.assign(m, { SkorAka: a, SkorShiro: b, Detail: $('#bkD').value.trim(), Status: st, Tanggal: $('#bkTg').value, Jam: $('#bkJ').value, Tatami: $('#bkAr').value.trim() });
  m.PemenangID = st === 'selesai' || st === 'wo' ? (w0 || (num(a) > num(b) ? m.AkaID : num(b) > num(a) ? m.ShiroID : '')) : '';
  if ((st === 'selesai' || st === 'wo') && !m.PemenangID && !m.Grup) { toast('Skor imbang — pilih pemenang (mis. keputusan wasit).', 'bad'); return; }
  const recs = [m]; if (!m.Grup && m.Ronde) { const all = S.a.Pertandingan.map(x => x.ID === m.ID ? m : x), nx = advance(all.filter(x => x.KategoriID === m.KategoriID), m, m.PemenangID, m.PemenangID === m.AkaID ? m.AkaLabel : m.ShiroLabel); if (nx) recs.push(nx); }
  closeModal(); const prev = S.a.Pertandingan.slice(); recs.forEach(r => { const i = S.a.Pertandingan.findIndex(x => x.ID === r.ID); if (i >= 0) S.a.Pertandingan[i] = Object.assign({}, r); }); afterLocal();
  persist('match.bulk', { kategoriId: m.KategoriID, recs }, { rollback: () => { S.a.Pertandingan = prev; afterLocal(); }, ok: () => toast(st === 'selesai' ? 'Hasil dipublikasikan.' : 'Skor diperbarui.', 'ok') });
};
/* — Liga / round robin — */
function rrPairs(ids) { const a = ids.slice(); if (a.length % 2) a.push(null); const n = a.length, rounds = []; for (let r = 0; r < n - 1; r++) { const pr = []; for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x && y) pr.push(r % 2 ? [y, x] : [x, y]); } rounds.push(pr); a.splice(1, 0, a.pop()); } return rounds; }
function fopLiga(k, en, ms) {
  const gm = ms.filter(m => m.Grup), ko = ms.filter(m => !m.Grup && m.Ronde), grups = Array.from(new Set(gm.map(m => m.Grup))).sort();
  const nG = S.ui.fop.nG || Math.max(1, Math.round(en.length / 4));
  const tools = '<div class="adm-actions" style="margin:12px 0"><label style="font-size:13px">Jumlah grup <input class="in" id="lgN" type="number" min="1" max="8" value="' + nG + '" style="width:70px;display:inline-block"></label><button class="btn-sk btn-navy" data-act="lgGen">' + ic('table') + ' ' + (gm.length ? 'Undi ulang grup' : 'Undi grup & jadwal round robin') + '</button>' + '<button class="btn-sk btn-ghost" data-act="manOpen">' + ic('sliders') + ' Atur grup manual</button>' + (gm.length ? '<button class="btn-sk btn-ghost" data-act="lgKo">' + ic('diagram-3') + ' ' + (ko.length ? 'Buat ulang knockout' : 'Buat bagan knockout dari grup') + '</button><button class="btn-sk btn-ghost" data-act="slPrint">' + ic('printer') + ' Cetak</button>' : '') + '</div>';
  if (!gm.length) return tools + (en.length ? '<p class="muted">' + en.length + ' tim/peserta siap diundi.</p>' : empty('people', 'Belum ada entri sah.'));
  return tools + '<div class="grid g2" style="align-items:start">' + grups.map(g => { const l = gm.filter(m => m.Grup === g), tb = ligaTable(l); return '<div class="card-sk"><h3>Grup ' + esc(g) + '</h3><table class="t liga"><thead><tr><th>#</th><th>Tim</th><th class="r">Mn</th><th class="r">SG</th><th class="r">Poin</th></tr></thead><tbody>' + tb.map((r, i) => '<tr class="' + (i < 2 ? 'lolos' : '') + '"><td>' + (i + 1) + '</td><td>' + esc(r.nama) + '</td><td class="r">' + r.P + '</td><td class="r">' + (r.GM - r.GK) + '</td><td class="r"><b>' + r.Pts + '</b></td></tr>').join('') + '</tbody></table><div class="lg-ms">' + l.sort((a, b) => +a.Ronde - +b.Ronde).map(m => '<button class="lg-m st-' + esc(m.Status) + '" data-act="bkScore" data-id="' + esc(m.ID) + '"><span class="muted">P' + esc(m.Ronde) + '</span><span>' + esc(entryName(m.AkaID, m, 'Aka')) + '</span><b class="tab-num">' + (m.Status === 'selesai' || m.Status === 'live' ? esc(m.SkorAka) + ' – ' + esc(m.SkorShiro) : 'vs') + '</b><span>' + esc(entryName(m.ShiroID, m, 'Shiro')) + '</span></button>').join('') + '</div></div>'; }).join('') + '</div>' + (ko.length ? '<div class="sec-h"><h2>Knockout</h2></div>' + bracketTree(ko, k, true) : '');
}
function ligaSimpan(k, grp, old) {
  const G = grp.length;
  const recs = []; let no = 1; const lbl = e => e.members.length > 1 || /^T:/.test(e.key) ? e.nama : '';
  grp.forEach((g, gi) => rrPairs(g).forEach((pr, ri) => pr.forEach(p => recs.push({ ID: uid('MCH'), EventID: k.EventID, KategoriID: k.ID, No: String(no++), Hari: '', Tanggal: '', Jam: '', Tatami: '', Babak: 'Grup ' + 'ABCDEFGH'[gi], AkaID: p[0].key, ShiroID: p[1].key, AkaLabel: lbl(p[0]), ShiroLabel: lbl(p[1]), Status: 'terjadwal', SkorAka: '', SkorShiro: '', PemenangID: '', Catatan: '', Grup: 'ABCDEFGH'[gi], Ronde: String(ri + 1), Slot: '', Detail: '' }))));
  const prev = S.a.Pertandingan.slice(); S.a.Pertandingan = S.a.Pertandingan.filter(m => m.KategoriID !== k.ID).concat(recs); afterLocal();
  persist('match.bulk', { kategoriId: k.ID, recs, hapusIds: old.map(m => m.ID) }, { rollback: () => { S.a.Pertandingan = prev; afterLocal(); }, ok: () => toast(G + ' grup, ' + recs.length + ' partai round robin dibuat.', 'ok') });
}
ACT.lgGen = () => {
  const k = katOf(S.ui.fop.kat), en = entriesOf(k.ID, true, S.ui.fop.incl); if (en.length < 2) { toast('Minimal 2 entri.', 'bad'); return; }
  const G = Math.max(1, Math.min(8, +($('#lgN') || {}).value || 1)); S.ui.fop.nG = G; const old = S.a.Pertandingan.filter(m => m.KategoriID === k.ID);
  const go = () => { const es = spreadInst(en.slice().sort(() => Math.random() - .5)), grp = Array.from({ length: G }, () => []); es.forEach((e, i) => { const r = Math.floor(i / G), c = r % 2 ? G - 1 - i % G : i % G; grp[c].push(e); });
    ligaSimpan(k, grp, old); };
  old.length ? confirmBox('Semua partai nomor ini akan diganti. Lanjutkan?', go, 'Undi ulang') : go();
};
ACT.lgKo = () => {
  const k = katOf(S.ui.fop.kat), ms = S.a.Pertandingan.filter(m => m.KategoriID === k.ID), gm = ms.filter(m => m.Grup), grups = Array.from(new Set(gm.map(m => m.Grup))).sort(), en = entriesOf(k.ID, true, true), byKey = {}; en.forEach(e => byKey[e.key] = e);
  const tb = grups.map(g => ligaTable(gm.filter(m => m.Grup === g))); let order = [];
  if (grups.length === 1) { const t = tb[0].slice(0, 4); order = t.length > 2 ? [t[0], t[3] || null, t[1], t[2]] : [t[0], t[1]]; } else { for (let i = 0; i < grups.length; i += 2) { const A = tb[i], B = tb[i + 1] || []; order.push(A[0], B[1] || null, B[0] || null, A[1] || null); } }
  const ordered = order.map(r => r ? (byKey[r.id] || { key: r.id, nama: r.nama, members: [r.id], inst: '' }) : null);
  const size = Math.pow(2, Math.ceil(Math.log2(Math.max(2, ordered.length)))), pairs = []; for (let i = 0; i < ordered.length; i += 2) pairs.push([ordered[i], ordered[i + 1]]);
  const recs = []; const R = Math.log2(size); let no = gm.length + 1;
  for (let r = 1; r <= R; r++) for (let j = 0; j < size / Math.pow(2, r); j++) recs.push({ ID: uid('MCH'), EventID: k.EventID, KategoriID: k.ID, No: String(no++), Babak: RONDE_L(r, R), AkaID: '', ShiroID: '', AkaLabel: '', ShiroLabel: '', Status: 'terjadwal', SkorAka: '', SkorShiro: '', PemenangID: '', Catatan: '', Grup: '', Ronde: String(r), Slot: String(j), Detail: '', Hari: '', Tanggal: '', Jam: '', Tatami: '' });
  const lbl = e => e && (e.members.length > 1 || /^T:/.test(e.key)) ? e.nama : '';
  pairs.forEach((p, j) => { const m = recs.find(x => +x.Ronde === 1 && +x.Slot === j); if (p[0]) { m.AkaID = p[0].key; m.AkaLabel = lbl(p[0]); } if (p[1]) { m.ShiroID = p[1].key; m.ShiroLabel = lbl(p[1]); } if (!p[0] !== !p[1]) { const w = p[0] || p[1]; m.Status = 'bye'; m.PemenangID = w.key; advance(recs, m, w.key, lbl(w)); } });
  const old = ms.filter(m => !m.Grup), prev = S.a.Pertandingan.slice(); S.a.Pertandingan = S.a.Pertandingan.filter(m => !(m.KategoriID === k.ID && !m.Grup)).concat(recs); afterLocal();
  persist('match.bulk', { kategoriId: k.ID, recs, hapusIds: old.map(m => m.ID) }, { rollback: () => { S.a.Pertandingan = prev; afterLocal(); }, ok: () => toast('Bagan knockout dibuat dari klasemen grup.', 'ok') });
};
/* — Podium otomatis dari hasil — */
function podiumAuto(k) {
  const fm = fmtOf(k), en = entriesOf(k.ID, true, true), mem = key => { const e = en.find(x => x.key === key); return e ? e.members : IX.pes[key] ? [key] : []; }, P = [];
  if (fm === 'terukur' || fm === 'skor') { (S.a.Skor || []).filter(x => x.KategoriID === k.ID && +x.Rank >= 1 && +x.Rank <= 3).forEach(x => P.push({ peringkat: +x.Rank, pesertaIds: mem(x.PesertaID) })); return P; }
  const ms = S.a.Pertandingan.filter(m => m.KategoriID === k.ID), br = ms.filter(m => !m.Grup && m.Ronde);
  if (br.length) { const R = Math.max(...br.map(m => +m.Ronde)), fin = br.find(m => +m.Ronde === R); if (!fin || !fin.PemenangID) return null; const los = m => m.PemenangID === m.AkaID ? m.ShiroID : m.AkaID; P.push({ peringkat: 1, pesertaIds: mem(fin.PemenangID) }, { peringkat: 2, pesertaIds: mem(los(fin)) }); br.filter(m => +m.Ronde === R - 1 && m.PemenangID).forEach(m => P.push({ peringkat: 3, pesertaIds: mem(los(m)) })); return P; }
  const gm = ms.filter(m => m.Grup); if (!gm.length) return null; const tb = ligaTable(gm); tb.slice(0, 3).forEach((r, i) => P.push({ peringkat: i + 1, pesertaIds: mem(r.id) })); return P;
}
ACT.fopPodium = () => {
  const k = katOf(S.ui.fop.kat), P = (podiumAuto(k) || []).filter(p => p.pesertaIds.length); if (!P.length) { toast('Hasil belum lengkap untuk menetapkan podium.', 'bad'); return; }
  confirmBox('Tetapkan podium ' + nomorNama(k) + ': ' + P.map(p => 'Juara ' + p.peringkat + ' — ' + p.pesertaIds.map(i => (IX.pes[i] || {}).Nama || i).join(', ')).join(' • ') + '?', () => {
    const prev = S.a.Hasil.slice(); S.a.Hasil = S.a.Hasil.filter(h => h.KategoriID !== k.ID); P.forEach(p => { const tim = p.pesertaIds.length > 1 ? uid('TIM') : ''; p.pesertaIds.forEach(pid => S.a.Hasil.push({ ID: uid('HSL'), EventID: k.EventID, KategoriID: k.ID, PesertaID: pid, TimID: tim, Peringkat: String(p.peringkat), Nilai: '', Catatan: '' })); }); afterLocal();
    persist('podium.save', { eventId: k.EventID, kategoriId: k.ID, places: P }, { rollback: () => { S.a.Hasil = prev; afterLocal(); }, ok: r => toast(r.message, 'ok') });
  }, 'Tetapkan', false);
};

/* ══ LAPORAN & EKSPOR (Result Book, start list, keabsahan) ══ */
const PRINT_CSS = '@page{size:A4;margin:14mm}body{font:11px/1.45 Inter,Arial,sans-serif;color:#111;margin:0}h1,h2,h3{font-family:"Barlow Condensed","Arial Narrow",sans-serif;text-transform:uppercase;margin:0 0 6px}h1{font-size:28px}h2{font-size:18px;margin-top:18px;border-bottom:3px solid #FEBD01;padding-bottom:3px;color:#123A2D}h3{font-size:14px;margin-top:12px;color:#1F4A3A}table{width:100%;border-collapse:collapse;margin:6px 0 10px}th,td{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left;vertical-align:top}th{background:#F1EEE8;font-size:10px;text-transform:uppercase}.r{text-align:right}.cover{display:flex;flex-direction:column;align-items:center;justify-content:center;height:250mm;text-align:center;page-break-after:always}.cover img{width:150px}.pb{page-break-before:always}.mr{background:#FEBD01;border-radius:4px;padding:0 4px;font-weight:700;font-size:9px}.muted{color:#666}.pod{display:flex;gap:10px;margin:4px 0 8px}.pod span{border:1px solid #ddd;border-radius:6px;padding:4px 8px}.hd{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #123A2D;margin-bottom:8px;padding-bottom:6px}.hd img{width:42px}';
function printHtml(title, inner, fileName) {
  const html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>' + PRINT_CSS + '</style></head><body>' + inner + '</body></html>';
  try { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f); const d = f.contentWindow.document; d.open(); d.write(html); d.close(); setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { saveBlob(new Blob([html], { type: 'text/html' }), fileName); } setTimeout(() => f.remove(), 60000); }, 500); }
  catch (e) { saveBlob(new Blob([html], { type: 'text/html' }), fileName); }
  toast('Dialog cetak dibuka — pilih "Simpan sebagai PDF". File HTML juga dapat diunduh dari tombol samping.', '');
}
const phead = (e, t) => '<div class="hd"><div><b>' + esc(set('nama_situs') || SITE) + '</b><div class="muted">' + esc(e.Nama || '') + ' • ' + esc(frange(e.TglMulai, e.TglSelesai)) + ' • ' + esc(e.Lokasi || '') + '</div></div><div style="text-align:right"><b>' + esc(t) + '</b><br>' + logoHtml(e.ID, 42) + '</div></div>';
function hasilPrint(k) {
  const fm = fmtOf(k), sk = (S.a.Skor || []).filter(x => x.KategoriID === k.ID), ms = S.a.Pertandingan.filter(m => m.KategoriID === k.ID), h = S.a.Hasil.filter(x => x.KategoriID === k.ID), pod = {};
  h.forEach(x => { (pod[x.Peringkat] = pod[x.Peringkat] || []).push((IX.pes[x.PesertaID] || {}).Nama || x.PesertaID); });
  let o = '<h3>' + esc((k.Kode ? k.Kode + ' · ' : '') + nomorNama(k)) + ' <span class="muted">' + esc(k.Grup || '') + '</span></h3>' + (h.length ? '<div class="pod">' + ['1', '2', '3'].filter(p => pod[p]).map(p => '<span>' + (p === '1' ? '🥇' : p === '2' ? '🥈' : '🥉') + ' ' + esc(Array.from(new Set(pod[p])).join(', ')) + '</span>').join('') + '</div>' : '');
  if ((fm === 'terukur' || fm === 'skor') && sk.length) { const r = sk.slice().sort((a, b) => (+a.Rank || 999) - (+b.Rank || 999) || (+a.Seri - +b.Seri) || (+a.Lintasan - +b.Lintasan)); o += '<table><thead><tr><th>Rank</th><th>Seri/Urut</th><th>Atlet / tim</th><th>Instansi</th>' + (fm === 'terukur' ? '<th class="r">Entry</th>' : '<th>Nilai</th>') + '<th class="r">Hasil</th><th>Status</th></tr></thead><tbody>' + r.map(x => '<tr><td>' + esc(x.Rank || '-') + '</td><td>' + esc(x.Seri + '/' + x.Lintasan) + '</td><td>' + esc(skNama(x)) + '</td><td>' + esc(entryInst(x.PesertaID)) + '</td>' + (fm === 'terukur' ? '<td class="r">' + esc(x.Entry || 'NT') + '</td>' : '<td>' + esc((parseJ(x.Nilai).join ? JSON.parse(x.Nilai || '[]') : []).join(' · ')) + '</td>') + '<td class="r"><b>' + esc(x.Status === 'OK' ? fmtHasil(x, k) : '') + '</b>' + (x.Rekor ? ' <span class="mr">MR</span>' : '') + '</td><td>' + esc(x.Status) + '</td></tr>').join('') + '</tbody></table>'; }
  else if (ms.length) { const gm = ms.filter(m => m.Grup); if (gm.length) Array.from(new Set(gm.map(m => m.Grup))).sort().forEach(g => { o += '<b>Grup ' + esc(g) + '</b><table><thead><tr><th>#</th><th>Tim</th><th class="r">Mn</th><th class="r">M</th><th class="r">S</th><th class="r">K</th><th class="r">SG</th><th class="r">Poin</th></tr></thead><tbody>' + ligaTable(gm.filter(m => m.Grup === g)).map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(r.nama) + '</td><td class="r">' + r.P + '</td><td class="r">' + r.M + '</td><td class="r">' + r.S + '</td><td class="r">' + r.K + '</td><td class="r">' + (r.GM - r.GK) + '</td><td class="r"><b>' + r.Pts + '</b></td></tr>').join('') + '</tbody></table>'; });
    const l = ms.filter(m => !m.Grup).sort((a, b) => (+a.Ronde - +b.Ronde) || (+a.Slot - +b.Slot) || (+a.No - +b.No)); if (l.length) o += '<table><thead><tr><th>#</th><th>Babak</th><th>A</th><th class="r">Skor</th><th>B</th><th>Pemenang</th></tr></thead><tbody>' + l.map(m => '<tr><td>' + esc(m.No) + '</td><td>' + esc(m.Babak) + '</td><td>' + esc(entryName(m.AkaID, m, 'Aka')) + '</td><td class="r">' + esc(m.Status === 'bye' ? 'BYE' : (m.SkorAka || '') + ' – ' + (m.SkorShiro || '')) + (m.Detail ? '<div class="muted">' + esc(m.Detail) + '</div>' : '') + '</td><td>' + esc(entryName(m.ShiroID, m, 'Shiro')) + '</td><td>' + esc(m.PemenangID ? entryName(m.PemenangID, m, m.PemenangID === m.AkaID ? 'Aka' : 'Shiro') : '') + '</td></tr>').join('') + '</tbody></table>'; }
  else o += '<p class="muted">Belum ada hasil.</p>';
  return o;
}
ROUTES['a-laporan'] = {
  admin: true, roles: ALL4, title: 'Laporan & Ekspor',
  render(el) {
    const f = S.ui.lap = S.ui.lap || {}; if (f.ev === undefined) f.ev = (activeEvent() || {}).ID || ''; const r = S.me.role;
    const card = (ic0, t, d, acts) => '<div class="card-sk lap-card"><div class="lap-ic">' + ic(ic0) + '</div><div style="flex:1"><h3>' + t + '</h3><p class="muted" style="font-size:13px;margin:4px 0 10px">' + d + '</p><div style="display:flex;gap:8px;flex-wrap:wrap">' + acts + '</div></div></div>';
    el.innerHTML = '<div class="adm-h"><div><h1>Laporan & ekspor cepat</h1><div class="muted">Buku hasil resmi, start list panitia lapangan, rekap keabsahan, dan data keuangan.</div></div><div class="adm-actions"><select class="in" style="max-width:340px" data-ch="lapF" aria-label="Event">' + selOpts(evOpts(), f.ev, 'Pilih event') + '</select></div></div><div class="grid g2">' +
      (r !== 'keuangan' ? card('journal-richtext', 'Buku Hasil (Result Book)', 'Sampul, klasemen medali sekolah & klub, podium dan hasil lengkap setiap nomor per cabor.', '<button class="btn-sk btn-red btn-sm" data-act="lapBook">' + ic('printer') + ' PDF / cetak</button><button class="btn-sk btn-ghost btn-sm" data-act="lapHasilX">' + ic('file-earmark-spreadsheet') + ' Excel hasil</button>') + card('list-ol', 'Start list panitia lapangan', 'Daftar seri & lintasan, urutan tampil, dan bagan per nomor untuk meja FOP.', '<button class="btn-sk btn-navy btn-sm" data-act="lapStart">' + ic('printer') + ' PDF / cetak</button>') : '') +
      (r !== 'pengisi' ? card('patch-check', 'Rekap keabsahan pelajar', 'Per atlet: NIK, NISN, usia, jenjang, kelengkapan berkas, status verifikasi & pembayaran, plus link bukti transfer di Google Drive (Super Admin & Keuangan).', '<button class="btn-sk btn-navy btn-sm" data-act="lapSah">' + ic('file-earmark-spreadsheet') + ' Excel</button>') + card('people', 'Data entri & roster', 'Semua pendaftaran per nomor: entry time, berat, tim, nomor punggung, official.', '<button class="btn-sk btn-ghost btn-sm" data-act="lapEntri">' + ic('file-earmark-spreadsheet') + ' Excel</button>') : '') +
      (r === 'super' || r === 'keuangan' ? card('cash-coin', 'Rekap keuangan', 'Tagihan, potongan, pembayaran, dan nomor kwitansi.', '<button class="btn-sk btn-ghost btn-sm" data-act="keuXls">' + ic('file-earmark-spreadsheet') + ' Excel</button>') : '') +
      card('bar-chart', 'Laporan kurasi & pelaporan', 'Sebaran wilayah, jenjang, sekolah, dan cabor untuk Dispora/Kemenpora/Puspresnas.', '<button class="btn-sk btn-ghost btn-sm" data-nav="tentang" data-tab="kurasi">' + ic('box-arrow-up-right') + ' Buka</button>') + '</div>';
  }
};
INP.lapF = el => { S.ui.lap.ev = el.value; };
const lapEv = () => { const e = S.a.Event.find(x => x.ID === S.ui.lap.ev); if (!e) toast('Pilih event.', 'bad'); return e; };
ACT.lapBook = () => {
  const e = lapEv(); if (!e) return; const kats = S.a.Kategori.filter(k => k.EventID === e.ID).sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999)), byC = {}; kats.forEach(k => (byC[k.CaborID] = byC[k.CaborID] || []).push(k));
  const med = by => sortMedal(standings(e.ID, by)).slice(0, 30), mt = (l, t) => '<h3>' + t + '</h3><table><thead><tr><th>#</th><th>Nama</th><th class="r">Emas</th><th class="r">Perak</th><th class="r">Perunggu</th><th class="r">Total</th></tr></thead><tbody>' + l.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td class="r">' + r.E + '</td><td class="r">' + r.P + '</td><td class="r">' + r.B + '</td><td class="r">' + r.T + '</td></tr>').join('') + '</tbody></table>';
  const inner = '<div class="cover"><img alt="" src="' + LOGO_L + '"><h1 style="font-size:40px;margin-top:20px">Buku Hasil Resmi</h1><h2 style="border:0">' + esc(e.Nama) + '</h2><p>' + esc(frange(e.TglMulai, e.TglSelesai)) + ' • ' + esc(e.Lokasi) + '</p><p class="muted">' + esc(set('nama_situs') || SITE) + '<br>Dicetak ' + new Date().toLocaleString('id-ID') + '</p></div>' + phead(e, 'Klasemen') + '<h2>Klasemen medali</h2>' + mt(med('sekolah'), 'Sekolah') + mt(med('dojo'), 'Klub / dojo') +
    Object.keys(byC).map(cid => '<div class="pb">' + phead(e, 'Hasil') + '<h2>' + esc(((S.a.Cabor || []).find(c => c.ID === cid) || {}).Nama || 'Nomor') + '</h2>' + byC[cid].map(hasilPrint).join('') + '</div>').join('');
  printHtml('Buku Hasil ' + e.Nama, inner, 'Buku_Hasil_' + (e.Kode || 'event') + '.html');
};
ACT.lapStart = () => {
  const e = lapEv(); if (!e) return; const kats = S.a.Kategori.filter(k => k.EventID === e.ID).sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999));
  const inner = kats.map((k, i) => { const fm = fmtOf(k), sk = (S.a.Skor || []).filter(x => x.KategoriID === k.ID).sort((a, b) => (+a.Seri - +b.Seri) || (+a.Lintasan - +b.Lintasan)), ms = S.a.Pertandingan.filter(m => m.KategoriID === k.ID).sort((a, b) => (+a.Ronde - +b.Ronde) || (+a.Slot - +b.Slot) || (+a.No - +b.No)), en = entriesOf(k.ID, true); if (!sk.length && !ms.length && !en.length) return ''; return '<div' + (i ? ' style="page-break-inside:avoid"' : '') + '>' + phead(e, 'Start list') + '<h3>' + esc((k.Kode ? k.Kode + ' · ' : '') + nomorNama(k)) + ' — ' + esc(k.Grup || '') + ' <span class="muted">(' + esc(cabOf(k).Nama || '') + ')</span></h3>' +
    (sk.length ? '<table><thead><tr><th>Seri</th><th>' + (fm === 'terukur' && satuanOf(k) === 'waktu' ? 'Lint.' : 'Urut') + '</th><th>Atlet / tim</th><th>Instansi</th>' + (fm === 'terukur' ? '<th class="r">Entry</th>' : '') + '<th style="width:90px">Hasil</th></tr></thead><tbody>' + sk.map(x => '<tr><td>' + esc(x.Seri) + '</td><td>' + esc(x.Lintasan) + '</td><td>' + esc(skNama(x)) + '</td><td>' + esc(entryInst(x.PesertaID)) + '</td>' + (fm === 'terukur' ? '<td class="r">' + esc(x.Entry || 'NT') + '</td>' : '') + '<td></td></tr>').join('') + '</tbody></table>' : ms.length ? '<table><thead><tr><th>#</th><th>Babak</th><th>A</th><th>B</th><th>Jadwal</th><th style="width:80px">Skor</th></tr></thead><tbody>' + ms.map(m => '<tr><td>' + esc(m.No) + '</td><td>' + esc(m.Babak) + '</td><td>' + esc(entryName(m.AkaID, m, 'Aka')) + '</td><td>' + esc(m.Status === 'bye' ? 'BYE' : entryName(m.ShiroID, m, 'Shiro')) + '</td><td>' + esc([fdate(m.Tanggal), m.Jam, m.Tatami].filter(Boolean).join(' ')) + '</td><td></td></tr>').join('') + '</tbody></table>' : '<table><thead><tr><th>#</th><th>Atlet / tim</th><th>Instansi</th><th class="r">Entry</th></tr></thead><tbody>' + en.map((x, j) => '<tr><td>' + (j + 1) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.inst) + '</td><td class="r">' + esc(x.entry || '') + '</td></tr>').join('') + '</tbody></table>') + '</div>'; }).join('');
  printHtml('Start List ' + e.Nama, inner || '<p>Belum ada entri.</p>', 'Start_List_' + (e.Kode || 'event') + '.html');
};
ACT.slPrint = () => { const k = katOf(S.ui.fop.kat), e = IX.ev[k.EventID] || {}; S.ui.lap = S.ui.lap || {}; const keep = S.ui.lap.ev; S.ui.lap.ev = e.ID; printHtml('Start list ' + nomorNama(k), phead(e, 'Start list') + hasilPrint(k), 'Start_List_' + (k.Kode || k.ID) + '.html'); S.ui.lap.ev = keep; };
async function xlsx(name, sheets) { const X = await needLib('xlsx'), wb = X.utils.book_new(); sheets.forEach(s => { const ws = X.utils.json_to_sheet(s[1].length ? s[1] : [{ Info: 'Tidak ada data' }]); if (s[2]) { xlsRapi(X, ws, s[2]); if (s[2] === LK_BUKTI && s[1].length && ws['!ref']) ws['!autofilter'] = { ref: ws['!ref'] }; } X.utils.book_append_sheet(wb, ws, s[0].slice(0, 31)); }); saveBlob(new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/octet-stream' }), name); }
ACT.lapHasilX = async el => { const e = lapEv(); if (!e) return; const d = busy(el, '…'); try { const kats = S.a.Kategori.filter(k => k.EventID === e.ID), rows = []; kats.forEach(k => { (S.a.Skor || []).filter(x => x.KategoriID === k.ID).forEach(x => rows.push({ Cabor: cabOf(k).Nama || '', Nomor: nomorNama(k), Kelompok: k.Grup, Rank: x.Rank, Atlet: skNama(x), Instansi: entryInst(x.PesertaID), Entry: x.Entry, Hasil: x.Status === 'OK' ? fmtHasil(x, k) : '', Status: x.Status, Rekor: x.Rekor })); S.a.Hasil.filter(h => h.KategoriID === k.ID).forEach(h => { if (fmtOf(k) === 'terukur' || fmtOf(k) === 'skor') return; rows.push({ Cabor: cabOf(k).Nama || '', Nomor: nomorNama(k), Kelompok: k.Grup, Rank: h.Peringkat, Atlet: (IX.pes[h.PesertaID] || {}).Nama, Instansi: entryInst(h.PesertaID), Entry: '', Hasil: 'Juara ' + h.Peringkat, Status: '', Rekor: '' }); }); }); const md = by => sortMedal(standings(e.ID, by)).map((r, i) => ({ Pos: i + 1, Nama: r.name, Emas: r.E, Perak: r.P, Perunggu: r.B, Total: r.T })); await xlsx('Hasil_' + (e.Kode || 'event') + '.xlsx', [['Hasil', rows], ['Medali Sekolah', md('sekolah')], ['Medali Klub', md('dojo')], ['Medali Atlet', md('atlet')]]); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };
/* — Rekap keabsahan pelajar: tautan bukti transfer per atlet (v5.4.2) —
   Satu baris = satu pendaftaran atlet. Bukti diambil dari pembayaran pada tagihan pengajuannya (terverifikasi > menunggu > ditolak, lalu terbaru),
   lalu berkas bukti pada pengajuan, lalu berkas bukti pada pendaftaran (alur lama). Hanya Super Admin & Admin Keuangan; Verifikator Berkas tidak menerima kolomnya. */
const urlBerkas = v => !v ? '' : /^https?:/.test(String(v)) ? String(v) : urlBukti(v);
ACT.lapSah = async el => {
  const e = lapEv(); if (!e) return; const d = busy(el, '…');
  try {
    const lihatBukti = ['super', 'keuangan'].indexOf(S.me.role) >= 0, pgs = {}, tgs = {}, tgPg = {}, byT = {};
    (S.a.Pengajuan || []).forEach(g => pgs[g.ID] = g);
    (S.a.Tagihan || []).forEach(t => { tgs[t.ID] = t; if (t.PengajuanID && t.Status !== 'Batal' && !tgPg[t.PengajuanID]) tgPg[t.PengajuanID] = t; });
    (S.a.Pembayaran || []).forEach(p => (byT[p.TagihanID] = byT[p.TagihanID] || []).push(p));
    const rows = S.a.Pendaftaran.filter(r => r.EventID === e.ID).map(r => {
      const p = S.a.Peserta.find(x => x.ID === r.PesertaID) || {}, g = pgs[r.PengajuanID] || {}, dk = dokOf(p), o = { Pengajuan: r.PengajuanID, Akun: akunOf(r.AkunID).Nama, Atlet: p.Nama, NIK: p.NIK, NISN: p.NISN, JK: p.JK, 'Tempat lahir': p.TempatLahir, 'Tgl lahir': p.TglLahir, Usia: umurPada(p.TglLahir, e.TglMulai), Jenjang: p.Tingkat, Kelas: p.Kelas, Sekolah: p.SekolahNama, Wilayah: p.Wilayah, Klub: p.DojoNama, Tingkatan: p.Sabuk, KTA: p.NIKKenshi };
      Object.keys(DOK).forEach(k => o[DOK[k]] = (k === 'foto' ? p.Foto : dk[k]) ? 'ada' : '-');
      const t0 = tgs[g.TagihanID], tg = (t0 && t0.Status !== 'Batal' ? t0 : null) || tgPg[g.ID] || t0 || null, b = ringkasBukti(tg ? byT[tg.ID] : null), url = b.url || urlBerkas(g.Bukti || r.Bukti);
      return Object.assign(o, { 'Berkas kurang': dokKurang(p).map(k => DOK[k]).join(', '), 'Status berkas': g.StatusBerkas || '', 'Status bayar': g.StatusBayar || '' },
        lihatBukti ? { 'ID Tagihan': tg ? tg.ID : '', 'Status Bukti': !b.url && url && b.status === 'Belum ada pembayaran' ? 'Bukti diunggah' : b.status, 'Tgl Bukti': b.tgl, [LK_BUKTI]: url } : {},
        { Status: r.Status, Catatan: g.Catatan || '' });
    });
    const catatan = [{ Hal: 'Rekap keabsahan pelajar', Penjelasan: (set('nama_situs') || SITE) + ' — ' + (e.Nama || '') }, { Hal: 'Jumlah baris', Penjelasan: rows.length + ' pendaftaran atlet' }, { Hal: 'Diunduh', Penjelasan: new Date().toLocaleString('id-ID') + ' oleh ' + (S.me.nama || S.me.email || '') }].concat(lihatBukti ? [
      { Hal: LK_BUKTI, Penjelasan: 'Membuka berkas bukti transfer yang diunggah akun peserta di Google Drive (folder "Bukti_Pembayaran"). Berkas tidak dipublikasikan demi privasi, jadi hanya akun Google yang punya akses ke folder itu (pemilik Drive atau akun yang dibagikan folder itu) yang dapat membukanya.' },
      { Hal: 'Satu bukti, banyak atlet', Penjelasan: 'Peserta membayar per pengajuan (satu akun, satu tagihan), sehingga semua atlet dalam pengajuan yang sama memakai tautan bukti yang sama. Saring kolom "Pengajuan" atau "Akun" untuk melihatnya.' },
      { Hal: 'Kosong?', Penjelasan: 'Tagihan belum dibayar, atau dilunasi manual / lewat Lynk.id tanpa berkas bukti (lihat kolom "Status Bukti").' },
      { Hal: 'Bukti ditolak / lebih dari satu', Penjelasan: 'Bila peserta mengunggah ulang, tautan menunjuk bukti terbaik yang masih berlaku (terverifikasi, lalu menunggu, lalu ditolak; yang terbaru lebih dulu). Seluruh riwayat ada di Excel Keuangan, lembar Pembayaran.' }
    ] : [{ Hal: 'Bukti transfer', Penjelasan: 'Kolom bukti transfer hanya untuk Super Admin dan Admin Keuangan; peran Verifikator Berkas tidak menerimanya.' }]);
    await xlsx('Keabsahan_' + (e.Kode || 'event') + '.xlsx', [['Keabsahan', rows, LK_BUKTI], ['Catatan', catatan, 'Hal']]);
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
ACT.lapEntri = async el => { const e = lapEv(); if (!e) return; const d = busy(el, '…'); try { const rows = []; S.a.Pendaftaran.filter(r => r.EventID === e.ID && r.Status !== 'ditolak').forEach(r => { const p = S.a.Peserta.find(x => x.ID === r.PesertaID) || {}, tm = parseJ(r.Tim), en = parseJ(r.Entry), ro = parseJ(r.Roster); String(r.KategoriIDs).split(',').forEach(kid => { const k = katOf(kid); rows.push({ Cabor: cabOf(k).Nama || '', Kode: k.Kode, Nomor: nomorNama(k), Kelompok: k.Grup, Atlet: p.Nama, JK: p.JK, Sekolah: p.SekolahNama, Klub: p.DojoNama, Akun: akunOf(r.AkunID).Nama, Entry: en[kid] || '', Berat: r.Berat, Tim: tm[kid] || '', Peran: ro[kid] ? (ro[kid].p === 'C' ? 'Cadangan' : 'Utama') : '', 'No punggung': ro[kid] ? ro[kid].no : '', Status: r.Status }); }); }); const offs = []; (S.a.Pengajuan || []).filter(g => g.EventID === e.ID && g.Status !== 'ditolak').forEach(g => String(g.OfficialIDs).split(',').forEach(id => { const o = (S.a.Official || []).find(x => x.ID === id); if (o) offs.push({ Akun: akunOf(g.AkunID).Nama, Nama: o.Nama, Jabatan: o.Jabatan, WA: o.WA, Pengajuan: g.ID }); })); await xlsx('Entri_' + (e.Kode || 'event') + '.xlsx', [['Entri', rows], ['Official', offs]]); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };

/* ══ KONTEN: Unduhan, Sponsor, Rekor manual ══ */
ROUTES['a-konten'] = {
  admin: true, roles: ['super'], title: 'Unduhan & Sponsor',
  render(el) {
    const tab = S.ui.kont || 'Unduhan';
    el.innerHTML = '<div class="adm-h"><div><h1>Unduhan, sponsor & rekor</h1><div class="muted">Pusat unduhan regulasi, logo sponsor/mitra, dan rekor kejuaraan historis (rekor baru tercatat otomatis dari hasil).</div></div></div><div class="seg" style="margin-bottom:14px">' + [['Unduhan', 'Pusat unduhan'], ['Sponsor', 'Sponsor & mitra'], ['Rekor', 'Rekor kejuaraan']].map(t => '<button class="' + (tab === t[0] ? 'on' : '') + '" data-act="admTab" data-k="kont" data-v="' + t[0] + '" data-view="a-konten">' + t[1] + '</button>').join('') + '</div>' + crudHtml(tab);
    crudBody(tab);
  }
};

/* ══ E-SERTIFIKAT ══ */
const _sertRender = ROUTES['a-sert'].render;
ROUTES['a-sert'].title = 'E-Sertifikat';
ROUTES['a-sert'].render = function (el) {
  _sertRender(el); const ev = (S.cert || {}).ev || (activeEvent() || {}).ID || '', gen = (S.a.Sertifikat || []).filter(s => !s.FileID);
  el.querySelector('.adm-h').insertAdjacentHTML('afterend', '<div class="card-sk" style="margin-bottom:16px;border-top:4px solid var(--gold)"><h3>' + ic('qr-code') + ' E-sertifikat digital ber-QR</h3><p class="muted" style="font-size:13px">Terbitkan otomatis untuk semua peserta sah (partisipasi) dan semua nama di hasil resmi (prestasi: juara 1–3 dan peringkat 4 dst.; anggota tim/pasangan masing-masing satu sertifikat). Atlet mengunduh sendiri di menu E-Sertifikat; keaslian dicek lewat QR.</p><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select class="in" style="max-width:340px" id="ceEv">' + selOpts(evOpts(), ev, 'Pilih event') + '</select><select class="in" style="max-width:220px" id="ceJ">' + selOpts([['semua', 'Partisipasi + prestasi'], ['prestasi', 'Prestasi saja'], ['partisipasi', 'Partisipasi saja']], 'semua', '') + '</select><label class="chk" style="font-size:13px"><input type="checkbox" id="ceLain" checked><span>Termasuk peringkat 4 dst. (hasil resmi)</span></label><button class="btn-sk btn-red" data-act="ceIssue">' + ic('magic') + ' Terbitkan</button><span class="muted" style="font-size:12px">' + gen.length + ' e-sertifikat digital terbit</span></div></div>');
};
ACT.ceIssue = el => { const ev = $('#ceEv').value; if (!ev) { toast('Pilih event.', 'bad'); return; } const done = busy(el, 'Menerbitkan…'); persist('cert.issue', { eventId: ev, jenis: $('#ceJ').value, semuaPeringkat: !!($('#ceLain') && $('#ceLain').checked) }, { ok: r => { done(); toast(r.message, 'ok'); reloadAdmin().then(() => mount('a-sert', true)); }, rollback: done }); };
function sertData(s) { const p = S.a.Peserta.find(x => x.ID === s.PesertaID) || {}, e = S.a.Event.find(x => x.ID === s.EventID) || {}, k = S.a.Kategori.find(x => x.ID === s.KategoriID) || {}, ec = evCabor(e), cb = (S.a.Cabor || []).find(c => c.ID === (k.CaborID || (petugasJenis(s.Jenis) ? (ec.length === 1 ? ec[0] : '') : ec[0]))) || {}; return { no: s.NoSertifikat, kode: s.Kode, jenis: s.Jenis, peran: s.Peran || '', nama: s.NamaCetak || p.Nama || s.PesertaID, instansi: s.InstansiCetak || p.SekolahNama || '', event: e.Nama || '', tempat: e.Lokasi || '', tanggal: e.TglMulai, tanggalAkhir: e.TglSelesai, nomor: k.Nama ? nomorNama(k) + (k.Grup ? ' — ' + k.Grup : '') : '', cabor: cb.Nama || '', peringkat: s.Peringkat, terbit: s.Terbit, ttdNama: set('ttd_nama'), ttdJabatan: set('ttd_jabatan') || 'Ketua Panitia', ttdKota: set('ttd_kota') || 'Jakarta', situs: set('nama_situs') || SITE, evId: s.EventID, tpl: sertTplLokal(s.EventID, s.Jenis), logos: logoIds('sertifikat', s.EventID) }; }
ACT.cePdf = async el => { const s = (S.a.Sertifikat || []).find(x => x.ID === el.dataset.id); if (!s) return; const d = busy(el, '…'); try { saveBlob(await sertPdf(sertData(s)), s.NoSertifikat + '.pdf'); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };

/* ══ DASHBOARD: tugas per peran ══ */
const _dash2 = ROUTES['a-dashboard'].render;
ROUTES['a-dashboard'].render = function (el) {
  _dash2(el); const a = S.a, r = S.me.role, t = [];
  const vb = (a.Pengajuan || []).filter(g => (g.StatusBerkas || 'menunggu') === 'menunggu' && g.Status !== 'ditolak').length, kb = new Set((a.Pembayaran || []).filter(p => p.Status === 'Menunggu').map(p => p.GrupBayar)).size, e = activeEvent();
  const kosong = e ? a.Kategori.filter(k => k.EventID === e.ID && !(a.Skor || []).some(x => x.KategoriID === k.ID) && !a.Pertandingan.some(m => m.KategoriID === k.ID) && entriesOf(k.ID, true).length).length : 0, rk = (a.Berita || []).filter(b => b.Kategori === 'Rekor Baru' && b.Status === 'draft').length;
  if ((r === 'super' || r === 'pengecek') && vb) t.push(['person-check', vb + ' pengajuan menunggu verifikasi berkas', 'a-reg']);
  if ((r === 'super' || r === 'keuangan') && kb) t.push(['cash-coin', kb + ' bukti bayar menunggu verifikasi', 'a-keu']);
  if ((r === 'super' || r === 'pengisi') && kosong) t.push(['stopwatch', kosong + ' nomor punya entri sah tetapi belum ada start list/bagan', 'a-skor']);
  if (r === 'super' && rk) t.push(['award', rk + ' rekor baru — tinjau & terbitkan beritanya', 'a-berita']);
  el.querySelector('.adm-h').insertAdjacentHTML('afterend', '<div class="todo">' + (t.length ? t.map(x => '<button class="todo-i" data-nav="' + x[2] + '">' + ic(x[0]) + '<span>' + esc(x[1]) + '</span>' + ic('arrow-right') + '</button>').join('') : '<div class="todo-i done">' + ic('check2-all') + '<span>Tidak ada tugas tertunda untuk peran Anda. Kerja bagus!</span></div>') + '</div>');
};
/* ═══ v5.2.4 — Undian & urutan manual (Super Admin & Operator skor) ═══ */
const manLbl = e => e.nama + (e.inst && e.inst !== e.nama && !/^T:/.test(e.key) ? ' — ' + e.inst : '');
const manBtn = (a, ico, t, cls) => '<button class="btn-sk ' + (cls || 'btn-ghost') + '" data-act="' + a + '">' + ic(ico) + ' ' + t + '</button>';
const manFoot = '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button>';
function manShow(judul, kind, info, acak) { modal(judul, '<p class="muted" style="margin-top:0">' + info + '</p><div id="manBody"></div>', { lg: true, noFocus: true, foot: (acak ? manBtn('manAcak', 'shuffle', 'Acak ulang') : '') + manFoot + '<button class="btn-sk btn-red" data-act="manSimpan">' + ic('check-lg') + ' Simpan</button>' }); S.man.kind = kind; manDraw(); }
function manDraw() { const m = S.man, b = $('#manBody'); if (!m || !b) return; b.innerHTML = m.kind === 'bagan' ? manBaganH() : m.kind === 'urut' ? manUrutH() : m.kind === 'lane' ? manLaneH() : manLigaH(); }
const manOpts = (m, cur, kosong) => (kosong ? '<option value="">' + kosong + '</option>' : '') + m.en.map(e => '<option value="' + esc(e.key) + '"' + (e.key === cur ? ' selected' : '') + '>' + esc(manLbl(e)) + '</option>').join('');
ACT.manOpen = () => {
  const k = katOf(S.ui.fop.kat), en = entriesOf(k.ID, true, S.ui.fop.incl), fm = fmtOf(k); if (!en.length || (fm !== 'terukur' && fm !== 'skor' && en.length < 2)) { toast(en.length ? 'Minimal 2 entri.' : 'Belum ada entri.', 'bad'); return; }
  S.man = { k: k.ID, en, by: Object.fromEntries(en.map(e => [e.key, e])) };
  if (fm === 'liga') manLiga(k); else if (fm === 'terukur' || fm === 'skor') manUrut(k, fm === 'terukur' && satuanOf(k) === 'waktu'); else manBagan(k);
};
ACT.manAcak = () => { const m = S.man, k = katOf(m.k); if (m.kind === 'bagan') manBaganAcak(m); else if (m.kind === 'urut') m.order = m.en.map(e => e.key).sort(() => Math.random() - .5); else if (m.kind === 'lane') { const rows = slPlan(k, m.en); m.pos = {}; rows.forEach(r => m.pos[r.e.key] = { Seri: r.Seri, Lintasan: r.Lintasan }); } else manLigaAcak(m); manDraw(); };
/* ── Bagan gugur: tentukan siapa melawan siapa di babak pertama ── */
function manBaganAcak(m) { const es = spreadInst(m.en.slice().sort(() => Math.random() - .5)), so = seedOrder(m.size); m.slots = so.map(sd => es[sd - 1] ? es[sd - 1].key : ''); }
function manBagan(k) {
  const m = S.man, size = Math.max(2, Math.pow(2, Math.ceil(Math.log2(m.en.length))));
  m.size = size; m.slots = Array(size).fill('');
  const r1 = S.a.Pertandingan.filter(x => x.KategoriID === k.ID && x.Ronde && !x.Grup && +x.Ronde === 1);
  if (r1.length === size / 2) r1.forEach(x => { const j = +x.Slot; if (m.by[x.AkaID]) m.slots[2 * j] = x.AkaID; if (m.by[x.ShiroID]) m.slots[2 * j + 1] = x.ShiroID; }); else manBaganAcak(m);
  manShow('Atur bagan manual — ' + nomorNama(k), 'bagan', 'Pilih lawan di setiap partai babak pertama. Memilih peserta yang sudah ada di partai lain akan <b>menukar</b> posisi keduanya. Kosongkan satu sisi untuk <b>BYE</b>.', true);
}
function manBaganH() {
  const m = S.man, used = new Set(m.slots.filter(Boolean)), sisa = m.en.filter(e => !used.has(e.key));
  let h = sisa.length ? '<div class="note warn" style="margin-bottom:10px">Belum ditempatkan (' + sisa.length + '): ' + sisa.map(e => esc(e.nama)).join(', ') + '</div>' : '<div class="note ok" style="margin-bottom:10px">Semua ' + m.en.length + ' peserta sudah ditempatkan.</div>';
  h += '<div class="tbl-scroll"><table class="t"><thead><tr><th>Partai</th><th>Sudut A</th><th>Sudut B</th></tr></thead><tbody>';
  for (let j = 0; j < m.size / 2; j++) h += '<tr><td class="tab-num">' + (j + 1) + '</td>' + [0, 1].map(s => '<td><select class="in" data-ch="manSlot" data-i="' + (2 * j + s) + '" aria-label="Partai ' + (j + 1) + ' sudut ' + 'AB'[s] + '">' + manOpts(m, m.slots[2 * j + s], '— kosong (BYE) —') + '</select></td>').join('') + '</tr>';
  return h + '</tbody></table></div>';
}
INP.manSlot = el => { const m = S.man, i = +el.dataset.i, v = el.value, j = v ? m.slots.indexOf(v) : -1; if (j >= 0 && j !== i) m.slots[j] = m.slots[i]; m.slots[i] = v; manDraw(); };
/* ── Urutan tampil / start list ── */
function manUrut(k, lane) {
  const m = S.man, sk = (S.a.Skor || []).filter(x => x.KategoriID === k.ID && m.by[x.PesertaID]);
  m.lane = lane; m.old = {}; sk.forEach(x => m.old[x.PesertaID] = x);
  if (lane) { m.kind = 'lane'; m.L = +(k.Lintasan || 8) || 8; m.pos = {}; const rows = slPlan(k, m.en); rows.forEach(r => m.pos[r.e.key] = { Seri: r.Seri, Lintasan: r.Lintasan }); sk.forEach(x => { m.pos[x.PesertaID] = { Seri: x.Seri, Lintasan: x.Lintasan }; });
    manShow('Atur start list manual — ' + nomorNama(k), 'lane', 'Isi nomor <b>seri</b> dan <b>lintasan</b> (1–' + m.L + ') tiap peserta. Dua peserta tidak boleh berada di seri & lintasan yang sama. Hasil yang sudah diisi tetap tersimpan.', true); return; }
  const have = sk.slice().sort((a, b) => +a.Lintasan - +b.Lintasan).map(x => x.PesertaID), rest = m.en.map(e => e.key).filter(x => have.indexOf(x) < 0);
  m.order = have.concat(rest.length ? rest.sort(() => Math.random() - .5) : []);
  manShow('Atur urutan tampil manual — ' + nomorNama(k), 'urut', 'Geser peserta dengan tombol panah, atau ketik nomor urut baru. Nilai/hasil yang sudah diisi tetap tersimpan.', true);
}
function manUrutH() { const m = S.man; return '<div class="tbl-scroll"><table class="t"><thead><tr><th style="width:90px">Urut</th><th>Atlet / tim</th><th style="width:110px"></th></tr></thead><tbody>' + m.order.map((key, i) => '<tr><td><input class="in tab-num" type="number" min="1" max="' + m.order.length + '" value="' + (i + 1) + '" data-ch="manPos" data-i="' + i + '" style="width:72px" aria-label="Urutan ' + esc(m.by[key].nama) + '"></td><td><b>' + esc(m.by[key].nama) + '</b><div class="muted" style="font-size:12px">' + esc(m.by[key].inst) + '</div></td><td><button class="icon-btn" data-act="manUp" data-i="' + i + '" aria-label="Naik"' + (i ? '' : ' disabled') + '>' + ic('chevron-up') + '</button><button class="icon-btn" data-act="manDn" data-i="' + i + '" aria-label="Turun"' + (i < m.order.length - 1 ? '' : ' disabled') + '>' + ic('chevron-down') + '</button></td></tr>').join('') + '</tbody></table></div>'; }
const manMove = (i, j) => { const o = S.man.order; j = Math.max(0, Math.min(o.length - 1, j)); if (i === j) { manDraw(); return; } o.splice(j, 0, o.splice(i, 1)[0]); manDraw(); };
ACT.manUp = el => manMove(+el.dataset.i, +el.dataset.i - 1);
ACT.manDn = el => manMove(+el.dataset.i, +el.dataset.i + 1);
INP.manPos = el => manMove(+el.dataset.i, (parseInt(el.value, 10) || 1) - 1);
function manLaneH() { const m = S.man, es = m.en.slice().sort((a, b) => (+m.pos[a.key].Seri - +m.pos[b.key].Seri) || (+m.pos[a.key].Lintasan - +m.pos[b.key].Lintasan)); return '<div class="tbl-scroll"><table class="t"><thead><tr><th>Atlet / tim</th><th style="width:90px">Seri</th><th style="width:110px">Lintasan</th></tr></thead><tbody>' + es.map(e => '<tr><td><b>' + esc(e.nama) + '</b><div class="muted" style="font-size:12px">' + esc(e.inst) + '</div></td>' + ['Seri', 'Lintasan'].map(f => '<td><input class="in tab-num" type="number" min="1"' + (f === 'Lintasan' ? ' max="' + m.L + '"' : '') + ' value="' + esc(m.pos[e.key][f]) + '" data-in="manLn" data-key="' + esc(e.key) + '" data-f="' + f + '" style="width:80px" aria-label="' + f + ' ' + esc(e.nama) + '"></td>').join('') + '</tr>').join('') + '</tbody></table></div>'; }
INP.manLn = el => { S.man.pos[el.dataset.key][el.dataset.f] = el.value; };
/* ── Liga: tentukan grup tiap tim ── */
function manLigaAcak(m) { const es = spreadInst(m.en.slice().sort(() => Math.random() - .5)), G = m.G; m.grp = {}; es.forEach((e, i) => { const r = Math.floor(i / G), c = r % 2 ? G - 1 - i % G : i % G; m.grp[e.key] = c; }); }
function manLiga(k) {
  const m = S.man, gm = S.a.Pertandingan.filter(x => x.KategoriID === k.ID && x.Grup), ex = Array.from(new Set(gm.map(x => x.Grup))).sort();
  m.G = Math.max(1, Math.min(8, ex.length || S.ui.fop.nG || Math.max(1, Math.round(m.en.length / 4)))); m.grp = {};
  gm.forEach(x => [x.AkaID, x.ShiroID].forEach(id => { if (m.by[id]) m.grp[id] = ex.indexOf(x.Grup); }));
  if (m.en.some(e => m.grp[e.key] === undefined)) manLigaAcak(m);
  manShow('Atur grup manual — ' + nomorNama(k), 'liga', 'Tentukan grup setiap tim. Jadwal round robin dibuat otomatis dari susunan grup ini. Semua partai lama nomor ini diganti.', true);
}
function manLigaH() { const m = S.man, L = 'ABCDEFGH'.slice(0, m.G).split(''); return '<div class="fld" style="max-width:200px;margin-bottom:10px"><label for="manG">Jumlah grup</label><input id="manG" class="in" type="number" min="1" max="8" value="' + m.G + '" data-ch="manG"></div><div class="tbl-scroll"><table class="t"><thead><tr><th>Tim / peserta</th><th style="width:120px">Grup</th></tr></thead><tbody>' + m.en.map(e => '<tr><td><b>' + esc(e.nama) + '</b><div class="muted" style="font-size:12px">' + esc(e.inst) + '</div></td><td><select class="in" data-ch="manGrp" data-key="' + esc(e.key) + '" aria-label="Grup ' + esc(e.nama) + '">' + L.map((g, i) => '<option value="' + i + '"' + (m.grp[e.key] === i ? ' selected' : '') + '>Grup ' + g + '</option>').join('') + '</select></td></tr>').join('') + '</tbody></table></div><p class="muted" style="font-size:12px;margin-top:8px">' + L.map((g, i) => 'Grup ' + g + ': ' + m.en.filter(e => m.grp[e.key] === i).length).join(' • ') + '</p>'; }
INP.manGrp = el => { S.man.grp[el.dataset.key] = +el.value; manDraw(); };
INP.manG = el => { const m = S.man; m.G = Math.max(1, Math.min(8, +el.value || 1)); manLigaAcak(m); manDraw(); };
/* ── Simpan ── */
ACT.manSimpan = () => {
  const m = S.man, k = katOf(m.k); if (!m) return;
  if (m.kind === 'bagan') {
    const used = new Set(m.slots.filter(Boolean)); if (used.size < m.en.length) { toast('Masih ada peserta yang belum ditempatkan.', 'bad'); return; }
    for (let j = 0; j < m.size / 2; j++) if (!m.slots[2 * j] && !m.slots[2 * j + 1]) { toast('Partai ' + (j + 1) + ' kosong — isi minimal satu peserta.', 'bad'); return; }
    const old = S.a.Pertandingan.filter(x => x.KategoriID === k.ID), slots = m.slots.map(key => key ? m.by[key] : null);
    const go = () => { const recs = bracketRecs(k, [], { slots }), prev = S.a.Pertandingan.slice(); closeModal(); S.a.Pertandingan = S.a.Pertandingan.filter(x => x.KategoriID !== k.ID).concat(recs); afterLocal(); persist('match.bulk', { kategoriId: k.ID, recs, hapusIds: old.map(x => x.ID) }, { rollback: () => { S.a.Pertandingan = prev; afterLocal(); }, ok: () => toast('Bagan manual disimpan (' + m.en.length + ' peserta).', 'ok') }); };
    old.some(x => x.Status === 'selesai' || x.Status === 'live') ? confirmBox('Sudah ada partai selesai/berlangsung. Menyimpan bagan manual akan menghapus semua partai nomor ini dan membuatnya ulang. Lanjutkan?', go, 'Ganti bagan') : go(); return;
  }
  if (m.kind === 'liga') {
    const cnt = Array(m.G).fill(0); m.en.forEach(e => cnt[m.grp[e.key]]++); const bad = cnt.findIndex(c => c < 2); if (bad >= 0) { toast('Grup ' + 'ABCDEFGH'[bad] + ' berisi ' + cnt[bad] + ' tim — minimal 2.', 'bad'); return; }
    const old = S.a.Pertandingan.filter(x => x.KategoriID === k.ID), grp = cnt.map((c, i) => m.en.filter(e => m.grp[e.key] === i)); S.ui.fop.nG = m.G;
    const go = () => { closeModal(); ligaSimpan(k, grp, old); }; old.length ? confirmBox('Semua partai nomor ini akan diganti. Lanjutkan?', go, 'Ganti grup') : go(); return;
  }
  let rows;
  if (m.kind === 'lane') {
    const seen = {}; for (const e of m.en) { const p = m.pos[e.key], s = parseInt(p.Seri, 10), l = parseInt(p.Lintasan, 10); if (!(s >= 1) || !(l >= 1) || l > m.L) { toast('Seri/lintasan ' + e.nama + ' tidak valid (lintasan 1–' + m.L + ').', 'bad'); return; } const id = s + '/' + l; if (seen[id]) { toast('Seri ' + s + ' lintasan ' + l + ' dipakai ' + seen[id] + ' dan ' + e.nama + '.', 'bad'); return; } seen[id] = e.nama; p.Seri = String(s); p.Lintasan = String(l); }
    rows = m.en.map(e => ({ e, Seri: m.pos[e.key].Seri, Lintasan: m.pos[e.key].Lintasan }));
  } else rows = m.order.map((key, i) => ({ e: m.by[key], Seri: '1', Lintasan: String(i + 1) }));
  const fm = fmtOf(k), recs = rows.map(r => { const o = m.old[r.e.key]; return Object.assign(o ? Object.assign({}, o) : { PesertaID: r.e.key, Fase: 'final', Entry: r.e.entry || '', Hasil: '', Nilai: fm === 'skor' ? '[]' : '', Status: 'OK' }, { Tim: r.e.members.length > 1 || /^T:/.test(r.e.key) ? r.e.nama : '', Seri: r.Seri, Lintasan: r.Lintasan }); });
  closeModal(); persist('skor.save', { kategoriId: k.ID, replace: true, rows: recs }, { ok: r => { S.a.Skor = (S.a.Skor || []).filter(x => x.KategoriID !== k.ID).concat(r.data.rows); afterLocal(); toast('Urutan manual disimpan: ' + recs.length + ' peserta.', 'ok'); } });
};
/* ═══ v5.3.0 — Portofolio penyelenggara (publik) · arsip event selesai · riwayat kurasi (admin) ═══ */
const PORTO_F = [['porto_aktif', 'Tampilkan halaman Portofolio'], ['porto_judul', 'Judul halaman portofolio'], ['porto_ringkas', 'Ringkasan / pitch penyelenggara (2–3 kalimat)', 'ta'], ['porto_cover', 'Gambar sampul (opsional)', 'file'], ['porto_sorotan', 'Angka sorotan — satu per baris: Angka|Label (mis. 25.000+|Atlet pelajar)', 'ta'], ['porto_layanan', 'Layanan yang ditawarkan — satu per baris: Judul|Penjelasan', 'ta'], ['porto_cta', 'Ajakan di akhir halaman (teks)', 'ta'], ['tentang_teks', 'Profil penyelenggara (dipakai juga di halaman Tentang)', 'ta'], ['visi_misi', 'Visi & misi', 'ta'], ['legalitas', 'Legalitas (akta, SK Kemenkumham, NPWP)', 'ta'], ['tahun_berdiri', 'Tahun berdiri']];
const PO_PERAN = ['Penyelenggara utama', 'Pelaksana teknis', 'Co-organizer', 'Penyedia sistem & hasil', 'Mitra pendukung'];
const PO_TINGKAT = ['Sekolah', 'Kecamatan', 'Kota/Kabupaten', 'Provinsi', 'Nasional', 'Internasional'];
const PO_JENIS = ['Kurasi', 'Akreditasi', 'Penghargaan', 'Rekomendasi', 'Penilaian'];
CFG.ArsipEvent = { label: 'Event selesai', prefix: 'ARS', roles: ['super'], del: true, q: ['Nama', 'Lokasi', 'Cabor', 'Pemberi'], sort: (a, b) => (b.TglMulai || '') < (a.TglMulai || '') ? -1 : 1, def: () => ({ Status: 'publish', Peran: PO_PERAN[0], Tingkat: 'Kota/Kabupaten', Sematkan: 'FALSE' }),
  fields: [{ k: 'Nama', l: 'Nama event', req: 1 }, { k: 'Cabor', l: 'Cabang olahraga (pisahkan koma)' }, { k: 'TglMulai', l: 'Tanggal mulai', t: 'date', req: 1 }, { k: 'TglSelesai', l: 'Tanggal selesai', t: 'date' }, { k: 'Lokasi', l: 'Tempat / venue' }, { k: 'Kota', l: 'Kota / kabupaten' }, { k: 'Peran', l: 'Peran Penggerak Olahraga Indonesia', t: 'select', opts: () => PO_PERAN.map(x => [x, x]) }, { k: 'Tingkat', l: 'Tingkat', t: 'select', opts: () => PO_TINGKAT.map(x => [x, x]) }, { k: 'Pemberi', l: 'Penyelenggara / pemberi mandat (mis. Dispora DKI)' }, { k: 'Peserta', l: 'Jumlah peserta (atlet)', t: 'number' }, { k: 'Kontingen', l: 'Jumlah kontingen (sekolah/klub)', t: 'number' }, { k: 'Nomor', l: 'Jumlah nomor dipertandingkan', t: 'number' }, { k: 'Sorotan', l: 'Sorotan singkat (mis. Juara umum, rekor baru)' }, { k: 'Ringkasan', l: 'Ringkasan kegiatan', t: 'textarea', rows: 3 }, { k: 'Poster', l: 'Poster / foto utama', t: 'file', folder: 'foto' }, { k: 'Url', l: 'Tautan dokumentasi / berita', t: 'url' }, { k: 'Urut', l: 'Urutan (opsional)', t: 'number' }, { k: 'Sematkan', l: 'Unggulkan (lencana bintang)', t: 'bool' }, { k: 'Status', l: 'Status', t: 'select', req: 1, opts: () => [['publish', 'Tampil di publik'], ['draft', 'Draf (disembunyikan)']] }],
  cols: [['Event', r => '<b>' + esc(r.Nama) + '</b>' + (r.Sematkan === 'TRUE' ? ' ' + ic('star-fill') : '') + '<div class="muted" style="font-size:12px">' + esc([r.Lokasi, r.Kota].filter(Boolean).join(', ')) + '</div>'], ['Tanggal', r => esc(frange(r.TglMulai, r.TglSelesai))], ['Peran', r => esc(r.Peran || '—') + '<div class="muted" style="font-size:12px">' + esc(r.Tingkat || '') + '</div>'], ['Peserta', r => '<span class="tab-num">' + esc(r.Peserta || '—') + '</span>'], ['Status', r => r.Status === 'publish' ? '<span class="pill pill-ok">Tampil</span>' : '<span class="pill pill-gray">Draf</span>']] };
CFG.RiwayatKurasi = { label: 'Riwayat kurasi', prefix: 'KUR', roles: ['super'], del: true, q: ['Lembaga', 'Judul', 'Event', 'Predikat'], sort: (a, b) => (+b.Tahun || 0) - (+a.Tahun || 0) || (+a.Urut || 99) - (+b.Urut || 99), def: () => ({ Status: 'publish', Jenis: 'Kurasi', Tahun: String(new Date().getFullYear()), Skala: '100' }),
  fields: [{ k: 'Tahun', l: 'Tahun', t: 'number', req: 1 }, { k: 'Lembaga', l: 'Lembaga penilai / pemberi (mis. Puspresnas, Dispora)', req: 1 }, { k: 'Jenis', l: 'Jenis', t: 'select', opts: () => PO_JENIS.map(x => [x, x]) }, { k: 'Judul', l: 'Judul penilaian / penghargaan' }, { k: 'Event', l: 'Event yang dinilai (teks bebas)' }, { k: 'Nilai', l: 'Nilai / skor (angka atau huruf, mis. 88,5 atau A)' }, { k: 'Skala', l: 'Skala nilai (mis. 100) — kosongkan bila huruf' }, { k: 'Predikat', l: 'Predikat (mis. Sangat Baik)' }, { k: 'Catatan', l: 'Catatan / komentar penilai', t: 'textarea', rows: 3 }, { k: 'FileID', l: 'Unggah bukti (PDF)', t: 'doc' }, { k: 'Url', l: 'atau tautan bukti', t: 'url' }, { k: 'Urut', l: 'Urutan dalam tahun yang sama', t: 'number' }, { k: 'Status', l: 'Status', t: 'select', req: 1, opts: () => [['publish', 'Tampil di publik'], ['draft', 'Draf (disembunyikan)']] }],
  cols: [['Tahun', r => '<b class="tab-num">' + esc(r.Tahun) + '</b>'], ['Penilaian', r => '<b>' + esc(r.Judul || r.Jenis) + '</b><div class="muted" style="font-size:12px">' + esc(r.Lembaga) + (r.Event ? ' • ' + esc(r.Event) : '') + '</div>'], ['Nilai', r => '<b class="tab-num">' + esc(r.Nilai || '—') + '</b>' + (r.Skala && r.Nilai ? ' <span class="muted">/ ' + esc(r.Skala) + '</span>' : '') + (r.Predikat ? '<div class="muted" style="font-size:12px">' + esc(r.Predikat) + '</div>' : '')], ['Bukti', r => r.FileID ? '<span class="pill pill-ok">PDF</span>' : r.Url ? '<span class="pill pill-gray">Tautan</span>' : '<span class="muted">—</span>'], ['Status', r => r.Status === 'publish' ? '<span class="pill pill-ok">Tampil</span>' : '<span class="pill pill-gray">Draf</span>']] };
/* ── Admin ── */
ROUTES['a-porto'] = {
  admin: true, roles: ['super'], title: 'Portofolio & Profil',
  render(el) {
    ['ArsipEvent', 'RiwayatKurasi'].forEach(t => { S.a[t] = S.a[t] || []; });
    const tab = S.ui.porto || 'profil', s = S.a.Settings || {}, T = [['profil', 'Profil & branding'], ['ArsipEvent', 'Event selesai (arsip)'], ['RiwayatKurasi', 'Riwayat kurasi']];
    let body;
    if (tab === 'profil') body = '<div class="card-sk"><h3>Profil & branding penyelenggara</h3><p class="muted" style="font-size:13px">Tampil di halaman publik <b>Portofolio</b>. Daftar event dan riwayat kurasi diisi pada tab di samping; angka total dihitung otomatis dari event di aplikasi + arsip.</p><div class="grid g2">' + PORTO_F.map(f => f[2] === 'ta' ? '' : fieldHtml(f[0] === 'porto_aktif' ? { k: 's_porto_aktif', l: 'Halaman Portofolio di situs', t: 'select', opts: () => [['TRUE', 'Tampilkan'], ['FALSE', 'Sembunyikan']] } : { k: 's_' + f[0], l: f[1], t: f[2] === 'file' ? 'file' : 'text', folder: 'foto' }, s[f[0]] || (f[0] === 'porto_aktif' ? 'TRUE' : ''))).join('') + '</div>' + PORTO_F.filter(f => f[2] === 'ta').map(f => fieldHtml({ k: 's_' + f[0], l: f[1], t: 'textarea', rows: 4 }, s[f[0]] || '')).join('') + '<div class="adm-actions"><button class="btn-sk btn-red" data-act="portoSave">' + ic('check-lg') + ' Simpan profil</button><button class="btn-sk btn-ghost" data-nav="portofolio">' + ic('eye') + ' Lihat halaman publik</button></div></div>';
    else body = '<div class="note-sk" style="margin-bottom:12px">' + (tab === 'ArsipEvent' ? 'Catat event yang <b>sudah selesai</b> (termasuk yang tidak dikelola lewat aplikasi ini). Event di aplikasi yang berstatus <b>selesai</b> otomatis ikut tampil, tidak perlu diisi ulang.' : 'Catat hasil kurasi, akreditasi, penilaian, atau penghargaan yang pernah diterima beserta nilainya. Bukti (PDF/tautan) opsional.') + '</div>' + crudHtml(tab);
    el.innerHTML = '<div class="adm-h"><div><h1>Portofolio & profil penyelenggara</h1><div class="muted">Membranding Penggerak Olahraga Indonesia: profil, event yang pernah dilaksanakan, dan riwayat nilai kurasi.</div></div></div><div class="seg" style="margin-bottom:14px">' + T.map(t => '<button class="' + (tab === t[0] ? 'on' : '') + '" data-act="admTab" data-k="porto" data-v="' + t[0] + '" data-view="a-porto">' + t[1] + '</button>').join('') + '</div>' + body;
    if (tab !== 'profil') crudBody(tab);
  }
};
ACT.portoSave = () => {
  const pairs = {}; PORTO_F.forEach(f => { const e = $('#ff_s_' + f[0]); if (e) pairs[f[0]] = String(e.value).trim(); });
  if (!pairs.porto_aktif) pairs.porto_aktif = 'TRUE';
  const prev = Object.assign({}, S.a.Settings); S.a.Settings = Object.assign({}, S.a.Settings, pairs); afterLocal(); applyBrand();
  persist('settings.save', { pairs }, { rollback: () => { S.a.Settings = prev; afterLocal(); applyBrand(); }, ok: () => toast('Profil portofolio disimpan.', 'ok') });
};
/* ── Publik ── */
const poInt = v => parseInt(String(v || '').replace(/\D/g, ''), 10) || 0;
const poLines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf('|'); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });
function portoEvents() {
  const d = S.d, kz = d.kurasi;
  const app = (d.event || []).filter(e => e.Status === 'selesai').map(e => ({ id: e.ID, app: true, nama: e.Nama, mulai: e.TglMulai, selesai: e.TglSelesai, lokasi: e.Lokasi, cabor: evCabor(e).map(c => (IX.cab[c] || {}).Nama).filter(Boolean), peran: 'Penyelenggara', tingkat: e.Tingkat || '', pemberi: e.Penyelenggara || '', peserta: kz ? ((kz[e.ID] || {}).n || 0) : new Set((d.ikut || []).filter(x => x.e === e.ID).map(x => x.p)).size, kontingen: kz ? ((kz[e.ID] || {}).sek || 0) : 0, nomor: (d.kategori || []).filter(k => k.EventID === e.ID).length, sorotan: '', ringkasan: '', poster: e.Poster, url: '', semat: false }));
  const ars = (d.arsip || []).map(a => ({ id: a.ID, app: false, nama: a.Nama, mulai: a.TglMulai, selesai: a.TglSelesai, lokasi: [a.Lokasi, a.Kota].filter(Boolean).join(', '), cabor: String(a.Cabor || '').split(',').map(x => x.trim()).filter(Boolean), peran: a.Peran, tingkat: a.Tingkat, pemberi: a.Pemberi, peserta: poInt(a.Peserta), kontingen: poInt(a.Kontingen), nomor: poInt(a.Nomor), sorotan: a.Sorotan, ringkasan: a.Ringkasan, poster: a.Poster, url: a.Url, semat: a.Sematkan === 'TRUE' }));
  return app.concat(ars).sort((a, b) => (b.mulai || '') < (a.mulai || '') ? -1 : 1);
}
const poNilai = r => { const n = parseFloat(String(r.Nilai || '').replace(',', '.')), sk = parseFloat(String(r.Skala || '').replace(',', '.')); return isNaN(n) ? null : sk > 0 ? Math.round(n / sk * 1000) / 10 : n <= 100 ? n : null; };
/* Angka ringkas portofolio (dipakai halaman Portofolio dan blok di beranda). */
function portoStat(all, kur) {
  const thn = all.map(e => +(e.mulai || '').slice(0, 4)).filter(Boolean), thnAwal = Math.min.apply(null, thn.concat([+set('tahun_berdiri') || 9999]).filter(x => x < 9999).concat([9999]));
  const nilai = kur.map(poNilai).filter(x => x !== null), rata = nilai.length ? Math.round(nilai.reduce((a, b) => a + b, 0) / nilai.length * 10) / 10 : null;
  const kp = [[all.length, 'Event terselenggara'], [all.reduce((a, e) => a + e.peserta, 0), 'Atlet & peserta'], [all.reduce((a, e) => a + e.kontingen, 0), 'Kontingen terlibat'], [new Set([].concat.apply([], all.map(e => e.cabor))).size, 'Cabang olahraga']];
  if (thnAwal < 9999) kp.push([Math.max(1, new Date().getFullYear() - thnAwal + 1), 'Tahun pengalaman']); if (kur.length) kp.push([kur.length, 'Kurasi & penghargaan']); if (rata !== null) kp.push([String(rata).replace('.', ','), 'Rata-rata nilai kurasi']);
  return { kp, rata, nilai };
}
/* Blok ringkas di beranda: angka, tiga event unggulan/terbaru, nilai kurasi terakhir, dan tombol ke halaman lengkap. */
function portoTeaser() {
  if (set('porto_aktif') === 'FALSE') return '';
  const all = portoEvents(), kur = (S.d.kurasiRw || []).slice().sort((a, b) => (+b.Tahun || 0) - (+a.Tahun || 0) || (+a.Urut || 99) - (+b.Urut || 99));
  if (!all.length && !kur.length && !set('porto_ringkas')) return '';
  const ps = portoStat(all, kur), top = all.slice().sort((a, b) => (b.semat ? 1 : 0) - (a.semat ? 1 : 0) || ((b.mulai || '') < (a.mulai || '') ? -1 : 1)).slice(0, 3);
  const judul = set('porto_judul') || ('Portofolio ' + (set('nama_situs') || SITE)), k0 = kur[0];
  return '<div class="sec-h" id="beranda-porto"><div><div class="eyebrow">' + ic('briefcase') + ' Portofolio</div><h2>' + esc(judul) + '</h2></div><button class="link" data-nav="portofolio">Lihat portofolio lengkap ' + ic('arrow-right') + '</button></div>' +
    (set('porto_ringkas') ? '<p class="muted" style="max-width:70ch;margin:0 0 14px">' + esc(set('porto_ringkas')) + '</p>' : '') +
    '<div class="kpis" style="margin-bottom:16px">' + ps.kp.slice(0, 4).map(x => '<div class="kpi"><small>' + esc(x[1]) + '</small><b>' + (typeof x[0] === 'number' ? x[0].toLocaleString('id-ID') : esc(String(x[0]))) + '</b></div>').join('') + '</div>' +
    (top.length ? '<div class="grid g3">' + top.map(portoCard).join('') + '</div>' : '') +
    (k0 ? '<div class="card-sk" style="margin-top:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">' + ic('patch-check') + '<div style="flex:1;min-width:200px"><b>Kurasi terakhir: ' + esc(k0.Judul || k0.Lembaga) + ' (' + esc(k0.Tahun) + ')</b><div class="muted" style="font-size:13px">' + esc(k0.Lembaga) + (k0.Nilai ? ' • Nilai ' + esc(k0.Nilai) + (k0.Skala ? ' dari ' + esc(k0.Skala) : '') : '') + (k0.Predikat ? ' • ' + esc(k0.Predikat) : '') + '</div></div><button class="btn-sk btn-ghost btn-sm" data-nav="portofolio">Riwayat kurasi</button></div>' : '');
}
function portoCard(e) {
  const stat = [[e.peserta, 'atlet'], [e.kontingen, 'kontingen'], [e.nomor, 'nomor']].filter(x => x[0]).map(x => '<span><b class="tab-num">' + x[0].toLocaleString('id-ID') + '</b> ' + x[1] + '</span>').join('');
  return '<article class="card-sk ev-card">' + (e.poster ? '<div class="ev-poster"><img loading="lazy" alt="" src="' + esc(imgUrl(e.poster, 640)) + '"></div>' : '') +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (e.semat ? '<span class="pill pill-gold">' + ic('star-fill') + ' Unggulan</span>' : '') + (e.peran ? '<span class="pill pill-ok">' + esc(e.peran) + '</span>' : '') + (e.tingkat ? '<span class="pill pill-gray">' + esc(e.tingkat) + '</span>' : '') + '</div>' +
    '<h3>' + esc(e.nama) + '</h3><div class="muted" style="font-size:13px">' + ic('calendar-event') + ' ' + esc(frange(e.mulai, e.selesai)) + (e.lokasi ? '<br>' + ic('geo-alt') + ' ' + esc(e.lokasi) : '') + (e.pemberi ? '<br>' + ic('building') + ' ' + esc(e.pemberi) : '') + '</div>' +
    (e.cabor.length ? '<div class="ev-cabs">' + e.cabor.slice(0, 6).map(c => '<span class="pill pill-gray">' + esc(c) + '</span>').join('') + '</div>' : '') +
    (e.sorotan ? '<div style="font-weight:600;color:var(--gold-text)">' + ic('trophy') + ' ' + esc(e.sorotan) + '</div>' : '') + (e.ringkasan ? '<p class="muted" style="font-size:13px;margin:0">' + esc(e.ringkasan) + '</p>' : '') +
    (stat ? '<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:13px">' + stat + '</div>' : '') +
    '<div style="margin-top:auto">' + (e.app ? '<button class="btn-sk btn-ghost btn-sm" data-nav="event-detail" data-id="' + esc(e.id) + '">Lihat detail & hasil</button>' : e.url ? '<a class="btn-sk btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(e.url) + '">' + ic('box-arrow-up-right') + ' Dokumentasi</a>' : '') + '</div></article>';
}
ROUTES.portofolio = {
  title: 'Portofolio', fresh: true,
  render(el) {
    const d = S.d, f = S.ui.po = S.ui.po || { y: '', c: '', n: 9 }, all = portoEvents(), kur = (d.kurasiRw || []).slice().sort((a, b) => (+b.Tahun || 0) - (+a.Tahun || 0) || (+a.Urut || 99) - (+b.Urut || 99));
    if (set('porto_aktif') === 'FALSE') { el.innerHTML = '<div class="wrap">' + empty('briefcase', 'Halaman portofolio tidak ditampilkan.') + '</div>'; return; }
    const yrs = Array.from(new Set(all.map(e => (e.mulai || '').slice(0, 4)).filter(Boolean))).sort().reverse(), cabs = Array.from(new Set([].concat.apply([], all.map(e => e.cabor)))).sort();
    const list = all.filter(e => (!f.y || (e.mulai || '').slice(0, 4) === f.y) && (!f.c || e.cabor.indexOf(f.c) >= 0)), shown = list.slice(0, f.n);
    const ps = portoStat(all, kur), nilai = ps.nilai, rata = ps.rata, kp = ps.kp;
    const extra = poLines(set('porto_sorotan')), lay = poLines(set('porto_layanan')), judul = set('porto_judul') || ('Portofolio ' + (set('nama_situs') || SITE));
    el.innerHTML = '<section class="hero hero-poi" ' + (set('porto_cover') ? 'style="background-image:linear-gradient(135deg,rgba(14,46,35,.92),rgba(31,74,58,.82)),url(' + esc(imgUrl(set('porto_cover'), 1600)) + ');background-size:cover;background-position:center"' : '') + '><div class="hero-in" style="grid-template-columns:1fr"><div><div class="hero-brand"><img alt="" src="' + esc(LOGO_L) + '"><span class="pill pill-gold">' + ic('briefcase') + ' Portofolio & profil</span></div><h1 style="margin-top:14px">' + esc(judul) + '</h1><p>' + esc(set('porto_ringkas') || set('tagline') || '') + '</p><div class="actions"><a class="btn-sk btn-gold" href="#porto-event" data-act="poGo" data-v="porto-event">' + ic('calendar-check') + ' Lihat event</a><button class="btn-sk btn-ghost" data-act="cetak">' + ic('printer') + ' Cetak portofolio</button>' + (set('kontak_wa') ? '<a class="btn-sk btn-ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(set('kontak_wa').replace(/\D/g, '')) + '?text=' + encodeURIComponent('Halo, saya ingin berdiskusi tentang penyelenggaraan event bersama ' + (set('nama_situs') || SITE)) + '">' + ic('whatsapp') + ' Hubungi kami</a>' : '') + '</div></div></div></section>' +
      '<div class="wrap" style="padding-top:20px"><div class="kpis" style="margin-bottom:16px">' + kp.map(k => '<div class="kpi"><small>' + esc(k[1]) + '</small><b>' + (typeof k[0] === 'number' ? k[0].toLocaleString('id-ID') : esc(k[0])) + '</b></div>').join('') + '</div>' +
      (extra.length ? '<div class="kpis" style="margin-bottom:16px">' + extra.map(k => '<div class="kpi" style="border-top:3px solid var(--gold)"><small>' + esc(k[1]) + '</small><b>' + esc(k[0]) + '</b></div>').join('') + '</div>' : '') +
      ((set('tentang_teks') || set('visi_misi')) ? '<div class="split" style="margin-bottom:8px"><div class="card-sk"><h3>Tentang kami</h3><div class="prose">' + esc(set('tentang_teks')) + '</div>' + (set('visi_misi') ? '<h3 style="margin-top:14px">Visi & misi</h3><div class="prose">' + esc(set('visi_misi')) + '</div>' : '') + '</div><aside class="card-sk"><h3>' + ic('patch-check') + ' Legalitas</h3><div class="prose" style="font-size:13px">' + esc(set('legalitas') || '—') + '</div>' + (set('tahun_berdiri') ? '<div class="sum-row"><span>Berdiri sejak</span><b>' + esc(set('tahun_berdiri')) + '</b></div>' : '') + '</aside></div>' : '') +
      (lay.length ? '<div class="sec-h"><div><div class="eyebrow">Yang kami kerjakan</div><h2>Layanan penyelenggaraan</h2></div></div><div class="grid g3" style="margin-bottom:8px">' + lay.map(l => '<div class="card-sk"><h3>' + esc(l[0]) + '</h3>' + (l[1] ? '<p class="muted" style="margin:6px 0 0">' + esc(l[1]) + '</p>' : '') + '</div>').join('') + '</div>' : '') +
      '<div class="sec-h" id="porto-event"><div><div class="eyebrow">Rekam jejak</div><h2>Event yang telah dilaksanakan</h2></div></div>' +
      '<div class="filters"><select class="in" data-ch="poF" data-k="y" aria-label="Tahun">' + selOpts(yrs.map(y => [y, y]), f.y, 'Semua tahun') + '</select><select class="in" data-ch="poF" data-k="c" aria-label="Cabor">' + selOpts(cabs.map(c => [c, c]), f.c, 'Semua cabor') + '</select><span class="muted" style="align-self:center;font-size:13px">' + list.length + ' event</span></div>' +
      (shown.length ? '<div class="grid g3">' + shown.map(portoCard).join('') + '</div>' + (list.length > shown.length ? '<div style="text-align:center;margin:16px 0"><button class="btn-sk btn-ghost" data-act="poMore">Tampilkan lebih banyak (' + (list.length - shown.length) + ')</button></div>' : '') : empty('calendar-check', all.length ? 'Tidak ada event untuk filter ini.' : 'Event yang telah selesai akan tampil di sini.')) +
      '<div class="sec-h" style="margin-top:24px"><div><div class="eyebrow">Penilaian & pengakuan</div><h2>Riwayat nilai kurasi</h2></div></div>' +
      (kur.length ? (nilai.length > 1 ? '<div class="card-sk" style="margin-bottom:14px"><h3>' + ic('graph-up-arrow') + ' Perkembangan nilai</h3><div class="chart-box" style="height:220px"><canvas id="chKur" role="img" aria-label="Grafik nilai kurasi per tahun"></canvas></div></div>' : '') +
        '<div class="card-sk"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Tahun</th><th>Penilaian</th><th>Lembaga</th><th class="r">Nilai</th><th>Predikat</th><th></th></tr></thead><tbody>' + kur.map(r => '<tr><td data-l="Tahun" class="tab-num"><b>' + esc(r.Tahun) + '</b></td><td data-l="Penilaian"><b>' + esc(r.Judul || r.Jenis) + '</b><div class="muted" style="font-size:12px">' + esc([r.Jenis, r.Event].filter(Boolean).join(' • ')) + '</div>' + (r.Catatan ? '<div class="muted" style="font-size:12px;margin-top:4px">“' + esc(r.Catatan) + '”</div>' : '') + '</td><td data-l="Lembaga">' + esc(r.Lembaga) + '</td><td data-l="Nilai" class="r"><b class="tab-num">' + esc(r.Nilai || '—') + '</b>' + (r.Skala && r.Nilai ? ' <span class="muted">/ ' + esc(r.Skala) + '</span>' : '') + '</td><td data-l="Predikat">' + (r.Predikat ? '<span class="pill pill-gold">' + esc(r.Predikat) + '</span>' : '—') + '</td><td>' + (r.FileID || r.Url ? '<a class="btn-sk btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(r.Url || 'https://drive.google.com/file/d/' + r.FileID + '/view') + '">' + ic('file-earmark-text') + ' Bukti</a>' : '') + '</td></tr>').join('') + '</tbody></table></div></div>' : empty('award', 'Riwayat kurasi belum dipublikasikan.')) +
      '<div class="card-sk edge-red" style="margin:24px 0"><h3>' + ic('briefcase') + ' Rencanakan event Anda bersama kami</h3><p class="muted">' + esc(set('porto_cta') || set('kontak_kerjasama') || 'Hubungi sekretariat untuk penyelenggaraan kejuaraan, sistem pendaftaran, hasil live, dan e-sertifikat.') + '</p><div style="display:flex;gap:8px;flex-wrap:wrap">' + (set('kontak_wa') ? '<a class="btn-sk btn-red" target="_blank" rel="noopener" href="https://wa.me/' + esc(set('kontak_wa').replace(/\D/g, '')) + '">' + ic('whatsapp') + ' WhatsApp</a>' : '') + (set('kontak_email') ? '<a class="btn-sk btn-ghost" href="mailto:' + esc(set('kontak_email')) + '">' + ic('envelope') + ' Email</a>' : '') + '<button class="btn-sk btn-ghost" data-nav="tentang">' + ic('building-check') + ' Statistik & mitra</button></div></div></div>';
    if (nilai.length > 1) { const pts = kur.filter(r => poNilai(r) !== null).slice().reverse(); whenChart(() => mkChart('chKur', { type: 'line', data: { labels: pts.map(r => r.Tahun + ' · ' + (r.Lembaga || '').slice(0, 14)), datasets: [{ label: 'Nilai (%)', data: pts.map(poNilai), borderColor: '#2F7A5C', backgroundColor: 'rgba(254,189,1,.25)', pointBackgroundColor: '#FEBD01', pointRadius: 5, fill: true, tension: .25 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { suggestedMin: 0, suggestedMax: 100 } } } })); }
  }
};
INP.poF = el => { S.ui.po[el.dataset.k] = el.value; S.ui.po.n = 9; mount('portofolio', true); };
ACT.poMore = () => { S.ui.po.n += 9; mount('portofolio', true); };
ACT.poGo = (el, e) => { e && e.preventDefault && e.preventDefault(); const t = document.getElementById(el.dataset.v); if (t) t.scrollIntoView({ behavior: 'smooth' }); };
/* ══ SISTEM & DATABASE (Super Admin) ══
 * 1. Basis data: Google Sheets ⇄ Supabase (salin, cek konsistensi, aktifkan, kembali)
 * 2. Alamat & kunci (Script Properties lewat daftar izin, tampil tersamar)
 * 3. Migrasi dari app lama (pindai/dry-run → jalankan → ulangi sebelum pindah)
 */
ADM_MENU.splice(ADM_MENU.findIndex(m => m[0] === 'a-set'), 0, ['a-sistem', 'Sistem & Database', 'hdd-network', ['super']]);
const SIS_KUNCI = [
  ['FRONTEND_URL', 'Alamat situs (GitHub Pages)', 'https://nama-akun.github.io/nama-repo/', 'Dipakai QR sertifikat, kwitansi & ID card.', false],
  ['SUPABASE_URL', 'Supabase — Project URL', 'https://abcd1234.supabase.co', 'Supabase → Project Settings → Data API.', false],
  ['SUPABASE_ANON_KEY', 'Supabase — kunci publishable / anon', 'sb_publishable_…', 'Boleh tampil di browser: hanya bisa membaca data publik (RLS).', true],
  ['SUPABASE_SERVICE_KEY', 'Supabase — kunci secret / service_role', 'sb_secret_…', 'RAHASIA. Hanya disimpan di Script Properties, tidak pernah dikirim ke browser.', true]
];
const MIG_TABEL = ['Pengaturan', 'Admin', 'Cabor', 'Event', 'Kategori', 'Sekolah', 'Dojo', 'Akun', 'Peserta', 'Official', 'Pengajuan', 'Pendaftaran', 'Tagihan', 'Pembayaran', 'Pertandingan', 'Hasil', 'Skor', 'Rekor', 'Medali', 'Sertifikat', 'IDCard', 'Dokumentasi', 'Berita', 'Unduhan', 'Sponsor', 'ArsipEvent', 'RiwayatKurasi', 'Acara', 'Lynk', 'UbahData', 'Pesan', 'ReminderLog', 'Log'];
S.sis = { st: null, cek: null, salin: null, mig: null, migPilih: MIG_TABEL.filter(n => n !== 'Log') };

async function muatSistem(uji) {
  const r = await api('sistem.status', { uji: !!uji });
  if (r && r.success) { S.sis.st = r.data; if (S.view === 'a-sistem') mount('a-sistem', true); }
  else if (r) toast(r.message, 'bad');
  return r;
}
ROUTES['a-sistem'] = {
  admin: true, roles: ['super'], title: 'Sistem & Database', keep: true,
  onShow() { if (!S.sis.st) muatSistem(false); },
  render(el) {
    const st = S.sis.st;
    if (!st) { el.innerHTML = '<div class="adm-h"><div><h1>Sistem & database</h1></div></div><div class="skel" style="height:160px"></div><div class="skel" style="height:220px;margin-top:16px"></div>'; return; }
    const sb = st.supabase, sbMode = st.db === 'supabase', rh = st.rahasia || {};
    const kunciLengkap = rh.SUPABASE_URL && rh.SUPABASE_URL.ada && rh.SUPABASE_SERVICE_KEY && rh.SUPABASE_SERVICE_KEY.ada;
    const pill = (ok, t1, t0) => '<span class="pill ' + (ok ? 'pill-ok' : 'pill-warn') + '">' + ic(ok ? 'check-circle' : 'exclamation-triangle') + ' ' + (ok ? t1 : t0) + '</span>';
    const langkah = (n, judul, isi) => '<div class="sis-step"><span class="sis-n">' + n + '</span><div><b>' + judul + '</b><div class="muted" style="font-size:13px">' + isi + '</div></div></div>';
    const cek = S.sis.cek, salin = S.sis.salin;
    const tabelCek = cek ? '<div class="tbl-scroll" style="margin-top:10px"><table class="t"><thead><tr><th>Tabel</th><th>Sheets</th><th>Supabase</th><th>Status</th></tr></thead><tbody>' + cek.tabel.map(t => '<tr><td>' + esc(t.tabel) + '</td><td class="tab-num">' + t.sheets + '</td><td class="tab-num">' + t.supabase + '</td><td>' + (t.sama ? '<span class="pill pill-ok">sama</span>' : '<span class="pill pill-bad">beda' + (t.barisBeda ? ' (baris ' + t.barisBeda + ')' : '') + '</span>') + '</td></tr>').join('') + '</tbody></table></div>' : '';
    el.innerHTML = '<div class="adm-h"><div><h1>Sistem & database</h1><div class="muted">Versi aplikasi ' + esc(st.versi) + ' • Data dibaca dari <b>' + (sbMode ? 'Supabase (PostgreSQL)' : 'Google Sheets') + '</b></div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="sisMuat">' + ic('arrow-repeat') + ' Muat status</button>' + (st.spreadsheet ? '<a class="btn-sk btn-ghost" href="' + esc(st.spreadsheet) + '" target="_blank" rel="noopener">' + ic('table') + ' Buka spreadsheet</a>' : '') + '</div></div>' +
      '<div class="split"><div>' +
      // ── Kartu 1: basis data ──
      '<div class="card-sk" style="margin-bottom:16px"><h3>' + ic('database') + ' Basis data</h3>' +
      '<p style="margin:.2em 0 12px">' + pill(true, sbMode ? 'Mode Supabase aktif' : 'Mode Google Sheets aktif', '') + ' ' + (sb ? (sb.ok ? pill(true, 'Supabase terhubung (' + sb.ms + ' ms)', '') : '<span class="pill pill-bad">' + ic('x-circle') + ' ' + esc(sb.galat || ('Tabel kurang: ' + (sb.kurang || []).join(', '))) + '</span>') : '') + '</p>' +
      (sbMode ? '<p class="muted" style="font-size:13px">Data publik dibaca browser langsung dari Supabase (snapshot versi <b class="tab-num">' + esc(st.snapVer || '-') + '</b>). Penulisan, berkas Drive, dan email tetap lewat Apps Script.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-sk btn-ghost" data-act="sisUji">' + ic('activity') + ' Uji koneksi</button><button class="btn-sk btn-danger" data-act="sisMode" data-v="sheets">' + ic('arrow-counterclockwise') + ' Kembali ke Google Sheets</button></div>'
        : langkah(1, 'Isi URL & kunci Supabase', 'Di kartu "Alamat & kunci" (kanan/bawah).') + langkah(2, 'Jalankan SETUP_SUPABASE.sql', 'Supabase → SQL Editor → tempel isi berkas → Run. Aman diulang.') +
          langkah(3, 'Salin data & cek', 'Salin semua tabel dari Sheets, lalu bandingkan isinya.') + langkah(4, 'Aktifkan Supabase', 'Disalin ulang sekali lagi di dalam kunci, dicek, baru dipindah.') +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn-sk btn-ghost" data-act="sisUji"' + (kunciLengkap ? '' : ' disabled') + '>' + ic('activity') + ' Uji koneksi</button><button class="btn-sk btn-ghost" data-act="sisSalin"' + (kunciLengkap ? '' : ' disabled') + '>' + ic('cloud-upload') + ' Salin ke Supabase</button><button class="btn-sk btn-ghost" data-act="sisCek"' + (kunciLengkap ? '' : ' disabled') + '>' + ic('list-check') + ' Cek konsistensi</button><button class="btn-sk btn-navy" data-act="sisMode" data-v="supabase"' + (kunciLengkap ? '' : ' disabled') + '>' + ic('lightning-charge') + ' Aktifkan Supabase</button></div>' +
          (st.migrasiBerjalan && st.migrasiBerjalan.length ? '<p class="muted" style="font-size:13px;margin-top:8px">Penyalinan tertunda: ' + st.migrasiBerjalan.length + ' tabel selesai. Tekan "Salin ke Supabase" untuk melanjutkan.</p>' : '')) +
      (salin ? '<div class="card-sk" style="margin-top:12px;background:var(--inset)"><b>' + (salin.selesai ? 'Penyalinan selesai' : 'Penyalinan sebagian') + '</b><div class="muted" style="font-size:13px">' + salin.hasil.map(h => esc(h.tabel) + ' ' + h.baris).join(' • ') + '</div>' + (salin.peringatan || []).map(w => '<div style="font-size:13px;color:var(--warn-fg)">' + ic('exclamation-triangle') + ' ' + esc(w) + '</div>').join('') + '</div>' : '') +
      tabelCek + '</div>' +
      // ── Kartu 3: migrasi app lama ──
      sisMigrasiHtml() +
      '</div><div>' +
      // ── Kartu 2: alamat & kunci ──
      '<div class="card-sk" style="margin-bottom:16px"><h3>' + ic('key') + ' Alamat & kunci</h3><p class="muted" style="font-size:13px">Disimpan di <b>Script Properties</b>, bukan di kode atau spreadsheet. Yang tersimpan hanya ditampilkan tersamar. Kosongkan kolom = tidak diubah.</p>' +
      SIS_KUNCI.map(k => { const v = rh[k[0]] || {}; return '<div class="fld"><label for="sk_' + k[0] + '">' + esc(k[1]) + ' ' + (v.ada ? '<span class="pill pill-ok">tersimpan</span>' : '<span class="pill pill-gray">kosong</span>') + '</label><div class="sis-row"><input id="sk_' + k[0] + '" class="in" ' + (k[4] ? 'type="password" autocomplete="off"' : 'type="url" autocomplete="off"') + ' spellcheck="false" placeholder="' + esc(v.ada ? v.samar : k[2]) + '"><button class="btn-sk btn-navy" data-act="sisSimpan" data-k="' + k[0] + '">Simpan</button>' + (v.ada ? '<button class="icon-btn" data-act="sisHapus" data-k="' + k[0] + '" aria-label="Hapus ' + esc(k[1]) + '" title="Hapus">' + ic('trash') + '</button>' : '') + '</div><div class="muted" style="font-size:12px;margin-top:4px">' + esc(k[3]) + '</div></div>'; }).join('') +
      '<div class="muted" style="font-size:12px;border-top:1px solid var(--line);padding-top:8px">SESSION_SECRET: ' + esc((rh.SESSION_SECRET || {}).samar || '-') + ' • QR_SECRET: ' + esc((rh.QR_SECRET || {}).samar || '-') + ' (dibangkitkan otomatis; ubah hanya dari Apps Script → Setelan Proyek → Script Properties).</div></div>' +
      '<div class="card-sk edge-red"><h3>' + ic('shield-check') + ' Catatan keamanan</h3><ul style="padding-left:18px;font-size:13px;margin:0"><li>Jangan bagikan spreadsheet database & jangan menambah editor proyek Apps Script sembarangan.</li><li>Kunci <b>secret</b> Supabase hanya untuk Apps Script. Bila bocor: buat kunci baru di Supabase → simpan di sini → hapus kunci lama.</li><li>Frontend (GitHub Pages) hanya memegang URL Web App & kunci publishable.</li></ul></div>' +
      '</div></div>';
  }
};
function sisMigrasiHtml() {
  const m = S.sis.mig, pilih = S.sis.migPilih;
  const hasil = m ? '<div style="margin-top:12px"><b>' + (m.dryRun ? 'Hasil pindai (belum ada yang ditulis)' : 'Hasil impor') + '</b> — sumber: ' + esc(m.source.name) + '<div class="tbl-scroll" style="margin-top:6px"><table class="t"><thead><tr><th>Data</th><th>Di app lama</th><th>Ditambah</th><th>Diperbarui</th><th>Dilewati</th></tr></thead><tbody>' +
    Object.keys(m.report).map(n => { const r = m.report[n]; return '<tr><td>' + esc(n) + '</td><td class="tab-num">' + esc(r.source) + '</td><td class="tab-num">' + (r.inserted || 0) + '</td><td class="tab-num">' + (r.updated || 0) + '</td><td class="tab-num">' + (r.skipped || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
    (m.warnings || []).map(w => '<div style="font-size:13px;margin-top:6px;color:var(--warn-fg)">' + ic('exclamation-triangle') + ' ' + esc(w) + '</div>').join('') + '</div>' : '';
  return '<div class="card-sk"><h3>' + ic('box-arrow-in-down') + ' Migrasi dari app lama</h3><p class="muted" style="font-size:13px">Spreadsheet app lama <b>hanya dibaca</b>, tidak pernah diubah. Aman diulang: data yang sudah ada tidak digandakan. Pakai akun Google yang sama agar foto & dokumen Drive tetap terbuka.</p>' +
    '<div class="fld"><label for="migSrc">URL / ID spreadsheet app lama</label><input id="migSrc" class="in" type="url" spellcheck="false" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/d/…/edit" value="' + esc(S.sis.migSrc || '') + '"></div>' +
    '<details style="margin:6px 0 10px"><summary style="cursor:pointer;font-size:14px">Pilih data (' + pilih.length + '/' + MIG_TABEL.length + ')</summary><div class="sis-cek">' + MIG_TABEL.map(n => '<label><input type="checkbox" data-ch="migTbl" value="' + n + '"' + (pilih.includes(n) ? ' checked' : '') + '> ' + n + '</label>').join('') + '</div></details>' +
    '<label class="chk"><input type="checkbox" id="migContoh"' + (S.sis.migContoh !== false ? ' checked' : '') + '> Hapus data contoh di app baru sebelum impor</label><br><label class="chk"><input type="checkbox" id="migTimpa"' + (S.sis.migTimpa ? ' checked' : '') + '> Timpa data yang sudah ada (pakai saat sinkron terakhir bila app baru belum dipakai)</label>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn-sk btn-ghost" data-act="migGo" data-v="pindai">' + ic('search') + ' Pindai (dry-run)</button><button class="btn-sk btn-navy" data-act="migGo" data-v="jalankan">' + ic('download') + ' Jalankan impor</button></div>' + hasil +
    '<details style="margin-top:12px"><summary style="cursor:pointer;font-size:14px"><b>Urutan pindah (cutover)</b></summary><ol style="font-size:13px;padding-left:18px"><li>Pindai → Jalankan impor → periksa atlet, tagihan, foto & pengaturan.</li><li>Salin <b>QR_SECRET</b> app lama ke Script Properties app baru agar QR yang sudah tercetak tetap sah.</li><li>Tepat sebelum pindah: Jalankan impor sekali lagi (delta).</li><li>Umumkan alamat baru. Bila sudah ada QR tercetak dari app lama, biarkan deployment lama tetap aktif agar QR itu tetap bisa dicek; bila belum, deployment lama boleh diarsipkan (datanya tetap aman).</li></ol></details></div>';
}
INP.migTbl = el => { const p = S.sis.migPilih; if (el.checked) { if (!p.includes(el.value)) p.push(el.value); } else S.sis.migPilih = p.filter(x => x !== el.value); };
ACT.sisMuat = async el => { const d = busy(el, 'Memuat…'); try { await muatSistem(false); } finally { d(); } };
ACT.sisUji = async el => { const d = busy(el, 'Menguji…'); try { const r = await muatSistem(true); if (r && r.success) toast(r.data.supabase && r.data.supabase.ok ? 'Supabase terhubung.' : 'Supabase belum siap — lihat keterangan.', r.data.supabase && r.data.supabase.ok ? 'ok' : 'bad'); } finally { d(); } };
ACT.sisSalin = async el => {
  const d = busy(el, 'Menyalin…');
  try { const r = await api('sistem.salin', {}); if (!r.success) { toast(r.message, 'bad'); return; } S.sis.salin = r.data; toast(r.message, r.data.selesai ? 'ok' : 'info'); await muatSistem(false); }
  catch (e) { toast(e.message, 'bad'); } finally { d(); }
};
ACT.sisCek = async el => {
  const d = busy(el, 'Membandingkan…');
  try { const r = await api('sistem.cek', {}); if (!r.success) { toast(r.message, 'bad'); return; } S.sis.cek = r.data; mount('a-sistem', true); toast(r.data.semuaSama ? 'Semua tabel identik.' : 'Ada tabel yang berbeda — salin ulang dulu.', r.data.semuaSama ? 'ok' : 'bad'); }
  catch (e) { toast(e.message, 'bad'); } finally { d(); }
};
ACT.sisMode = el => {
  const ke = el.dataset.v;
  confirmBox(ke === 'supabase' ? 'Aktifkan Supabase? Semua data disalin ulang & dicek dulu (±1 menit). Selama proses, penyimpanan lain menunggu.' : 'Kembali ke Google Sheets? Data terbaru di Supabase disalin ke spreadsheet terlebih dahulu.', async () => {
    closeModal(); toast('Memproses… jangan tutup halaman.', 'info');
    try {
      const r = await api('sistem.mode', { mode: ke });
      if (r.data && r.data.cek) S.sis.cek = r.data.cek;
      toast(r.message, r.success && r.data && r.data.pindah ? 'ok' : 'bad');
      if (r.success && r.data && r.data.pindah) { lsDel(BOOTK); if (ke === 'sheets') { lsDel(SBK); NET.sbMati = true; } else NET.sbMati = false; }
      await muatSistem(false);
    } catch (e) { toast(e.message, 'bad'); }
  }, ke === 'supabase' ? 'Ya, aktifkan' : 'Ya, kembali', ke !== 'supabase');
};
ACT.sisSimpan = async el => {
  const k = el.dataset.k, inp = $('#sk_' + k), v = inp.value.trim();
  if (!v) { toast('Isi nilai baru dulu.', 'bad'); return; }
  const d = busy(el, '…');
  try { const r = await api('rahasia.simpan', { kunci: k, nilai: v }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { inp.value = ''; await muatSistem(false); } }
  catch (e) { toast(e.message, 'bad'); } finally { d(); }
};
ACT.sisHapus = el => { const k = el.dataset.k; confirmBox('Hapus ' + k + ' dari Script Properties?', async () => { closeModal(); const r = await api('rahasia.simpan', { kunci: k, nilai: '__HAPUS__' }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) muatSistem(false); }, 'Hapus'); };
ACT.migGo = el => {
  const src = $('#migSrc').value.trim(), mode = el.dataset.v; S.sis.migSrc = src; S.sis.migContoh = $('#migContoh').checked; S.sis.migTimpa = $('#migTimpa').checked;
  if (!src) { toast('Tempel URL spreadsheet app lama.', 'bad'); return; }
  if (!S.sis.migPilih.length) { toast('Pilih minimal satu data.', 'bad'); return; }
  const go = async () => {
    const d = busy(el, mode === 'pindai' ? 'Memindai…' : 'Mengimpor…');
    try {
      const r = await api(mode === 'pindai' ? 'migrasi.pindai' : 'migrasi.jalankan', { sumber: src, tabel: S.sis.migPilih, timpa: S.sis.migTimpa, hapusContoh: S.sis.migContoh });
      if (!r.success) { toast(r.message, 'bad'); return; }
      S.sis.mig = r.data; toast(r.message, 'ok'); mount('a-sistem', true);
      if (mode !== 'pindai') reloadAdmin(true);
    } catch (e) { toast(e.message, 'bad'); } finally { d(); }
  };
  if (mode === 'pindai') go();
  else confirmBox('Jalankan impor dari app lama?' + (S.sis.migTimpa ? ' Data yang sudah ada AKAN DITIMPA dengan data app lama.' : ' Data yang sudah ada di app baru tidak ditimpa.'), () => { closeModal(); go(); }, 'Jalankan', false);
};
/* ══ SKALA BESAR — data publik per event, penyimpanan IndexedDB, lingkup admin ══
 * Halaman publik memuat INTI (kecil) sekali, lalu data satu event hanya saat event itu dibuka.
 * Skor baru di satu event hanya membuat data event itu diunduh ulang.
 */
const IDB = (() => {
  let dbp = null;
  const buka = () => dbp || (dbp = new Promise(res => {
    const habis = setTimeout(() => res(null), 1500);
    try {
      const r = indexedDB.open('poi5', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { clearTimeout(habis); res(r.result); };
      r.onerror = r.onblocked = () => { clearTimeout(habis); res(null); };
    } catch (e) { clearTimeout(habis); res(null); }
  }));
  return {
    get: k => buka().then(db => !db ? null : new Promise(res => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result === undefined ? null : q.result); q.onerror = () => res(null); } catch (e) { res(null); } })),
    set: (k, v) => buka().then(db => !db ? false : new Promise(res => { try { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = t.onabort = () => res(false); } catch (e) { res(false); } }))
  };
})();
/** Kemasan kolom dari server { __c, __r } → array objek seperti semula. */
function bukaKolom(v) {
  if (!v || !v.__c || !v.__r) return v;
  const c = v.__c, n = c.length;
  return v.__r.map(r => { const o = {}; for (let i = 0; i < n; i++) if (r[i] !== null) o[c[i]] = r[i]; return o; });
}
function bukaData(o) { if (o && typeof o === 'object') Object.keys(o).forEach(k => { const v = o[k]; if (v && v.__c) o[k] = bukaKolom(v); }); return o; }

const SHD = { ev: {}, ver: {}, sedang: {}, pakai: {}, idx: null, idxVer: '', idxSedang: null };
const evVerInti = id => ((S.boot && S.boot.evInfo) || {})[id] ? S.boot.evInfo[id].v : '';
/** Susun S.d dari INTI + shard event yang sudah dimuat + indeks atlet (bila ada). */
function gabungPublik() {
  const b = S.boot; if (!b) return;
  if (!b.skala) { S.d = b; return; }                   // server lama: data lengkap
  const pes = {}, put = p => { pes[p.ID] = pes[p.ID] ? Object.assign(pes[p.ID], p) : Object.assign({}, p); };
  (b.peserta || []).forEach(put);
  if (SHD.idx) SHD.idx.peserta.forEach(put);
  const ikut = [], skor = [], mch = [], ada = { s: {}, m: {} }, sert = {}, acara = [];
  Object.keys(SHD.ev).forEach(id => {
    const s = SHD.ev[id]; s.peserta.forEach(put); s.ikut.forEach(x => ikut.push(x));
    s.skor.forEach(x => { ada.s[x.ID] = 1; skor.push(x); }); s.pertandingan.forEach(m => { ada.m[m.ID] = 1; mch.push(m); });
    Object.assign(sert, s.sert || {}); (s.acara || []).forEach(x => acara.push(x));
  });
  (b.skor || []).forEach(x => { if (!ada.s[x.ID]) skor.push(x); });
  (b.pertandingan || []).forEach(m => { if (!ada.m[m.ID]) mch.push(m); });
  if (SHD.idx) SHD.idx.peserta.forEach(p => { if (p.sc) sert[p.ID] = +p.sc; });
  S.d = Object.assign({}, b, { peserta: Object.values(pes), ikut, skor, pertandingan: mch, sert, acara });
}
function setelahShard() { if (S.a) return; gabungPublik(); buildIndex(); markDirty(); }
function shdPill() {
  const n = Object.keys(SHD.sedang).length + (SHD.idxSedang ? 1 : 0);
  let el = $('#shdPill'); if (!el) { el = document.createElement('div'); el.id = 'shdPill'; el.className = 'shd-pill'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.hidden = !n; el.innerHTML = '<span class="skel-dot"></span> Memuat data event…';
}
async function ambilShard(id) {
  const ingin = evVerInti(id);
  if (sbConf()) {
    const s = await sbGet('BootCache?Kunci=eq.' + encodeURIComponent('ev:' + id) + '&select=Ver,Json', 20000);
    if (s && s[0] && s[0].Json) { try { return { ver: s[0].Ver, data: JSON.parse(s[0].Json) }; } catch (e) {} }
  }
  const r = await getJson(GAS_URL + '?action=event&id=' + encodeURIComponent(id) + '&ver=' + encodeURIComponent(SHD.ver[id] || ''));
  if (!r || !r.success) throw new Error((r && r.message) || 'Gagal memuat data event.');
  return r.data.unchanged ? { ver: SHD.ver[id], data: null } : { ver: r.data.ver || ingin, data: r.data.shard };
}
/** Pastikan data event-event ini tersedia & terbaru. Tidak memblokir tampilan: halaman dirender ulang saat data tiba. */
function perluEvent(ids) {
  if (S.a || !S.boot || !S.boot.skala) return Promise.resolve(true);
  ids = (ids || []).filter(id => id && IX.ev && IX.ev[id]);
  const kerja = ids.map(async id => {
    SHD.pakai[id] = Date.now();
    const ingin = evVerInti(id);
    if (SHD.ev[id] && SHD.ver[id] === ingin) return false;
    if (SHD.sedang[id]) return SHD.sedang[id];
    SHD.sedang[id] = (async () => {
      try {
        if (!SHD.ev[id]) { const c = await IDB.get('ev:' + id); if (c && c.data) { SHD.ev[id] = bukaData(c.data); SHD.ver[id] = c.ver; if (c.ver === ingin) return true; } }
        const r = await ambilShard(id);
        if (r.data) { SHD.ev[id] = bukaData(JSON.parse(JSON.stringify(r.data))); SHD.ver[id] = r.ver; IDB.set('ev:' + id, { ver: r.ver, data: r.data }); }
        return true;
      } catch (e) { return !!SHD.ev[id]; }
      finally { delete SHD.sedang[id]; shdPill(); }
    })();
    shdPill();
    return SHD.sedang[id];
  });
  return Promise.all(kerja).then(hasil => { if (hasil.some(Boolean)) setelahShard(); return true; });
}
/** Indeks semua atlet (direktori & profil). */
function perluIndeks() {
  if (S.a || !S.boot || !S.boot.skala) return Promise.resolve(true);
  if (SHD.idx && SHD.idxCek && Date.now() - SHD.idxCek < 120000) return Promise.resolve(true);
  if (SHD.idxSedang) return SHD.idxSedang;
  SHD.idxSedang = (async () => {
    try {
      let ubah = false;
      if (!SHD.idx) { const c = await IDB.get('atlet'); if (c && c.data) { SHD.idx = bukaData(c.data); SHD.idxVer = c.ver; ubah = true; setelahShard(); } }
      let r = null;
      if (sbConf()) { const s = await sbGet('BootCache?Kunci=eq.atlet&select=Ver,Json', 30000); if (s && s[0] && s[0].Json) r = { ver: s[0].Ver, data: JSON.parse(s[0].Json) }; }
      if (!r) { const g = await getJson(GAS_URL + '?action=atlet&ver=' + encodeURIComponent(SHD.idxVer || '')); if (g && g.success) r = g.data.unchanged ? { ver: SHD.idxVer, data: null } : { ver: g.data.ver, data: g.data.indeks }; }
      if (r && r.data && r.ver !== SHD.idxVer) { SHD.idx = bukaData(JSON.parse(JSON.stringify(r.data))); SHD.idxVer = r.ver; IDB.set('atlet', { ver: r.ver, data: r.data }); ubah = true; }
      SHD.idxCek = Date.now();
      if (ubah) setelahShard();
      return true;
    } catch (e) { return !!SHD.idx; }
    finally { SHD.idxSedang = null; shdPill(); }
  })();
  shdPill();
  return SHD.idxSedang;
}
/** Setelah INTI berubah: muat ulang hanya shard yang dipakai halaman saat ini dan versinya berubah. */
function segarkanShardAktif() {
  if (S.a || !S.boot || !S.boot.skala) return;
  const kini = Date.now(), ids = Object.keys(SHD.ev).filter(id => SHD.pakai[id] && kini - SHD.pakai[id] < 180000 && SHD.ver[id] !== evVerInti(id));
  if (ids.length) perluEvent(ids);
}

// ── Halaman publik yang butuh data event ──
const _rEvD = ROUTES['event-detail'].render;
ROUTES['event-detail'].render = function (el, p) { _rEvD.call(this, el, p); if (S.ui.evId) perluEvent([S.ui.evId]); };
const _hzR = hzRender;
hzRender = function () { _hzR.apply(this, arguments); const f = S.ui.hz; if (f && f.ev) perluEvent([f.ev]); };
const _rKl = ROUTES.klasemen.render;
ROUTES.klasemen.render = function (el, p) {
  _rKl.call(this, el, p);
  const f = S.ui.kl || {}, info = (S.boot && S.boot.evInfo) || {};
  // Hitung partisipasi butuh daftar pertandingan; event bernomor terukur saja tidak perlu dimuat
  perluEvent((S.d.event || []).filter(e => (!f.ev || e.ID === f.ev) && (!f.th || (e.TglMulai || '').slice(0, 4) === f.th) && info[e.ID] && info[e.ID].nM > 0).map(e => e.ID));
};
const _rAt = ROUTES.atlet.render;
ROUTES.atlet.render = function (el, p) { _rAt.call(this, el, p); perluIndeks(); };
const _rAp = ROUTES['atlet-profil'].render;
ROUTES['atlet-profil'].render = function (el, par) {
  const id = (par && par.id) || S.ui.pid;
  if (S.boot && S.boot.skala && !S.a && !IX.pes[id] && !SHD.idx) {
    S.ui.pid = id; el.innerHTML = '<div class="wrap"><div class="skel" style="height:200px"></div><div class="skel" style="height:140px;margin-top:16px"></div></div>';
    perluIndeks(); return;
  }
  _rAp.call(this, el, par);
  const pp = IX.pes[id]; if (pp && pp.ev) perluEvent(String(pp.ev).split(',').filter(Boolean));
  else if (S.boot && S.boot.skala && !S.a) perluIndeks();
};

// ── Lingkup panel admin (per event) ──
function lingkupKirim() {
  if (S.scope !== undefined) return S.scope;
  try { const v = JSON.parse(lsGet('poi_scope') || 'null'); if (Array.isArray(v)) return v; if (v === 'semua') return null; } catch (e) {}
  return 'auto';
}
function renderLingkup() {
  if (!S.a) return;
  let wrap = $('#admScopeW');
  if (!wrap) { wrap = document.createElement('label'); wrap.id = 'admScopeW'; wrap.className = 'adm-scope'; const sync = $('#admSync'); sync.parentNode.insertBefore(wrap, sync); }
  const per = (S.lingkup && S.lingkup.per) || {}, tot = (S.lingkup && S.lingkup.total) || 0, cur = Array.isArray(S.scope) && S.scope.length ? S.scope[0] : '';
  const evs = (S.a.Event || []).slice().sort((a, b) => String(b.TglMulai).localeCompare(String(a.TglMulai)));
  wrap.innerHTML = '<span class="sr-only">Lingkup data panel</span>' + ic('funnel') + '<select id="admScope" data-ch="admScope" aria-label="Pilih event yang dimuat panel" title="Panel hanya memuat data event terpilih agar tetap cepat">' +
    '<option value=""' + (cur ? '' : ' selected') + '>Semua event (' + tot.toLocaleString('id-ID') + ')</option>' +
    evs.map(e => '<option value="' + esc(e.ID) + '"' + (cur === e.ID ? ' selected' : '') + '>' + esc(e.Nama) + ' (' + (per[e.ID] || 0).toLocaleString('id-ID') + ')</option>').join('') + '</select>';
}
INP.admScope = async el => {
  const v = el.value; S.scope = v ? [v] : null; lsSet('poi_scope', JSON.stringify(v ? [v] : 'semua')); S.tv = null;
  setSync('saving'); const r = await reloadAdmin(true);
  if (r && r.success) toast(v ? 'Panel memuat data: ' + ((IX.ev[v] || (S.a.Event || []).find(e => e.ID === v) || {}).Nama || v) + '.' : 'Panel memuat semua event.', 'ok');
};

/* ════════════════════════════════════════════════════════════════════
   v5.2 — ekspor Excel · biodata (NISN & HP) · template sertifikat · foto ID card
          · susunan & buku acara · Lynk.id · logo per dokumen · penyimpanan
   ════════════════════════════════════════════════════════════════════ */
ADM_MENU.splice(ADM_MENU.findIndex(m => m[0] === 'a-jadwal') + 1, 0, ['a-acara', 'Susunan & Buku Acara', 'journal-text', ['super', 'pengisi']]);
ADM_MENU.splice(ADM_MENU.findIndex(m => m[0] === 'a-keu') + 1, 0, ['a-lynk', 'Pembayaran Lynk.id', 'link-45deg', ['super', 'keuangan']]);
ADM_MENU.splice(ADM_MENU.findIndex(m => m[0] === 'a-laporan') + 1, 0, ['a-ekspor', 'Ekspor Biodata (Excel)', 'file-earmark-spreadsheet', ['super', 'pengecek']]);
ADM_MENU.splice(ADM_MENU.findIndex(m => m[0] === 'a-sert') + 1, 0, ['a-sertpl', 'Template Sertifikat', 'easel', ['super']]);
ADM_MENU.splice(ADM_MENU.findIndex(m => m[0] === 'a-sistem'), 0, ['a-logo', 'Logo & Identitas', 'images', ['super']], ['a-simpan', 'Penyimpanan', 'hdd-stack', ['super']]);

/* ── Utilitas ── */
function hpNorm(v) { let s = String(v || '').replace(/\D/g, ''); if (/^62/.test(s)) s = '0' + s.slice(2); else if (/^8/.test(s)) s = '0' + s; return s; }
const hpOk = v => /^08\d{7,12}$/.test(hpNorm(v));
function bioKurang(p) { const k = []; if (String(p.NISN || '').replace(/\D/g, '').length !== 10) k.push('NISN'); if (!hpOk(p.Telp) && !hpOk(p.TelpOrtu)) k.push('No. HP atlet / orang tua'); return k; }
INP.atNisn = el => { el.value = el.value.replace(/\D/g, '').slice(0, 10); const h = $('#aNisnH'); if (h) { h.textContent = el.value.length + '/10 digit'; h.className = el.value.length === 10 ? 'help' : 'err-t'; } };
function jsonSet(k, def) { try { const v = JSON.parse(set(k) || ''); return v && typeof v === 'object' ? v : def; } catch (e) { return def; } }
const evPilihan = () => (S.a ? S.a.Event : S.d.event).slice().sort((a, b) => String(b.TglMulai).localeCompare(String(a.TglMulai))).map(e => [e.ID, e.Nama + (e.TglMulai ? ' (' + String(e.TglMulai).slice(0, 4) + ')' : '')]);
function simpanSetLokal(k, v) { if (S.a) { S.a.Settings = Object.assign({}, S.a.Settings, { [k]: v }); } if (S.boot && S.boot.set) S.boot.set[k] = v; afterLocal(); }
function bacaGambar(file) { return new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => ok({ im, u }); im.onerror = () => { URL.revokeObjectURL(u); no(new Error('Gambar tidak dapat dibaca.')); }; im.src = u; }); }
function kanvasKe(im, maxSisi, mime, q) { const s = Math.min(1, maxSisi / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return { c, b64: c.toDataURL(mime, q).split(',')[1], w: c.width, h: c.height }; }
const rupiahBaca = n => (Number(n || 0) / 1048576).toFixed(1) + ' MB';
const ukuranBaca = n => { n = Number(n || 0); return n >= 1073741824 ? (n / 1073741824).toFixed(2) + ' GB' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1024).toFixed(0) + ' KB'; };

/* ══ 8. LOGO PER DOKUMEN ══ */
const LOGO_JENIS_L = [['idcard', 'ID card'], ['sertifikat', 'E-sertifikat'], ['dokumen', 'Invoice & kwitansi'], ['buku', 'Buku acara, buku hasil & start list']];
function logoCfg() { const c = jsonSet('logo_cfg', {}); c.lib = Array.isArray(c.lib) ? c.lib : []; c.pakai = c.pakai || {}; c.ev = c.ev || {}; return c; }
/** Daftar fileId logo untuk satu jenis dokumen; null = pakai logo utama situs. */
function logoIds(jenis, evId) {
  const c = logoCfg(), ev = (evId && c.ev[evId]) || {};
  const l = Array.isArray(ev[jenis]) ? ev[jenis] : Array.isArray(c.pakai[jenis]) ? c.pakai[jenis] : null;
  if (!l) return null; const ada = {}; c.lib.forEach(x => ada[x.id] = 1); return l.filter(i => ada[i]);
}
const _asetP = {};
async function muatAset(ids) {
  const need = Array.from(new Set((ids || []).filter(i => i && !S_IMG[i] && !_asetP[i])));
  for (let i = 0; i < need.length; i += 4) {
    const grp = need.slice(i, i + 4); grp.forEach(x => _asetP[x] = 1);
    try {
      const r = await call('asetGambar', grp);
      if (r && r.success) await Promise.all(Object.keys(r.data).map(id => new Promise(ok => { const im = new Image(); im.onload = () => { S_IMG[id] = im; ok(); }; im.onerror = () => ok(); im.src = r.data[id]; })));
    } catch (e) {} finally { grp.forEach(x => delete _asetP[x]); }
  }
}
async function siapLogo(jenis, evId, preset) {
  const l = Array.isArray(preset) ? preset : logoIds(jenis, evId);
  if (!l || !l.length) return null; await muatAset(l);
  const ok = l.filter(i => S_IMG[i]); return ok.length ? ok : null;
}
/** Gambar deretan logo setinggi h (lebar proporsional). Mengembalikan lebar total. */
function drawLogos(c, ids, x, y, h, maxW, align, ukurSaja) {
  const ims = ids.map(i => S_IMG[i]).filter(Boolean); if (!ims.length) return 0;
  let gap = h * 0.22, ws = ims.map(im => Math.min(h * 2.4, h * im.width / im.height)), tot = ws.reduce((a, b) => a + b, 0) + gap * (ims.length - 1);
  let f = 1; if (maxW && tot > maxW) { f = maxW / tot; ws = ws.map(w => w * f); gap *= f; tot = maxW; }
  if (ukurSaja) return tot;
  let cx = align === 'center' ? x - tot / 2 : align === 'right' ? x - tot : x;
  ims.forEach((im, i) => { const w = ws[i], hh = Math.min(h * f, w * im.height / im.width); c.drawImage(im, cx, y + (h - hh) / 2, w, hh); cx += w + gap; });
  return tot;
}
/** Logo untuk dokumen HTML cetak (buku acara/hasil/start list). */
function logoHtml(evId, px) {
  const l = logoIds('buku', evId);
  if (!l) return LOGO ? '<img alt="" src="' + LOGO + '" style="height:' + px + 'px;width:auto">' : '';
  return l.map(i => '<img alt="" src="' + esc(imgUrl(i, 400)) + '" style="height:' + px + 'px;width:auto;margin:0 6px">').join('');
}
S.lg = null;
ROUTES['a-logo'] = {
  admin: true, roles: ['super'], title: 'Logo & Identitas', keep: true,
  render(el) {
    const L = S.lg = S.lg || { cfg: JSON.parse(JSON.stringify(logoCfg())), ev: '', ubah: false };
    const c = L.cfg, lib = c.lib, evSel = L.ev, scope = evSel ? (c.ev[evSel] = c.ev[evSel] || {}) : c.pakai;
    const jenis = evSel ? LOGO_JENIS_L.filter(j => j[0] !== 'dokumen') : LOGO_JENIS_L;
    el.innerHTML = '<div class="adm-h"><div><h1>Logo & identitas dokumen</h1><div class="muted">Unggah logo penyelenggara, mitra, KONI/Dispora, sponsor — lalu pilih logo mana yang tampil di ID card, sertifikat, invoice/kwitansi, dan buku acara.</div></div><div class="adm-actions"><button class="btn-sk btn-red" data-act="lgSimpan"' + (L.ubah ? '' : ' disabled') + '>' + ic('check-lg') + ' Simpan pengaturan logo</button></div></div>' +
      '<div class="split"><div class="card-sk"><h3>' + ic('images') + ' Pustaka logo (' + lib.length + ')</h3><p class="muted" style="font-size:13px">PNG berlatar transparan paling bagus. Maks 24 logo. Urutan di sini = urutan tampil (kiri → kanan).</p>' +
      (lib.length ? '<div class="lg-lib">' + lib.map((l, i) => '<div class="lg-it"><div class="lg-img"><img alt="' + esc(l.nama) + '" src="' + esc(imgUrl(l.id, 200)) + '" loading="lazy"></div><input class="in" value="' + esc(l.nama) + '" data-in="lgNama" data-i="' + i + '" aria-label="Nama logo"><div class="lg-act"><button class="icon-btn" data-act="lgGeser" data-i="' + i + '" data-d="-1" aria-label="Geser kiri"' + (i ? '' : ' disabled') + '>' + ic('arrow-left') + '</button><button class="icon-btn" data-act="lgGeser" data-i="' + i + '" data-d="1" aria-label="Geser kanan"' + (i < lib.length - 1 ? '' : ' disabled') + '>' + ic('arrow-right') + '</button><button class="icon-btn" style="color:var(--red)" data-act="lgHapus" data-i="' + i + '" aria-label="Hapus logo">' + ic('trash3') + '</button></div></div>').join('') + '</div>' : empty('image', 'Belum ada logo. Unggah logo pertama.')) +
      '<label class="drop" for="lgF" style="padding:14px;margin-top:12px">' + ic('cloud-arrow-up') + ' <b>Unggah logo (PNG / JPG, boleh beberapa)</b></label><input id="lgF" type="file" hidden multiple accept="image/png,image/jpeg,image/webp" data-ch="lgUp"></div>' +
      '<div class="card-sk"><h3>' + ic('ui-checks-grid') + ' Logo yang dipakai</h3><div class="fld"><label for="lgEv">Berlaku untuk</label><select id="lgEv" class="in" data-ch="lgEv">' + selOpts(evPilihan(), evSel, 'Semua kejuaraan (bawaan)') + '</select><span class="help">' + (evSel ? 'Pengaturan khusus kejuaraan ini menggantikan bawaan. Pilih "Ikuti bawaan" bila tidak ada logo khusus.' : 'Bila tidak ada logo dicentang, dokumen memakai logo utama situs.') + '</span></div>' +
      (lib.length ? jenis.map(j => { const ikut = !Array.isArray(scope[j[0]]), arr = ikut ? [] : scope[j[0]]; return '<div class="lg-use"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><b>' + j[1] + '</b><label class="chk" style="font-size:13px"><input type="checkbox" data-ch="lgIkut" data-j="' + j[0] + '"' + (ikut ? ' checked' : '') + '><span>' + (evSel ? 'Ikuti bawaan' : 'Pakai logo utama situs') + '</span></label></div>' + (ikut ? '' : '<div class="lg-picks">' + lib.map(l => '<label class="lg-pick' + (arr.indexOf(l.id) >= 0 ? ' on' : '') + '"><input type="checkbox" data-ch="lgPakai" data-j="' + j[0] + '" data-id="' + esc(l.id) + '"' + (arr.indexOf(l.id) >= 0 ? ' checked' : '') + '><img alt="" src="' + esc(imgUrl(l.id, 120)) + '"><span>' + esc(l.nama) + '</span></label>').join('') + '</div><div class="muted" style="font-size:12px">' + (arr.length ? arr.length + ' logo • maks 6' : 'Tidak ada logo dicentang → tanpa logo') + '</div>') + '</div>'; }).join('') : '<p class="muted">Unggah logo dulu di pustaka.</p>') + '</div></div>';
  }
};
const lgUbah = () => { S.lg.ubah = true; mount('a-logo', true); };
INP.lgEv = el => { S.lg.ev = el.value; mount('a-logo', true); };
INP.lgNama = el => { S.lg.cfg.lib[+el.dataset.i].nama = el.value.slice(0, 60); S.lg.ubah = true; const b = $('[data-act="lgSimpan"]'); if (b) b.disabled = false; };
INP.lgIkut = el => { const L = S.lg, sc = L.ev ? L.cfg.ev[L.ev] : L.cfg.pakai; if (el.checked) delete sc[el.dataset.j]; else sc[el.dataset.j] = L.cfg.lib.slice(0, 1).map(l => l.id); lgUbah(); };
INP.lgPakai = el => { const L = S.lg, sc = L.ev ? L.cfg.ev[L.ev] : L.cfg.pakai, a = sc[el.dataset.j] = sc[el.dataset.j] || []; const i = a.indexOf(el.dataset.id); if (el.checked && i < 0) { if (a.length >= 6) { toast('Maksimal 6 logo per dokumen.', 'bad'); el.checked = false; return; } a.push(el.dataset.id); } if (!el.checked && i >= 0) a.splice(i, 1); const ord = L.cfg.lib.map(l => l.id); a.sort((x, y) => ord.indexOf(x) - ord.indexOf(y)); lgUbah(); };
ACT.lgGeser = el => { const a = S.lg.cfg.lib, i = +el.dataset.i, j = i + +el.dataset.d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; const ord = a.map(l => l.id); const urut = o => Object.keys(o).forEach(k => Array.isArray(o[k]) && o[k].sort((x, y) => ord.indexOf(x) - ord.indexOf(y))); urut(S.lg.cfg.pakai); Object.values(S.lg.cfg.ev).forEach(urut); lgUbah(); };
ACT.lgHapus = el => confirmBox('Hapus logo ini dari pustaka? Logo juga dilepas dari semua dokumen.', () => { const L = S.lg.cfg, id = L.lib[+el.dataset.i].id; L.lib.splice(+el.dataset.i, 1); const lepas = o => Object.keys(o).forEach(k => { if (Array.isArray(o[k])) o[k] = o[k].filter(x => x !== id); }); lepas(L.pakai); Object.values(L.ev).forEach(lepas); closeModal(); lgUbah(); });
INP.lgUp = async el => {
  const fs = Array.from(el.files || []); if (!fs.length) return; const L = S.lg.cfg;
  if (L.lib.length + fs.length > 24) { toast('Pustaka maksimal 24 logo.', 'bad'); return; }
  toast('Mengunggah ' + fs.length + ' logo…', '');
  for (const f of fs) {
    try {
      const { im, u } = await bacaGambar(f), png = f.type === 'image/png' || f.type === 'image/webp', k = kanvasKe(im, 1000, png ? 'image/png' : 'image/jpeg', 0.92); URL.revokeObjectURL(u);
      const r = await api('file.upload', { folder: 'foto', name: f.name.replace(/\.\w+$/, '') + (png ? '.png' : '.jpg'), mime: png ? 'image/png' : 'image/jpeg', b64: k.b64 });
      if (!r.success) throw new Error(r.message);
      L.lib.push({ id: r.data.fileId, nama: f.name.replace(/\.\w+$/, '').slice(0, 60) });
    } catch (x) { toast(f.name + ': ' + x.message, 'bad'); }
  }
  lgUbah(); toast('Logo terunggah. Klik "Simpan pengaturan logo".', 'ok');
};
ACT.lgSimpan = el => { const d = busy(el, 'Menyimpan…'); persist('logo.simpan', { cfg: S.lg.cfg }, { ok: r => { d(); simpanSetLokal('logo_cfg', JSON.stringify(r.data.cfg)); S.lg = { cfg: JSON.parse(JSON.stringify(r.data.cfg)), ev: S.lg.ev, ubah: false }; mount('a-logo', true); toast(r.message, 'ok'); }, rollback: d }); };

/* ══ 5. FOTO ID CARD — utuh tanpa potong / fokus wajah / atur manual ══ */
const S_FACE = {};
function kulitFokus(im) {
  const W = 64, H = Math.max(8, Math.round(64 * im.height / im.width)), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H); let d; try { d = x.getImageData(0, 0, W, H).data; } catch (e) { return { x: 0.5, y: 0.36, h: 0.4, est: 1 }; }
  let n = 0, sx = 0, sy = 0; const rows = [];
  for (let yy = 0; yy < Math.round(H * 0.8); yy++) for (let xx = 0; xx < W; xx++) {
    const i = (yy * W + xx) * 4, r = d[i], g = d[i + 1], b = d[i + 2], cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b;
    if (cb >= 77 && cb <= 127 && cr >= 137 && cr <= 173 && r > 60) { const w = 1 - Math.abs(xx / W - 0.5); n += w; sx += xx * w; sy += yy * w; rows.push(yy); }
  }
  if (n < W * H * 0.02) return { x: 0.5, y: 0.36, h: 0.4, est: 1 };
  rows.sort((a, b) => a - b); const top = rows[Math.floor(rows.length * 0.05)], bot = rows[Math.floor(rows.length * 0.6)];
  return { x: sx / n / W, y: (sy / n) / H * 0.85, h: Math.max(0.2, (bot - top) / H), est: 1 };
}
async function wajahFokus(id, im) {
  if (S_FACE[id]) return;
  try { if (window.FaceDetector) { const f = await new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }).detect(im); if (f && f[0]) { const b = f[0].boundingBox; S_FACE[id] = { x: (b.x + b.width / 2) / im.width, y: (b.y + b.height / 2) / im.height, h: b.height / im.height }; return; } } } catch (e) {}
  S_FACE[id] = kulitFokus(im);
}
const idFotoMode = () => set('idcard_foto') || 'utuh';
async function idSiapkan(cards) {
  const evs = Array.from(new Set(cards.map(c => c.EventID)));
  for (const e of evs) await siapLogo('idcard', e);
  if (idFotoMode() !== 'wajah') return;
  for (const c of cards) if (c.Foto && !c.FotoPos && S_IMG[c.Foto]) await wajahFokus(c.Foto, S_IMG[c.Foto]);
}
function fotoPos(card) { const p = String(card.FotoPos || '').split(',').map(Number); return p.length === 3 && !p.some(isNaN) ? p : null; }
function drawFotoKartu(c, im, px, py, pw, ph, card) {
  const iw = im.width, ih = im.height, pos = fotoPos(card), s0 = Math.max(pw / iw, ph / ih);
  if (pos || idFotoMode() === 'wajah') {
    let fx = 0.5, fy = 0.36, z = 1;
    if (pos) [fx, fy, z] = pos;
    else { const f = S_FACE[card.Foto]; if (f) { fx = f.x; fy = f.y; z = Math.max(1, Math.min(f.est ? 1.5 : 2.4, 0.42 * ph / (f.h * ih * s0))); } }
    const s = s0 * z, dw = iw * s, dh = ih * s;
    const dx = Math.min(px, Math.max(px + pw - dw, px + pw / 2 - fx * dw)), dy = Math.min(py, Math.max(py + ph - dh, py + ph * 0.42 - fy * dh));
    c.drawImage(im, dx, dy, dw, dh); return;
  }
  // Utuh: latar = foto yang sama diburamkan, foto asli tampil penuh (tanpa dipotong)
  c.save(); const bisaBlur = 'filter' in c; if (bisaBlur) c.filter = 'blur(16px) brightness(1.05)';
  c.drawImage(im, px + (pw - iw * s0) / 2 - 16, py + (ph - ih * s0) / 2 - 16, iw * s0 + 32, ih * s0 + 32); c.restore();
  c.fillStyle = bisaBlur ? 'rgba(255,255,255,.28)' : 'rgba(241,238,232,.82)'; c.fillRect(px, py, pw, ph);
  const s2 = Math.min(pw / iw, ph / ih); c.drawImage(im, px + (pw - iw * s2) / 2, py + (ph - ih * s2) / 2, iw * s2, ih * s2);
}
const _idRender0 = ROUTES['a-idcard'].render;
ROUTES['a-idcard'].render = function (el) {
  _idRender0(el); if (S.me.role !== 'super') return; const m = idFotoMode();
  el.querySelector('.adm-h').insertAdjacentHTML('afterend', '<div class="card-sk" style="margin-bottom:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><b>' + ic('person-bounding-box') + ' Foto di kartu</b><select class="in" style="max-width:380px" data-ch="idFotoMode" aria-label="Mode foto ID card"><option value="utuh"' + (m === 'utuh' ? ' selected' : '') + '>Utuh — foto tampil penuh tanpa dipotong</option><option value="wajah"' + (m === 'wajah' ? ' selected' : '') + '>Fokus wajah — dipotong rapi mengikuti posisi wajah</option></select><span class="muted" style="font-size:12px">Posisi per kartu bisa diatur manual lewat Pratinjau → "Atur posisi foto".</span></div>');
};
INP.idFotoMode = el => { const v = el.value; simpanSetLokal('idcard_foto', v); persist('settings.save', { pairs: { idcard_foto: v } }, { ok: () => toast('Mode foto ID card disimpan.', 'ok') }); };
ACT.idPos = async el => {
  const c = S.a.IDCard.find(x => x.ID === el.dataset.id); if (!c || !c.Foto) return; S.mClose = null;
  await idLoadImgs([c.Foto], idFetchAdm); const im = S_IMG[c.Foto]; if (!im) { toast('Foto belum bisa dimuat.', 'bad'); return; }
  await wajahFokus(c.Foto, im); const f = S_FACE[c.Foto] || { x: 0.5, y: 0.36 };
  S.ipos = { id: c.ID, p: fotoPos(c) || [Math.round(f.x * 100) / 100, Math.round(f.y * 100) / 100, 1] };
  const sl = (k, l, min, max, st) => '<div class="fld"><label for="ip' + k + '">' + l + ' <b id="ipv' + k + '"></b></label><input id="ip' + k + '" type="range" min="' + min + '" max="' + max + '" step="' + st + '" data-in="ipGeser" data-k="' + k + '" style="width:100%"></div>';
  modal('Atur posisi foto — ' + c.Nama, '<div class="grid g2" style="align-items:center"><div id="ipPrev" style="text-align:center"></div><div>' + sl(0, 'Geser kiri ↔ kanan', 0, 1, 0.01) + sl(1, 'Geser atas ↕ bawah', 0, 1, 0.01) + sl(2, 'Perbesar', 1, 3, 0.05) + '<p class="muted" style="font-size:12px">Titik yang dipilih (biasanya wajah) diletakkan sedikit di atas tengah bingkai foto. Foto asli tidak diubah.</p></div></div>',
    { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="ipAuto">' + ic('magic') + ' Kembali otomatis</button><button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="ipSimpan">' + ic('check-lg') + ' Simpan posisi</button>' });
  [0, 1, 2].forEach(k => { $('#ip' + k).value = S.ipos.p[k]; }); ipGambar();
};
function ipGambar() {
  const c = S.a.IDCard.find(x => x.ID === S.ipos.id), box = $('#ipPrev'); if (!c || !box) return;
  [0, 1, 2].forEach(k => { const v = $('#ipv' + k); if (v) v.textContent = k === 2 ? S.ipos.p[2].toFixed(2) + '×' : Math.round(S.ipos.p[k] * 100) + '%'; });
  const cv = drawCard(Object.assign({}, c, { FotoPos: S.ipos.p.join(',') }), evOfCard(c.EventID), idLogo()); cv.style.cssText = 'width:100%;max-width:300px;height:auto;border-radius:12px;box-shadow:var(--shadow2)'; box.innerHTML = ''; box.appendChild(cv);
}
INP.ipGeser = el => { S.ipos.p[+el.dataset.k] = +el.value; ipGambar(); };
const ipKirim = (pos, el) => { const id = S.ipos.id, d = busy(el, 'Menyimpan…'); persist('idcard.fotopos', { id, pos }, { ok: r => { d(); const i = S.a.IDCard.findIndex(x => x.ID === id); if (i >= 0) S.a.IDCard[i] = r.data.rec; closeModal(); toast(r.message, 'ok'); }, rollback: d }); };
ACT.ipSimpan = el => ipKirim(S.ipos.p.map(v => Math.round(v * 1000) / 1000).join(','), el);
ACT.ipAuto = el => ipKirim('', el);

/* ══ 4. TEMPLATE SERTIFIKAT ══ */
const TPL_FIELD = [['nama', 'Nama penerima'], ['predikat', 'Predikat (Juara … / Peserta / Wasit …)'], ['nomor', 'Nomor / cabang olahraga / peran petugas'], ['instansi', 'Sekolah / instansi'], ['event', 'Nama kejuaraan'], ['tanggal', 'Tempat & tanggal kejuaraan'], ['ttd', 'Kota & tanggal terbit'], ['no', 'Nomor sertifikat'], ['qr', 'QR verifikasi'], ['logo', 'Logo (dari pengaturan logo)'], ['judul', 'Teks bebas']];
const TPL_DEF = { nama: { x: .5, y: .47, s: .075, b: 1, f: 'judul', w: .8 }, predikat: { x: .5, y: .56, s: .036, b: 1, f: 'judul', c: '#123A2D' }, nomor: { x: .5, y: .615, s: .028 }, instansi: { x: .5, y: .665, s: .028, c: '#1F4A3A' }, event: { x: .5, y: .715, s: .026, on: 0 }, tanggal: { x: .5, y: .76, s: .022, on: 0, c: '#5B6470' },
  ttd: { x: .76, y: .8, s: .022, on: 0 }, no: { x: .12, y: .955, s: .016 }, qr: { x: .12, y: .83, s: .17 }, logo: { x: .5, y: .1, s: .11, on: 0, w: .6 }, judul: { x: .5, y: .2, s: .05, on: 0, f: 'judul', b: 1, t: 'SERTIFIKAT' } };
function tataLengkap(t) { const o = {}; TPL_FIELD.forEach(([k]) => { o[k] = Object.assign({ x: .5, y: .5, s: .03, c: '#1A1A1A', a: 'center', b: 0, on: 1, f: 'teks', w: .8, t: '' }, TPL_DEF[k], (t || {})[k] || {}); }); return o; }
function sertTplLokal(evId, jenis) { const t = jsonSet('sert_tpl', {}), cari = petugasJenis(jenis) ? [[evId, jenis], [evId, 'petugas'], [evId, 'umum'], ['_', jenis], ['_', 'petugas'], ['_', 'umum']] : [[evId, jenis], [evId, 'umum'], ['_', jenis], ['_', 'umum']]; for (const [e, j] of cari) { const o = t[e] && t[e][j]; if (o && o.file) return o; } return null; }
function tplTeks(k, f, g) {
  const pres = g.jenis === 'prestasi', stf = petugasJenis(g.jenis) ? PETUGAS[g.jenis] : '', isi = { nama: String(g.nama || '').toUpperCase(), juara: g.peringkat || '', nomor: g.nomor || '', cabor: g.cabor || '', instansi: g.instansi || '', event: g.event || '', tempat: g.tempat || '', tanggal: frange(g.tanggal, g.tanggalAkhir), no: g.no || '', kota: g.ttdKota || '', terbit: fdate(g.terbit), peran: g.peran || '', jenis: stf };
  if (f.t) return f.t.replace(/\{(\w+)\}/g, (m, x) => isi[x] !== undefined ? isi[x] : m);
  return { nama: isi.nama, predikat: stf ? 'sebagai ' + stf.toUpperCase() : pres ? 'sebagai ' + juaraLabel(isi.juara).toUpperCase() : 'sebagai PESERTA', nomor: stf ? [isi.peran, isi.cabor].filter(Boolean).join(' • ') : pres ? [isi.nomor, isi.cabor].filter(Boolean).join(' • ') : isi.cabor ? 'cabang olahraga ' + isi.cabor : '', instansi: isi.instansi, event: isi.event, tanggal: [isi.tempat, isi.tanggal].filter(Boolean).join(', '), ttd: [isi.kota, isi.terbit].filter(Boolean).join(', '), no: 'No. ' + isi.no, judul: '' }[k] || '';
}
function sertTplGambar(c, W, H, img, tata, g, lgs, sel) {
  c.drawImage(img, 0, 0, W, H);
  const FONT = { judul: '"Barlow Condensed","Arial Narrow",sans-serif', serif: 'Georgia,"Times New Roman",serif', teks: 'Inter,Arial,sans-serif' };
  TPL_FIELD.forEach(([k]) => {
    const f = tata[k]; if (!f || !f.on) return; const x = f.x * W, y = f.y * H, sz = f.s * H;
    if (k === 'qr') { if (window.qrcode) { c.fillStyle = '#fff'; c.fillRect(x - sz / 2, y - sz / 2, sz, sz); drawQR(c, qrUrl(g.no, g.kode), x - sz / 2 + sz * 0.03, y - sz / 2 + sz * 0.03, sz * 0.94); } else { c.strokeStyle = '#999'; c.strokeRect(x - sz / 2, y - sz / 2, sz, sz); } }
    else if (k === 'logo') { if (lgs && lgs.length) drawLogos(c, lgs, f.a === 'left' ? x : f.a === 'right' ? x : x, y - sz / 2, sz, f.w * W, f.a); }
    else {
      const t = tplTeks(k, f, g); if (!t) return; let fs = sz; c.font = (f.b ? '700 ' : '400 ') + fs + 'px ' + FONT[f.f || 'teks'];
      while (fs > sz * 0.45 && c.measureText(t).width > f.w * W) { fs -= Math.max(1, sz * 0.03); c.font = (f.b ? '700 ' : '400 ') + fs + 'px ' + FONT[f.f || 'teks']; }
      c.fillStyle = f.c || '#1A1A1A'; c.textAlign = f.a || 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y);
    }
    if (sel === k) { c.save(); c.strokeStyle = '#C8102E'; c.setLineDash([10, 6]); c.lineWidth = Math.max(2, W / 600); const bw = k === 'qr' ? sz : k === 'logo' ? f.w * W : Math.min(f.w * W, Math.max(sz * 3, c.measureText(tplTeks(k, f, g) || 'Contoh').width)), bx = k === 'qr' || f.a === 'center' ? x - bw / 2 : f.a === 'right' ? x - bw : x; c.strokeRect(bx - 6, y - sz / 2 - 6, bw + 12, sz + 12); c.restore(); }
  });
}
async function sertTplPdf(g, halaman) {
  await Promise.all([needLib('qr').catch(() => {}), idFonts(), muatAset([g.tpl.file])]);
  const img = S_IMG[g.tpl.file]; if (!img) throw new Error('Template sertifikat gagal dimuat. Coba lagi.');
  const lgs = await siapLogo('sertifikat', g.evId, g.logos), sk = Math.min(1, 3508 / Math.max(img.width, img.height)), W = Math.round(img.width * sk), H = Math.round(img.height * sk);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; sertTplGambar(cv.getContext('2d'), W, H, img, tataLengkap(g.tpl.tata), g, lgs);
  return W >= H ? pdfCanvas(cv, 297, 210, halaman) : pdfCanvas(cv, 210, 297, halaman);
}
const TPL_JENIS_L = [['umum', 'Semua jenis (atlet & petugas)'], ['prestasi', 'Khusus prestasi (juara)'], ['partisipasi', 'Khusus partisipasi (peserta)'], ['petugas', 'Semua petugas (panitia, wasit, juri, tim medis)'], ['panitia', 'Khusus panitia'], ['wasit', 'Khusus wasit'], ['juri', 'Khusus juri'], ['medis', 'Khusus tim medis']];
const tpeContohAwal = j => petugasJenis(j) ? j : j === 'petugas' ? 'wasit' : j === 'partisipasi' ? 'partisipasi' : 'prestasi';
function tpeContohOpsi() {
  const T = S.tpe, o = [['prestasi', 'Contoh: juara'], ['partisipasi', 'Contoh: peserta']].concat(Object.keys(PETUGAS).map(j => [j, 'Contoh: ' + PETUGAS[j].toLowerCase()]));
  (S.a.Sertifikat || []).filter(s => !s.FileID && (!T.ev || s.EventID === T.ev) && (T.jenis === 'umum' || (T.jenis === 'petugas' ? petugasJenis(s.Jenis) : s.Jenis === T.jenis))).sort((a, b) => String(b.Terbit).localeCompare(String(a.Terbit)) || String(b.NoSertifikat).localeCompare(String(a.NoSertifikat))).slice(0, 25)
    .forEach(s => { const p = (S.a.Peserta || []).find(x => x.ID === s.PesertaID) || {}; o.push(['real:' + s.ID, 'Asli: ' + (s.NamaCetak || p.Nama || s.PesertaID) + ' — ' + (petugasJenis(s.Jenis) ? PETUGAS[s.Jenis].toLowerCase() : s.Jenis === 'prestasi' ? 'juara ' + (s.Peringkat || '') : 'peserta')]); });
  return o;
}
function contohSert(ev) {
  const c = S.tpe.contoh || 'prestasi';
  if (/^real:/.test(c)) { const s = (S.a.Sertifikat || []).find(x => x.ID === c.slice(5)); if (s) return Object.assign(sertData(s), { tpl: null }); }
  const stf = petugasJenis(c);
  return { no: 'SRT-' + (String((ev && ev.Kode) || 'EVENT').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'EVENT') + '-00001', kode: 'CONTOH', jenis: stf ? c : c === 'partisipasi' ? 'partisipasi' : 'prestasi', peran: stf ? ({ panitia: 'Ketua Pelaksana', wasit: 'Wasit Lapangan', juri: 'Juri Kata', medis: 'Dokter Pertandingan' })[c] : '', nama: stf ? 'Nama Petugas Contoh' : 'Nama Atlet Contoh', instansi: stf ? 'Panitia Pelaksana' : 'SMP Negeri 1 Contoh', event: (ev && ev.Nama) || 'Kejuaraan Contoh 2026', tempat: (ev && ev.Lokasi) || 'GOR Contoh', tanggal: (ev && ev.TglMulai) || today(), tanggalAkhir: (ev && ev.TglSelesai) || '', nomor: stf ? '' : 'Kata Perorangan Putra', cabor: 'Shorinji Kempo', peringkat: stf ? '' : '1', terbit: today(), ttdKota: set('ttd_kota') || 'Jakarta', evId: ev ? ev.ID : '' };
}
S.tpe = null;
function tpeMuat() {
  const T = S.tpe, o = (jsonSet('sert_tpl', {})[T.ev || '_'] || {})[T.jenis];
  T.file = null; T.ubah = false; T.tata = tataLengkap(o && o.tata); T.fileId = o ? o.file : ''; T.w = o ? o.w : 0; T.h = o ? o.h : 0; T.img = o ? S_IMG[o.file] || null : null;
  if (o && !T.img) muatAset([o.file]).then(() => { if (S.tpe && S.tpe.fileId === o.file) { S.tpe.img = S_IMG[o.file] || null; mount('a-sertpl', true); } });
}
ROUTES['a-sertpl'] = {
  admin: true, roles: ['super'], title: 'Template Sertifikat', keep: true,
  render(el) {
    if (!S.tpe) { S.tpe = { ev: '', jenis: 'umum', sel: 'nama', contoh: 'prestasi' }; tpeMuat(); }
    const T = S.tpe, f = T.tata[T.sel], semua = jsonSet('sert_tpl', {}), ev = (S.a.Event || []).find(e => e.ID === T.ev);
    const daftar = Object.keys(semua).flatMap(e => Object.keys(semua[e]).map(j => [e, j]));
    el.innerHTML = '<div class="adm-h"><div><h1>Template sertifikat per kejuaraan</h1><div class="muted">Cukup unggah gambar desain sertifikat — nama, predikat, nomor, instansi, QR, dan nomor sertifikat <b>ditata & disimpan otomatis</b>, lalu terisi sendiri untuk tiap atlet. Letak masih bisa disesuaikan.</div></div><div class="adm-actions">' + (T.menyimpan ? '<span class="pill pill-warn">' + ic('arrow-repeat') + ' Menyimpan otomatis…</span>' : '') + (T.img ? '<button class="btn-sk btn-ghost" data-act="tpeAuto">' + ic('magic') + ' Atur otomatis</button>' : '') + (T.fileId ? '<button class="btn-sk btn-ghost" data-act="tpeHapus">' + ic('trash3') + ' Hapus template</button>' : '') + '<button class="btn-sk btn-ghost" data-act="tpeUji"' + (T.img ? '' : ' disabled') + '>' + ic('file-earmark-pdf') + ' Uji PDF</button><button class="btn-sk btn-red" data-act="tpeSimpan"' + (T.img && (T.ubah || T.file) ? '' : ' disabled') + '>' + ic('check-lg') + ' Simpan template</button></div></div>' +
      '<div class="card-sk" style="margin-bottom:14px"><div class="grid g3"><div class="fld"><label for="tpEv">Kejuaraan</label><select id="tpEv" class="in" data-ch="tpeF" data-k="ev">' + selOpts(evPilihan(), T.ev, 'Semua kejuaraan (bawaan)') + '</select></div><div class="fld"><label for="tpJ">Dipakai untuk</label><select id="tpJ" class="in" data-ch="tpeF" data-k="jenis">' + selOpts(TPL_JENIS_L, T.jenis, '') + '</select></div><div class="fld"><label for="tpGb">Gambar template ' + (T.fileId ? '<span class="pill pill-ok">tersimpan</span>' : '') + '</label><label class="drop" for="tpGb" style="padding:10px">' + ic('cloud-arrow-up') + ' <b>' + (T.file ? esc(T.file.name) + ' (belum disimpan)' : T.fileId ? 'Ganti gambar…' : 'Pilih JPG / PNG — langsung ditata otomatis') + '</b></label><input id="tpGb" type="file" hidden accept="image/png,image/jpeg" data-ch="tpeUp"></div></div>' +
      '<details class="faq-g"' + (T.img ? '' : ' open') + '><summary><b>' + ic('info-circle') + ' Ketentuan gambar template</b></summary><ul class="muted" style="font-size:13px;margin:8px 0 0">' +
      '<li>Ukuran A4 <b>mendatar 3508 × 2480 px</b> (300 dpi) — atau tegak 2480 × 3508 px. Minimal 1000 × 700 px. Rasio harus A4 (1 : 1,414) agar PDF tidak gepeng.</li><li>Format JPG atau PNG, maks ±6 MB. Gambar otomatis diperkecil ke 3508 px sisi terpanjang.</li><li><b>Kosongkan</b> area untuk nama, predikat (juara/peserta), nomor pertandingan, instansi, dan kotak QR (±4 × 4 cm, sudut kiri bawah disarankan). Jangan menulis nama/nomor sertifikat di desain.</li><li>Judul, logo, tanda tangan, dan stempel boleh menyatu di desain. Bila ingin logo dari pengaturan "Logo & Identitas", aktifkan isian <i>Logo</i>.</li><li>Teks bebas boleh memakai penanda: {nama} {juara} {nomor} {cabor} {instansi} {event} {tempat} {tanggal} {no} {kota} {terbit} {peran} {jenis}.</li><li>Urutan pemakaian: template kejuaraan + jenis → (khusus petugas: template kejuaraan "semua petugas") → template kejuaraan "semua jenis" → template bawaan semua kejuaraan → desain standar sistem. Untuk panitia, wasit, juri, dan tim medis, isian <i>Predikat</i> berbunyi "sebagai WASIT" dan isian <i>Nomor</i> memuat peran (mis. Wasit Lapangan).</li></ul></details></div>' +
      (T.img ? '<div class="split tpe-split"><div class="card-sk"><div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:8px"><b>Pratinjau — seret isian untuk memindahkan</b><select class="in" style="max-width:260px" data-ch="tpeContoh" aria-label="Contoh data">' + selOpts(tpeContohOpsi(), T.contoh, '') + '</select></div><canvas id="tpeCv" class="tpe-cv" role="img" aria-label="Pratinjau sertifikat"></canvas><div class="muted" style="font-size:12px;margin-top:6px">Ukuran ' + T.w + ' × ' + T.h + ' px' + (Math.abs(T.w / T.h - 1.414) > 0.05 && Math.abs(T.h / T.w - 1.414) > 0.05 ? ' • <span class="err-t">rasio bukan A4</span>' : '') + '</div>' + tpeInfoHtml(T) + '</div>' +
        '<div class="card-sk"><h3>Isian</h3><div class="tpe-list">' + TPL_FIELD.map(([k, l]) => '<label class="tpe-it' + (T.sel === k ? ' on' : '') + '"><input type="radio" name="tpeSel" data-ch="tpeSel" value="' + k + '"' + (T.sel === k ? ' checked' : '') + '><span style="flex:1">' + l + '</span><input type="checkbox" title="Tampilkan" data-ch="tpeOn" data-k="' + k + '"' + (T.tata[k].on ? ' checked' : '') + ' aria-label="Tampilkan ' + l + '"></label>').join('') + '</div>' +
        '<div class="box-soft" style="margin-top:10px"><b>' + esc((TPL_FIELD.find(x => x[0] === T.sel) || [])[1]) + '</b><div class="grid g2" style="margin-top:8px">' +
        [['x', 'Posisi X (%)', 0, 100], ['y', 'Posisi Y (%)', 0, 100], ['s', T.sel === 'qr' ? 'Ukuran QR (% tinggi)' : T.sel === 'logo' ? 'Tinggi logo (% tinggi)' : 'Ukuran huruf (% tinggi)', 0.5, 40], ['w', 'Lebar maks (%)', 5, 100]].map(x => '<div class="fld" style="margin:0"><label>' + x[1] + '</label><input class="in tab-num" type="number" step="0.1" min="' + x[2] + '" max="' + x[3] + '" value="' + (Math.round(f[x[0]] * 1000) / 10) + '" data-in="tpeNum" data-k="' + x[0] + '"></div>').join('') + '</div>' +
        (T.sel !== 'qr' && T.sel !== 'logo' ? '<div class="grid g3" style="margin-top:8px"><div class="fld" style="margin:0"><label>Warna</label><input class="in" type="color" value="' + esc(f.c) + '" data-in="tpeVal" data-k="c" style="height:40px;padding:2px"></div><div class="fld" style="margin:0"><label>Rata</label><select class="in" data-ch="tpeVal" data-k="a">' + selOpts([['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']], f.a, '') + '</select></div><div class="fld" style="margin:0"><label>Huruf</label><select class="in" data-ch="tpeVal" data-k="f">' + selOpts([['judul', 'Judul (tegas)'], ['teks', 'Teks biasa'], ['serif', 'Serif klasik']], f.f, '') + '</select></div></div><label class="chk" style="margin-top:8px"><input type="checkbox" data-ch="tpeBold"' + (f.b ? ' checked' : '') + '><span>Tebal</span></label><div class="fld" style="margin-top:8px"><label>Teks khusus (opsional)</label><input class="in" value="' + esc(f.t) + '" data-in="tpeVal" data-k="t" placeholder="' + (T.sel === 'judul' ? 'cth: PIAGAM PENGHARGAAN' : 'Kosongkan = otomatis, cth: Juara {juara} — {nomor}') + '"></div>' : T.sel === 'logo' ? '<div class="fld" style="margin-top:8px"><label>Rata</label><select class="in" data-ch="tpeVal" data-k="a">' + selOpts([['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']], f.a, '') + '</select></div>' : '') + '</div></div></div>'
        : '<div class="card-sk">' + empty('easel', T.fileId ? 'Memuat template…' : 'Belum ada template untuk pilihan ini. Unggah gambar desain sertifikat untuk mulai mengatur.') + '</div>') +
      (daftar.length ? '<div class="card-sk" style="margin-top:14px"><h3>Template tersimpan (' + daftar.length + ')</h3><div class="tbl-scroll"><table class="t"><tbody>' + daftar.map(([e, j]) => '<tr><td>' + esc(e === '_' ? 'Semua kejuaraan (bawaan)' : ((S.a.Event || []).find(x => x.ID === e) || {}).Nama || e) + '</td><td>' + esc((TPL_JENIS_L.find(x => x[0] === j) || [j, j])[1]) + '</td><td class="muted">' + esc(semua[e][j].diperbarui || '') + '</td><td class="r"><button class="btn-sk btn-ghost btn-sm" data-act="tpeBuka" data-e="' + esc(e === '_' ? '' : e) + '" data-j="' + esc(j) + '">' + ic('pencil') + ' Buka</button></td></tr>').join('') + '</tbody></table></div></div>' : '');
    if (T.img) { tpeGambar(); if (!T.lib) { T.lib = 1; Promise.all([needLib('qr').catch(() => {}), idFonts()]).then(() => { if (S.tpe === T && $('#tpeCv')) tpeGambar(); }); } }
  }
};
function tpeInfoHtml(T) {
  const i = T.info; if (!i) return '';
  return '<div class="tpe-info' + (i.padat ? ' warn' : '') + '" role="status"><b>' + ic(i.padat ? 'exclamation-triangle' : 'magic') + ' ' + (i.padat ? 'Periksa letak isian' : 'Ditata otomatis') + '</b><ul>' + i.catatan.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul></div>';
}
function tpeGambar() {
  const T = S.tpe, cv = $('#tpeCv'); if (!cv || !T.img) return;
  const sk = Math.min(1, 1400 / T.img.width), W = Math.round(T.img.width * sk), H = Math.round(T.img.height * sk); cv.width = W; cv.height = H;
  const ev = (S.a.Event || []).find(e => e.ID === T.ev), lgs = (logoIds('sertifikat', T.ev) || []).filter(i => S_IMG[i]);
  sertTplGambar(cv.getContext('2d'), W, H, T.img, T.tata, contohSert(ev), lgs, T.sel);
  if (!cv._ok) {
    cv._ok = 1; let tarik = false;
    const titik = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
    cv.addEventListener('pointerdown', e => { const [x, y] = titik(e), T = S.tpe; let best = T.sel, bd = 1e9; TPL_FIELD.forEach(([k]) => { const f = T.tata[k]; if (!f.on) return; const d = Math.hypot(f.x - x, (f.y - y) * 0.7); if (d < bd) { bd = d; best = k; } }); if (bd < 0.12) T.sel = best; tarik = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} tpeGambar(); });
    cv.addEventListener('pointermove', e => { if (!tarik) return; const [x, y] = titik(e), f = S.tpe.tata[S.tpe.sel]; f.x = Math.round(x * 1000) / 1000; f.y = Math.round(y * 1000) / 1000; S.tpe.ubah = true; S.tpe.rev = (S.tpe.rev || 0) + 1; S.tpe.manual = true; tpeGambar(); });
    const lepas = () => { if (tarik) { tarik = false; mount('a-sertpl', true); } };
    cv.addEventListener('pointerup', lepas); cv.addEventListener('pointercancel', lepas);
  }
  if (logoIds('sertifikat', T.ev) && T.tata.logo.on && lgs.length < (logoIds('sertifikat', T.ev) || []).length) siapLogo('sertifikat', T.ev).then(() => tpeGambar());
}
INP.tpeF = el => { S.tpe[el.dataset.k] = el.value; S.tpe.info = null; S.tpe.contoh = tpeContohAwal(S.tpe.jenis); tpeMuat(); mount('a-sertpl', true); };
ACT.tpeBuka = el => { S.tpe.ev = el.dataset.e; S.tpe.jenis = el.dataset.j; S.tpe.info = null; S.tpe.contoh = tpeContohAwal(el.dataset.j); tpeMuat(); mount('a-sertpl', true); };
INP.tpeSel = el => { S.tpe.sel = el.value; mount('a-sertpl', true); };
INP.tpeContoh = el => { S.tpe.contoh = el.value; tpeGambar(); };
INP.tpeOn = el => { S.tpe.tata[el.dataset.k].on = el.checked ? 1 : 0; S.tpe.ubah = true; S.tpe.rev = (S.tpe.rev || 0) + 1; S.tpe.manual = true; mount('a-sertpl', true); };
INP.tpeBold = el => { S.tpe.tata[S.tpe.sel].b = el.checked ? 1 : 0; S.tpe.ubah = true; S.tpe.rev = (S.tpe.rev || 0) + 1; S.tpe.manual = true; tpeGambar(); const b = $('[data-act="tpeSimpan"]'); if (b) b.disabled = false; };
INP.tpeNum = el => { const v = Number(el.value); if (isNaN(v)) return; S.tpe.tata[S.tpe.sel][el.dataset.k] = v / 100; S.tpe.ubah = true; S.tpe.rev = (S.tpe.rev || 0) + 1; S.tpe.manual = true; tpeGambar(); const b = $('[data-act="tpeSimpan"]'); if (b) b.disabled = false; };
INP.tpeVal = el => { S.tpe.tata[S.tpe.sel][el.dataset.k] = el.value; S.tpe.ubah = true; S.tpe.rev = (S.tpe.rev || 0) + 1; S.tpe.manual = true; tpeGambar(); const b = $('[data-act="tpeSimpan"]'); if (b) b.disabled = false; };
INP.tpeUp = async el => {
  const f = el.files[0]; if (!f) return;
  try {
    const { im, u } = await bacaGambar(f); if (im.width < 1000 || im.height < 700) { URL.revokeObjectURL(u); el.value = ''; toast('Resolusi terlalu kecil (' + im.width + '×' + im.height + '). Minimal 1000×700, disarankan 3508×2480.', 'bad'); return; }
    let k = kanvasKe(im, 3508, 'image/jpeg', 0.9); if (k.b64.length > 5.5 * 1024 * 1024) k = kanvasKe(im, 3508, 'image/jpeg', 0.78); URL.revokeObjectURL(u);
    const img = new Image(); await new Promise(ok => { img.onload = ok; img.src = 'data:image/jpeg;base64,' + k.b64; });
    const a4 = !(Math.abs(k.w / k.h - 1.414) > 0.05 && Math.abs(k.h / k.w - 1.414) > 0.05), hasil = tplAtur(img);
    el.value = '';
    Object.assign(S.tpe, { img, w: k.w, h: k.h, file: { name: f.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', b64: k.b64 }, ubah: true, rev: (S.tpe.rev || 0) + 1, manual: false, tata: hasil.tata, info: hasil.info, sel: 'nama' });
    if (!a4) hasil.info.catatan.push('Rasio gambar bukan A4 (1 : 1,414) — sertifikat bisa tampak gepeng saat dicetak. Belum disimpan otomatis; ganti gambar atau simpan manual bila yakin.');
    const otomatis = a4 && !hasil.info.padat;
    S.tpe.menyimpan = otomatis; mount('a-sertpl', true);
    if (otomatis) tpeKirim(null, true);
    else toast(a4 ? 'Desain cukup padat: isian ditata semampunya. Periksa pratinjau lalu klik Simpan template.' : 'Perhatian: rasio gambar bukan A4. Periksa pratinjau lalu klik Simpan template.', '');
  } catch (x) { toast(x.message, 'bad'); }
};
/* Simpan template. auto = dipicu otomatis setelah unggah (tanpa tombol). */
function tpeKirim(el, auto) {
  const T = S.tpe, d = el ? busy(el, T.file ? 'Mengunggah…' : 'Menyimpan…') : () => {}, ev = T.ev, jenis = T.jenis, rev = T.rev || 0, selesai = () => { d(); if (S.tpe) { S.tpe.menyimpan = false; } };
  return persist('tpl.simpan', { eventId: ev, jenis, file: T.file || null, w: T.w, h: T.h, tata: T.tata }, {
    ok: r => {
      selesai(); simpanSetLokal('sert_tpl', JSON.stringify(r.data.tpl)); const o = r.data.tpl[ev || '_'][jenis], info = S.tpe && S.tpe.info; if (T.img) S_IMG[o.file] = T.img;
      if (S.tpe === T && T.ev === ev && T.jenis === jenis) { if ((T.rev || 0) === rev) tpeMuat(); else T.fileId = o.file; /* ada gambar/penyesuaian yang lebih baru selama menyimpan → jangan ditimpa */ } if (S.tpe) { S.tpe.info = info; mount('a-sertpl', true); }
      toast(auto ? 'Template terpasang & disimpan otomatis — nama, predikat, nomor, instansi, QR, dan nomor sertifikat sudah ditata. Cek pratinjau; atur manual bila perlu.' : r.message, 'ok');
    },
    rollback: () => { selesai(); if (S.tpe) mount('a-sertpl', true); }
  });
}
ACT.tpeSimpan = el => tpeKirim(el, false);
ACT.tpeAuto = () => {
  const T = S.tpe; if (!T.img) return;
  const jalan = () => { closeModal(); const h = tplAtur(T.img); Object.assign(T, { tata: h.tata, info: h.info, ubah: true, rev: (T.rev || 0) + 1, manual: false, sel: 'nama' }); mount('a-sertpl', true); toast(h.info.padat ? 'Desain cukup padat — periksa pratinjau lalu klik Simpan template.' : 'Isian ditata ulang otomatis. Klik Simpan template untuk memakainya.', h.info.padat ? '' : 'ok'); };
  if (T.manual) confirmBox('Atur ulang letak semua isian secara otomatis? Penyesuaian manual yang belum disimpan akan diganti.', jalan, 'Ya, atur otomatis', false); else jalan();
};
ACT.tpeHapus = () => confirmBox('Hapus template ini? Sertifikat kembali memakai template lain yang berlaku atau desain standar.', () => { const T = S.tpe; closeModal(); persist('tpl.hapus', { eventId: T.ev, jenis: T.jenis }, { ok: r => { simpanSetLokal('sert_tpl', JSON.stringify(r.data.tpl)); tpeMuat(); mount('a-sertpl', true); toast(r.message, 'ok'); } }); });
ACT.tpeUji = async el => {
  const T = S.tpe, d = busy(el, 'Membuat PDF…');
  try {
    await Promise.all([needLib('qr').catch(() => {}), idFonts()]); const ev = (S.a.Event || []).find(e => e.ID === T.ev), lgs = await siapLogo('sertifikat', T.ev);
    const sk = Math.min(1, 3508 / Math.max(T.img.width, T.img.height)), W = Math.round(T.img.width * sk), H = Math.round(T.img.height * sk), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    sertTplGambar(cv.getContext('2d'), W, H, T.img, T.tata, contohSert(ev), lgs); saveBlob(await (W >= H ? pdfCanvas(cv, 297, 210) : pdfCanvas(cv, 210, 297)), 'Uji_Template_Sertifikat.pdf');
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
const _sertRender52 = ROUTES['a-sert'].render;
ROUTES['a-sert'].render = function (el) { _sertRender52(el); if (S.me.role === 'super') { const h = el.querySelector('.adm-h .adm-actions') || el.querySelector('.adm-h'); h.insertAdjacentHTML('beforeend', '<button class="btn-sk btn-ghost" data-nav="a-sertpl">' + ic('easel') + ' Template sertifikat</button>'); } };

/* ══ 1. EKSPOR BIODATA KE EXCEL ══ */
S.eks = { ev: '', tolak: false };
ROUTES['a-ekspor'] = {
  admin: true, roles: ['super', 'pengecek'], title: 'Ekspor Biodata', keep: true,
  render(el) {
    const E = S.eks;
    el.innerHTML = '<div class="adm-h"><div><h1>Ekspor biodata ke Excel</h1><div class="muted">Tarik seluruh biodata atlet — semua atlet terdaftar, atau per kejuaraan lengkap dengan nomor, status, official, dan rekap kontingen.</div></div></div>' +
      '<div class="split"><div class="card-sk edge-red"><div class="fld"><label for="ekEv">Data yang ditarik</label><select id="ekEv" class="in" data-ch="ekEv">' + selOpts(evPilihan(), E.ev, 'Semua atlet (seluruh database)') + '</select><span class="help">' + (E.ev ? 'Atlet yang mendaftar di kejuaraan ini.' : 'Semua atlet di database, beserta daftar kejuaraan yang pernah diikuti.') + '</span></div>' +
      '<label class="chk" style="margin-bottom:14px"><input type="checkbox" data-ch="ekTolak"' + (E.tolak ? ' checked' : '') + '><span>Sertakan pendaftaran yang ditolak</span></label><button class="btn-sk btn-red btn-block" data-act="ekUnduh">' + ic('file-earmark-spreadsheet') + ' Unduh Excel (.xlsx)</button><p class="muted" style="font-size:12px;margin-top:10px">' + ic('shield-lock') + ' Berisi data pribadi (NIK, NISN, No. HP, tautan berkas). Simpan dan bagikan seperlunya. Setiap ekspor tercatat di log.</p></div>' +
      '<div class="card-sk"><h3>Isi berkas Excel</h3><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7"><li><b>Atlet</b> — ID, nama, NIK, NISN, tempat & tanggal lahir, usia, JK, jenjang & kelas, sekolah, wilayah, klub, tingkatan, No. KTA, berat, <b>No. HP atlet, nama & No. HP orang tua/wali</b>, email, kontingen, tautan foto & berkas.</li><li><b>Per kejuaraan</b> — tambahan cabor, nomor & kode nomor, status pendaftaran/berkas/bayar, no. pengajuan, waktu daftar, catatan verifikator.</li><li><b>Official</b> & <b>Kontingen</b> (khusus per kejuaraan) — rekap atlet, nomor, official, dan tagihan per akun.</li><li>Lembar <b>Info</b> — waktu ekspor & keterangan.</li></ul></div></div>';
  }
};
INP.ekEv = el => { S.eks.ev = el.value; mount('a-ekspor', true); };
INP.ekTolak = el => { S.eks.tolak = el.checked; };
ACT.ekUnduh = async el => {
  const d = busy(el, 'Menarik data…');
  try {
    const [r, X] = await Promise.all([api('ekspor.biodata', { eventId: S.eks.ev, ditolak: S.eks.tolak }), needLib('xlsx')]);
    if (!r.success) { toast(r.message, 'bad'); return; }
    const o = r.data, wb = X.utils.book_new();
    const lembar = (kolom, rows, nama) => { const ws = X.utils.aoa_to_sheet([kolom].concat(rows)); ws['!cols'] = kolom.map((k, i) => ({ wch: Math.min(48, Math.max(8, k.length + 2, ...rows.slice(0, 200).map(r => String(r[i] == null ? '' : r[i]).length + 1))) })); if (rows.length) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: kolom.length - 1 } }) };
      kolom.forEach((k, c) => { if (/NIK|NISN|No\. HP|No\. WA|KTA/.test(k)) rows.forEach((_, i) => { const a = X.utils.encode_cell({ r: i + 1, c }); if (ws[a]) { ws[a].t = 's'; ws[a].v = String(ws[a].v); } }); });
      X.utils.book_append_sheet(wb, ws, nama); };
    lembar(o.kolom, o.atlet, 'Atlet');
    if (S.eks.ev) { lembar(o.kolomOfficial, o.official, 'Official'); lembar(o.kolomKontingen, o.kontingen, 'Kontingen'); }
    const info = X.utils.aoa_to_sheet([['Ekspor biodata — ' + (set('nama_situs') || SITE)], ['Data', o.judul], ['Jumlah atlet', o.atlet.length], ['Diekspor', o.dibuat + ' oleh ' + S.me.nama], ['Catatan', 'Berisi data pribadi. Gunakan hanya untuk keperluan kejuaraan.']]); info['!cols'] = [{ wch: 18 }, { wch: 80 }]; X.utils.book_append_sheet(wb, info, 'Info');
    const out = X.write(wb, { type: 'array', bookType: 'xlsx' });
    saveBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Biodata_' + String(o.kode).replace(/[^\w-]/g, '_') + '_' + today() + '.xlsx');
    toast(o.atlet.length + ' atlet diekspor.', 'ok');
  } catch (x) { toast(x.message, 'bad'); } finally { d(); }
};

/* ══ 6. SUSUNAN ACARA & BUKU ACARA ══ */
const ACR_JENIS = [['upacara', 'Upacara / seremoni'], ['pertandingan', 'Pertandingan'], ['teknis', 'Teknis (TM, registrasi, timbang)'], ['istirahat', 'Istirahat / ishoma'], ['lainnya', 'Lainnya']];
const ACR_WARNA = { upacara: '#B8860B', pertandingan: '#1F4A3A', teknis: '#1D4ED8', istirahat: '#9CA3AF', lainnya: '#6B7280' };
const menitKe = j => { const m = /^(\d{1,2}):(\d{2})$/.exec(j || ''); return m ? +m[1] * 60 + +m[2] : null; };
const keJam = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
function tglRentang(a, b) { const o = []; if (!a) return o; let d = new Date(a + 'T00:00:00'); const z = new Date((b || a) + 'T00:00:00'); for (let i = 0; i < 31 && d <= z; i++) { o.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); d.setDate(d.getDate() + 1); } return o; }
const acrUrut = (a, b) => (String(a.Tanggal) + (a.Mulai || '99:99') + String(a.Arena || '')).localeCompare(String(b.Tanggal) + (b.Mulai || '99:99') + String(b.Arena || ''));
function acrEntri(k) {     // jumlah peserta per nomor: start list / bagan bila ada, selain itu pendaftar (tidak ditolak)
  const sk = (S.a.Skor || []).filter(x => x.KategoriID === k.ID).length; if (sk) return sk;
  return (S.a.Pendaftaran || []).filter(r => r.Status !== 'ditolak' && String(r.KategoriIDs).split(',').indexOf(k.ID) >= 0).length;
}
function acrDurasi(k, n, M) {
  const fm = fmtOf(k);
  if (fm === 'bracket') { const p = Math.max(1, n - 1) + (n >= 4 ? 1 : 0); return { menit: p * M.partai, ket: n + ' peserta • ±' + p + ' partai' }; }
  if (fm === 'terukur') { const ln = num(k.Lintasan) || M.lintasan, s = Math.max(1, Math.ceil(n / ln)); return { menit: s * M.seri, ket: n + ' peserta • ' + s + ' seri' }; }
  if (fm === 'liga') { const p = Math.max(1, n * (n - 1) / 2); return { menit: p * M.laga, ket: n + ' tim • ' + p + ' laga' }; }
  return { menit: Math.max(1, n) * M.tampil, ket: n + ' penampilan' };
}
S.acr = null;
function acrMuat(ev) { S.acr = { ev, rows: (S.a.Acara || []).filter(x => x.EventID === ev).map(x => Object.assign({}, x)).sort(acrUrut), ubah: false, hari: '' }; }
ROUTES['a-acara'] = {
  admin: true, roles: ['super', 'pengisi'], title: 'Susunan & Buku Acara', keep: true,
  render(el) {
    if (!S.acr) acrMuat((activeEvent() || S.a.Event[0] || {}).ID || '');
    const A = S.acr, e = (S.a.Event || []).find(x => x.ID === A.ev) || {}, kats = (S.a.Kategori || []).filter(k => k.EventID === A.ev), hari = Array.from(new Set(A.rows.map(r => r.Tanggal).filter(Boolean))).sort();
    const katOpt = kats.slice().sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999)).map(k => [k.ID, (k.Kode ? k.Kode + ' · ' : '') + nomorNama(k) + (k.Grup ? ' (' + k.Grup + ')' : '')]);
    const terjadwal = {}; A.rows.forEach(r => { if (r.KategoriID) terjadwal[r.KategoriID] = 1; }); const belum = kats.filter(k => !terjadwal[k.ID] && acrEntri(k) > 0).length;
    const bentrok = acrBentrok(A.rows);
    const list = A.rows.map((r, i) => [r, i]).filter(([r]) => !A.hari || r.Tanggal === A.hari);
    el.innerHTML = '<div class="adm-h"><div><h1>Susunan acara & buku acara</h1><div class="muted">Susun rundown per hari & arena — otomatis dari nomor pertandingan atau manual — lalu cetak Buku Acara. Kegiatan bertanda "publik" tampil di halaman event.</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="acrGen">' + ic('magic') + ' Buat otomatis</button><button class="btn-sk btn-ghost" data-act="acrTambah">' + ic('plus-lg') + ' Tambah kegiatan</button><button class="btn-sk btn-navy" data-act="acrBuku"' + (A.rows.length ? '' : ' disabled') + '>' + ic('book') + ' Cetak buku acara</button><button class="btn-sk btn-red" data-act="acrSimpan"' + (A.ubah ? '' : ' disabled') + '>' + ic('check-lg') + ' Simpan' + (A.ubah ? ' perubahan' : '') + '</button></div></div>' +
      '<div class="filters"><select class="in" data-ch="acrEv" aria-label="Event">' + selOpts(evPilihan(), A.ev, '') + '</select><select class="in" data-ch="acrHari" aria-label="Hari">' + selOpts(hari.map((h, i) => [h, 'Hari ' + (i + 1) + ' — ' + fdate(h)]), A.hari, 'Semua hari') + '</select></div>' +
      '<div class="kpis" style="margin-bottom:14px"><div class="kpi"><small>Kegiatan</small><b>' + A.rows.length + '</b></div><div class="kpi"><small>Hari</small><b>' + hari.length + '</b></div><div class="kpi"><small>Nomor terjadwal</small><b>' + Object.keys(terjadwal).length + ' / ' + kats.length + '</b>' + (belum ? '<span class="err-t" style="font-size:12px">' + belum + ' nomor berpeserta belum dijadwalkan</span>' : '') + '</div><div class="kpi"' + (bentrok.length ? ' style="border-left:3px solid var(--red)"' : '') + '><small>Bentrok arena</small><b>' + bentrok.length + '</b></div></div>' +
      (bentrok.length ? '<div class="card-sk edge-red" style="margin-bottom:12px;font-size:13px">' + ic('exclamation-triangle') + ' <b>Jadwal bertabrakan di arena yang sama:</b> ' + bentrok.slice(0, 5).map(b => esc(fdate(b[0].Tanggal) + ' ' + b[0].Arena + ': ' + b[0].Kegiatan + ' ↔ ' + b[1].Kegiatan)).join(' • ') + '</div>' : '') +
      (!A.rows.length ? empty('journal-text', 'Belum ada susunan acara. Klik "Buat otomatis" untuk menyusun jadwal dari nomor pertandingan & jumlah peserta, atau "Tambah kegiatan".') :
        '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t acr-t"><thead><tr><th>Tanggal</th><th>Mulai</th><th>Selesai</th><th>Arena / tempat</th><th>Kegiatan</th><th>Jenis</th><th>Nomor</th><th>Keterangan</th><th>Publik</th><th></th></tr></thead><tbody>' +
        list.map(([r, i]) => '<tr style="border-left:4px solid ' + (ACR_WARNA[r.Jenis] || '#999') + '"><td><input class="in" type="date" value="' + esc(r.Tanggal) + '" data-in="acrSel" data-i="' + i + '" data-k="Tanggal" aria-label="Tanggal"></td><td><input class="in tab-num" type="time" value="' + esc(r.Mulai) + '" data-in="acrSel" data-i="' + i + '" data-k="Mulai" aria-label="Mulai"></td><td><input class="in tab-num" type="time" value="' + esc(r.Selesai) + '" data-in="acrSel" data-i="' + i + '" data-k="Selesai" aria-label="Selesai"></td><td><input class="in" value="' + esc(r.Arena) + '" data-in="acrSel" data-i="' + i + '" data-k="Arena" aria-label="Arena" placeholder="cth Tatami 1"></td><td><input class="in" style="min-width:200px" value="' + esc(r.Kegiatan) + '" data-in="acrSel" data-i="' + i + '" data-k="Kegiatan" aria-label="Kegiatan"></td><td><select class="in" data-ch="acrSel" data-i="' + i + '" data-k="Jenis" aria-label="Jenis">' + selOpts(ACR_JENIS, r.Jenis, '') + '</select></td><td><select class="in" style="max-width:220px" data-ch="acrSel" data-i="' + i + '" data-k="KategoriID" aria-label="Nomor">' + selOpts(katOpt, r.KategoriID, '—') + '</select></td><td><input class="in" value="' + esc(r.Keterangan) + '" data-in="acrSel" data-i="' + i + '" data-k="Keterangan" aria-label="Keterangan"></td><td><input type="checkbox" style="width:20px;height:20px" data-ch="acrPub" data-i="' + i + '"' + (r.Publik === 'FALSE' ? '' : ' checked') + ' aria-label="Tampil publik"></td><td class="r" style="white-space:nowrap"><button class="icon-btn" data-act="acrDup" data-i="' + i + '" aria-label="Duplikat">' + ic('copy') + '</button><button class="icon-btn" style="color:var(--red)" data-act="acrHapus" data-i="' + i + '" aria-label="Hapus">' + ic('trash3') + '</button></td></tr>').join('') + '</tbody></table></div></div>') +
      '<p class="muted" style="font-size:12px;margin-top:10px">' + ic('info-circle') + ' Urutan otomatis berdasarkan tanggal → jam → arena. Perubahan baru tersimpan setelah klik "Simpan". Event: ' + esc(e.Nama || '-') + ' • ' + esc(frange(e.TglMulai, e.TglSelesai)) + '</p>';
  }
};
function acrBentrok(rows) {
  const o = [], by = {}; rows.forEach(r => { const a = menitKe(r.Mulai), b = menitKe(r.Selesai); if (a === null || b === null || !r.Arena || r.Jenis === 'istirahat') return; (by[r.Tanggal + '|' + r.Arena] = by[r.Tanggal + '|' + r.Arena] || []).push([r, a, b]); });
  Object.values(by).forEach(l => { l.sort((x, y) => x[1] - y[1]); for (let i = 1; i < l.length; i++) if (l[i][1] < l[i - 1][2]) o.push([l[i - 1][0], l[i][0]]); });
  return o;
}
const acrUbah = re => { S.acr.ubah = true; if (re) { S.acr.rows.sort(acrUrut); mount('a-acara', true); } else { const b = $('[data-act="acrSimpan"]'); if (b) { b.disabled = false; b.innerHTML = ic('check-lg') + ' Simpan perubahan'; } } };
INP.acrEv = el => { const go = () => { acrMuat(el.value); mount('a-acara', true); }; if (S.acr.ubah) confirmBox('Perubahan belum disimpan akan hilang. Lanjut ganti event?', () => { closeModal(); go(); }); else go(); };
INP.acrHari = el => { S.acr.hari = el.value; mount('a-acara', true); };
INP.acrSel = el => { const r = S.acr.rows[+el.dataset.i], k = el.dataset.k; r[k] = el.value; if (k === 'KategoriID' && el.value && !r.Kegiatan) { const kt = (S.a.Kategori || []).find(x => x.ID === el.value); r.Kegiatan = kt ? nomorNama(kt) + (kt.Grup ? ' ' + kt.Grup : '') : ''; r.Jenis = 'pertandingan'; } acrUbah(el.tagName === 'SELECT' || k === 'Tanggal' || k === 'Mulai'); };
INP.acrPub = el => { S.acr.rows[+el.dataset.i].Publik = el.checked ? 'TRUE' : 'FALSE'; acrUbah(); };
ACT.acrTambah = () => { const A = S.acr, e = (S.a.Event || []).find(x => x.ID === A.ev) || {}, last = A.rows.filter(r => !A.hari || r.Tanggal === A.hari).slice(-1)[0]; A.rows.push({ ID: '', EventID: A.ev, Tanggal: A.hari || (last && last.Tanggal) || e.TglMulai || today(), Mulai: last && last.Selesai || '08:00', Selesai: '', Arena: last ? last.Arena : '', Kegiatan: 'Kegiatan baru', KategoriID: '', Jenis: 'lainnya', Keterangan: '', PJ: '', Publik: 'TRUE' }); acrUbah(true); };
ACT.acrDup = el => { const r = Object.assign({}, S.acr.rows[+el.dataset.i], { ID: '' }); S.acr.rows.splice(+el.dataset.i + 1, 0, r); acrUbah(true); };
ACT.acrHapus = el => { S.acr.rows.splice(+el.dataset.i, 1); acrUbah(true); };
ACT.acrSimpan = el => { const A = S.acr, d = busy(el, 'Menyimpan…'); persist('acara.ganti', { eventId: A.ev, rows: A.rows }, { ok: r => { d(); S.a.Acara = (S.a.Acara || []).filter(x => x.EventID !== A.ev).concat(r.data.rows); afterLocal(); A.rows = r.data.rows.map(x => Object.assign({}, x)).sort(acrUrut); A.ubah = false; mount('a-acara', true); toast(r.message, 'ok'); }, rollback: d }); };
ACT.acrGen = () => {
  const A = S.acr, e = (S.a.Event || []).find(x => x.ID === A.ev) || {}, kats = (S.a.Kategori || []).filter(k => k.EventID === A.ev), cabs = Array.from(new Set(kats.map(k => k.CaborID))).map(id => (S.a.Cabor || []).find(c => c.ID === id) || { ID: id, Nama: 'Nomor' });
  const tg = tglRentang(e.TglMulai, e.TglSelesai);
  modal('Buat susunan acara otomatis', '<p class="muted" style="font-size:13px;margin-top:0">Sistem menghitung durasi tiap nomor dari jumlah peserta (start list / pendaftar), lalu membagi ke arena & hari. Hasil bisa diubah sebelum disimpan.</p>' +
    '<div class="grid g3"><div class="fld"><label for="gTg1">Hari pertama</label><input id="gTg1" class="in" type="date" value="' + esc(tg[0] || today()) + '"></div><div class="fld"><label for="gTg2">Hari terakhir</label><input id="gTg2" class="in" type="date" value="' + esc(tg[tg.length - 1] || tg[0] || today()) + '"></div><div class="fld"><label for="gMulai">Mulai tanding</label><input id="gMulai" class="in" type="time" value="08:00"></div><div class="fld"><label for="gAkhir">Selesai paling lambat</label><input id="gAkhir" class="in" type="time" value="17:00"></div><div class="fld"><label for="gIs1">Ishoma</label><input id="gIs1" class="in" type="time" value="12:00"></div><div class="fld"><label for="gIs2">s.d.</label><input id="gIs2" class="in" type="time" value="13:00"></div></div>' +
    '<h4 style="margin:6px 0">Arena per cabang olahraga</h4>' + cabs.map(c => '<div class="fld"><label>' + esc(c.Nama) + ' <span class="muted">(pisahkan koma)</span></label><input class="in" data-gcab="' + esc(c.ID) + '" value="' + esc(arenaOf({ CaborID: c.ID }) + ' 1, ' + arenaOf({ CaborID: c.ID }) + ' 2') + '"></div>').join('') +
    '<h4 style="margin:6px 0">Perkiraan waktu (menit)</h4><div class="grid g3"><div class="fld"><label for="gPartai">Per partai (gugur)</label><input id="gPartai" class="in" type="number" value="6" min="1"></div><div class="fld"><label for="gSeri">Per seri (terukur)</label><input id="gSeri" class="in" type="number" value="5" min="1"></div><div class="fld"><label for="gTampil">Per penampilan (juri)</label><input id="gTampil" class="in" type="number" value="4" min="1"></div><div class="fld"><label for="gLaga">Per laga (liga)</label><input id="gLaga" class="in" type="number" value="40" min="5"></div><div class="fld"><label for="gLin">Lintasan / seri</label><input id="gLin" class="in" type="number" value="8" min="1"></div><div class="fld"><label for="gJeda">Jeda antar nomor</label><input id="gJeda" class="in" type="number" value="5" min="0"></div></div>' +
    '<label class="chk"><input type="checkbox" id="gUpc" checked><span>Tambahkan upacara pembukaan (hari 1, 07:30) & penutupan (hari terakhir)</span></label><label class="chk"><input type="checkbox" id="gTm"' + (e.TglTM ? ' checked' : '') + '><span>Tambahkan technical meeting' + (e.TglTM ? ' (' + esc(fdate(e.TglTM)) + ')' : '') + '</span></label><label class="chk"><input type="checkbox" id="gNol"><span>Ikutkan nomor yang belum ada pesertanya</span></label><label class="chk"><input type="checkbox" id="gGanti" checked><span>Ganti susunan yang ada (bila tidak dicentang, ditambahkan)</span></label>',
    { lg: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="acrGenGo">' + ic('magic') + ' Susun jadwal</button>' });
};
ACT.acrGenGo = () => {
  const A = S.acr, e = (S.a.Event || []).find(x => x.ID === A.ev) || {}, g = id => ($('#' + id) || {}).value, M = { partai: +g('gPartai') || 6, seri: +g('gSeri') || 5, tampil: +g('gTampil') || 4, laga: +g('gLaga') || 40, lintasan: +g('gLin') || 8 }, jeda = +g('gJeda') || 0;
  const hari = tglRentang(g('gTg1'), g('gTg2')), m0 = menitKe(g('gMulai')), m1 = menitKe(g('gAkhir')), is1 = menitKe(g('gIs1')), is2 = menitKe(g('gIs2'));
  if (!hari.length || m0 === null || m1 === null || m1 <= m0) { toast('Periksa tanggal & jam.', 'bad'); return; }
  const arena = {}; $$('[data-gcab]').forEach(i => { arena[i.dataset.gcab] = i.value.split(',').map(x => x.trim()).filter(Boolean); });
  const kats = (S.a.Kategori || []).filter(k => k.EventID === A.ev).sort((a, b) => String(a.CaborID).localeCompare(String(b.CaborID)) || (+a.Urut || 999) - (+b.Urut || 999));
  const rows = [], lewat = [];
  if ($('#gTm').checked && e.TglTM) rows.push({ Tanggal: String(e.TglTM).slice(0, 10), Mulai: String(e.TglTM).slice(11, 16) || '15:00', Selesai: '', Arena: e.Lokasi || '', Kegiatan: 'Technical meeting', Jenis: 'teknis', KategoriID: '', Keterangan: 'Wajib dihadiri official kontingen', PJ: '', Publik: 'TRUE' });
  if ($('#gUpc').checked) rows.push({ Tanggal: hari[0], Mulai: keJam(Math.max(0, m0 - 30)), Selesai: keJam(m0), Arena: e.Lokasi || 'Lapangan utama', Kegiatan: 'Upacara pembukaan', Jenis: 'upacara', KategoriID: '', Keterangan: '', PJ: '', Publik: 'TRUE' });
  const slot = {}; // arena -> {h: indeks hari, t: menit}
  const perCab = {}; kats.forEach(k => (perCab[k.CaborID] = perCab[k.CaborID] || []).push(k));
  Object.keys(perCab).forEach(cid => {
    const ar = arena[cid] && arena[cid].length ? arena[cid] : ['Arena 1'];
    ar.forEach(a => { if (!slot[a]) slot[a] = { h: 0, t: m0 }; });
    perCab[cid].forEach(k => {
      const n = acrEntri(k); if (!n && !$('#gNol').checked) { lewat.push(k); return; }
      const du = acrDurasi(k, n, M), pakai = ar.map(a => [a, slot[a]]).sort((x, y) => x[1].h - y[1].h || x[1].t - y[1].t)[0], s = pakai[1];
      let t = s.t; if (is1 !== null && is2 !== null && t < is2 && t + du.menit > is1 && t < is1 + 1) t = Math.max(t, is1 < t ? is2 : t);
      if (is1 !== null && is2 !== null && t >= is1 && t < is2) t = is2;
      if (t + du.menit > m1 && t > m0) { s.h++; t = m0; }
      if (s.h >= hari.length) { s.h = hari.length - 1; }
      rows.push({ Tanggal: hari[s.h], Mulai: keJam(t), Selesai: keJam(Math.min(23 * 60 + 59, t + du.menit)), Arena: pakai[0], Kegiatan: nomorNama(k) + (k.Grup ? ' ' + k.Grup : ''), Jenis: 'pertandingan', KategoriID: k.ID, Keterangan: du.ket, PJ: '', Publik: 'TRUE' });
      s.t = t + du.menit + jeda;
    });
  });
  if (is1 !== null && is2 !== null) hari.forEach(h => rows.push({ Tanggal: h, Mulai: keJam(is1), Selesai: keJam(is2), Arena: '', Kegiatan: 'Ishoma', Jenis: 'istirahat', KategoriID: '', Keterangan: '', PJ: '', Publik: 'TRUE' }));
  if ($('#gUpc').checked) { const akhir = Math.max(...Object.values(slot).filter(s => s.h === hari.length - 1).map(s => s.t), m0); rows.push({ Tanggal: hari[hari.length - 1], Mulai: keJam(Math.min(23 * 60, akhir + 15)), Selesai: '', Arena: e.Lokasi || 'Lapangan utama', Kegiatan: 'Penyerahan medali & upacara penutupan', Jenis: 'upacara', KategoriID: '', Keterangan: '', PJ: '', Publik: 'TRUE' }); }
  const lebih = Object.values(slot).some(s => s.t > m1 + 1);
  rows.forEach(r => { r.ID = ''; r.EventID = A.ev; });
  A.rows = ($('#gGanti').checked ? [] : A.rows).concat(rows).sort(acrUrut); A.ubah = true; A.hari = '';
  closeModal(); mount('a-acara', true);
  toast('Susunan dibuat: ' + rows.length + ' kegiatan' + (lewat.length ? ' • ' + lewat.length + ' nomor tanpa peserta dilewati' : '') + (lebih ? ' • ada arena melewati jam selesai — tambah hari/arena' : '') + '. Periksa lalu klik Simpan.', lebih ? '' : 'ok');
};
ACT.acrBuku = () => {
  modal('Cetak buku acara', '<p class="muted" style="font-size:13px;margin-top:0">Pilih bagian yang dicetak. Dialog cetak terbuka — pilih "Simpan sebagai PDF".</p>' + [['bSampul', 'Sampul (logo, nama kejuaraan, tanggal & lokasi)'], ['bInfo', 'Informasi umum (venue, penyelenggara, ketentuan, kontak)'], ['bAcara', 'Susunan acara per hari'], ['bArena', 'Jadwal pertandingan per arena'], ['bNomor', 'Daftar nomor pertandingan & peserta'], ['bKont', 'Daftar kontingen & official'], ['bCatat', 'Halaman catatan']].map(x => '<label class="chk"><input type="checkbox" id="' + x[0] + '" checked><span>' + x[1] + '</span></label>').join('') +
    '<div class="fld" style="margin-top:10px"><label for="bSamb">Kata pengantar / sambutan (opsional)</label><textarea id="bSamb" class="in" rows="4" placeholder="Tulis sambutan ketua panitia…"></textarea></div>', { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="acrBukuGo">' + ic('printer') + ' Cetak</button>' });
};
ACT.acrBukuGo = () => {
  const A = S.acr, e = (S.a.Event || []).find(x => x.ID === A.ev) || {}, on = id => $('#' + id) && $('#' + id).checked, samb = ($('#bSamb') || {}).value || '';
  const rows = A.rows.slice().sort(acrUrut), hari = Array.from(new Set(rows.map(r => r.Tanggal))).sort(), kat = id => (S.a.Kategori || []).find(k => k.ID === id) || {};
  const sah = (S.a.Pendaftaran || []).filter(r => r.EventID === A.ev && r.Status !== 'ditolak'), pes = id => (S.a.Peserta || []).find(p => p.ID === id) || {}, akun = id => (S.a.Akun || []).find(a => a.ID === id) || {};
  let h = '';
  if (on('bSampul')) h += '<div class="cover"><div style="display:flex;gap:18px;align-items:center;justify-content:center;flex-wrap:wrap">' + logoHtml(A.ev, 110) + '</div><div style="margin-top:28px;font:700 16px Inter;letter-spacing:.2em;color:#B8860B">BUKU ACARA</div><h1 style="font-size:46px;margin:10px 0;color:#123A2D">' + esc(e.Nama || '') + '</h1><div style="font-size:16px">' + esc(frange(e.TglMulai, e.TglSelesai)) + '</div><div style="font-size:16px">' + esc(e.Lokasi || '') + '</div>' + (e.Penyelenggara ? '<div class="muted" style="margin-top:30px">Penyelenggara: ' + esc(e.Penyelenggara) + '</div>' : '') + '<div class="muted" style="margin-top:6px">' + esc(set('nama_situs') || SITE) + '</div></div>';
  const kepala = t => '<div class="hd"><div><b>' + esc(e.Nama || '') + '</b><div class="muted">' + esc(frange(e.TglMulai, e.TglSelesai)) + ' • ' + esc(e.Lokasi || '') + '</div></div><div style="text-align:right"><b>' + esc(t) + '</b><br>' + logoHtml(A.ev, 34) + '</div></div>';
  if (samb.trim()) h += '<div class="pb">' + kepala('Kata pengantar') + '<h2>Kata pengantar</h2><p style="white-space:pre-wrap;font-size:12px">' + esc(samb) + '</p></div>';
  if (on('bInfo')) h += '<div class="pb">' + kepala('Informasi umum') + '<h2>Informasi umum</h2><table><tbody>' + [['Nama kejuaraan', e.Nama], ['Tingkat', e.Tingkat], ['Tanggal', frange(e.TglMulai, e.TglSelesai)], ['Venue', e.Lokasi], ['Alamat', e.Alamat], ['Penyelenggara', e.Penyelenggara || set('nama_situs')], ['Technical meeting', e.TglTM ? fdate(String(e.TglTM).slice(0, 10)) + ' ' + String(e.TglTM).slice(11, 16) : ''], ['Batas usia', (e.UsiaMin || 6) + '–' + (e.UsiaMax || 18) + ' tahun'], ['Cabang olahraga', evCabor(e).map(id => ((S.a.Cabor || []).find(c => c.ID === id) || {}).Nama).filter(Boolean).join(', ')], ['Sekretariat', set('alamat_sekretariat')], ['Kontak', [set('kontak_wa'), set('kontak_email')].filter(Boolean).join(' • ')]].filter(x => x[1]).map(x => '<tr><th style="width:30%">' + esc(x[0]) + '</th><td>' + esc(x[1]) + '</td></tr>').join('') + '</tbody></table>' + (e.Deskripsi ? '<h3>Tentang kejuaraan</h3><p style="white-space:pre-wrap">' + esc(e.Deskripsi) + '</p>' : '') + (e.Pedoman ? '<h3>Ketentuan</h3><p style="white-space:pre-wrap">' + esc(e.Pedoman) + '</p>' : '') + '</div>';
  if (on('bAcara')) h += '<div class="pb">' + kepala('Susunan acara') + '<h2>Susunan acara</h2>' + hari.map((d, i) => '<h3>Hari ' + (i + 1) + ' — ' + esc(fdate(d)) + '</h3><table><thead><tr><th style="width:90px">Waktu</th><th>Kegiatan</th><th>Arena / tempat</th><th>Keterangan</th></tr></thead><tbody>' + rows.filter(r => r.Tanggal === d).map(r => '<tr><td class="tab-num">' + esc(r.Mulai || '') + (r.Selesai ? '–' + esc(r.Selesai) : '') + '</td><td><b>' + esc(r.Kegiatan) + '</b>' + (r.Jenis !== 'pertandingan' && r.Jenis !== 'lainnya' ? ' <span class="muted">(' + esc((ACR_JENIS.find(j => j[0] === r.Jenis) || ['', ''])[1]) + ')</span>' : '') + '</td><td>' + esc(r.Arena) + '</td><td>' + esc(r.Keterangan) + (r.PJ ? ' • PJ: ' + esc(r.PJ) : '') + '</td></tr>').join('') + '</tbody></table>').join('') + '</div>';
  if (on('bArena')) { const ar = Array.from(new Set(rows.filter(r => r.Jenis === 'pertandingan' && r.Arena).map(r => r.Arena))).sort(); if (ar.length) h += '<div class="pb">' + kepala('Jadwal per arena') + '<h2>Jadwal pertandingan per arena</h2>' + hari.map((d, i) => { const l = rows.filter(r => r.Tanggal === d && r.Jenis === 'pertandingan'); return l.length ? '<h3>Hari ' + (i + 1) + ' — ' + esc(fdate(d)) + '</h3>' + ar.filter(a => l.some(r => r.Arena === a)).map(a => '<b>' + esc(a) + '</b><table><thead><tr><th style="width:90px">Waktu</th><th>Nomor</th><th>Keterangan</th></tr></thead><tbody>' + l.filter(r => r.Arena === a).map(r => { const k = kat(r.KategoriID); return '<tr><td class="tab-num">' + esc(r.Mulai) + (r.Selesai ? '–' + esc(r.Selesai) : '') + '</td><td>' + esc((k.Kode ? k.Kode + ' · ' : '') + r.Kegiatan) + '</td><td>' + esc(r.Keterangan) + '</td></tr>'; }).join('') + '</tbody></table>').join('') : ''; }).join('') + '</div>'; }
  if (on('bNomor')) { const ks = (S.a.Kategori || []).filter(k => k.EventID === A.ev).sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999)); h += '<div class="pb">' + kepala('Nomor & peserta') + '<h2>Daftar nomor pertandingan & peserta</h2>' + ks.map(k => { const ps = sah.filter(r => String(r.KategoriIDs).split(',').indexOf(k.ID) >= 0), jd = rows.find(r => r.KategoriID === k.ID); return '<h3>' + esc((k.Kode ? k.Kode + ' · ' : '') + nomorNama(k)) + ' <span class="muted">' + esc(k.Grup || '') + '</span></h3><div class="muted">' + ps.length + ' peserta' + (jd ? ' • ' + esc(fdate(jd.Tanggal)) + ' ' + esc(jd.Mulai) + ' • ' + esc(jd.Arena) : '') + '</div>' + (ps.length ? '<table><thead><tr><th style="width:30px">No</th><th>Nama</th><th>Sekolah / instansi</th><th>Kontingen</th></tr></thead><tbody>' + ps.map((r, i) => { const p = pes(r.PesertaID); return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.Nama || r.PesertaID) + '</td><td>' + esc(p.SekolahNama || '') + '</td><td>' + esc(akun(r.AkunID).Nama || '') + '</td></tr>'; }).join('') + '</tbody></table>' : ''); }).join('') + '</div>'; }
  if (on('bKont')) { const pg = (S.a.Pengajuan || []).filter(g => g.EventID === A.ev && g.Status !== 'ditolak'), off = id => (S.a.Official || []).find(o => o.ID === id) || {}; h += '<div class="pb">' + kepala('Kontingen') + '<h2>Daftar kontingen & official</h2><table><thead><tr><th style="width:30px">No</th><th>Kontingen</th><th>Wilayah</th><th class="r">Atlet</th><th>Official</th></tr></thead><tbody>' + pg.map((g, i) => { const a = akun(g.AkunID); return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(a.Nama || g.AkunID) + '</b></td><td>' + esc(a.Wilayah || '') + '</td><td class="r">' + sah.filter(r => r.PengajuanID === g.ID).length + '</td><td>' + String(g.OfficialIDs || '').split(',').filter(Boolean).map(o => esc(off(o).Nama || '') + (off(o).Jabatan ? ' (' + esc(off(o).Jabatan) + ')' : '')).join(', ') + '</td></tr>'; }).join('') + '</tbody></table></div>'; }
  if (on('bCatat')) h += '<div class="pb">' + kepala('Catatan') + '<h2>Catatan</h2>' + Array.from({ length: 22 }, () => '<div style="border-bottom:1px solid #ccc;height:30px"></div>').join('') + '</div>';
  closeModal(); printHtml('Buku Acara ' + (e.Nama || ''), h || '<p>Tidak ada bagian dipilih.</p>', 'Buku_Acara_' + (e.Kode || 'event') + '.html');
};
/* Publik: tab "Jadwal acara" di halaman event */
function acaraPublikHtml(e) {
  const l = (S.d.acara || []).filter(x => x.EventID === e.ID && x.Publik !== 'FALSE').sort(acrUrut);
  if (!l.length) { if (!S.a && S.boot && S.boot.skala && !(SHD.ev && SHD.ev[e.ID])) { perluEvent([e.ID]).then(() => { if (S.view === 'event-detail') mount('event-detail', true); }); return '<div class="skel" style="height:160px"></div>'; } return empty('journal-text', 'Susunan acara belum diterbitkan panitia.'); }
  const hari = Array.from(new Set(l.map(x => x.Tanggal))).sort(), sk = new Date().toISOString().slice(0, 10);
  return hari.map((d, i) => '<div class="card-sk" style="margin-bottom:12px' + (d === sk ? ';border-left:4px solid var(--red)' : '') + '"><h3>Hari ' + (i + 1) + ' — ' + esc(fdate(d)) + (d === sk ? ' <span class="pill pill-live"><span class="dot"></span>Hari ini</span>' : '') + '</h3><div class="acr-pub">' + l.filter(x => x.Tanggal === d).map(x => '<div class="acr-row" style="--ac:' + (ACR_WARNA[x.Jenis] || '#999') + '"><span class="tab-num acr-jam">' + esc(x.Mulai || '') + (x.Selesai ? '–' + esc(x.Selesai) : '') + '</span><span style="flex:1;min-width:0"><b>' + esc(x.Kegiatan) + '</b>' + (x.Keterangan ? '<small class="muted"> • ' + esc(x.Keterangan) + '</small>' : '') + '</span>' + (x.Arena ? '<span class="pill pill-gray">' + esc(x.Arena) + '</span>' : '') + '</div>').join('') + '</div></div>').join('');
}

/* ══ 7. LYNK.ID ══ */
const LYNK_ST = { lunas: ['pill-ok', 'Lunas'], menunggu: ['pill-warn', 'Menunggu verifikasi'], tak_cocok: ['pill-bad', 'Perlu dicocokkan'], diabaikan: ['pill-gray', 'Diabaikan'], uji: ['pill-gray', 'Uji'] };
S.lyk = null;
async function lykMuat() { const r = await api('lynk.list', {}); if (r && r.success) { S.lyk = r.data; if (S.view === 'a-lynk') mount('a-lynk', true); } else if (r) toast(r.message, 'bad'); }
ROUTES['a-lynk'] = {
  admin: true, roles: ['super', 'keuangan'], title: 'Pembayaran Lynk.id', keep: true,
  onShow() { lykMuat(); },
  render(el) {
    const L = S.lyk; if (!L) { el.innerHTML = '<div class="adm-h"><div><h1>Pembayaran Lynk.id</h1></div></div><div class="skel" style="height:200px"></div>'; return; }
    const sup = S.me.role === 'super', perlu = L.rows.filter(r => r.Status === 'tak_cocok').length;
    el.innerHTML = '<div class="adm-h"><div><h1>Pembayaran Lynk.id</h1><div class="muted">Peserta membayar di Lynk.id; notifikasi (webhook) otomatis mencocokkan ke tagihan lewat kode tagihan atau email akun + nominal.</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="lykMuat">' + ic('arrow-repeat') + ' Muat ulang</button></div></div>' +
      '<div class="kpis" style="margin-bottom:14px"><div class="kpi"><small>Status integrasi</small><b style="font-size:20px">' + (L.aktif ? '<span style="color:var(--ok-fg)">Aktif</span>' : 'Nonaktif') + '</b><span class="muted" style="font-size:12px">Mode: ' + (L.mode === 'verifikasi' ? 'masuk antrean verifikasi' : 'langsung lunas') + '</span></div><div class="kpi"><small>Notifikasi diterima</small><b>' + L.rows.filter(r => r.Status !== 'uji').length + '</b></div><div class="kpi"' + (perlu ? ' style="border-left:3px solid var(--red)"' : '') + '><small>Perlu dicocokkan</small><b>' + perlu + '</b></div></div>' +
      (sup ? '<div class="card-sk" style="margin-bottom:16px"><h3>' + ic('gear') + ' Pengaturan</h3><div class="grid g2"><div><label class="chk"><input type="checkbox" id="lyAktif"' + (L.aktif ? ' checked' : '') + '><span><b>Aktifkan pembayaran via Lynk.id</b></span></label><div class="fld"><label for="lyUrl">Tautan halaman / produk Lynk.id</label><input id="lyUrl" class="in" value="' + esc(L.url) + '" placeholder="https://lynk.id/namaanda/xxxx"><span class="help">Tombol "Bayar via Lynk.id" di akun peserta membuka tautan ini.</span></div><div class="fld"><label for="lyMode">Setelah notifikasi cocok</label><select id="lyMode" class="in">' + selOpts([['otomatis', 'Langsung LUNAS + kwitansi otomatis'], ['verifikasi', 'Masuk antrean verifikasi bendahara']], L.mode, '') + '</select></div><div class="fld"><label for="lyInfo">Petunjuk untuk peserta (opsional)</label><textarea id="lyInfo" class="in" rows="3" placeholder="cth: Pilih produk Pendaftaran, isi jumlah sesuai total tagihan, tulis kode tagihan di catatan.">' + esc(L.info) + '</textarea></div><button class="btn-sk btn-red" data-act="lySimpan">' + ic('check-lg') + ' Simpan pengaturan</button></div>' +
        '<div><div class="fld"><label>Alamat webhook (tempel di Lynk.id → Settings → Integrations → Webhook)</label><div style="display:flex;gap:6px"><input class="in tab-num" readonly value="' + esc(L.webhook || '(simpan pengaturan dulu)') + '" id="lyHook" style="font-size:12px"><button class="btn-sk btn-ghost" data-act="lySalin">' + ic('clipboard') + '</button></div><span class="help">' + ic('shield-lock') + ' Alamat ini berisi token rahasia — jangan dibagikan. Bila bocor, klik "Ganti token" lalu perbarui di Lynk.id.</span></div><button class="btn-sk btn-ghost btn-sm" data-act="lyToken">' + ic('arrow-repeat') + ' Ganti token webhook</button>' +
        '<div class="box-soft" style="margin-top:14px"><b>' + ic('bug') + ' Uji pencocokan</b><p class="muted" style="font-size:12px;margin:4px 0 8px">Mensimulasikan notifikasi tanpa mengubah tagihan.</p><div class="grid g3"><input class="in" id="lyuE" placeholder="Email akun"><input class="in tab-num" id="lyuJ" placeholder="Nominal" inputmode="numeric"><input class="in" id="lyuK" placeholder="Kode tagihan (opsional)"></div><button class="btn-sk btn-ghost btn-sm" style="margin-top:8px" data-act="lyUji">' + ic('send') + ' Kirim uji</button></div></div></div></div>' : '') +
      '<h3 style="margin-bottom:8px">Notifikasi pembayaran</h3>' + (L.rows.length ? '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Waktu</th><th>Pembeli</th><th class="r">Jumlah</th><th>Ref. Lynk</th><th>Status</th><th>Catatan</th><th></th></tr></thead><tbody>' + L.rows.map(r => { const s = LYNK_ST[r.Status] || ['pill-gray', r.Status]; return '<tr><td data-l="Waktu" class="tab-num">' + esc(String(r.Waktu).slice(0, 16)) + '</td><td data-l="Pembeli"><b>' + esc(r.Nama || '-') + '</b><div class="muted" style="font-size:12px">' + esc(r.Email) + (r.Telp ? ' • ' + esc(r.Telp) : '') + '</div>' + (r.Produk ? '<div class="muted" style="font-size:12px">' + esc(r.Produk) + '</div>' : '') + '</td><td data-l="Jumlah" class="r tab-num"><b>' + fmtRp(r.Jumlah) + '</b></td><td data-l="Ref" class="tab-num" style="font-size:12px">' + esc(r.RefID) + '</td><td data-l="Status"><span class="pill ' + s[0] + '">' + esc(s[1]) + '</span>' + (r.TagihanIDs ? '<div class="muted tab-num" style="font-size:11px">' + esc(r.TagihanIDs) + '</div>' : '') + '</td><td data-l="Catatan" style="font-size:12px">' + esc(r.Catatan) + '</td><td data-l="" class="r" style="white-space:nowrap">' + (r.Status === 'tak_cocok' || r.Status === 'diabaikan' ? '<button class="btn-sk btn-navy btn-sm" data-act="lyCocok" data-id="' + esc(r.ID) + '">' + ic('link') + ' Cocokkan</button>' : '') + (r.Status === 'tak_cocok' ? '<button class="icon-btn" data-act="lyAbai" data-id="' + esc(r.ID) + '" aria-label="Abaikan">' + ic('eye-slash') + '</button>' : '') + '<button class="icon-btn" data-act="lyRaw" data-id="' + esc(r.ID) + '" aria-label="Data mentah">' + ic('code-slash') + '</button></td></tr>'; }).join('') + '</tbody></table></div></div>' : empty('link-45deg', 'Belum ada notifikasi dari Lynk.id.'));
  }
};
ACT.lykMuat = () => lykMuat();
ACT.lySalin = () => { const v = $('#lyHook').value; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => toast('Alamat webhook disalin.', 'ok'), () => { $('#lyHook').select(); toast('Tekan Ctrl+C untuk menyalin.', ''); }); };
const lyAtur = (data, el) => { const d = busy(el, 'Menyimpan…'); persist('lynk.atur', data, { ok: r => { d(); S.lyk = r.data; ['lynk_aktif', 'lynk_url', 'lynk_info'].forEach(k => simpanSetLokal(k, k === 'lynk_aktif' ? (r.data.aktif ? 'TRUE' : 'FALSE') : k === 'lynk_url' ? r.data.url : r.data.info)); mount('a-lynk', true); toast('Pengaturan Lynk.id disimpan.', 'ok'); }, rollback: d }); };
ACT.lySimpan = el => lyAtur({ aktif: $('#lyAktif').checked, url: $('#lyUrl').value.trim(), mode: $('#lyMode').value, info: $('#lyInfo').value }, el);
ACT.lyToken = el => confirmBox('Ganti token webhook? Alamat lama langsung tidak berlaku — tempel alamat baru di Lynk.id.', () => { closeModal(); lyAtur({ tokenBaru: true }, el); });
ACT.lyUji = el => { const d = busy(el, 'Menguji…'); api('lynk.uji', { email: $('#lyuE').value.trim(), jumlah: $('#lyuJ').value.replace(/\D/g, ''), kode: $('#lyuK').value.trim() }).then(r => { d(); toast(r.message, r.success ? 'ok' : 'bad'); lykMuat(); }).catch(x => { d(); toast(x.message, 'bad'); }); };
ACT.lyRaw = el => { const r = S.lyk.rows.find(x => x.ID === el.dataset.id); let t = r.Raw; try { t = JSON.stringify(JSON.parse(r.Raw), null, 2); } catch (e) {} modal('Data notifikasi ' + r.RefID, '<pre style="white-space:pre-wrap;font-size:12px;max-height:60vh;overflow:auto;background:var(--inset);padding:12px;border-radius:10px">' + esc(t) + '</pre>', { lg: true }); };
ACT.lyAbai = el => { persist('lynk.cocok', { id: el.dataset.id, abaikan: true }, { ok: r => { toast(r.message, 'ok'); lykMuat(); } }); };
ACT.lyCocok = el => {
  const r = S.lyk.rows.find(x => x.ID === el.dataset.id), tg = (S.a.Tagihan || []).filter(t => t.Status === 'Belum Bayar' || t.Status === 'Terlambat'), akun = id => (S.a.Akun || []).find(a => a.ID === id) || {};
  const urut = tg.slice().sort((a, b) => (String(akun(b.SubjekID).Email).toLowerCase() === r.Email) - (String(akun(a.SubjekID).Email).toLowerCase() === r.Email) || Math.abs(num(a.Jumlah) - num(r.Jumlah)) - Math.abs(num(b.Jumlah) - num(r.Jumlah)));
  S.lyPilih = {};
  modal('Cocokkan pembayaran ' + fmtRp(r.Jumlah), '<p style="margin-top:0"><b>' + esc(r.Nama || '-') + '</b> • ' + esc(r.Email) + ' • ref ' + esc(r.RefID) + '</p><input class="in" placeholder="Cari akun / kode tagihan…" data-in="lyCari" style="margin-bottom:8px"><div class="tbl-scroll" style="max-height:50vh"><table class="t"><tbody id="lyTg">' + urut.slice(0, 200).map(t => '<tr data-q="' + esc((akun(t.SubjekID).Nama + ' ' + akun(t.SubjekID).Email + ' ' + t.ID + ' ' + t.KodeTagihan).toLowerCase()) + '"><td><input type="checkbox" style="width:18px;height:18px" data-ch="lyPilih" data-id="' + esc(t.ID) + '" aria-label="Pilih"></td><td><b>' + esc(akun(t.SubjekID).Nama || t.SubjekID) + '</b><div class="muted" style="font-size:12px">' + esc(akun(t.SubjekID).Email || '') + '</div></td><td style="font-size:12px">' + esc(t.NamaTagihan) + '<div class="muted tab-num">' + esc(t.KodeTagihan) + '</div></td><td class="r tab-num"><b>' + fmtRp(t.Jumlah) + '</b></td></tr>').join('') + '</tbody></table></div><div id="lyTot" class="muted" style="margin-top:8px">Pilih tagihan (akun yang sama).</div>',
    { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" data-act="lyCocokGo" data-id="' + esc(r.ID) + '">' + ic('check-lg') + ' Cocokkan & proses</button>' });
};
INP.lyCari = el => { const q = el.value.toLowerCase(); $$('#lyTg tr').forEach(tr => { tr.style.display = !q || tr.dataset.q.includes(q) ? '' : 'none'; }); };
INP.lyPilih = el => { S.lyPilih[el.dataset.id] = el.checked; const ids = Object.keys(S.lyPilih).filter(k => S.lyPilih[k]), tot = ids.reduce((a, id) => a + num(((S.a.Tagihan || []).find(t => t.ID === id) || {}).Jumlah), 0); $('#lyTot').textContent = ids.length + ' tagihan • total ' + fmtRp(tot); };
ACT.lyCocokGo = el => { const ids = Object.keys(S.lyPilih || {}).filter(k => S.lyPilih[k]); if (!ids.length) { toast('Pilih tagihan.', 'bad'); return; } const d = busy(el, 'Memproses…'); persist('lynk.cocok', { id: el.dataset.id, tagihanIds: ids }, { ok: r => { d(); closeModal(); toast(r.message, 'ok'); lykMuat(); reloadAdmin(); }, rollback: d }); };
/* Akun peserta: kotak "Bayar via Lynk.id" */
function lynkBoxHtml(sel, tot) {
  if (set('lynk_aktif') !== 'TRUE' || !set('lynk_url')) return '';
  const kode = sel.map(t => t.KodeTagihan || t.ID);
  return '<div class="card-sk lynk-box" style="margin-bottom:14px"><h3 style="display:flex;align-items:center;gap:8px">' + ic('lightning-charge') + ' Bayar via Lynk.id <span class="pill pill-ok" style="font:600 11px Inter">otomatis</span></h3><p class="muted" style="font-size:13px;margin:0 0 8px">QRIS, e-wallet, virtual account. Status tagihan berubah otomatis setelah pembayaran berhasil — tanpa unggah bukti.</p>' +
    (sel.length ? '<div class="sum-total"><span>BAYAR</span><span>' + fmtRp(tot) + '</span></div><ol style="font-size:13px;padding-left:18px;margin:8px 0"><li>Klik <b>Buka Lynk.id</b>, bayar <b>tepat ' + fmtRp(tot) + '</b>.</li><li>Isi email <b>' + esc(S.ak.akun.Email) + '</b> (sama dengan akun ini).</li><li>Tulis kode berikut di catatan/pesan pembelian: <b class="tab-num">' + esc(kode.join(', ')) + '</b> <button class="link" data-act="lynkKode" data-k="' + esc(kode.join(', ')) + '">' + ic('clipboard') + ' salin</button></li></ol>' + (set('lynk_info') ? '<div class="box-soft" style="font-size:12px;white-space:pre-wrap">' + esc(set('lynk_info')) + '</div>' : '') + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><a class="btn-sk btn-red" href="' + esc(set('lynk_url')) + '" target="_blank" rel="noopener">' + ic('box-arrow-up-right') + ' Buka Lynk.id</a><button class="btn-sk btn-ghost" data-act="lynkCek">' + ic('arrow-repeat') + ' Saya sudah bayar — cek status</button></div>' : '<p style="font-size:13px;margin:0">Centang tagihan di daftar untuk melihat total & kode pembayaran.</p>') + '</div>';
}
ACT.lynkKode = el => { (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.k) : Promise.reject()).then(() => toast('Kode disalin.', 'ok'), () => toast('Kode: ' + el.dataset.k, '')); };
ACT.lynkCek = async el => { const d = busy(el, 'Memeriksa…'); try { await akLoad(true); akRender(); toast('Status tagihan diperbarui.', 'ok'); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };

/* ══ 9. PENYIMPANAN ══ */
S.uk = null;
async function ukMuat(segarkan) { const r = await api('sistem.ukuran', { segarkan: !!segarkan }); if (r && r.success) { S.uk = r.data; if (S.view === 'a-simpan') mount('a-simpan', true); } else if (r) toast(r.message, 'bad'); }
function meter(pakai, batas, label) {
  const p = batas ? Math.min(100, pakai / batas * 100) : 0, w = p >= 90 ? 'var(--red)' : p >= 70 ? '#D4A017' : 'var(--ok-fg, #166534)';
  return '<div style="margin:8px 0 14px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>' + label + '</span><b class="tab-num">' + (batas ? p.toFixed(1) + '%' : '') + '</b></div><div class="bar" style="height:12px;margin-top:4px"><i style="width:' + Math.max(1, p) + '%;background:' + w + '"></i></div></div>';
}
ROUTES['a-simpan'] = {
  admin: true, roles: ['super'], title: 'Penyimpanan', keep: true,
  onShow() { if (!S.uk) ukMuat(false); },
  render(el) {
    const U = S.uk; if (!U) { el.innerHTML = '<div class="adm-h"><div><h1>Penyimpanan</h1></div></div><div class="skel" style="height:220px"></div>'; return; }
    const sb = U.supabase, sh = U.sheets, dr = U.drive, MB = 1048576;
    const kartuSb = !sb ? '<div class="card-sk"><h3>' + ic('database') + ' Supabase</h3><p class="muted">Supabase belum dihubungkan (kunci belum diisi di Sistem & Database).</p></div>' : sb.galat ? '<div class="card-sk edge-red"><h3>' + ic('database') + ' Supabase</h3><p class="err-t">' + esc(sb.galat) + '</p></div>' :
      '<div class="card-sk"><h3>' + ic('database') + ' Supabase (PostgreSQL)' + (U.mode === 'supabase' ? ' <span class="pill pill-ok">dipakai</span>' : ' <span class="pill pill-gray">cadangan</span>') + '</h3><div class="kpis" style="margin:8px 0"><div class="kpi"><small>Database terpakai</small><b>' + ukuranBaca(sb.db) + '</b><span class="muted" style="font-size:12px">dari ' + U.batasDbMb + ' MB</span></div>' + (sb.storage ? '<div class="kpi"><small>Storage (berkas)</small><b>' + ukuranBaca(sb.storage.byte) + '</b><span class="muted" style="font-size:12px">' + sb.storage.objek + ' objek • batas ' + U.batasStorageMb + ' MB</span></div>' : '') + '</div>' + meter(sb.db / MB, U.batasDbMb, 'Database') + (sb.storage ? meter(sb.storage.byte / MB, U.batasStorageMb, 'Storage') : '') +
      '<details class="faq-g"><summary><b>Rincian per tabel (' + sb.tabel.length + ')</b></summary><div class="tbl-scroll" style="max-height:340px"><table class="t"><thead><tr><th>Tabel</th><th class="r">Baris (perkiraan)</th><th class="r">Ukuran</th></tr></thead><tbody>' + sb.tabel.map(t => '<tr><td>' + esc(t.tabel) + '</td><td class="r tab-num">' + Number(t.baris).toLocaleString('id-ID') + '</td><td class="r tab-num">' + ukuranBaca(t.byte) + '</td></tr>').join('') + '</tbody></table></div></details><p class="muted" style="font-size:12px">Batas paket gratis Supabase: database 500 MB, storage 1 GB. Batas bisa diubah di Pengaturan (sb_batas_mb) bila memakai paket Pro.</p></div>';
    const kartuDr = !dr || dr.galat ? '<div class="card-sk"><h3>' + ic('google') + ' Google Drive</h3><p class="err-t">' + esc((dr && dr.galat) || 'Tidak terbaca.') + '</p></div>' :
      '<div class="card-sk"><h3>' + ic('google') + ' Google Drive (foto, berkas, sertifikat)</h3>' + (dr.batas ? meter(dr.terpakai / MB, dr.batas / MB, 'Akun Google: ' + ukuranBaca(dr.terpakai) + ' dari ' + ukuranBaca(dr.batas)) : '<p>Terpakai ' + ukuranBaca(dr.terpakai) + ' (tanpa batas / Workspace).</p>') +
      '<div class="tbl-scroll"><table class="t"><thead><tr><th>Folder aplikasi</th><th class="r">Berkas</th><th class="r">Ukuran</th></tr></thead><tbody>' + dr.folder.map(f => '<tr><td>' + esc(f.nama) + '</td><td class="r tab-num">' + f.berkas.toLocaleString('id-ID') + '</td><td class="r tab-num">' + ukuranBaca(f.byte) + '</td></tr>').join('') + '<tr><th>Total aplikasi</th><th class="r tab-num">' + dr.folder.reduce((a, f) => a + f.berkas, 0).toLocaleString('id-ID') + '</th><th class="r tab-num">' + ukuranBaca(dr.folder.reduce((a, f) => a + f.byte, 0)) + '</th></tr></tbody></table></div>' + (dr.dipotong ? '<p class="muted" style="font-size:12px">Perhitungan dipotong (folder sangat besar) — angka adalah perkiraan minimum.</p>' : '') + '<p class="muted" style="font-size:12px">Kuota Drive dipakai bersama Gmail & Google Photos akun pemilik. Diperbarui tiap 30 menit.</p></div>';
    const kartuSh = !sh || sh.galat ? '' : '<div class="card-sk"><h3>' + ic('table') + ' Google Sheets' + (U.mode === 'sheets' ? ' <span class="pill pill-ok">dipakai</span>' : ' <span class="pill pill-gray">cadangan</span>') + '</h3>' + meter(sh.sel, sh.batas, 'Sel terpakai: ' + sh.sel.toLocaleString('id-ID') + ' dari 10.000.000') + '<details class="faq-g"><summary><b>Rincian per sheet</b></summary><div class="tbl-scroll" style="max-height:300px"><table class="t"><thead><tr><th>Sheet</th><th class="r">Baris data</th><th class="r">Sel</th></tr></thead><tbody>' + sh.lembar.map(l => '<tr><td>' + esc(l.nama) + '</td><td class="r tab-num">' + l.baris.toLocaleString('id-ID') + '</td><td class="r tab-num">' + l.sel.toLocaleString('id-ID') + '</td></tr>').join('') + '</tbody></table></div></details></div>';
    el.innerHTML = '<div class="adm-h"><div><h1>Penyimpanan terpakai</h1><div class="muted">Pantau kapasitas database Supabase, Google Drive, dan spreadsheet agar tidak penuh di tengah kejuaraan.</div></div><div class="adm-actions"><button class="btn-sk btn-ghost" data-act="ukSegar">' + ic('arrow-repeat') + ' Hitung ulang</button></div></div><div class="grid g2" style="align-items:start">' + kartuSb + kartuDr + kartuSh + '</div>';
  }
};
ACT.ukSegar = el => { const d = busy(el, 'Menghitung…'); ukMuat(true).finally(d); };

/* ══ v5.2.1 PENGAJUAN PENAMBAHAN / PERUBAHAN BIODATA ══ */
ADM_MENU.splice(ADM_MENU.findIndex(m => m[0] === 'a-reg') + 1, 0, ['a-ubah', 'Perubahan Biodata', 'person-gear', ['super', 'pengecek']]);
const UB_L = { Nama: 'Nama lengkap', NIK: 'NIK', NISN: 'NISN', TempatLahir: 'Tempat lahir', TglLahir: 'Tanggal lahir', JK: 'Jenis kelamin', Tingkat: 'Jenjang', Kelas: 'Kelas', SekolahNama: 'Nama sekolah', Wilayah: 'Wilayah sekolah', DojoNama: 'Klub / dojo', Sabuk: 'Tingkatan / sabuk', NIKKenshi: 'No. KTA federasi', Berat: 'Berat (kg)', Telp: 'No. HP atlet', NamaOrtu: 'Nama orang tua / wali', TelpOrtu: 'No. HP orang tua / wali', Email: 'Email', Foto: 'Pas foto' };
const UB_ST = { menunggu: ['pill-warn', 'Menunggu pemeriksaan'], disetujui: ['pill-ok', 'Disetujui'], ditolak: ['pill-bad', 'Ditolak'], batal: ['pill-gray', 'Dibatalkan'] };
const UB_J = { tambah: 'Penambahan data', ubah: 'Perubahan data', campuran: 'Penambahan & perubahan' };
const atKunci = p => (S.ak.pendaftaran || []).some(r => r.PesertaID === p.ID && r.Status === 'disetujui');
const ubMenunggu = p => (S.ak.ubah || []).find(u => u.PesertaID === p.ID && u.Status === 'menunggu');
const ubDiff = u => { try { return JSON.parse(u.Data || '{}').diff || {}; } catch (e) { return {}; } };
const ubLabel = k => /^Dok\./.test(k) ? (DOK[k.slice(4)] || k.slice(4)) : UB_L[k] || k;
const ubBerkas = k => k === 'Foto' || /^Dok\./.test(k);
function ubTabel(u, adm) {
  const d = ubDiff(u), nilai = (k, v) => !v ? '<span class="muted">— kosong —</span>' : ubBerkas(k) ? (adm ? '<button class="link" data-act="ubFile" data-f="' + esc(v) + '">' + ic('file-earmark-image') + ' Lihat berkas</button>' : ic('paperclip') + ' berkas') : esc(k === 'JK' ? (v === 'P' ? 'Putri' : 'Putra') : v);
  return '<div class="tbl-scroll"><table class="t"><thead><tr><th>Isian</th><th>Sebelumnya</th><th>Diajukan</th></tr></thead><tbody>' + Object.keys(d).map(k => '<tr><td><b>' + esc(ubLabel(k)) + '</b>' + (!d[k][0] ? ' <span class="pill pill-up" style="font-size:10px">baru</span>' : '') + '</td><td>' + nilai(k, d[k][0]) + '</td><td><b>' + nilai(k, d[k][1]) + '</b></td></tr>').join('') + '</tbody></table></div>';
}
function ubRiwayatAk() {
  const l = (S.ak.ubah || []).slice().sort((a, b) => String(b.Waktu).localeCompare(String(a.Waktu))); if (!l.length) return '<p class="muted" style="font-size:12px;margin-top:12px">' + ic('info-circle') + (akBatas() ? ' Pendaftaran sudah ditutup, data atlet terkunci.' : ' Atlet yang sudah disahkan panitia terkunci.') + ' Untuk menambah data yang kosong atau mengubah biodata, klik <b>Ajukan perubahan</b> — panitia memeriksa sebelum data berubah.</p>';
  const nama = id => ((S.ak.atlet || []).find(p => p.ID === id) || {}).Nama || id;
  return '<div class="sec-h" style="margin-top:18px"><h2 style="font-size:22px">Pengajuan perubahan biodata</h2></div>' + l.slice(0, 20).map(u => { const s = UB_ST[u.Status] || ['pill-gray', u.Status]; return '<div class="card-sk" style="margin-bottom:10px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:220px"><b>' + esc(nama(u.PesertaID)) + '</b> <span class="pill ' + s[0] + '">' + esc(s[1]) + '</span><div class="muted" style="font-size:12px">' + esc(UB_J[u.Jenis] || u.Jenis) + ' • ' + Object.keys(ubDiff(u)).length + ' isian • ' + esc(String(u.Waktu).slice(0, 16)) + '</div>' + (u.Catatan ? '<div class="' + (u.Status === 'ditolak' ? 'err-t' : 'muted') + '" style="font-size:13px">Catatan panitia: ' + esc(u.Catatan) + '</div>' : '') + '</div><button class="btn-sk btn-ghost btn-sm" data-act="ubLihatAk" data-id="' + esc(u.ID) + '">' + ic('eye') + ' Rincian</button>' + (u.Status === 'menunggu' ? '<button class="btn-sk btn-ghost btn-sm" data-act="ubBatal" data-id="' + esc(u.ID) + '">' + ic('x-lg') + ' Batalkan</button>' : '') + '</div>'; }).join('');
}
ACT.ubAjukan = el => {
  const p = (S.ak.atlet || []).find(x => x.ID === el.dataset.id); if (!p) return;
  atForm(p); S.ubMode = p.ID;
  const box = $('#modalRoot .modal-box'); if (!box) return;
  box.querySelector('.modal-h h3').textContent = 'Ajukan penambahan / perubahan biodata — ' + p.Nama;
  box.querySelector('.modal-b').insertAdjacentHTML('afterbegin', '<div class="box-warm" style="margin-bottom:12px;font-size:13px">' + ic('lock') + (akBatas() ? ' Pendaftaran sudah <b>ditutup</b>, jadi perubahan data harus diajukan' + (atKunci(p) ? ' (atlet ini juga sudah disahkan panitia).' : '.') : ' Atlet ini sudah <b>disahkan panitia</b>.') + ' Ubah atau lengkapi isian di bawah (termasuk berkas), tulis alasannya, lalu kirim. Data baru berlaku setelah <b>disetujui panitia</b>; ID card ikut diperbarui.</div>');
  box.querySelector('.modal-b').insertAdjacentHTML('beforeend', '<div class="fld" style="margin-top:12px"><label for="ubAl">Alasan / keterangan perubahan <span class="req">*</span></label><textarea id="ubAl" class="in" rows="3" maxlength="500" placeholder="Contoh: Melengkapi NISN dan No. HP orang tua; salah ketik tanggal lahir sesuai akta."></textarea></div>');
  const b = box.querySelector('[data-act="atSave"]'); if (b) { b.dataset.act = 'ubKirim'; b.innerHTML = ic('send') + ' Kirim pengajuan'; }
};
ACT.ubKirim = async el => {
  const p = Object.assign({}, S.atF, atVals()), dok = {};
  Object.keys(DOK).forEach(k => { const v = ($('#up_d_' + k) || {}).value; if (k === 'foto') p.Foto = v; else if (v) dok[k] = v; }); p.Dok = dok;
  const miss = []; if (!p.Nama) miss.push('nama'); if (p.NIK.length !== 16) miss.push('NIK 16 digit'); if (p.NISN.length !== 10) miss.push('NISN 10 digit'); if (!hpOk(p.Telp) && !hpOk(p.TelpOrtu)) miss.push('No. HP atlet atau orang tua/wali');
  const al = ($('#ubAl') || {}).value || ''; if (al.trim().length < 5) miss.push('alasan perubahan');
  if (miss.length) { toast('Lengkapi: ' + miss.join(', ') + '.', 'bad'); return; }
  const d = busy(el, 'Mengirim…');
  try { const r = await akCall('ubahAjukan', { pesertaId: S.ubMode, data: p, alasan: al }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { S.ak.ubah = (S.ak.ubah || []).concat([r.data.rec]); S.mClose = null; closeModal(); akRender(); } }
  catch (x) { toast(x.message, 'bad'); } finally { d(); }
};
ACT.ubLihatAk = el => { const u = (S.ak.ubah || []).find(x => x.ID === el.dataset.id); if (!u) return; const s = UB_ST[u.Status] || ['pill-gray', u.Status]; modal('Pengajuan biodata', '<p style="margin-top:0"><span class="pill ' + s[0] + '">' + esc(s[1]) + '</span> ' + esc(UB_J[u.Jenis] || '') + ' • ' + esc(String(u.Waktu).slice(0, 16)) + '</p>' + ubTabel(u, false) + '<p style="font-size:13px"><b>Alasan:</b> ' + esc(u.Alasan) + '</p>' + (u.Catatan ? '<p style="font-size:13px"><b>Catatan panitia:</b> ' + esc(u.Catatan) + '</p>' : ''), { lg: true }); };
ACT.ubBatal = el => confirmBox('Batalkan pengajuan perubahan ini?', async () => { closeModal(); const r = await akCall('ubahBatal', { id: el.dataset.id }); toast(r.message, r.success ? 'ok' : 'bad'); if (r.success) { const i = S.ak.ubah.findIndex(x => x.ID === r.data.rec.ID); S.ak.ubah[i] = r.data.rec; akRender(); } }, 'Batalkan');

/* Panel admin: Perubahan Biodata */
ROUTES['a-ubah'] = {
  admin: true, roles: ['super', 'pengecek'], title: 'Perubahan Biodata', keep: true,
  render(el) {
    const f = S.ui.ub = S.ui.ub || { st: 'menunggu', q: '' }, all = S.a.UbahData || [], q = f.q.toLowerCase();
    const pes = id => (S.a.Peserta || []).find(p => p.ID === id) || {}, akun = id => (S.a.Akun || []).find(a => a.ID === id) || {};
    const l = all.filter(u => (!f.st || u.Status === f.st) && (!q || (pes(u.PesertaID).Nama + ' ' + akun(u.AkunID).Nama).toLowerCase().includes(q))).sort((a, b) => String(f.st === 'menunggu' ? a.Waktu : b.Waktu).localeCompare(String(f.st === 'menunggu' ? b.Waktu : a.Waktu)));
    const cnt = s => all.filter(u => u.Status === s).length;
    el.innerHTML = '<div class="adm-h"><div><h1>Pengajuan perubahan biodata</h1><div class="muted">Akun sekolah, klub/dojo, dan mandiri mengajukan penambahan atau perubahan biodata atlet yang sudah disahkan. Setujui → data atlet & ID card diperbarui otomatis; tolak → wajib catatan.</div></div></div>' +
      '<div class="filters"><div class="seg">' + [['menunggu', 'Menunggu (' + cnt('menunggu') + ')'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak'], ['', 'Semua']].map(x => '<button class="' + (f.st === x[0] ? 'on' : '') + '" data-act="ubSt" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div><input class="in" type="search" placeholder="Cari atlet / akun…" data-in="ubQ" value="' + esc(f.q) + '" aria-label="Cari"></div>' +
      (!l.length ? empty('person-gear', f.st === 'menunggu' ? 'Tidak ada pengajuan yang menunggu.' : 'Tidak ada data.') : l.slice(0, 60).map(u => { const p = pes(u.PesertaID), a = akun(u.AkunID), s = UB_ST[u.Status] || ['pill-gray', u.Status];
        return '<div class="card-sk' + (u.Status === 'menunggu' ? ' edge-red' : '') + '" style="margin-bottom:14px"><div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;align-items:flex-start"><div><h3 style="margin:0">' + esc(p.Nama || u.PesertaID) + '</h3><div class="muted" style="font-size:13px">' + esc(a.Nama || u.AkunID) + ' • ' + esc(TIPE_L[a.Tipe] || a.Tipe || '') + ' • diajukan ' + esc(String(u.Waktu).slice(0, 16)) + '</div></div><div style="display:flex;gap:6px;flex-wrap:wrap"><span class="pill pill-gray">' + esc(UB_J[u.Jenis] || u.Jenis) + '</span><span class="pill ' + s[0] + '">' + esc(s[1]) + '</span></div></div>' +
          '<div style="margin:10px 0">' + ubTabel(u, true) + '</div><p style="font-size:13px;margin:0 0 8px"><b>Alasan:</b> ' + esc(u.Alasan) + '</p>' + (u.Catatan || u.DiperiksaOleh ? '<p class="muted" style="font-size:12px;margin:0 0 8px">Diperiksa ' + esc(u.DiperiksaOleh) + ' • ' + esc(String(u.DiperiksaPada).slice(0, 16)) + (u.Catatan ? ' • ' + esc(u.Catatan) : '') + '</p>' : '') +
          (u.Status === 'menunggu' ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-sk btn-green btn-sm" data-act="ubSetuju" data-id="' + esc(u.ID) + '">' + ic('check-lg') + ' Setujui & terapkan</button><button class="btn-sk btn-danger btn-sm" data-act="ubTolak" data-id="' + esc(u.ID) + '">' + ic('x-lg') + ' Tolak</button>' + (p.ID ? '<button class="btn-sk btn-ghost btn-sm" data-act="pBerkas" data-id="' + esc(p.ID) + '">' + ic('folder2-open') + ' Berkas saat ini</button>' : '') + '</div>' : '') + '</div>'; }).join(''));
  }
};
ACT.ubSt = el => { S.ui.ub.st = el.dataset.v; mount('a-ubah', true); };
INP.ubQ = debounce(el => { S.ui.ub.q = el.value; mount('a-ubah', true); const i = $('#v-a-ubah input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200);
const ubKirimStatus = (id, aksi, catatan, el) => { const d = busy(el, 'Memproses…'); persist('ubah.status', { id, aksi, catatan }, { ok: r => { d(); closeModal(); const i = S.a.UbahData.findIndex(x => x.ID === id); if (i >= 0) S.a.UbahData[i] = r.data.rec; if (r.data.peserta) { const j = S.a.Peserta.findIndex(x => x.ID === r.data.peserta.ID); if (j >= 0) S.a.Peserta[j] = r.data.peserta; } afterLocal(); mount('a-ubah', true); toast(r.message, 'ok'); if (aksi === 'setujui') reloadAdmin(); }, rollback: d }); };
ACT.ubSetuju = el => confirmBox('Setujui pengajuan ini? Biodata atlet langsung diganti dengan data yang diajukan, dan ID card diperbarui.', () => ubKirimStatus(el.dataset.id, 'setujui', '', el), 'Setujui', false);
ACT.ubTolak = el => { modal('Tolak pengajuan', '<div class="fld"><label for="ubCat">Alasan penolakan <span class="req">*</span></label><textarea id="ubCat" class="in" rows="3" maxlength="300" placeholder="Contoh: Berkas akta tidak terbaca, unggah ulang yang jelas."></textarea></div>', { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-danger" data-act="ubTolakGo" data-id="' + esc(el.dataset.id) + '">Tolak pengajuan</button>' }); };
ACT.ubTolakGo = el => { const c = $('#ubCat').value.trim(); if (!c) { toast('Tuliskan alasan penolakan.', 'bad'); return; } ubKirimStatus(el.dataset.id, 'tolak', c, el); };
ACT.ubFile = async el => { const d = busy(el, '…'); try { const r = await api('file.get', { fileId: el.dataset.f }); if (!r.success) { toast(r.message, 'bad'); return; } const u = URL.createObjectURL(b64blob(r.data.b64, r.data.mime)); modal('Berkas diajukan', r.data.mime === 'application/pdf' ? '<iframe title="Berkas" style="width:100%;height:68vh;border:0" src="' + u + '"></iframe>' : '<img alt="Berkas" style="max-width:100%" src="' + u + '">', { lg: true, noFocus: true, onClose: () => URL.revokeObjectURL(u) }); } catch (x) { toast(x.message, 'bad'); } finally { d(); } };

/* ══ v5.2.2 PENANDA VERSI — tampilan lama (cache) vs server baru ══ */
const FE_VER = '5.4.3';
const verAngka = v => String(v || '0').split('.').map(n => +n || 0).reduce((a, n) => a * 1000 + n, 0);
let _verDicek = '';
function cekVersi(sv) {
  if (!sv || sv === _verDicek) return; _verDicek = sv;
  const a = verAngka(FE_VER), b = verAngka(sv); if (a === b || $('#verBanner')) return;
  const lama = a < b, el = document.createElement('div'); el.id = 'verBanner'; el.className = 'ver-banner' + (lama ? '' : ' ver-adm'); el.setAttribute('role', 'alert');
  if (lama) el.innerHTML = ic('arrow-repeat') + '<span><b>Tampilan versi lama (v' + FE_VER + ')</b> — aplikasi sudah diperbarui ke v' + esc(sv) + '. Muat ulang agar kolom & fitur baru muncul.</span><button class="btn-sk btn-gold btn-sm" data-act="verMuat">Muat ulang sekarang</button><button class="icon-btn" data-act="verTutup" aria-label="Tutup">' + ic('x-lg') + '</button>';
  else if (S.me) el.innerHTML = ic('exclamation-triangle') + '<span><b>Backend Apps Script masih v' + esc(sv) + '</b>, tampilan sudah v' + FE_VER + '. Perbarui berkas .gs lalu Deploy → Versi baru (lihat panduan update).</span><button class="icon-btn" data-act="verTutup" aria-label="Tutup">' + ic('x-lg') + '</button>';
  else { _verDicek = ''; return; }
  document.body.appendChild(el);
}
ACT.verTutup = () => { const b = $('#verBanner'); if (b) b.remove(); };
ACT.verMuat = async el => { busy(el, 'Memuat…'); try { await Promise.all(['./', 'index.html', 'js/app.js', 'css/style.css'].map(u => fetch(u, { cache: 'reload' }).catch(() => {}))); } catch (e) {} location.reload(); };

/* ══ v5.3.3 — SUPER ADMIN: semua atlet & berkas per akun peserta ══
   Data datang dari endpoint khusus `akun.berkas` (dibaca langsung dari seluruh data, jadi lengkap walau panel admin sedang
   dibatasi per event). Berkas tetap privat di Google Drive: pratinjau lewat file.thumbs / unduh lewat file.get yang sudah ada. */
const AB_PER = 10;
const AB_ST = { ok: 'Sah', menunggu: 'Menunggu', ditolak: 'Ditolak', lunas: 'Lunas', belum: 'Belum dibayar', gratis: 'Gratis' };
S.ab = null;
/** Semua berkas milik satu atlet: pas foto + dokumen (urutan mengikuti daftar DOK). */
function abBerkas(p) {
  const d = dokOf(p), o = []; if (p.Foto) o.push({ k: 'foto', f: p.Foto });
  Object.keys(DOK).forEach(k => { if (k !== 'foto' && d[k]) o.push({ k, f: d[k] }); });
  Object.keys(d).forEach(k => { if (!DOK[k] && d[k]) o.push({ k, f: d[k] }); });
  return o;
}
function abPill(s) {
  const t = String(s || ''), cls = /lunas|terverifikasi|^ok$|gratis|disetujui/i.test(t) ? 'ok' : /tolak|batal/i.test(t) ? 'bad' : /menunggu|belum|terlambat|revisi/i.test(t) ? 'warn' : 'gray';
  return '<span class="pill pill-' + cls + '">' + esc(AB_ST[t] || t || '—') + '</span>';
}
const abEv = id => { const e = ((S.ab && S.ab.d && S.ab.d.event) || {})[id]; return e ? e.Nama : (id || '—'); };
const abJK = p => p.JK === 'P' ? 'Putri' : p.JK ? 'Putra' : '';
function abRows() {
  const s = S.ab, q = (s.q || '').toLowerCase();
  return s.d.atlet.filter(p => {
    const kur = dokKurang(p).length;
    if (s.lk === 'lengkap' && kur) return false; if (s.lk === 'kurang' && !kur) return false;
    return !q || [p.Nama, p.NIK, p.NISN, p.NIKKenshi, p.NoKTA, p.SekolahNama, p.DojoNama, p.Telp, p.NamaOrtu].join(' ').toLowerCase().includes(q);
  }).sort((a, b) => String(a.Nama).localeCompare(String(b.Nama)));
}
ROUTES['a-akunberkas'] = {
  admin: true, roles: ['super'], title: 'Atlet & berkas akun',
  render(el, par) {
    const id = (par && par.id) || (S.ab && S.ab.id) || '';
    if (!S.ab || S.ab.id !== id) S.ab = { id, d: null, tab: 'atlet', q: '', lk: '', page: 1, open: {}, err: '' };
    el.innerHTML = '<div class="crumb"><a href="javascript:void(0)" data-act="abBack">' + ic('arrow-left') + ' Akun peserta</a></div><div id="abMain"></div>';
    abMuat();
  },
  onShow() { $$('#admMenu .adm-link').forEach(a => a.classList.toggle('on', a.dataset.nav === 'a-akun')); }
};
async function abMuat() {
  const s = S.ab; if (!s) return;
  if (s.d) abMain(); else { const m = $('#abMain'); if (m) m.innerHTML = '<div class="empty">' + ic('hourglass-split') + '<div>Memuat atlet &amp; berkas akun…</div></div>'; }
  try { const r = await api('akun.berkas', { id: s.id }); if (S.ab !== s) return; if (r.success) { s.d = r.data; s.err = ''; } else { s.d = null; s.err = r.message || 'Gagal memuat.'; } }
  catch (e) { if (S.ab !== s) return; s.d = null; s.err = e.message || 'Gagal memuat.'; }
  abMain();
}
function abMain() {
  const m = $('#abMain'), s = S.ab; if (!m || !s || S.view !== 'a-akunberkas') return;
  if (!s.d) { m.innerHTML = empty('exclamation-triangle', s.err || 'Data akun tidak ditemukan.') + '<p style="text-align:center"><button class="btn-sk btn-navy" data-act="abMuat">' + ic('arrow-repeat') + ' Coba lagi</button></p>'; return; }
  const d = s.d, a = d.akun, uniq = new Set(); let lengkap = 0;
  d.atlet.forEach(p => { abBerkas(p).forEach(x => uniq.add(x.f)); if (!dokKurang(p).length) lengkap++; });
  d.official.forEach(o => { if (o.Foto) uniq.add(o.Foto); }); d.pembayaran.forEach(b => { if (b.BuktiID) uniq.add(b.BuktiID); }); d.pengajuan.forEach(q => { if (q.Bukti) uniq.add(q.Bukti); });
  m.innerHTML = '<div class="adm-h"><div><h1>' + esc(a.Nama) + '</h1><div class="muted">' + esc(a.Email) + ' • ' + esc(a.Telp || '-') + ' • ' + esc(a.Wilayah || '-') + (a.Alamat ? ' • ' + esc(a.Alamat) : '') + '</div></div><div><span class="pill pill-gold">' + esc(TIPE_PILL[a.Tipe] || a.Tipe) + (a.Tingkat ? ' ' + esc(a.Tingkat) : '') + '</span> ' + (a.Status === 'aktif' ? '<span class="pill pill-ok">Aktif</span>' : '<span class="pill pill-gray">Nonaktif</span>') + '</div></div>' +
    '<div class="kpis" style="margin-bottom:14px"><div class="kpi"><small>Atlet</small><b>' + d.atlet.length + '</b></div><div class="kpi"><small>Official</small><b>' + d.official.length + '</b></div><div class="kpi"><small>Berkas terunggah</small><b>' + uniq.size + '</b></div><div class="kpi"><small>Berkas atlet lengkap</small><b>' + lengkap + ' / ' + d.atlet.length + '</b></div></div>' +
    '<div id="abTabs"></div><div id="abTabBody"></div>';
  abTabs(); abTabBody();
}
function abTabs() {
  const s = S.ab, d = s.d, b = (v, l, n) => '<button class="' + (s.tab === v ? 'on' : '') + '" role="tab" aria-selected="' + (s.tab === v) + '" data-act="abTab" data-v="' + v + '">' + l + ' <span class="muted">(' + n + ')</span></button>';
  $('#abTabs').innerHTML = '<div class="tabs" role="tablist">' + b('atlet', 'Atlet', d.atlet.length) + b('official', 'Official', d.official.length) + b('bayar', 'Pengajuan &amp; pembayaran', d.pengajuan.length + d.pembayaran.length) + '</div>';
}
function abTabBody() {
  const s = S.ab, b = $('#abTabBody'); if (!b) return;
  if (s.tab === 'atlet') {
    b.innerHTML = '<div class="filters"><input class="in" type="search" placeholder="Cari nama, NIK, NISN, No. KTA, sekolah/dojo…" data-in="abq" value="' + esc(s.q) + '" aria-label="Cari atlet" style="grid-column:span 2"><select class="in" data-ch="abf" aria-label="Kelengkapan berkas">' + selOpts([['lengkap', 'Berkas lengkap'], ['kurang', 'Berkas belum lengkap']], s.lk, 'Semua kelengkapan') + '</select><button class="btn-sk btn-ghost" data-act="abGaleri">' + ic('images') + ' Buka semua berkas</button></div><div id="abList"></div>';
    abList();
  } else if (s.tab === 'official') {
    const O = s.d.official;
    b.innerHTML = !O.length ? empty('person-badge', 'Akun ini belum punya official.') : '<div class="grid g3">' + O.map(o => '<article class="card-sk" data-who="' + esc(o.Nama) + '"><h3 style="margin:0 0 4px">' + esc(o.Nama) + '</h3><div class="muted" style="font-size:13px;margin-bottom:10px">' + esc(o.Jabatan || '-') + ' • WA ' + esc(o.WA || '-') + '</div><div class="doc-grid">' + docTile(o.Foto, 'Foto official', true) + '</div></article>').join('') + '</div>';
    docLoad(b);
  } else {
    const d = s.d, tg = {}; d.tagihan.forEach(t => { tg[t.ID] = t; });
    const bukti = (f, l) => f ? '<button class="btn-sk btn-ghost btn-sm" data-act="docBuka" data-f="' + esc(f) + '" data-l="' + esc(l) + '">' + ic('file-earmark-image') + ' Lihat bukti</button>' : '<span class="muted">—</span>';
    b.innerHTML = '<div class="sec-h"><h2 style="font-size:22px">Pengajuan pendaftaran</h2></div>' + (!d.pengajuan.length ? empty('inbox', 'Belum ada pengajuan pendaftaran.') :
      '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Pengajuan</th><th>Event</th><th class="r">Atlet</th><th class="r">Nominal</th><th>Berkas</th><th>Bayar</th><th>Status</th><th>Bukti</th></tr></thead><tbody>' +
      d.pengajuan.map(q => '<tr data-who="Pengajuan ' + esc(q.ID) + '"><td data-l="Pengajuan"><b>' + esc(q.ID) + '</b><div class="muted" style="font-size:12px">' + esc(String(q.Waktu || '').slice(0, 16)) + (q.Catatan ? ' • ' + esc(q.Catatan) : '') + '</div></td><td data-l="Event">' + esc(abEv(q.EventID)) + '</td><td data-l="Atlet" class="r tab-num">' + esc(q.JumlahAtlet) + '</td><td data-l="Nominal" class="r tab-num">' + fmtRp(q.Nominal) + '</td><td data-l="Berkas">' + abPill(q.StatusBerkas) + '</td><td data-l="Bayar">' + abPill(q.StatusBayar) + '</td><td data-l="Status">' + (ST_PILL[q.Status] || abPill(q.Status)) + '</td><td data-l="Bukti">' + bukti(q.Bukti, 'Bukti pengajuan ' + q.ID) + '</td></tr>').join('') + '</tbody></table></div></div>') +
      '<div class="sec-h" style="margin-top:22px"><h2 style="font-size:22px">Tagihan</h2></div>' + (!d.tagihan.length ? empty('receipt', 'Belum ada tagihan.') :
      '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Tagihan</th><th>Event</th><th class="r">Jumlah</th><th>Jatuh tempo</th><th>Status</th></tr></thead><tbody>' +
      d.tagihan.map(t => '<tr><td data-l="Tagihan"><b>' + esc(t.NamaTagihan || t.ID) + '</b><div class="muted" style="font-size:12px">' + esc(t.ID) + (t.PengajuanID ? ' • ' + esc(t.PengajuanID) : '') + '</div></td><td data-l="Event">' + esc(abEv(t.EventID)) + '</td><td data-l="Jumlah" class="r tab-num">' + fmtRp(t.Jumlah) + '</td><td data-l="Jatuh tempo">' + esc(fdate(t.JatuhTempo) || '-') + '</td><td data-l="Status">' + abPill(t.Status) + '</td></tr>').join('') + '</tbody></table></div></div>') +
      '<div class="sec-h" style="margin-top:22px"><h2 style="font-size:22px">Pembayaran &amp; bukti transfer</h2></div>' + (!d.pembayaran.length ? empty('cash-stack', 'Belum ada pembayaran.') :
      '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Pembayaran</th><th>Tagihan</th><th class="r">Jumlah</th><th>Metode</th><th>Status</th><th>Kwitansi</th><th>Bukti</th></tr></thead><tbody>' +
      d.pembayaran.map(p => '<tr data-who="Pembayaran ' + esc(p.ID) + '"><td data-l="Pembayaran"><b>' + esc(p.ID) + '</b><div class="muted" style="font-size:12px">' + esc(String(p.TanggalBayar || '').slice(0, 16)) + '</div></td><td data-l="Tagihan">' + esc((tg[p.TagihanID] || {}).NamaTagihan || p.TagihanID || '-') + '</td><td data-l="Jumlah" class="r tab-num">' + fmtRp(p.Jumlah) + '</td><td data-l="Metode">' + esc(p.Metode || '-') + (p.NoReferensi ? '<div class="muted" style="font-size:12px">' + esc(p.NoReferensi) + '</div>' : '') + '</td><td data-l="Status">' + abPill(p.Status) + '</td><td data-l="Kwitansi">' + esc(p.NoKwitansi || '—') + '</td><td data-l="Bukti">' + bukti(p.BuktiID, 'Bukti pembayaran ' + p.ID) + '</td></tr>').join('') + '</tbody></table></div></div>');
  }
}
function abCard(p) {
  const s = S.ab, kur = dokKurang(p), bk = abBerkas(p), open = !!s.open[p.ID], umur = umurPada(p.TglLahir, today()), evs = {};
  s.d.pendaftaran.filter(r => r.PesertaID === p.ID).forEach(r => { (evs[r.EventID] = evs[r.EventID] || []).push(r); });
  const info = [['NIK', p.NIK], ['NISN', p.NISN], ['NIK kenshi', p.NIKKenshi], ['No. KTA', p.NoKTA], ['Tingkat / kelas', [p.Tingkat, p.Kelas].filter(Boolean).join(' kelas ')], ['Sabuk', p.Sabuk], ['Sekolah', p.SekolahNama], ['Dojo', p.DojoNama], ['Wilayah', p.Wilayah], ['No. WhatsApp', p.Telp], ['Orang tua / wali', [p.NamaOrtu, p.TelpOrtu].filter(Boolean).join(' • ')]];
  return '<article class="card-sk ab-card" id="abC-' + esc(p.ID) + '"><div class="ab-top"><div class="avatar">' + esc(initials(p.Nama)) + '</div><div style="min-width:0;flex:1"><h3 style="margin:0">' + esc(p.Nama) + '</h3><div class="muted" style="font-size:13px">' + esc([abJK(p), [p.TempatLahir, fdate(p.TglLahir)].filter(Boolean).join(', ') + (umur !== '' ? ' (' + umur + ' th)' : '')].filter(x => x && x !== ', ').join(' • ')) + '</div></div>' +
    '<div class="ab-st">' + (kur.length ? '<span class="pill pill-warn">Kurang ' + kur.length + ' berkas</span>' : '<span class="pill pill-ok">Berkas lengkap</span>') + '<button class="btn-sk btn-navy btn-sm" data-act="abTog" data-id="' + esc(p.ID) + '" aria-expanded="' + open + '">' + ic(open ? 'chevron-up' : 'folder2-open') + ' ' + (open ? 'Tutup berkas' : 'Lihat berkas (' + bk.length + ')') + '</button></div></div>' +
    '<dl class="ab-info">' + info.map(x => '<div><dt>' + x[0] + '</dt><dd>' + (x[1] ? esc(x[1]) : '<span class="muted">—</span>') + '</dd></div>').join('') + '</dl>' +
    (Object.keys(evs).length ? '<div class="ab-ev">' + Object.keys(evs).map(e => '<span class="pill pill-up">' + esc(abEv(e)) + ' • ' + evs[e].reduce((n, r) => n + String(r.KategoriIDs || '').split(',').filter(Boolean).length, 0) + ' nomor</span>' + [...new Set(evs[e].map(r => r.Status))].map(st => ST_PILL[st] || '').join(' ')).join(' ') + '</div>' : '<div class="ab-ev"><span class="pill pill-gray">Belum didaftarkan ke nomor pertandingan</span></div>') +
    '<div id="abD-' + esc(p.ID) + '" data-who="' + esc(p.Nama) + '">' + (open ? docsHtml(p) : '') + '</div></article>';
}
function abList() {
  const s = S.ab, b = $('#abList'); if (!b) return; const l = abRows(), pages = Math.max(1, Math.ceil(l.length / AB_PER)); if (s.page > pages) s.page = 1;
  b.innerHTML = !s.d.atlet.length ? empty('person-x', 'Akun ini belum mendaftarkan atlet.') : !l.length ? empty('search', 'Tidak ada atlet yang cocok.') :
    '<div class="muted" style="font-size:13px;margin-bottom:8px">' + l.length + ' atlet' + (l.length !== s.d.atlet.length ? ' (dari ' + s.d.atlet.length + ')' : '') + '</div><div class="ab-list">' + l.slice((s.page - 1) * AB_PER, s.page * AB_PER).map(abCard).join('') + '</div>' + pager(s.page, pages, 'abPg');
  docLoad(b);
}
INP.abq = debounce(el => { S.ab.q = el.value; S.ab.page = 1; abList(); }, 150);
INP.abf = el => { S.ab.lk = el.value; S.ab.page = 1; abList(); };
ACT.abPg = el => { S.ab.page = +el.dataset.p; abList(); const t = $('#abTabBody'); if (t) t.scrollIntoView({ block: 'start' }); };
ACT.abTab = el => { S.ab.tab = el.dataset.v; abTabs(); abTabBody(); };
ACT.abMuat = () => abMuat();
ACT.abBack = () => { const h = S.hist[S.hist.length - 1]; if (h && h[0] === 'a-akun') back(); else navigateTo('a-akun', {}, { noHist: true }); };
ACT.abTog = el => {
  const s = S.ab, id = el.dataset.id, p = s.d.atlet.find(x => x.ID === id), box = $('#abD-' + id); if (!p || !box) return;
  s.open[id] = !s.open[id]; box.innerHTML = s.open[id] ? docsHtml(p) : '';
  el.setAttribute('aria-expanded', s.open[id]); el.innerHTML = ic(s.open[id] ? 'chevron-up' : 'folder2-open') + ' ' + (s.open[id] ? 'Tutup berkas' : 'Lihat berkas (' + abBerkas(p).length + ')');
  if (s.open[id]) docLoad(box);
};
/** Penampil berurutan untuk SEMUA berkas atlet yang sedang terfilter (termasuk yang kartunya belum dibuka). */
ACT.abGaleri = () => {
  const list = []; abRows().forEach(p => abBerkas(p).forEach(x => list.push({ f: x.f, l: DOK[x.k] || x.k, who: p.Nama })));
  if (!list.length) { toast('Belum ada berkas terunggah untuk atlet yang tampil.', ''); return; }
  dvOpen(list, 0);
};

/* ══ 5. TEMPLATE SERTIFIKAT OTOMATIS (v5.3.4) ══
   Gambar desain yang diunggah dibaca di browser: area kosong dicari dari "peta kerumitan" (tepi/garis/teks pada desain),
   lalu nama, predikat, nomor, instansi, QR, dan nomor sertifikat ditaruh otomatis di tempat yang lapang, dengan warna yang terbaca.
   Tidak ada data yang dikirim ke pihak lain — seluruh analisis berjalan di browser admin. */

/* Peta: gambar diperkecil ke grid ±320 sel, lalu dihitung kerumitan lokal (0 = polos, 1 = banyak tepi) dan kecerahan. */
function tplPeta(img) {
  const k = 320 / Math.max(img.width, img.height), gw = Math.max(48, Math.round(img.width * k)), gh = Math.max(48, Math.round(img.height * k));
  const cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, gw, gh);
  const d = c.getImageData(0, 0, gw, gh).data, n = gw * gh, L = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const dx = Math.abs(L[y * gw + Math.min(gw - 1, x + 1)] - L[y * gw + Math.max(0, x - 1)]), dy = Math.abs(L[Math.min(gh - 1, y + 1) * gw + x] - L[Math.max(0, y - 1) * gw + x]);
    B[y * gw + x] = Math.max(0, Math.min(1, ((dx + dy) * 255 - 4) / 46));
  }
  const ii = a => { const t = new Float64Array((gw + 1) * (gh + 1)); for (let y = 0; y < gh; y++) { let s = 0; for (let x = 0; x < gw; x++) { s += a[y * gw + x]; t[(y + 1) * (gw + 1) + x + 1] = t[y * (gw + 1) + x + 1] + s; } } return t; };
  const IB = ii(B), IL = ii(L);
  const rata = (t, x0, y0, x1, y1) => { x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(gw, Math.round(x1)); y1 = Math.min(gh, Math.round(y1)); if (x1 <= x0 || y1 <= y0) return 0; return (t[y1 * (gw + 1) + x1] - t[y0 * (gw + 1) + x1] - t[y1 * (gw + 1) + x0] + t[y0 * (gw + 1) + x0]) / ((x1 - x0) * (y1 - y0)); };
  return { gw, gh, d, L, B, busy: (x0, y0, x1, y1) => rata(IB, x0, y0, x1, y1), lum: (x0, y0, x1, y1) => rata(IL, x0, y0, x1, y1) };
}

/* Area isian: deret baris polos terpanjang di tengah halaman (garis tipis di dalamnya tidak memutus; dicatat sebagai garis nama). */
function tplBand(P) {
  const { gw, gh } = P, xa = Math.round(gw * 0.14), xb = Math.round(gw * 0.86), r = [];
  for (let y = 0; y < gh; y++) r.push(P.busy(xa, y, xb, y + 1));
  const lo = Math.round(gh * 0.09), hi = Math.round(gh * 0.94), arr = r.slice(lo, hi).sort((a, b) => a - b), p25 = arr[Math.floor(arr.length * 0.25)] || 0, thr = Math.max(0.045, Math.min(0.09, p25 * 2 + 0.012));
  const celah = Math.max(3, Math.round(gh * 0.02)), runs = []; let mulai = -1, sibuk = 0, akhir = -1;
  for (let y = lo; y <= hi; y++) {
    const bebas = y < hi && r[y] < thr;
    if (bebas) { if (mulai < 0) mulai = y; akhir = y; sibuk = 0; }
    else if (mulai >= 0) { sibuk++; if (sibuk > celah || y === hi) { runs.push([mulai, akhir]); mulai = -1; sibuk = 0; } }
  }
  let best = null;
  runs.forEach(([a, b]) => { const len = (b - a + 1) / gh, tengah = (a + b) / 2 / gh, skor = len - 0.35 * Math.abs(tengah - 0.52); if (len >= 0.07 && (!best || skor > best.skor)) best = { y0: a, y1: b + 1, skor }; });
  if (!best) return null;
  // garis tipis di dalam area (mis. garis di bawah nama)
  const garis = []; let g0 = -1;
  for (let y = best.y0; y <= best.y1; y++) {
    const sb = y < best.y1 && r[y] >= thr;
    if (sb && g0 < 0) g0 = y;
    if (!sb && g0 >= 0) {
      let lebar = 0, tot = 0; for (let x = Math.round(gw * 0.1); x < Math.round(gw * 0.9); x++) { tot++; if (P.busy(x, g0, x + 1, y) > 0.25) lebar++; }
      if (lebar / tot >= 0.2) garis.push({ y: (g0 + y) / 2 / gh, tipis: (y - g0) / gh }); g0 = -1;
    }
  }
  return { y0: best.y0 / gh, y1: best.y1 / gh, garis, thr, r };
}

/* Rentang mendatar polos terlebar pada deret baris ya..yb (pecahan tinggi) — dipakai untuk menaruh teks di tengah ruang yang lapang. */
function tplLebar(P, band, ya, yb) {
  const { gw, gh } = P, a = Math.max(0, Math.round(ya * gh)), b = Math.min(gh, Math.round(yb * gh)), cb = [], tc = Math.max(0.05, band.thr);
  for (let x = 0; x < gw; x++) { let s = 0, n = 0; for (let y = a; y < b; y++) if (band.r[y] < band.thr) { s += P.B[y * gw + x]; n++; } cb.push(n ? s / n : 1); }
  const xs = [], xa = Math.round(gw * 0.025), xb = Math.round(gw * 0.975); let c0 = -1, kosong = 0, ujung = -1;
  for (let x = xa; x <= xb; x++) {
    const bebas = x < xb && cb[x] < tc;
    if (bebas) { if (c0 < 0) c0 = x; ujung = x; kosong = 0; }
    else if (c0 >= 0) { kosong++; if (kosong > 2 || x === xb) { xs.push([c0, ujung]); c0 = -1; kosong = 0; } }
  }
  let kolom = null; xs.forEach(([p, q]) => { if (!kolom || q - p > kolom[1] - kolom[0]) kolom = [p, q]; });
  return kolom ? [kolom[0] / gw, (kolom[1] + 1) / gw] : [0.1, 0.9];
}

/* Warna tinta desain: rata-rata piksel gelap yang berada di tepi/garis/teks desain (agar predikat senada dengan desain). */
function tplTinta(P) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < P.gw * P.gh; i++) if (P.B[i] > 0.4 && P.L[i] < 0.38) { r += P.d[i * 4]; g += P.d[i * 4 + 1]; b += P.d[i * 4 + 2]; n++; }
  return n >= 25 ? [r / n, g / n, b / n] : null;
}
const tplHex = a => '#' + a.map(v => ('0' + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2)).join('');
const tplCampur = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);
const tplTerang = a => (0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]) / 255;

/* Tempat QR: kotak terpolos di sisi bawah, tidak menabrak blok teks; ukuran ±3,7 cm dan mengecil bila terlalu ramai. */
function tplQR(P, rect, land) {
  const { gw, gh } = P; let cadangan = null;
  for (const cm of [3.7, 3.3, 2.9, 2.5]) {
    const s = cm / (land ? 21 : 29.7), q = s * gh; let best = null;
    for (let yc = gh * 0.5; yc <= gh * 0.95; yc += 2) for (let xc = gw * 0.07; xc <= gw * 0.93; xc += 2) {
      const x0 = xc - q / 2, y0 = yc - q / 2, x1 = xc + q / 2, y1 = yc + q / 2;
      const yl = y1 + gh * 0.04;   // + ruang tulisan nomor sertifikat di bawah QR
      if (x0 < gw * 0.055 || x1 > gw * 0.945 || y0 < gh * 0.06 || yl > gh * 0.955) continue;
      if (!(x1 < rect.x0 || x0 > rect.x1 || yl < rect.y0 || y0 > rect.y1)) continue;
      const pad = q * 0.12, bz = P.busy(x0 - pad, y0 - pad, x1 + pad, yl + pad), xf = xc / gw, yf = yc / gh;
      let garis = 0; for (let y = Math.max(0, Math.floor(y0 - pad)); y <= Math.min(gh - 1, Math.ceil(yl + pad)); y++) garis = Math.max(garis, P.busy(x0 - pad, y, x1 + pad, y + 1));   // garis tipis yang melintas tidak terlihat di rata-rata
      const skor = bz * 10 + garis * 5 + (1 - yf) + Math.min(Math.abs(xf - 0.13), Math.abs(xf - 0.87) + 0.1) * 1.6;
      if (!best || skor < best.skor) best = { x: xc / gw, y: yc / gh, s, bz: Math.max(bz, garis * 0.5), skor, cm };
    }
    if (best) { if (!cadangan || best.bz < cadangan.bz) cadangan = best; if (best.bz <= 0.07) return Object.assign(best, { bersih: true }); }
  }
  return cadangan ? Object.assign(cadangan, { bersih: false }) : null;
}

/* Tata letak otomatis. Mengembalikan { tata, info:{ padat, catatan[], ... } } — tata siap disimpan (tpl.simpan). */
function tplAtur(img) {
  const land = img.width >= img.height, u = land ? 1 : 0.707, catatan = [], pct = v => Math.round(v * 100);
  let P = null; try { P = tplPeta(img); } catch (e) { P = null; }
  const dasar = tataLengkap({});
  if (!P) return { tata: dasar, info: { padat: true, otomatis: false, catatan: ['Desain tidak dapat dianalisis di browser ini — posisi standar dipakai. Periksa dan geser isian secara manual.'] } };
  const gelapKe = (x0, y0, x1, y1) => P.lum(x0 * P.gw, y0 * P.gh, x1 * P.gw, y1 * P.gh) < 0.45;
  const S0 = { nama: 0.075 * u, predikat: 0.036 * u, nomor: 0.028 * u, instansi: 0.028 * u }, K = { nama: 1.25, predikat: 1.45, nomor: 1.45, instansi: 1.45 }, gap = 0.012 * u, KEYS = ['nama', 'predikat', 'nomor', 'instansi'];
  const tinggi = sc => KEYS.reduce((t, k) => t + S0[k] * sc * K[k], 0) + gap * sc * (KEYS.length - 1);
  const band = tplBand(P), ok = band && (band.y1 - band.y0) >= tinggi(0.6) + 0.01;
  let padat = !ok, cx = 0.5, wsp = 0.8, y0 = 0.45, y1 = 0.72, sc = 1, gelap = false, rule = null;
  const pos = {};
  if (ok) {
    const B = band.y1 - band.y0; sc = Math.min(1, Math.max(0.6, (B - 0.015) / tinggi(1)));
    const hN = S0.nama * sc * K.nama, pakai = band.garis.find(g => g.y - band.y0 > hN + 0.004 && g.y - band.y0 < B * 0.75 && band.y1 - g.y > tinggi(sc) - hN - gap * sc);
    let kursor;
    if (pakai) { rule = pakai; pos.nama = pakai.y - 0.018 - 0.35 * S0.nama * sc; kursor = pakai.y + pakai.tipis / 2 + gap * sc; }
    else { const T = tinggi(sc), awal = B >= 0.5 ? Math.max(band.y0 + 0.02, Math.min(band.y1 - T - 0.02, 0.545 - T / 2)) : band.y0 + (B - T) * 0.42; pos.nama = awal + hN / 2; kursor = awal + hN + gap * sc; }
    KEYS.slice(1).forEach(k => { const h = S0[k] * sc * K[k]; pos[k] = kursor + h / 2; kursor += h + gap * sc; });
    y0 = pos.nama - hN / 2; y1 = pos.instansi + S0.instansi * sc * K.instansi / 2;
    const lb = tplLebar(P, band, y0 - 0.01, y1 + 0.01); cx = Math.round((lb[0] + lb[1]) / 2 * 1000) / 1000; wsp = Math.max(0.4, Math.min(0.86, (lb[1] - lb[0]) * 0.94));
    gelap = gelapKe(lb[0], y0, lb[1], y1);
    catatan.push('Area isian terdeteksi di ' + pct(band.y0) + '–' + pct(band.y1) + '% tinggi halaman');
    if (rule) catatan.push('Garis nama terdeteksi — nama diletakkan tepat di atasnya');
  } else {
    const dx = TPL_DEF; KEYS.forEach(k => { pos[k] = dx[k].y; }); y0 = 0.42; y1 = 0.7; cx = 0.5; wsp = 0.8;
    gelap = gelapKe(0.2, 0.4, 0.8, 0.7);
    catatan.push('Tidak ditemukan area kosong yang cukup lebar — posisi standar dipakai. Periksa dan geser isian secara manual.');
  }
  // warna
  const ink = tplTinta(P), terang = !gelap;
  let pw = '#123A2D', iw = '#1F4A3A', nw = '#1A1A1A';
  if (terang && ink) { let p = ink.slice(); while (tplTerang(p) > 0.28) p = tplCampur(p, [0, 0, 0], 0.25); pw = tplHex(p); iw = tplHex(tplCampur(p, [40, 40, 40], 0.35)); nw = tplHex(tplCampur([26, 26, 26], p, 0.18)); }
  if (gelap) { pw = '#F6D77B'; iw = '#E8E8E8'; nw = '#FFFFFF'; }
  const w4 = { nama: Math.min(0.86, wsp), predikat: Math.min(0.8, wsp * 0.97), nomor: Math.min(0.8, wsp * 0.97), instansi: Math.min(0.8, wsp * 0.97) }, warna = { nama: nw, predikat: pw, nomor: gelap ? '#F2F2F2' : '#1A1A1A', instansi: iw };
  const t = {};
  KEYS.forEach(k => { t[k] = { x: cx, y: Math.round(pos[k] * 1000) / 1000, s: Math.round(S0[k] * sc * 10000) / 10000, w: Math.round(w4[k] * 1000) / 1000, c: warna[k], a: 'center' }; });
  catatan.push(gelap ? 'Latar gelap → teks diberi warna terang' : 'Latar terang → teks diberi warna gelap' + (ink ? ', predikat disesuaikan dengan warna desain' : ''));
  // QR + nomor sertifikat
  const lebarT = Math.min(wsp, 0.86), rect = { x0: (cx - lebarT / 2) * P.gw, x1: (cx + lebarT / 2) * P.gw, y0: (y0 - 0.012) * P.gh, y1: (y1 + 0.012) * P.gh };
  const qr = tplQR(P, rect, land);
  if (qr) {
    t.qr = { x: Math.round(qr.x * 1000) / 1000, y: Math.round(qr.y * 1000) / 1000, s: Math.round(qr.s * 10000) / 10000, on: 1 };
    const sn = 0.016 * u, bawah = qr.y + qr.s / 2 + 0.026 * u <= 0.965, ln = Math.min(0.9, 26 * 0.56 * sn * (img.height / img.width)), nx = Math.max(0.04 + ln / 2, Math.min(0.96 - ln / 2, qr.x));
    t.no = { x: Math.round(nx * 1000) / 1000, y: Math.round((bawah ? qr.y + qr.s / 2 + 0.026 * u : qr.y - qr.s / 2 - 0.026 * u) * 1000) / 1000, s: sn, w: 0.3, c: gelapKe(nx - ln / 2, qr.y - qr.s / 2, nx + ln / 2, qr.y + qr.s / 2 + 0.05) ? '#EDEDED' : '#1A1A1A', a: 'center', on: 1 };
    catatan.push('QR + nomor sertifikat di ' + (qr.y > 0.62 ? 'bawah' : 'tengah') + ' ' + (qr.x < 0.38 ? 'kiri' : qr.x > 0.62 ? 'kanan' : 'tengah') + ' (' + String(qr.cm).replace('.', ',') + ' cm)' + (qr.bersih ? '' : ' — area agak ramai, QR diberi alas putih'));
  } else { padat = true; catatan.push('Tidak ada tempat kosong untuk QR — letakkan QR secara manual.'); }
  return { tata: tataLengkap(t), info: { padat, otomatis: true, catatan, band: ok ? [band.y0, band.y1] : null, garis: !!rule, gelap, qr: qr ? { x: qr.x, y: qr.y, s: qr.s, bersih: qr.bersih } : null } };
}
/* ══ TAYANG LAYAR (v5.3.5) ══
 * Tampilan bersih layar penuh untuk TV / proyektor: hanya skor dan hasil pertandingan, tanpa menu, tanpa isian admin.
 *  - Dibuka dari FOP (Skor Lapangan) → "Tayangkan ke layar", atau lewat tautan ?tayang=1&… di perangkat mana pun.
 *  - Hanya membaca data publik (sama seperti halaman Jadwal & Hasil), jadi aman ditampilkan di depan penonton.
 *  - Segar otomatis: jendela admin di komputer yang sama memberi sinyal seketika (BroadcastChannel), perangkat lain
 *    menarik data tiap 5 dtk (Supabase) / 10 dtk (Apps Script). Tidak bergantung pada interaksi pengguna.
 */
const TY_CFG = 'poi_tayang_cfg', TY_CH = 'poi_tayang';
const TY0 = () => ({ ev: '', mode: 'auto', kat: '', arena: '', tema: 'gelap', rot: 12, inst: 1, next: 1 });
const tyAngka = (v, d, a, b) => { v = +v; return isFinite(v) && v >= a && v <= b ? v : d; };
const tyBersih = (v, n) => String(v || '').replace(/[^\w\-.]/g, '').slice(0, n || 40);

/** Konfigurasi dari alamat (?tayang=1&ev=…&mode=auto|nomor|arena&kat=…&arena=…&tema=gelap|terang&rot=12&inst=0&next=0). null = bukan mode tayang. */
function tayangDariUrl() {
  let q; try { q = new URLSearchParams(location.search); } catch (e) { return null; }
  if (!q.has('tayang')) return null;
  const c = TY0(), m = q.get('mode');
  c.ev = tyBersih(q.get('ev')); c.mode = m === 'nomor' || m === 'arena' ? m : 'auto'; c.kat = tyBersih(q.get('kat')); c.arena = tyBersih(q.get('arena'), 12);
  c.tema = q.get('tema') === 'terang' ? 'terang' : 'gelap'; c.rot = tyAngka(q.get('rot'), 12, 5, 120); c.inst = q.get('inst') === '0' ? 0 : 1; c.next = q.get('next') === '0' ? 0 : 1;
  return c;
}
function tayangUrl(c) {
  const q = new URLSearchParams(); q.set('tayang', '1'); if (c.ev) q.set('ev', c.ev); q.set('mode', c.mode);
  if (c.mode === 'nomor' && c.kat) q.set('kat', c.kat); if (c.mode === 'arena' && c.arena) q.set('arena', c.arena);
  q.set('tema', c.tema); q.set('rot', String(c.rot)); if (!c.inst) q.set('inst', '0'); if (!c.next) q.set('next', '0');
  return location.origin + location.pathname + '?' + q.toString();
}

/* ── Data yang ditayangkan ── */
function tyData() {
  const c = S.ty.cfg, ev = IX.ev[c.ev] || activeEvent();
  if (!ev) return { ev: null, k: null, ms: [], live: [], next: [], recent: [] };
  const k = c.mode === 'nomor' ? IX.kat[c.kat] || null : null;
  const ms = (S.d.pertandingan || []).filter(m => m.EventID === ev.ID && (!k || m.KategoriID === k.ID) && (c.mode !== 'arena' || !c.arena || String(m.Tatami) === String(c.arena)));
  const ang = v => { const n = parseFloat(v); return isNaN(n) ? 999 : n; };
  const wkt = m => (m.Tanggal || '9999-99-99') + ' ' + (m.Jam || '99:99') + ' ' + String(m.No || '').padStart(5, '0');
  return {
    ev, k, ms,
    live: ms.filter(m => m.Status === 'live').sort((a, b) => ang(a.Tatami) - ang(b.Tatami) || ang(a.No) - ang(b.No)),
    next: ms.filter(m => m.Status === 'terjadwal' && m.AkaID && m.ShiroID).sort((a, b) => wkt(a) < wkt(b) ? -1 : 1),
    recent: ms.filter(m => m.Status === 'selesai' || m.Status === 'wo').sort((a, b) => wkt(a) < wkt(b) ? 1 : -1)
  };
}
/** Tanda berubah: nilai berbeda dari render sebelumnya → kedip sekali. */
function tyKedip(key, val, cur) { cur[key] = val; return S.ty.prev && key in S.ty.prev && S.ty.prev[key] !== val ? ' ty-flash' : ''; }
const tySkor = v => v === '' || v === undefined || v === null ? 0 : v;

/* ── Potongan tampilan ── */
function tyKartu(m, cur) {
  const k = katOf(m.KategoriID), c = S.ty.cfg, fl = tyKedip('m' + m.ID, [m.SkorAka, m.SkorShiro, m.Status, m.Detail].join('|'), cur);
  const menang = m.PemenangID && m.PemenangID === m.AkaID ? 'a' : m.PemenangID && m.PemenangID === m.ShiroID ? 'b' : '';
  const sisi = (s, kd) => '<div class="ty-s ty-' + kd + (menang === kd ? ' ty-win' : menang ? ' ty-kalah' : '') + '"><div class="ty-n">' + esc(m[s + 'ID'] || m[s + 'Label'] ? entryName(m[s + 'ID'], m, s) : '—') + '</div>' + (c.inst ? '<div class="ty-i">' + esc(entryInst(m[s + 'ID'])) + '</div>' : '') + '<div class="ty-sc' + fl + '">' + esc(tySkor(m['Skor' + s])) + '</div></div>';
  return '<article class="ty-m ty-st-' + esc(m.Status) + '"><header class="ty-mh">' + (m.Status === 'live' ? '<span class="ty-live"><i></i>LIVE</span>' : '') + '<b class="ty-nom">' + esc(nomorNama(k)) + (k.Grup ? ' <small>' + esc(k.Grup) + '</small>' : '') + '</b><span class="ty-bb">' + esc([m.Babak, m.No ? '#' + m.No : ''].filter(Boolean).join(' · ')) + '</span>' + (m.Tatami ? '<span class="ty-ar">' + esc(arenaOf(k)) + ' ' + esc(m.Tatami) + '</span>' : '') + '</header><div class="ty-sides">' + sisi('Aka', 'a') + sisi('Shiro', 'b') + '</div>' + (m.Detail ? '<footer class="ty-mf">' + esc(m.Detail) + '</footer>' : '') + '</article>';
}
function tyBaris(m, hasil, cur) {
  const k = katOf(m.KategoriID), fl = tyKedip('r' + m.ID, [m.SkorAka, m.SkorShiro, m.Status].join('|'), cur), menang = m.PemenangID && m.PemenangID === m.AkaID ? 'a' : m.PemenangID && m.PemenangID === m.ShiroID ? 'b' : '';
  const nm = (s, kd) => '<span class="ty-rs' + (menang === kd ? ' ty-win' : '') + '">' + esc(m[s + 'ID'] || m[s + 'Label'] ? entryName(m[s + 'ID'], m, s) : '—') + '</span>';
  return '<div class="ty-r"><div class="ty-rt"><b>' + esc(m.Jam || '—') + '</b><small>' + esc(m.Tatami ? arenaOf(k) + ' ' + m.Tatami : '') + '</small></div><div class="ty-rn"><small>' + esc([nomorNama(k), m.Babak].filter(Boolean).join(' · ')) + '</small><div>' + nm('Aka', 'a') + '<em>vs</em>' + nm('Shiro', 'b') + '</div></div>' + (hasil ? '<div class="ty-rk' + fl + '">' + esc(tySkor(m.SkorAka)) + ' – ' + esc(tySkor(m.SkorShiro)) + '</div>' : '') + '</div>';
}
function tyKosong(d, teks) {
  const ev = d.ev, lg = set('logo_url') ? imgUrl(set('logo_url'), 320) : LOGO_L || LOGO;
  return '<div class="ty-kosong">' + (lg ? '<img alt="" src="' + esc(lg) + '">' : '') + '<h1>' + esc(ev ? ev.Nama : set('nama_situs') || SITE) + '</h1>' + (ev ? '<p>' + esc([frange(ev.TglMulai, ev.TglSelesai), ev.Lokasi].filter(Boolean).join(' • ')) + '</p>' : '') + '<div class="ty-tunggu">' + esc(teks || 'Menunggu pertandingan dimulai') + '</div></div>';
}
const tyHal = (arr, per, p) => arr.slice(p * per, p * per + per);
function tyTabel(d, cur, pg) {
  const k = d.k, fm = fmtOf(k), c = S.ty.cfg, sk = (S.d.skor || []).filter(x => x.KategoriID === k.ID), lint = fm === 'terukur' && satuanOf(k) === 'waktu';
  const ada = sk.some(x => x.Hasil || x.Rank || (x.Status && x.Status !== 'OK'));
  const rows = sk.slice().sort(ada ? (a, b) => (+a.Rank || 999) - (+b.Rank || 999) || (+a.Seri - +b.Seri) || (+a.Lintasan - +b.Lintasan) : (a, b) => (+a.Seri - +b.Seri) || (+a.Lintasan - +b.Lintasan));
  const PER = 8, hal = Math.max(1, Math.ceil(rows.length / PER)), p = S.ty.page % hal; pg.n = hal;
  const kp = fm === 'skor' ? komponenOf(k, 5) : [];
  const head = '<div class="ty-th"><b>' + esc(nomorNama(k)) + '</b><small>' + esc([k.Grup, k.Gender === 'L' ? 'Putra' : k.Gender === 'P' ? 'Putri' : 'Campuran'].filter(Boolean).join(' • ')) + '</small><span class="ty-tb">' + (ada ? 'HASIL' : 'START LIST') + '</span></div>';
  if (!rows.length) return head + tyKosong(d, fm === 'skor' ? 'Nilai belum diumumkan' : 'Start list belum diterbitkan');
  return head + '<div class="ty-tb8">' + tyHal(rows, PER, p).map(x => {
    let v = []; if (fm === 'skor') { try { v = JSON.parse(x.Nilai || '[]'); } catch (e) {} }
    const fl = tyKedip('s' + x.ID, [x.Hasil, x.Rank, x.Status, x.Nilai].join('|'), cur), top = x.Rank && +x.Rank <= 3 ? ' g' + x.Rank : '';
    const hasil = ada ? (x.Status === 'OK' ? fmtHasil(x, k) : x.Status || '') : (x.Entry || 'NT');
    return '<div class="ty-tr' + (x.Rank === '1' ? ' top1' : '') + '"><span class="ty-rank' + top + '">' + (ada ? esc(x.Rank || '–') : esc(lint ? x.Lintasan || '-' : x.Lintasan || '-')) + '</span><div class="ty-tn"><b>' + esc(skNama(x)) + '</b>' + (c.inst ? '<small>' + esc(entryInst(x.PesertaID)) + '</small>' : '') + '</div>' + (!ada && lint ? '<span class="ty-sr">Seri ' + esc(x.Seri || '-') + '</span>' : '') + (ada && kp.length && v.length ? '<span class="ty-jr">' + v.slice(0, 7).map(z => esc(z === '' ? '–' : z)).join(' · ') + '</span>' : '') + '<span class="ty-hs' + fl + '">' + esc(hasil) + (x.Rekor ? ' <em>MR</em>' : '') + '</span></div>';
  }).join('') + '</div>';
}
function tyLiga(d, cur) {
  const k = d.k, gm = d.ms.filter(m => m.Grup), grups = Array.from(new Set(gm.map(m => m.Grup))).sort();
  if (!grups.length) return null;
  return '<div class="ty-th"><b>' + esc(nomorNama(k)) + '</b><small>' + esc(k.Grup || '') + '</small><span class="ty-tb">KLASEMEN GRUP</span></div><div class="ty-lg ty-lg' + Math.min(grups.length, 4) + '">' + grups.slice(0, 4).map(g => '<div class="ty-lgc"><h3>Grup ' + esc(g) + '</h3><table><tbody>' + ligaTable(gm.filter(m => m.Grup === g)).slice(0, 6).map((r, i) => '<tr class="' + (i < 2 ? 'lolos' : '') + '"><td>' + (i + 1) + '</td><td class="nm">' + esc(r.nama) + '</td><td>' + r.P + '</td><td><b class="' + tyKedip('l' + g + r.id, [r.P, r.Pts].join('|'), cur) + '">' + r.Pts + '</b></td></tr>').join('') + '</tbody></table></div>').join('') + '</div>';
}

/* ── Isi panggung ── */
function tayangIsi() {
  const st = $('#tyStage'); if (!st) return;
  const T = S.ty, c = T.cfg, d = tyData(), cur = {}, pg = { n: 1 }; let html = '', gcls = '', strip = '';
  if (d.ev) perluEvent([d.ev.ID]);     // data inti hanya ringkasan: pastikan data lengkap event ini dimuat & tetap segar (skala.js)
  if (!d.ev) html = tyKosong(d, 'Belum ada event.');
  else if (d.k && (fmtOf(d.k) === 'terukur' || fmtOf(d.k) === 'skor')) { html = tyTabel(d, cur, pg); gcls = 'ty-gt'; }
  else if (d.live.length) {
    const n = d.live.length; pg.n = Math.ceil(n / 6); const p = T.page % pg.n, kk = tyHal(d.live, 6, p).length;
    gcls = 'ty-g' + (kk <= 1 ? 1 : kk === 2 ? 2 : kk <= 4 ? 4 : 6); html = tyHal(d.live, 6, p).map(m => tyKartu(m, cur)).join('');   // tata letak mengikuti jumlah kartu di halaman itu
    if (c.next && d.next.length) strip = '<span class="ty-fl">BERIKUTNYA</span>' + d.next.slice(0, 3).map(m => { const k = katOf(m.KategoriID); return '<span class="ty-fc"><b>' + esc([m.Jam, m.Tatami ? arenaOf(k) + ' ' + m.Tatami : ''].filter(Boolean).join(' · ')) + '</b> ' + esc(entryName(m.AkaID, m, 'Aka')) + ' <em>vs</em> ' + esc(entryName(m.ShiroID, m, 'Shiro')) + '</span>'; }).join('');
  } else {
    const lg = d.k && fmtOf(d.k) === 'liga' ? tyLiga(d, cur) : null;
    if (lg) { html = lg; gcls = 'ty-gt'; }
    else if (!d.next.length && !d.recent.length) html = tyKosong(d);
    else {
      const per = 6, a = c.next ? d.next : [], b = d.recent; pg.n = Math.max(1, Math.ceil(Math.max(a.length, b.length) / per)); const p = T.page % pg.n;
      const kol = (jdl, arr, hasil) => '<section class="ty-kol"><h2>' + jdl + '</h2><div class="ty-rows">' + (arr.length ? tyHal(arr, per, p).map(m => tyBaris(m, hasil, cur)).join('') : '<div class="ty-nol">Belum ada.</div>') + '</div></section>';
      gcls = c.next ? 'ty-gc2' : 'ty-gc1'; html = (c.next ? kol('Berikutnya', a, false) : '') + kol('Hasil terbaru', b, true);
    }
  }
  st.className = 'ty-stage ' + gcls; if (st.innerHTML !== html) st.innerHTML = html;
  const ft = $('#tyFoot'); if (ft) { ft.hidden = !strip; if (ft.innerHTML !== strip) ft.innerHTML = strip; }
  const pn = $('#tyPg'); if (pn) { const h = pg.n > 1 ? Array.from({ length: pg.n }, (_, i) => '<i class="' + (i === T.page % pg.n ? 'on' : '') + '"></i>').join('') : ''; if (pn.innerHTML !== h) pn.innerHTML = h; }
  T.pages = pg.n; T.prev = cur;
  const hd = $('#tyHead'); if (hd) {
    const lbl = d.k ? nomorNama(d.k) : c.mode === 'arena' && c.arena ? 'Arena ' + c.arena : d.live.length ? 'Pertandingan berlangsung' : 'Jadwal & hasil';
    const h = '<b>' + esc(d.ev ? d.ev.Nama : set('nama_situs') || SITE) + '</b><small>' + (d.live.length && !d.k ? '<span class="ty-live"><i></i>LIVE ' + d.live.length + '</span> ' : '') + esc(lbl) + '</small>';
    if (hd.innerHTML !== h) hd.innerHTML = h;
  }
}
function tayangKerangka(el) {
  const c = S.ty.cfg, lg = set('logo_url') ? imgUrl(set('logo_url'), 160) : LOGO;
  el.innerHTML = '<div class="ty ty-' + (c.tema === 'terang' ? 'terang' : 'gelap') + '" id="tyRoot"><header class="ty-top"><span class="ty-logo">' + (lg ? '<img alt="" src="' + esc(lg) + '">' : ic('trophy')) + '</span><div id="tyHead" class="ty-head"></div><div class="ty-clock" id="tyClock"></div><span class="ty-dot" id="tyDot" title="Status sambungan"></span></header><main class="ty-stage" id="tyStage" aria-live="polite"></main><footer class="ty-foot" id="tyFoot" hidden></footer><div class="ty-pg" id="tyPg"></div>' +
    '<div class="ty-ctl" id="tyCtl"><span class="ty-hint">Tekan <kbd>F</kbd> atau klik dua kali untuk layar penuh</span><button type="button" data-act="tyFs" title="Layar penuh (F)">' + ic('fullscreen') + '</button><button type="button" data-act="tyTema" title="Terang / gelap (T)">' + ic('circle-half') + '</button><button type="button" data-act="tySegar" title="Muat ulang data (R)">' + ic('arrow-repeat') + '</button></div></div>';
}
ROUTES.tayang = {
  layar: true, title: 'Layar Tayang', fresh: true,
  render(el) { if (!S.ty) return; if (!$('#tyRoot', el)) tayangKerangka(el); tayangIsi(); tayangJam(); }
};
const tayangJam = () => { const e = $('#tyClock'); if (e) e.textContent = new Date().toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/\./g, ':'); };
function tayangStatus() { const e = $('#tyDot'), T = S.ty; if (e && T) e.className = 'ty-dot ' + (Date.now() - T.ok < 45000 ? 'ok' : 'err'); }

/* ── Penarikan data & kendali ── */
async function tyAmbil() {
  const T = S.ty; if (!T || T.busy) return; T.busy = true;
  try { const r = await ambilBoot(S.ver); T.ok = Date.now(); if (r && r.boot) { bootSimpan(r.boot); setData(r.boot); } } catch (e) { /* coba lagi pada putaran berikut */ } finally { T.busy = false; tayangStatus(); }
}
function tyLoop() { clearTimeout(S.ty.loopT); S.ty.loopT = setTimeout(async () => { await tyAmbil(); tyLoop(); }, sbConf() ? 5000 : 10000); }
function tyHalaman(arah) { const T = S.ty; if (T.pages > 1) { T.page = (T.page + arah + T.pages * 100) % T.pages; tayangIsi(); } clearInterval(T.rotT); T.rotT = setInterval(() => { T.page++; if (T.pages > 1) tayangIsi(); }, T.cfg.rot * 1000); }
function tyFs() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) {} }
function tyTema() { const T = S.ty; T.cfg.tema = T.cfg.tema === 'terang' ? 'gelap' : 'terang'; const r = $('#tyRoot'); if (r) r.className = 'ty ty-' + T.cfg.tema; }
ACT.tyFs = tyFs; ACT.tyTema = tyTema; ACT.tySegar = () => tyAmbil();
function tayangMulai(cfg) {
  const T = S.ty = { cfg, page: 0, prev: null, ok: Date.now(), pages: 1, busy: false };
  S.tayang = true; document.body.classList.add('tayang'); document.documentElement.dataset.theme = 'dark';
  let akt; const aktif = () => { document.body.classList.add('ty-act'); clearTimeout(akt); akt = setTimeout(() => document.body.classList.remove('ty-act'), 3000); };
  ['mousemove', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, aktif, { passive: true })); aktif();
  addEventListener('dblclick', tyFs);
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = (e.key || '').toLowerCase();
    if (k === 'f') tyFs(); else if (k === 't') tyTema(); else if (k === 'r') tyAmbil(); else if (e.key === 'ArrowRight') tyHalaman(1); else if (e.key === 'ArrowLeft') tyHalaman(-1);
  });
  try { if (window.BroadcastChannel) new BroadcastChannel(TY_CH).onmessage = () => { clearTimeout(T.pingT); T.pingT = setTimeout(tyAmbil, 400); }; } catch (e) {}
  setInterval(() => { tayangJam(); tayangStatus(); }, 1000);
  tyHalaman(0); tyLoop();
  const wl = () => { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {} };
  wl(); document.addEventListener('visibilitychange', () => { if (!document.hidden) { wl(); tyAmbil(); } });
}
/** Dipanggil setelah penyimpanan ke server berhasil: beri tahu jendela tayang di komputer yang sama agar segera menarik data baru. */
let tyKanal = null;
function tayangKabar() { try { if (!window.BroadcastChannel) return; tyKanal = tyKanal || new BroadcastChannel(TY_CH); tyKanal.postMessage({ t: 'ubah', w: Date.now() }); } catch (e) {} }

/* ══ Sisi admin: tombol & jendela pengaturan di FOP ══ */
const tyTersimpan = () => { let x = null; try { x = JSON.parse(lsGet(TY_CFG) || 'null'); } catch (e) {} return Object.assign(TY0(), x || {}); };
const _skorRender = ROUTES['a-skor'].render;
ROUTES['a-skor'].render = function (el) {
  _skorRender.call(this, el);
  const h = $('.adm-h', el); if (h && !$('[data-act=tyOpen]', h)) h.insertAdjacentHTML('beforeend', '<div class="adm-actions"><button class="btn-sk btn-navy" data-act="tyOpen">' + ic('tv') + ' Tayangkan ke layar</button></div>');
};
function tyArenaList(ev) { return Array.from(new Set((S.a.Pertandingan || []).filter(m => m.EventID === ev && m.Tatami).map(m => String(m.Tatami)))).sort((a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0) || a.localeCompare(b)); }
function tyForm() {
  const c = S.ui.tyc, kats = S.a.Kategori.filter(k => k.EventID === c.ev).sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999)), ar = tyArenaList(c.ev);
  const rad = (v, jdl, ket) => '<label class="chk"><input type="radio" name="tyMode" value="' + v + '" data-ch="tyF" data-k="mode"' + (c.mode === v ? ' checked' : '') + '><span><b>' + jdl + '</b><br><small class="muted">' + ket + '</small></span></label>';
  return '<div class="fld"><label for="tyEv">Event</label><select id="tyEv" class="in" data-ch="tyF" data-k="ev">' + selOpts(evOpts(), c.ev, 'Pilih event') + '</select></div>' +
    '<div class="fld"><label>Yang ditayangkan</label>' +
    rad('auto', 'Otomatis — semua partai yang sedang Live', 'Bila tidak ada yang berlangsung: tampil partai berikutnya dan hasil terbaru.') +
    rad('nomor', 'Satu nomor pertandingan', 'Bagan/liga: partai nomor itu. Waktu/jarak/penilaian juri: tabel hasil yang naik peringkat saat nilai dimasukkan.') +
    (c.mode === 'nomor' ? '<select id="tyKat" class="in" style="margin:4px 0 8px 30px;width:calc(100% - 30px)" data-ch="tyF" data-k="kat" aria-label="Nomor">' + selOpts(kats.map(k => [k.ID, (k.Kode ? k.Kode + ' · ' : '') + nomorNama(k) + (k.Grup ? ' — ' + k.Grup : '')]), c.kat, 'Pilih nomor') + '</select>' : '') +
    rad('arena', 'Satu arena / tatami', 'Hanya partai yang dijadwalkan di arena itu (cocok untuk satu layar per arena).') +
    (c.mode === 'arena' ? '<select id="tyAr" class="in" style="margin:4px 0 8px 30px;width:calc(100% - 30px)" data-ch="tyF" data-k="arena" aria-label="Arena">' + selOpts(ar.map(a => [a, 'Arena ' + a]), c.arena, ar.length ? 'Pilih arena' : 'Belum ada jadwal arena') + '</select>' : '') + '</div>' +
    '<div class="grid g2"><div class="fld"><label for="tyTm">Tema</label><select id="tyTm" class="in" data-ch="tyF" data-k="tema">' + selOpts([['gelap', 'Gelap (disarankan untuk TV)'], ['terang', 'Terang (ruangan sangat terang)']], c.tema, '') + '</select></div><div class="fld"><label for="tyRot">Ganti halaman tiap</label><select id="tyRot" class="in" data-ch="tyF" data-k="rot">' + selOpts([[8, '8 detik'], [12, '12 detik'], [20, '20 detik'], [30, '30 detik']], String(c.rot), '') + '</select><span class="help">Bila partai/baris tidak muat satu layar.</span></div></div>' +
    '<label class="chk"><input type="checkbox" data-ch="tyF" data-k="inst"' + (c.inst ? ' checked' : '') + '><span>Tampilkan nama sekolah / klub</span></label><label class="chk"><input type="checkbox" data-ch="tyF" data-k="next"' + (c.next ? ' checked' : '') + '><span>Tampilkan “Berikutnya” dan hasil terbaru</span></label>' +
    '<div class="fld" style="margin-top:12px"><label for="tyUrl">Tautan layar (untuk TV / perangkat lain)</label><div style="display:flex;gap:6px"><input id="tyUrl" class="in" readonly value="' + esc(tayangUrl(c)) + '"><button class="btn-sk btn-ghost" data-act="tySalin">' + ic('link-45deg') + ' Salin</button></div></div>' +
    '<div class="box-soft"><b>Cara memakai</b><ol style="margin:6px 0 0;padding-left:20px"><li>Colok kabel HDMI ke TV, tekan <kbd>Windows</kbd>+<kbd>P</kbd> → <b>Perluas</b> (Mac: Pengaturan Layar → Gunakan sebagai tampilan terpisah).</li><li>Klik <b>Buka layar tayang</b>, seret jendela baru ke layar TV.</li><li>Tekan <kbd>F</kbd> atau klik dua kali untuk layar penuh. Jendela admin ini tetap dipakai mengisi skor — layar TV ikut berubah seketika.</li></ol><small class="muted">Layar tayang hanya menampilkan data yang sudah publik. Pakai tautan di atas bila TV memakai komputer / browser sendiri.</small></div>';
}
function tyModal() {
  modal('Tayangkan ke layar', tyForm(), { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Tutup</button><button class="btn-sk btn-gold" data-act="tyBuka">' + ic('box-arrow-up-right') + ' Buka layar tayang</button>' });
}
ACT.tyOpen = () => { const f = S.ui.fop || {}, c = S.ui.tyc = tyTersimpan(); c.ev = f.ev || c.ev || (activeEvent() || {}).ID || ''; if (f.kat && S.a.Kategori.some(k => k.ID === f.kat)) c.kat = f.kat; if (c.mode === 'nomor' && !c.kat) c.mode = 'auto'; tyModal(); };
ACT.tyNomor = () => { const f = S.ui.fop || {}; if (!f.kat) { toast('Pilih nomor pertandingan dulu.', 'bad'); return; } const c = S.ui.tyc = Object.assign(tyTersimpan(), { ev: f.ev, mode: 'nomor', kat: f.kat }); tyBukaJendela(c); };
INP.tyF = el => {
  const c = S.ui.tyc, k = el.dataset.k; c[k] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.type === 'radio' ? el.value : k === 'rot' ? +el.value : el.value;
  if (k === 'ev') { c.kat = ''; c.arena = ''; }
  if (k === 'mode' && c.mode === 'nomor' && !c.kat) { const f = S.ui.fop || {}; c.kat = f.ev === c.ev && f.kat ? f.kat : ''; }
  if (k === 'ev' || k === 'mode') { const b = $('#modalRoot .modal-b'); if (b) b.innerHTML = tyForm(); } else { const u = $('#tyUrl'); if (u) u.value = tayangUrl(c); }
};
function tyBukaJendela(c) {
  lsSet(TY_CFG, JSON.stringify(c)); const u = tayangUrl(c);
  let w = null; try { w = window.open(u, 'poi_tayang', 'popup=yes,width=1280,height=720'); } catch (e) {}
  if (!w) { toast('Jendela baru diblokir browser. Izinkan pop-up untuk situs ini, atau salin tautan lalu buka di layar TV.', 'bad'); return false; }
  try { w.focus(); } catch (e) {}
  return true;
}
ACT.tyBuka = () => {
  const c = S.ui.tyc; if (!c.ev) { toast('Pilih event dulu.', 'bad'); return; }
  if (c.mode === 'nomor' && !c.kat) { toast('Pilih nomor pertandingan.', 'bad'); return; }
  if (c.mode === 'arena' && !c.arena) { toast('Pilih arena.', 'bad'); return; }
  if (tyBukaJendela(c)) toast('Layar tayang dibuka. Seret ke layar TV lalu tekan F untuk layar penuh.', 'ok');
};
ACT.tySalin = el => {
  const u = $('#tyUrl'); if (!u) return; const c = S.ui.tyc; lsSet(TY_CFG, JSON.stringify(c));
  const ok = () => toast('Tautan layar disalin.', 'ok'), cad = () => { u.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('Salin manual: tekan Ctrl+C.', ''); } };
  try { navigator.clipboard.writeText(u.value).then(ok, cad); } catch (e) { cad(); }
};
/* ══ v5.3.6 — IMPOR HASIL RESMI (mis. SIMPERKEMI "Detail Peraih Medali") ══
 * Alur: pilih event → unggah berkas hasil (CSV/JSON) → Pindai (hanya menghitung rencana, belum menulis apa pun)
 *       → periksa pencocokan nomor & atlet → Terapkan. Aman diulang: podium & skor nomor yang sama diganti, bukan digandakan.
 * Kolom berkas: No; Jenis; Nomor; Kontingen; Nama; Babak1; Final; NilaiAkhir; Keterangan; Peringkat (pemisah ; , atau Tab).
 * Medali hanya dari teks Keterangan "MEDALI EMAS/PERAK/PERUNGGU" — "PERINGKAT 3" tanpa medali tidak masuk klasemen medali.
 * v5.4.1 (mode lengkap, default): SEMUA nama berperingkat masuk Hasil — juara 3 tanpa medali (bertanda) dan peringkat 4 dst. ikut dicatat; atlet yang belum ada dibuat
 *   otomatis (data boleh belum lengkap); nama kembar memakai usulan. Setiap nama (termasuk anggota tim/pasangan) lalu bisa diberi e-sertifikat sesuai peringkatnya.
 */
const IH_KOLOM = { no: ['no', 'nourut', 'nomorurut'], jenis: ['jenis', 'cabang'], nomor: ['nomor', 'namanomor', 'nomorpertandingan', 'kelas'], kontingen: ['kontingen', 'sekolah', 'asal', 'klub', 'sekolahklub'], nama: ['nama', 'namaatlet', 'atlet', 'namapeserta'], babak1: ['babak1', 'babak'], final: ['final'], akhir: ['nilaiakhir', 'akhir', 'nilai', 'total'], keterangan: ['keterangan', 'ket', 'medali'], peringkat: ['peringkat', 'rank', 'juara'] };
const IH_MAKS = 2000;
const IH_ST = { ok: ['ok', 'Cocok'], mirip: ['warn', 'Mirip — periksa'], ganda: ['bad', 'Nama kembar — pilih'], kosong: ['bad', 'Tidak ditemukan'], baru: ['up', 'Atlet baru'], manual: ['gold', 'Dipilih'], lewati: ['gray', 'Dilewati'] };
const IH_MD = { 1: ['gold', 'Emas'], 2: ['gray', 'Perak'], 3: ['warn', 'Perunggu'] };
const ihNormKey = k => String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
S.ih = null;

/** Urai teks CSV (pemisah ; , atau Tab; kutip ganda; BOM) menjadi larik baris. */
function ihCsv(t) {
  t = String(t || '').replace(/^﻿/, '');
  const first = t.split(/\r?\n/, 1)[0] || '', n = c => first.split(c).length - 1;
  const sep = n(';') >= n(',') && n(';') >= n('\t') ? ';' : n('\t') > n(',') ? '\t' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x !== '')) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some(x => x !== '')) rows.push(row);
  return rows;
}
/** Ubah satu objek bebas (kunci apa pun yang mirip) menjadi baris baku. */
function ihPetakan(o) {
  const idx = {}; Object.keys(o).forEach(k => { const nk = ihNormKey(k); Object.keys(IH_KOLOM).forEach(f => { if (idx[f] === undefined && IH_KOLOM[f].indexOf(nk) >= 0) idx[f] = k; }); });
  const g = f => idx[f] === undefined || o[idx[f]] == null ? '' : String(o[idx[f]]).trim();
  return { no: Number(g('no')), jenis: g('jenis'), nomor: g('nomor'), kontingen: g('kontingen'), nama: g('nama'), babak1: g('babak1'), final: g('final'), akhir: g('akhir'), keterangan: g('keterangan'), peringkat: Number(g('peringkat')) || 0 };
}
/** Teks berkas (CSV atau JSON) → {rows, nomor}. Melempar Error berpesan jelas bila format tidak dikenali. */
function ihBaca(text) {
  const s = String(text || '').replace(/^﻿/, '').trim(); if (!s) throw new Error('Berkas kosong.');
  let arr;
  if (/^[\[{]/.test(s)) { let j; try { j = JSON.parse(s); } catch (e) { throw new Error('JSON tidak valid: ' + e.message); } arr = Array.isArray(j) ? j : (j.hasil || j.rows || j.data || []); }
  else {
    const r = ihCsv(s); if (r.length < 2) throw new Error('Tidak ada baris data di bawah judul kolom.');
    const h = r[0]; arr = r.slice(1).map(c => { const o = {}; h.forEach((k, i) => { o[k] = c[i]; }); return o; });
  }
  if (!Array.isArray(arr) || !arr.length) throw new Error('Tidak ada baris hasil di berkas.');
  const rows = arr.map(ihPetakan).filter(r => r.no > 0 && r.nama && r.nomor);
  if (!rows.length) throw new Error('Kolom wajib tidak ditemukan. Berkas harus memuat kolom No, Nomor, dan Nama.');
  if (rows.length > IH_MAKS) throw new Error('Terlalu banyak baris (' + rows.length + '). Maksimal ' + IH_MAKS + ' per impor — pecah berkas per jenjang.');
  return { rows, nomor: new Set(rows.map(r => r.no)).size };
}

/* ── Rute & menu ── */
ROUTES['a-imporhasil'] = {
  admin: true, roles: ['super', 'pengisi'], title: 'Impor Hasil Resmi',
  render(el) {
    if (!S.ih) S.ih = { ev: (activeEvent() || {}).ID || '', rows: [], nomor: 0, fn: '', plan: null, pilih: { nomor: {}, atlet: {} }, auto: {}, buatBaru: false, lengkap: true, fl: 'masalah', open: {}, hasil: null, err: '' };
    el.innerHTML = '<div class="adm-h"><div><h1>Impor hasil resmi</h1><div class="muted">Masukkan hasil &amp; medali resmi dari panitia (mis. SIMPERKEMI) sekaligus ke event: podium, peringkat, nilai, dan klasemen medali dihitung ulang otomatis.</div></div></div><div id="ihMain"></div>';
    ihMain();
  }
};
if (!ADM_MENU.some(m => m[0] === 'a-imporhasil')) { const i = ADM_MENU.findIndex(m => m[0] === 'a-jadwal'); ADM_MENU.splice(i < 0 ? ADM_MENU.length : i + 1, 0, ['a-imporhasil', 'Impor Hasil Resmi', 'cloud-arrow-up', ['super', 'pengisi']]); }

/* ── Tampilan ── */
function ihMain() {
  const m = $('#ihMain'), s = S.ih; if (!m || !s || S.view !== 'a-imporhasil') return;
  m.innerHTML = '<div id="ihL1">' + ihLangkah1() + '</div><div id="ihPlan">' + (s.plan ? ihPlan() : '') + '</div><div id="ihRes">' + (s.hasil ? ihHasil() : '') + '</div>';
}
function ihLangkah1() {
  const s = S.ih, ada = s.rows.length;
  return '<section class="card-sk" style="margin-bottom:16px"><h2 style="font-size:18px;margin:0 0 10px">1. Pilih event &amp; berkas hasil</h2>' +
    '<div class="grid g2"><div class="fld"><label for="ihEv">Event tujuan</label><select id="ihEv" class="in" data-ch="ihEv">' + selOpts(evOpts(), s.ev, 'Pilih event') + '</select></div>' +
    '<div class="fld"><label for="ihFile">Berkas hasil (CSV atau JSON)</label><input id="ihFile" class="in" type="file" accept=".csv,.json,.txt,text/csv,application/json,text/plain" data-ch="ihFile"></div></div>' +
    (s.err ? '<div class="box-soft" style="border-left:4px solid var(--danger);margin:8px 0">' + ic('exclamation-triangle') + ' ' + esc(s.err) + '</div>' : '') +
    (ada ? '<div style="margin:8px 0">' + '<span class="pill pill-ok">' + ic('file-earmark-check') + ' ' + esc(s.fn || 'Teks tempelan') + '</span> <span class="pill pill-gray">' + ada + ' baris • ' + s.nomor + ' nomor</span></div>' : '') +
    '<details style="margin:8px 0"><summary class="muted" style="cursor:pointer">Atau tempel teks hasil di sini</summary><textarea id="ihTxt" class="in" rows="5" style="width:100%;margin-top:8px;font-family:monospace;font-size:12px" placeholder="No;Jenis;Nomor;Kontingen;Nama;Babak1;Final;NilaiAkhir;Keterangan;Peringkat"></textarea><button class="btn-sk btn-ghost btn-sm" style="margin-top:6px" data-act="ihTempel">' + ic('clipboard-check') + ' Baca teks</button></details>' +
    '<label class="chk" style="margin:10px 0"><input type="checkbox" data-ch="ihLengkap"' + (s.lengkap ? ' checked' : '') + '><span><b>Masukkan semua nama ke hasil resmi (disarankan)</b><br><small class="muted">Setiap nama di berkas jadi hasil resmi: juara 1–3, juara 3 tanpa medali, dan peringkat 4 dst. — termasuk tiap anggota tim/pasangan. Nama yang belum ada di data atlet dibuat otomatis (data boleh belum lengkap) dan nama kembar memakai usulan. Klasemen medali tetap hanya dari medali resmi.</small></span></label>' +
    '<label class="chk" style="margin:0 0 10px"><input type="checkbox" data-ch="ihBaru"' + (s.buatBaru || s.lengkap ? ' checked' : '') + (s.lengkap ? ' disabled' : '') + '><span><b>Buat atlet baru bila tidak ditemukan di event ini</b><br><small class="muted">Atlet baru otomatis terdaftar (disetujui) pada nomornya. Otomatis aktif bila semua nama dimasukkan; matikan pilihan di atas bila ingin mencocokkan satu per satu.</small></span></label>' +
    '<div class="adm-actions"><button class="btn-sk btn-navy" data-act="ihPindai"' + (ada && s.ev ? '' : ' disabled') + '>' + ic('search') + ' Pindai (belum menulis apa pun)</button><button class="btn-sk btn-ghost" data-act="ihContoh">' + ic('download') + ' Unduh contoh format</button></div>' +
    '<div class="box-soft" style="margin-top:12px"><b>Catatan penting</b><ul style="margin:6px 0 0;padding-left:20px"><li>Medali hanya diambil dari kolom Keterangan berbunyi <i>MEDALI EMAS / PERAK / PERUNGGU</i>. Baris “PERINGKAT n” tetap disimpan sebagai hasil (juara 3 tanpa medali ditandai) tetapi tidak dihitung sebagai medali.</li><li>Podium nomor yang sudah punya hasil <b>diganti</b> oleh hasil impor. Mengimpor berkas yang sama dua kali aman (tidak ada data ganda).</li><li>Nama atlet dicocokkan dengan atlet terdaftar di event; yang mirip ditandai agar Anda periksa.</li></ul></div></section>';
}
function ihAnggotaList(n) { const o = []; n.entri.forEach(e => e.anggota.forEach(a => o.push(a))); return o; }
function ihPerlu(n) { return ihAnggotaList(n).filter(a => a.status === 'mirip' || a.status === 'ganda' || a.status === 'kosong').length; }
function ihHitung() {
  const r = { nomor: 0, entri: 0, ok: 0, mirip: 0, ganda: 0, kosong: 0, baru: 0, manual: 0, lewati: 0, nomorBaru: 0, nomorCocok: 0, medali: 0, tm: 0, lain: 0, hasil: 0, dilewati: 0, belum: 0 };
  S.ih.plan.nomor.forEach(n => {
    r.nomor++; if (n.cara === 'baru') r.nomorBaru++; else r.nomorCocok++;
    n.entri.forEach(e => {
      r.entri++; let siap = false;
      e.anggota.forEach(a => { r[a.status] = (r[a.status] || 0) + 1; if (a.status !== 'lewati' && (a.id || a.status === 'baru')) siap = true; else if (a.status !== 'lewati') r.belum++; });
      if (siap) { r.hasil++; if (e.medali) r.medali++; else if (S.ih.lengkap && e.rank >= 1) { if (e.rank <= 3) r.tm++; else r.lain++; } } else r.dilewati++;
    });
  });
  return r;
}
function ihKpi() {
  const r = ihHitung(), k = (l, v, sub) => '<div class="kpi"><small>' + l + '</small><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  return '<div class="kpis" style="margin:0 0 14px">' + k('Nomor', r.nomor, r.nomorCocok + ' cocok • ' + r.nomorBaru + ' baru') + k('Entri hasil', r.entri, r.medali + ' bermedali' + (S.ih.lengkap ? ' • ' + r.tm + ' tanpa medali • ' + r.lain + ' peringkat 4+' : '')) + k('Atlet cocok', r.ok + r.manual) + k('Perlu dicek', r.mirip + r.ganda + r.kosong) + k('Atlet baru', r.baru) + k('Dilewati', r.lewati) + '</div>';
}
function ihPlan() {
  const s = S.ih, p = s.plan, perlu = p.nomor.filter(n => ihPerlu(n) > 0), tampil = s.fl === 'semua' ? p.nomor : perlu;
  return '<section class="card-sk" style="margin-bottom:16px"><h2 style="font-size:18px;margin:0 0 10px">2. Periksa pencocokan — <span class="muted">' + esc(p.event.Nama) + '</span></h2><div id="ihKpi">' + ihKpi() + '</div>' +
    '<div class="seg" style="margin-bottom:12px"><button class="' + (s.fl === 'masalah' ? 'on' : '') + '" data-act="ihFl" data-v="masalah">Perlu dicek (' + perlu.length + ')</button><button class="' + (s.fl === 'semua' ? 'on' : '') + '" data-act="ihFl" data-v="semua">Semua nomor (' + p.nomor.length + ')</button></div>' +
    '<div id="ihList">' + (tampil.length ? tampil.map(ihNomor).join('') : empty('check2-circle', 'Semua nama sudah cocok. Tidak ada yang perlu diperiksa — lanjut ke Terapkan.')) + '</div>' +
    '<div class="ih-bar" id="ihBar">' + ihBar() + '</div></section>';
}
function ihBar() {
  const r = ihHitung(), lewat = r.belum;
  return '<div class="ih-bar-t"><b>Siap diterapkan:</b> ' + r.nomor + ' nomor • ' + r.hasil + ' entri hasil • ' + r.medali + ' bermedali' + (S.ih.lengkap ? ' • ' + (r.tm + r.lain) + ' tanpa medali / peringkat 4+' : '') + (r.nomorBaru ? ' • ' + r.nomorBaru + ' nomor baru' : '') + (r.baru ? ' • ' + r.baru + ' atlet baru' : '') + (lewat ? ' <span class="pill pill-bad">' + lewat + ' nama belum dipasangkan — akan dilewati</span>' : '') + '</div><button class="btn-sk btn-red" data-act="ihTerap">' + ic('check-lg') + ' Terapkan ke event</button>';
}
function ihNomor(n) {
  const s = S.ih, open = !!s.open[n.no], pr = ihPerlu(n);
  const cara = n.cara === 'baru' ? '<span class="pill pill-warn">Nomor baru</span>' : n.cara === 'pilih' ? '<span class="pill pill-gold">Nomor dipilih</span> ' + esc(n.kategoriNama) : '<span class="pill pill-ok">Cocok</span> ' + esc(n.kategoriNama);
  return '<article class="ih-n" id="ihN-' + esc(n.no) + '"><button class="ih-h" data-act="ihTog" data-no="' + esc(n.no) + '" aria-expanded="' + open + '">' + ic(open ? 'chevron-down' : 'chevron-right') + '<span class="ih-no">No. ' + esc(n.no) + '</span><span class="ih-nm"><b>' + esc(n.nama) + '</b><small>' + cara + '</small></span><span class="ih-c">' + n.entri.length + ' entri' + (pr ? ' <span class="pill pill-warn">' + pr + ' cek</span>' : '') + '</span></button>' + (open ? '<div class="ih-b">' + ihNomorBody(n) + '</div>' : '') + '</article>';
}
function ihNomorBody(n) {
  const s = S.ih, ov = s.pilih.nomor[n.no] || '';
  const opsi = [['', 'Otomatis (' + (n.cara === 'baru' ? 'buat nomor baru' : n.kategoriNama || 'cocokkan') + ')']].concat(n.opsi.map(o => [o.id, o.nama]), [['+', 'Buat sebagai nomor baru']]);
  return '<div class="fld" style="max-width:520px"><label for="ihNo' + esc(n.no) + '">Masukkan ke nomor</label><select id="ihNo' + esc(n.no) + '" class="in" data-ch="ihN" data-no="' + esc(n.no) + '">' + selOpts(opsi, ov, '') + '</select></div>' +
    '<div class="tbl-scroll"><table class="t rt"><thead><tr><th>#</th><th>Kontingen</th><th>Atlet (dari berkas) &amp; pencocokan</th><th class="r">Nilai</th></tr></thead><tbody>' + n.entri.map(e => ihEntri(n, e)).join('') + '</tbody></table></div>';
}
function ihEntri(n, e) {
  const md = e.medali ? '<span class="pill pill-' + IH_MD[e.medali][0] + '">' + IH_MD[e.medali][1] + '</span>' : S.ih.lengkap && e.rank >= 1 ? '<span class="pill pill-gray">' + (e.rank <= 3 ? 'Juara ' + e.rank + ' • tanpa medali' : 'Peringkat ' + e.rank) + '</span>' : '<span class="muted" style="font-size:12px">' + esc(e.ket || '') + '</span>';
  const nilai = '<b class="tab-num">' + esc(e.akhir || '—') + '</b>' + (e.babak1 || (e.final && e.final !== e.akhir) ? '<div class="muted tab-num" style="font-size:12px">' + esc([e.babak1, e.final].filter(Boolean).join(' / ')) + '</div>' : '');
  return '<tr><td data-l="#"><b>' + (e.rank || '—') + '</b><div>' + md + '</div></td><td data-l="Kontingen">' + esc(e.kontingen) + '</td><td data-l="Atlet">' + e.anggota.map(a => ihAnggota(n, a)).join('') + '</td><td data-l="Nilai" class="r">' + nilai + '</td></tr>';
}
function ihAnggota(n, a) {
  const st = a.status === 'ganda' && a.id ? ['warn', 'Nama kembar — usulan dipakai'] : (IH_ST[a.status] || ['gray', a.status]), ov = S.ih.pilih.atlet[a.key] || '';
  const cur = a.id ? (a.kandidat.find(k => k.id === a.id) || { nama: a.id, sekolah: '' }) : null;
  const opts = [['', 'Otomatis']].concat(a.kandidat.map(k => [k.id, k.nama + ' — ' + (k.sekolah || '?') + ' (' + k.s + '%)']), [['-', 'Lewati (jangan masukkan)'], ['+', 'Buat atlet baru']]);
  return '<div class="ih-a"><div><span class="pill pill-' + st[0] + '">' + st[1] + '</span> <b>' + esc(a.polos) + '</b>' + (a.sabuk ? ' <small class="muted">(' + esc(a.sabuk) + ')</small>' : '') + (cur ? '<div class="muted" style="font-size:12px">→ ' + esc(cur.nama) + (cur.sekolah ? ' • ' + esc(cur.sekolah) : '') + '</div>' : '') + '</div>' +
    (a.status === 'ok' && !ov ? '' : '<select class="in ih-sel" data-ch="ihA" data-no="' + esc(n.no) + '" data-key="' + esc(a.key) + '" aria-label="Pasangkan ' + esc(a.polos) + '">' + selOpts(opts, ov, '') + '</select>') + '</div>';
}
function ihHasil() {
  const h = S.ih.hasil, k = (l, v) => '<div class="kpi"><small>' + l + '</small><b>' + v + '</b></div>';
  return '<section class="card-sk" style="margin-bottom:16px;border-left:4px solid var(--ok-fg)"><h2 style="font-size:18px;margin:0 0 10px">' + ic('patch-check') + ' Hasil resmi sudah masuk ke sistem</h2><div class="kpis" style="margin:0 0 12px">' + k('Nomor', h.nomor) + k('Emas', h.medali[1]) + k('Perak', h.medali[2]) + k('Perunggu', h.medali[3]) + k('Hasil lengkap', h.hasilLengkap) + (h.lengkap ? k('Tanpa medali', h.tanpaMedali) + k('Peringkat 4+', h.peringkatLain) : '') + k('Atlet baru', h.atletBaru) + k('Nomor baru', h.nomorBaru) + '</div>' +
    (h.peringatan && h.peringatan.length ? '<div class="box-soft"><b>Perlu perhatian (' + h.peringatan.length + (h.dilewati ? ' dari ' + h.dilewati + ' entri dilewati' : '') + ')</b><ul style="margin:6px 0 0;padding-left:20px">' + h.peringatan.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></div>' : '') +
    '<p class="muted" style="margin:10px 0">Klasemen medali dan podium sudah dihitung ulang. Halaman publik ikut berubah dalam beberapa detik.</p><div class="adm-actions"><button class="btn-sk btn-red" data-act="ihSert">' + ic('qr-code') + ' Terbitkan e-sertifikat semua nama</button><button class="btn-sk btn-navy" data-act="ihLihat">' + ic('trophy') + ' Lihat klasemen medali</button><button class="btn-sk btn-ghost" data-act="ihUlang">' + ic('arrow-repeat') + ' Pindai ulang</button></div></section>';
}

/* ── Aksi ── */
function ihBody() { const s = S.ih; return { eventId: s.ev, rows: s.rows, pilih: s.pilih, opsi: { buatBaru: s.buatBaru || s.lengkap, lengkap: s.lengkap } }; }
function ihTerima(r) {
  const s = S.ih; s.plan = r; s.auto = {};
  r.nomor.forEach(n => n.entri.forEach(e => e.anggota.forEach(a => { if (!s.pilih.atlet[a.key]) s.auto[a.key] = { status: a.status, id: a.id }; })));
}
async function ihPindai(btn) {
  const s = S.ih; if (!s.ev) { toast('Pilih event tujuan dulu.', 'bad'); return false; } if (!s.rows.length) { toast('Pilih berkas hasil dulu.', 'bad'); return false; }
  const done = btn ? busy(btn, 'Memindai…') : null; let ok = false;
  try { const r = await api('hasil.imporPindai', ihBody()); if (!r.success) throw new Error(r.message || 'Pindai gagal.'); ihTerima(r.data); s.hasil = null; ok = true; }
  catch (e) { toast(e.message, 'bad'); }
  finally { if (done) done(); }
  if (ok) { const l = $('#ihPlan'); if (l) l.innerHTML = ihPlan(); const r2 = $('#ihRes'); if (r2) r2.innerHTML = ''; const f = $('#ihPlan'); if (f && btn) f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  return ok;
}
function ihMuatTeks(teks, nama) {
  const s = S.ih;
  try { const b = ihBaca(teks); s.rows = b.rows; s.nomor = b.nomor; s.fn = nama || ''; s.err = ''; s.plan = null; s.hasil = null; s.pilih = { nomor: {}, atlet: {} }; s.open = {}; }
  catch (e) { s.rows = []; s.nomor = 0; s.fn = ''; s.err = e.message; s.plan = null; }
  const l = $('#ihL1'); if (l) l.innerHTML = ihLangkah1(); const p = $('#ihPlan'); if (p) p.innerHTML = ''; const r = $('#ihRes'); if (r) r.innerHTML = '';
}
INP.ihEv = el => { const s = S.ih; s.ev = el.value; s.plan = null; s.hasil = null; s.pilih = { nomor: {}, atlet: {} }; s.open = {}; ihMain(); };
INP.ihFile = el => {
  const f = el.files && el.files[0]; if (!f) return;
  if (f.size > 4 * 1024 * 1024) { S.ih.err = 'Berkas terlalu besar (maks. 4 MB).'; ihMain(); return; }
  const fr = new FileReader(); fr.onload = () => ihMuatTeks(String(fr.result || ''), f.name); fr.onerror = () => { S.ih.err = 'Gagal membaca berkas.'; ihMain(); }; fr.readAsText(f, 'utf-8');
};
ACT.ihTempel = () => { const t = $('#ihTxt'); if (!t || !t.value.trim()) { toast('Tempel teks hasil dulu.', 'bad'); return; } ihMuatTeks(t.value, ''); };
INP.ihBaru = el => { const s = S.ih; s.buatBaru = el.checked; if (s.plan) ihPindai(); };
INP.ihLengkap = el => { const s = S.ih; s.lengkap = el.checked; const b = $('[data-ch=ihBaru]'); if (b) { b.disabled = s.lengkap; b.checked = s.lengkap || s.buatBaru; } if (s.plan) ihPindai(); };
ACT.ihPindai = el => ihPindai(el);
ACT.ihUlang = el => ihPindai(el);
ACT.ihFl = el => { S.ih.fl = el.dataset.v; const p = $('#ihPlan'); if (p) p.innerHTML = ihPlan(); };
ACT.ihTog = el => {
  const s = S.ih, no = el.dataset.no, n = s.plan.nomor.find(x => String(x.no) === String(no)); if (!n) return;
  s.open[no] = !s.open[no]; const a = $('#ihN-' + no); if (a) { a.outerHTML = ihNomor(n); const b = $('#ihN-' + no + ' .ih-h'); if (b) b.focus(); }
};
function ihRefresh(no, fokusKey) {
  const s = S.ih, n = s.plan.nomor.find(x => String(x.no) === String(no)), a = $('#ihN-' + no);
  if (n && a) { a.outerHTML = ihNomor(n); if (fokusKey) { const f = $('#ihN-' + no + ' [data-key="' + fokusKey + '"]'); if (f) f.focus(); } }
  const k = $('#ihKpi'); if (k) k.innerHTML = ihKpi(); const b = $('#ihBar'); if (b) b.innerHTML = ihBar();
}
INP.ihA = el => {
  const s = S.ih, no = el.dataset.no, key = el.dataset.key, v = el.value, n = s.plan.nomor.find(x => String(x.no) === String(no)); if (!n) return;
  let a = null; n.entri.forEach(e => e.anggota.forEach(x => { if (x.key === key) a = x; })); if (!a) return;
  if (v) s.pilih.atlet[key] = v; else delete s.pilih.atlet[key];
  if (v === '-') { a.status = 'lewati'; a.id = ''; } else if (v === '+') { a.status = 'baru'; a.id = ''; } else if (v) { a.status = 'manual'; a.id = v; }
  else if (s.auto[key]) { a.status = s.auto[key].status; a.id = s.auto[key].id; }
  else { ihPindai(); return; }
  ihRefresh(no, key);
};
INP.ihN = async el => {
  const s = S.ih, no = el.dataset.no; if (el.value) s.pilih.nomor[no] = el.value; else delete s.pilih.nomor[no];
  if (await ihPindai()) ihRefresh(no);
};
ACT.ihTerap = el => {
  const s = S.ih, r = ihHitung(), lewat = r.belum, ev = (evOpts().find(o => o[0] === s.ev) || [0, s.ev])[1];
  confirmBox('Terapkan hasil resmi ke “' + ev + '”? ' + r.nomor + ' nomor • ' + r.hasil + ' entri hasil • ' + r.medali + ' bermedali' + (s.lengkap ? ' • ' + r.tm + ' juara 3 tanpa medali • ' + r.lain + ' peringkat 4+' : '') + '. Podium & skor pada nomor-nomor ini akan DIGANTI oleh hasil impor' + (r.nomorBaru ? '; ' + r.nomorBaru + ' nomor baru dibuat' : '') + (r.baru ? '; ' + r.baru + ' atlet baru dibuat' : '') + (lewat ? '; ' + lewat + ' nama belum dipasangkan dilewati' : '') + '. Aman diulang.', async () => {
    const d = busy(el, 'Menerapkan…');
    try {
      const x = await api('hasil.imporTerap', ihBody()); if (!x.success) throw new Error(x.message || 'Gagal menerapkan.');
      s.hasil = x.data; s.plan = null; s.auto = {}; s.open = {}; s.pilih = { nomor: {}, atlet: {} };
      try { await reloadAdmin(true); } catch (e) {}
      toast('Hasil resmi diimpor: ' + x.data.nomor + ' nomor, ' + x.data.entriMedali + ' medali' + (x.data.lengkap ? ', ' + (x.data.tanpaMedali + x.data.peringkatLain) + ' hasil lain (tanpa medali / peringkat 4+)' : '') + '.', 'ok');
      ihMain(); const rr = $('#ihRes'); if (rr) rr.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) { toast(e.message, 'bad'); } finally { d(); }
  }, 'Ya, terapkan', false);
};
ACT.ihLihat = () => navigateTo('klasemen', {});
ACT.ihSert = () => { S.cert = S.cert || { files: [], jenis: 'prestasi' }; S.cert.ev = (S.ih && S.ih.ev) || S.cert.ev; S.dirty['a-sert'] = true; navigateTo('a-sert', {}); };
ACT.ihContoh = () => {
  const csv = '﻿No;Jenis;Nomor;Kontingen;Nama;Babak1;Final;NilaiAkhir;Keterangan;Peringkat\r\n1;Embu;Embu Tandoku Putra Kyu 8 - Kyu 6 (Kelas 1 - 2 SD);SDN Contoh 01;Budi Santoso (6 KYU);;262;262;MEDALI EMAS (JUARA 1);1\r\n1;Embu;Embu Tandoku Putra Kyu 8 - Kyu 6 (Kelas 1 - 2 SD);SDN Contoh 02;Andi Pratama (7 KYU);;258;258;MEDALI PERAK (JUARA 2);2\r\n2;Embu;Embu Berpasangan Kyu 6 - Kyu 5 (Kelas 3 - 4 SD);SDN Contoh 01;Sari Dewi / Rina Putri;;240;240;MEDALI EMAS (JUARA 1);1\r\n';
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'contoh-impor-hasil.csv');
};
/* ══ v5.3.7 — KELOLA SERTIFIKAT (v5.3.8: termasuk sertifikat petugas — panitia, wasit, juri, tim medis) ══
 * Di menu E-Sertifikat: cari/saring daftar sertifikat, ubah isi (nama & sekolah di sertifikat, jenis, peringkat, nomor lomba,
 * tanggal, nomor sertifikat, atau ganti berkas), hapus satu, hapus beberapa yang dicentang, dan hapus semua (Super Admin).
 * Sertifikat digital selalu dibaca dari data atlet; kolom NamaCetak/InstansiCetak hanya dipakai bila ejaan di sertifikat
 * perlu berbeda (kosong = ikut data atlet). Server menjaga: nomor unik, QR dihitung ulang, nomor otomatis tidak dipakai ulang.
 */
S.sk = { ev: '', jenis: '', tipe: '', q: '', lim: 100, sel: {} };
const SK_MAKS = 500;
const sertNamaTampil = s => s.NamaCetak || (IX.pes[s.PesertaID] || {}).Nama || s.PesertaID;
const SK_JENIS = [['atlet', 'Semua atlet (prestasi & partisipasi)'], ['prestasi', '— Prestasi (juara)'], ['partisipasi', '— Partisipasi'], ['petugas', 'Semua petugas'], ['panitia', '— Panitia'], ['wasit', '— Wasit'], ['juri', '— Juri'], ['medis', '— Tim Medis']];
const skJenisCocok = (s, j) => !j || (j === 'petugas' ? petugasJenis(s.Jenis) : j === 'atlet' ? !petugasJenis(s.Jenis) : s.Jenis === j);
const skCocok = (s, f) => (!f.ev || f.ev === '*' || s.EventID === f.ev) && skJenisCocok(s, f.jenis) && (!f.tipe || (f.tipe === 'digital' ? !s.FileID : !!s.FileID));
function skRows() {
  const K = S.sk, q = K.q.trim().toLowerCase();
  return (S.a.Sertifikat || []).filter(s => skCocok(s, K) && (!q || sertNamaTampil(s).toLowerCase().includes(q) || ((IX.pes[s.PesertaID] || {}).Nama || '').toLowerCase().includes(q) || String(s.NoSertifikat).toLowerCase().includes(q) || String(s.Peran || '').toLowerCase().includes(q)))
    .sort((a, b) => String(b.Terbit).localeCompare(String(a.Terbit)) || String(b.NoSertifikat).localeCompare(String(a.NoSertifikat)));
}
function sertKelolaRender() {
  const box = $('#sertKelola'); if (!box) return; const K = S.sk;
  box.innerHTML = '<div class="sk-head"><h3>' + ic('award') + ' Sertifikat terbit <span id="skN" class="muted"></span></h3><div class="muted" style="font-size:13px">Ubah isi dengan tombol pensil, hapus satu per satu, centang beberapa lalu <b>Hapus terpilih</b>, atau <b>Hapus semua</b> (khusus Super Admin). Untuk mengunduh banyak sekaligus, centang lalu pilih <b>Unduh ZIP terpilih</b> (satu PDF per sertifikat, diberi nama <i>Nama Penerima - Nomor Lomba</i>) atau <b>Unduh PDF terpilih</b> (satu PDF gabungan untuk dicetak).</div></div>' +
    '<div class="sk-filter"><div class="fld"><label for="skEv">Event</label><select id="skEv" class="in" data-ch="skF" data-k="ev">' + selOpts(evOpts(), K.ev, 'Semua event') + '</select></div>' +
    '<div class="fld"><label for="skJ">Jenis</label><select id="skJ" class="in" data-ch="skF" data-k="jenis">' + selOpts(SK_JENIS, K.jenis, 'Semua jenis') + '</select></div>' +
    '<div class="fld"><label for="skT">Bentuk</label><select id="skT" class="in" data-ch="skF" data-k="tipe">' + selOpts([['digital', 'Digital (ber-QR)'], ['berkas', 'Berkas unggahan']], K.tipe, 'Semua bentuk') + '</select></div>' +
    '<div class="fld"><label for="skQ">Cari nama atau nomor</label><input id="skQ" class="in" type="search" placeholder="mis. Budi, Wasit, atau SRT-JBD26-00012" value="' + esc(K.q) + '" data-in="skQ" autocomplete="off"></div></div>' +
    '<div id="skList"></div>';
  skList();
}
INP.skF = el => { S.sk[el.dataset.k] = el.value; S.sk.lim = 100; S.sk.sel = {}; skList(); };
INP.skQ = el => { S.sk.q = el.value; S.sk.lim = 100; S.sk.sel = {}; skList(); };
function skBaris(s) {
  const K = S.sk, p = IX.pes[s.PesertaID] || {}, ev = IX.ev[s.EventID] || {}, dig = !s.FileID, rev = Number(s.Revisi) || 0, stf = petugasJenis(s.Jenis), ubahNama = !stf && s.NamaCetak && s.NamaCetak !== p.Nama;
  return '<tr' + (K.sel[s.ID] ? ' class="sk-on"' : '') + '><td data-l="" class="sk-c"><input type="checkbox" data-ch="skPick" data-id="' + esc(s.ID) + '"' + (K.sel[s.ID] ? ' checked' : '') + ' aria-label="Pilih sertifikat ' + esc(sertNamaTampil(s)) + '"></td>' +
    '<td data-l="Penerima"><b>' + esc(sertNamaTampil(s)) + '</b>' + (ubahNama ? ' <span class="pill pill-revisi" title="Nama di sertifikat berbeda dari data atlet (' + esc(p.Nama || '') + ')">ejaan diubah</span>' : '') + '<div class="muted" style="font-size:12px">' + esc(stf ? [s.Peran, s.InstansiCetak].filter(Boolean).join(' · ') : (s.InstansiCetak || p.SekolahNama || '')) + '</div></td>' +
    '<td data-l="Event">' + esc(ev.Nama || '') + '</td>' +
    '<td data-l="Jenis">' + (stf ? '<span class="pill pill-ok">' + esc(PETUGAS[s.Jenis]) + '</span>' : s.Jenis === 'prestasi' ? '<span class="pill pill-gold">Prestasi' + (s.Peringkat ? ' · ' + esc(juaraLabel(s.Peringkat)) : '') + '</span>' : '<span class="pill pill-gray">Partisipasi</span>') + ' <span class="pill ' + (dig ? 'pill-navy' : 'pill-up') + '">' + (dig ? 'Digital' : 'Berkas') + '</span></td>' +
    '<td data-l="No." class="tab-num">' + esc(s.NoSertifikat) + (rev ? ' <span class="pill pill-revisi" title="Terakhir diubah ' + esc(String(s.Diubah || '').slice(0, 16)) + '">Rev. ' + rev + '</span>' : '') + '</td>' +
    '<td data-l="Terbit">' + esc(fdate(s.Terbit)) + '</td>' +
    '<td data-l="" class="r sk-act">' + (dig ? '<button class="btn-sk btn-ghost btn-sm" data-act="cePdf" data-id="' + esc(s.ID) + '" aria-label="Unduh PDF ' + esc(sertNamaTampil(s)) + '">' + ic('file-earmark-pdf') + ' PDF</button> ' : '') +
    '<button class="icon-btn" data-act="skEdit" data-id="' + esc(s.ID) + '" aria-label="Ubah sertifikat ' + esc(sertNamaTampil(s)) + '" title="Ubah isi">' + ic('pencil-square') + '</button>' +
    '<button class="icon-btn" style="color:var(--danger)" data-act="skHapus" data-id="' + esc(s.ID) + '" aria-label="Hapus sertifikat ' + esc(sertNamaTampil(s)) + '" title="Hapus">' + ic('trash3') + '</button></td></tr>';
}
function skList() {
  const K = S.sk, box = $('#skList'); if (!box) return;
  const all = S.a.Sertifikat || [], ada = {}; all.forEach(s => ada[s.ID] = 1); Object.keys(K.sel).forEach(i => { if (!ada[i]) delete K.sel[i]; });
  const rows = skRows(), tampil = rows.slice(0, K.lim), n = $('#skN'); if (n) n.textContent = '(' + (rows.length === all.length ? all.length : rows.length + ' dari ' + all.length) + ')';
  box.innerHTML = '<div id="skBulk" class="sk-bulk"></div>' + (rows.length
    ? '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th></th><th>Penerima</th><th>Event</th><th>Jenis</th><th>No.</th><th>Terbit</th><th></th></tr></thead><tbody>' + tampil.map(skBaris).join('') + '</tbody></table></div></div>' +
      (rows.length > tampil.length ? '<div style="text-align:center;margin-top:10px"><button class="btn-sk btn-ghost" data-act="skMore">Tampilkan ' + Math.min(100, rows.length - tampil.length) + ' lagi (sisa ' + (rows.length - tampil.length) + ')</button></div>' : '')
    : empty('award', all.length ? 'Tidak ada sertifikat yang cocok dengan penyaring.' : 'Belum ada sertifikat.'));
  skBulk();
}
function skBulk() {
  const K = S.sk, bar = $('#skBulk'); if (!bar) return; const rows = skRows(), n = Object.keys(K.sel).length, nDig = rows.filter(s => K.sel[s.ID] && !s.FileID).length, semua = rows.length > 0 && rows.every(s => K.sel[s.ID]);
  bar.innerHTML = '<label class="chk"><input type="checkbox" data-ch="skAll"' + (semua ? ' checked' : '') + (rows.length ? '' : ' disabled') + '><span>Pilih semua hasil (' + rows.length + ')</span></label>' +
    '<span class="sk-sel">' + (n ? n + ' dipilih' : 'Belum ada yang dicentang') + '</span>' +
    '<button class="btn-sk btn-ghost btn-sm" data-act="skPdfPilih"' + (nDig ? '' : ' disabled') + ' title="Satu berkas PDF berisi semua sertifikat digital yang dicentang, siap dicetak">' + ic('file-earmark-pdf') + ' Unduh PDF terpilih' + (nDig ? ' (' + nDig + ')' : '') + '</button>' +
    '<button class="btn-sk btn-ghost btn-sm" data-act="skZipPilih"' + (nDig ? '' : ' disabled') + ' title="Satu berkas ZIP berisi satu PDF per sertifikat digital yang dicentang. Nama berkas: Nama Penerima - Nomor Lomba.pdf">' + ic('file-earmark-zip') + ' Unduh ZIP terpilih' + (nDig ? ' (' + nDig + ')' : '') + '</button>' +
    '<button class="btn-sk btn-danger btn-sm" data-act="skHapusPilih"' + (n ? '' : ' disabled') + '>' + ic('trash3') + ' Hapus terpilih' + (n ? ' (' + n + ')' : '') + '</button>' +
    (S.me.role === 'super' ? '<button class="btn-sk btn-ghost btn-sm sk-bahaya" data-act="skHapusSemua">' + ic('exclamation-triangle') + ' Hapus semua…</button>' : '');
}
INP.skPick = el => { const K = S.sk; if (el.checked) K.sel[el.dataset.id] = 1; else delete K.sel[el.dataset.id]; const tr = el.closest('tr'); if (tr) tr.classList.toggle('sk-on', el.checked); skBulk(); };
INP.skAll = el => { const K = S.sk; K.sel = {}; if (el.checked) skRows().forEach(s => K.sel[s.ID] = 1); skList(); };
ACT.skMore = () => { S.sk.lim += 100; skList(); };

/* ── hapus satu ── */
ACT.skHapus = el => {
  const s = (S.a.Sertifikat || []).find(x => x.ID === el.dataset.id); if (!s) return;
  confirmBox('Hapus sertifikat ' + s.NoSertifikat + ' milik ' + sertNamaTampil(s) + '? ' + (s.FileID ? 'Berkas unggahannya ikut dibuang dari Google Drive.' : petugasJenis(s.Jenis) ? 'Nomor ini tidak dipakai lagi; QR pada salinan cetaknya tidak lagi sah. Tombol "Terbitkan dari ID Card" dapat membuat sertifikat baru (nomor baru).' : 'Atlet tidak lagi bisa mengunduhnya. Tombol "Terbitkan" dapat membuat sertifikat baru (nomor baru) bila data hasilnya masih ada.'), () => {
    const id = s.ID, prev = S.a.Sertifikat.slice(); S.a.Sertifikat = S.a.Sertifikat.filter(x => x.ID !== id); delete S.sk.sel[id]; afterLocal(); skList();
    persist('cert.delete', { id }, { rollback: () => { S.a.Sertifikat = prev; afterLocal(); skList(); }, ok: () => toast('Sertifikat dihapus.', 'ok') });
  }, 'Hapus');
};

/* ── hapus terpilih ── */
ACT.skHapusPilih = () => {
  const ids = Object.keys(S.sk.sel); if (!ids.length) return;
  if (ids.length > SK_MAKS) { toast('Maksimal ' + SK_MAKS + ' sertifikat sekali hapus. Persempit pilihan atau gunakan "Hapus semua".', 'bad'); return; }
  confirmBox('Hapus ' + ids.length + ' sertifikat yang dicentang? Tindakan ini tidak bisa dibatalkan.', () => {
    const prev = S.a.Sertifikat.slice(), gone = {}; ids.forEach(i => gone[i] = 1);
    S.a.Sertifikat = S.a.Sertifikat.filter(x => !gone[x.ID]); S.sk.sel = {}; afterLocal(); skList();
    persist('cert.deleteMany', { ids }, { rollback: () => { S.a.Sertifikat = prev; afterLocal(); skList(); }, ok: r => toast(r.message || 'Sertifikat dihapus.', 'ok') });
  }, 'Hapus ' + ids.length + ' sertifikat');
};

/* ── hapus semua (Super Admin) ── */
ACT.skHapusSemua = () => {
  const K = S.sk; S.skAll = { ev: K.ev || '', jenis: K.jenis || '', tipe: K.tipe || '' };
  modal('Hapus semua sertifikat', '<div class="note-warn" style="margin-bottom:12px">' + ic('exclamation-triangle') + ' <span>Menghapus <b>semua</b> sertifikat yang cocok dengan pilihan di bawah. Tindakan ini <b>tidak bisa dibatalkan</b>. Sertifikat digital bisa diterbitkan ulang lewat tombol <i>Terbitkan</i>.</span></div>' +
    '<div class="grid g3"><div class="fld"><label for="skAe">Event</label><select id="skAe" class="in" data-ch="skAllF" data-k="ev">' + selOpts([['*', 'Semua event']].concat(evOpts()), S.skAll.ev, '— pilih event —') + '</select></div>' +
    '<div class="fld"><label for="skAj">Jenis</label><select id="skAj" class="in" data-ch="skAllF" data-k="jenis">' + selOpts(SK_JENIS, S.skAll.jenis, 'Semua jenis') + '</select></div>' +
    '<div class="fld"><label for="skAt">Bentuk</label><select id="skAt" class="in" data-ch="skAllF" data-k="tipe">' + selOpts([['digital', 'Digital saja'], ['berkas', 'Berkas unggahan saja']], S.skAll.tipe, 'Semua bentuk') + '</select></div></div>' +
    '<div id="skAllN" class="sk-hitung"></div>' +
    '<label class="chk" style="margin:12px 0"><input type="checkbox" id="skReset"><span>Mulai penomoran otomatis dari 00001 lagi. <span class="muted">Pilih hanya bila belum ada sertifikat yang dicetak atau dibagikan; bila tidak, nomor terus berlanjut agar tidak bentrok dengan sertifikat lama.</span></span></label>' +
    '<div class="fld"><label for="skKonf">Ketik <b>HAPUS</b> untuk melanjutkan</label><input id="skKonf" class="in" autocomplete="off" data-in="skAllK" placeholder="HAPUS"></div>',
    { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-danger" id="skAllGo" data-act="skAllGo" disabled>' + ic('trash3') + ' Hapus semua</button>' });
  skAllHitung();
};
INP.skAllF = el => { S.skAll[el.dataset.k] = el.value; skAllHitung(); };
INP.skAllK = () => skAllHitung();
function skAllHitung() {
  const A = S.skAll, n = A.ev ? (S.a.Sertifikat || []).filter(s => skCocok(s, A)).length : 0, konf = (($('#skKonf') || {}).value || '').trim().toUpperCase() === 'HAPUS', box = $('#skAllN'), go = $('#skAllGo');
  if (box) box.innerHTML = !A.ev ? '<span class="muted">Pilih event terlebih dahulu.</span>' : n ? '<b>' + n + '</b> sertifikat akan dihapus.' : '<span class="muted">Tidak ada sertifikat yang cocok.</span>';
  if (go) go.disabled = !(n > 0 && konf);
}
ACT.skAllGo = el => {
  const A = S.skAll; if (!A || !A.ev) return; const done = busy(el, 'Menghapus…');
  persist('cert.deleteAll', { eventId: A.ev, jenis: A.jenis || 'semua', tipe: A.tipe || 'semua', konfirmasi: 'HAPUS', resetNomor: !!($('#skReset') || {}).checked }, {
    ok: r => { done(); closeModal(); toast(r.message || 'Sertifikat dihapus.', 'ok'); S.sk.sel = {}; reloadAdmin().then(() => mount('a-sert', true)); },
    rollback: done
  });
};

/* ── ubah isi ── */
ACT.skEdit = el => {
  const s = (S.a.Sertifikat || []).find(x => x.ID === el.dataset.id); if (!s) return;
  const p = IX.pes[s.PesertaID] || {}, ev = IX.ev[s.EventID] || {}, dig = !s.FileID, pr = s.Jenis === 'prestasi', stf = petugasJenis(s.Jenis);
  const kats = (S.a.Kategori || []).filter(k => k.EventID === s.EventID).sort((a, b) => (+a.Urut || 999) - (+b.Urut || 999)).map(k => [k.ID, nomorNama(k) + (k.Grup ? ' — ' + k.Grup : '')]);
  const f = (id, lab, inp, hint) => '<div class="fld"><label for="' + id + '">' + lab + '</label>' + inp + (hint ? '<div class="sk-hint">' + hint + '</div>' : '') + '</div>';
  const jenisOpt = stf ? Object.keys(PETUGAS).map(j => [j, PETUGAS[j]]) : [['prestasi', 'Prestasi (juara)'], ['partisipasi', 'Partisipasi']];
  const body = '<div class="sk-info"><b>' + esc(stf ? sertNamaTampil(s) : (p.Nama || s.PesertaID)) + '</b> · ' + esc(ev.Nama || '') + ' · <span class="tab-num">' + esc(s.NoSertifikat) + '</span>' + (Number(s.Revisi) ? ' · <span class="pill pill-revisi">Rev. ' + Number(s.Revisi) + '</span>' : '') + '</div>' +
    '<div class="grid g2">' +
    (stf ? f('skNama', 'Nama penerima', '<input id="skNama" class="in" maxlength="120" value="' + esc(s.NamaCetak || '') + '">', 'Tulis lengkap, termasuk gelar bila perlu.') +
      f('skInst', 'Instansi / asal', '<input id="skInst" class="in" maxlength="160" value="' + esc(s.InstansiCetak || '') + '" placeholder="mis. PB PERKEMI DKI">') +
      f('skPeran', 'Peran / jabatan', '<input id="skPeran" class="in" maxlength="80" value="' + esc(s.Peran || '') + '" placeholder="mis. Wasit Lapangan">', 'Tampil di baris di bawah predikat (mis. "sebagai WASIT").')
      : dig ? f('skNama', 'Nama di sertifikat', '<input id="skNama" class="in" maxlength="120" value="' + esc(s.NamaCetak || '') + '" placeholder="' + esc(p.Nama || '') + '">', 'Kosongkan = ikut data atlet. Bila ejaan salah di semua tempat, perbaiki sekalian di data atlet.') +
        f('skInst', 'Sekolah / instansi di sertifikat', '<input id="skInst" class="in" maxlength="160" value="' + esc(s.InstansiCetak || '') + '" placeholder="' + esc(p.SekolahNama || '') + '">', 'Kosongkan = ikut data atlet.') : '') +
    f('skJenis', 'Jenis', '<select id="skJenis" class="in" data-ch="skJenis">' + selOpts(jenisOpt, s.Jenis, '') + '</select>') +
    f('skTerbit', 'Tanggal terbit', '<input id="skTerbit" class="in" type="date" value="' + esc(String(s.Terbit || '').slice(0, 10)) + '">') +
    '</div>' +
    (dig && !stf ? '<div id="skPrKat" class="grid g2" style="margin-top:0;' + (pr ? '' : 'display:none') + '">' +
      f('skPr', 'Peringkat', '<select id="skPr" class="in">' + selOpts(Array.from({ length: 99 }, (_, i) => [String(i + 1), juaraLabel(i + 1)]), s.Peringkat || '', '— pilih —') + '</select>') +
      f('skKat', 'Nomor lomba', '<select id="skKat" class="in">' + selOpts(kats, s.KategoriID || '', '— pilih nomor —') + '</select>', 'Tombol "Terbitkan" menerbitkan sertifikat baru bila hasil resmi atlet di nomor semula belum punya sertifikat.') + '</div>' : '') +
    f('skNo', 'Nomor sertifikat', '<input id="skNo" class="in tab-num" maxlength="60" value="' + esc(s.NoSertifikat) + '">', 'Mengubah nomor membuat QR dan salinan cetak lama <b>tidak lagi sah</b>. Pakai huruf, angka, minus (-) atau garis bawah (_), tanpa spasi.') +
    (dig ? '' : f('skFile', 'Ganti berkas (opsional)', '<input id="skFile" class="in" type="file" accept="application/pdf,image/*">', 'Nama dan sekolah tertera di berkas. Untuk memperbaikinya, unggah berkas yang sudah benar. Berkas lama dibuang dari Drive.')) +
    (stf ? '' : '<label class="chk" style="margin-top:12px"><input type="checkbox" id="skKabari"><span>Kabari atlet lewat email bahwa sertifikatnya sudah diperbarui <span class="muted">(terkirim bila atlet punya email)</span></span></label>');
  modal('Ubah sertifikat', body, { lg: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button>' + (dig ? '<button class="btn-sk btn-ghost" data-act="skPrev" data-id="' + esc(s.ID) + '">' + ic('file-earmark-pdf') + ' Pratinjau PDF</button>' : '') + '<button class="btn-sk btn-red" data-act="skSimpan" data-id="' + esc(s.ID) + '">' + ic('check-lg') + ' Simpan perubahan</button>' });
};
INP.skJenis = el => { const w = $('#skPrKat'); if (w) w.style.display = el.value === 'prestasi' ? '' : 'none'; };
const skV = id => { const e = $('#' + id); return e ? String(e.value) : ''; };
function skBaca(s) {   // nilai isian modal → catatan sertifikat (dipakai simpan & pratinjau)
  const dig = !s.FileID, stf = petugasJenis(s.Jenis), d = { id: s.ID, jenis: skV('skJenis'), terbit: skV('skTerbit').trim(), noSertifikat: skV('skNo').trim() };
  if (stf) { d.namaCetak = skV('skNama').trim(); d.instansiCetak = skV('skInst').trim(); d.peran = skV('skPeran').trim(); }
  else if (dig) { d.namaCetak = skV('skNama').trim(); d.instansiCetak = skV('skInst').trim(); if (d.jenis === 'prestasi') { d.peringkat = skV('skPr'); d.kategoriId = skV('skKat'); } }
  return d;
}
ACT.skSimpan = async el => {
  const s = (S.a.Sertifikat || []).find(x => x.ID === el.dataset.id); if (!s) return; const d = skBaca(s), dig = !s.FileID;
  if (!d.noSertifikat) { toast('Nomor sertifikat wajib diisi.', 'bad'); return; }
  if (!d.terbit) { toast('Tanggal terbit wajib diisi.', 'bad'); return; }
  if (petugasJenis(s.Jenis) && !d.namaCetak) { toast('Nama penerima wajib diisi.', 'bad'); return; }
  if (dig && d.jenis === 'prestasi' && (!d.peringkat || !d.kategoriId)) { toast('Sertifikat prestasi wajib punya peringkat dan nomor lomba.', 'bad'); return; }
  if (skV('skKabari') !== '' && $('#skKabari').checked) d.kabari = true;
  const done = busy(el, 'Menyimpan…'), fl = $('#skFile') && $('#skFile').files[0];
  try { if (fl) d.file = await fileToB64(fl, 1800, .85); } catch (e) { done(); toast(e.message, 'bad'); return; }
  persist('cert.update', d, {
    ok: r => {
      done(); closeModal();
      if (r.data && r.data.tidakBerubah) { toast('Tidak ada yang berubah.', 'info'); return; }
      const i = S.a.Sertifikat.findIndex(x => x.ID === s.ID); if (i >= 0) S.a.Sertifikat[i] = Object.assign({}, S.a.Sertifikat[i], r.data.rec);
      afterLocal(); skList(); toast(r.message || 'Sertifikat diperbarui.', 'ok');
    },
    rollback: done
  });
};
ACT.skPrev = async el => {
  const s = (S.a.Sertifikat || []).find(x => x.ID === el.dataset.id); if (!s) return; const d = skBaca(s), done = busy(el, '…');
  try {
    const t = Object.assign({}, s, { Jenis: d.jenis, Terbit: d.terbit || s.Terbit, NoSertifikat: d.noSertifikat || s.NoSertifikat, NamaCetak: d.namaCetak, InstansiCetak: d.instansiCetak, Peran: d.peran !== undefined ? d.peran : s.Peran, Peringkat: d.jenis === 'prestasi' ? d.peringkat : '', KategoriID: d.jenis === 'prestasi' ? d.kategoriId : '' });
    saveBlob(await sertPdf(sertData(t)), 'Pratinjau_' + t.NoSertifikat + '.pdf');
  } catch (x) { toast(x.message, 'bad'); } finally { done(); }
};

/* ── v5.3.8: unduh PDF gabungan (satu berkas berisi banyak sertifikat digital, siap cetak) ── */
const SK_PDF_BAGIAN = 25;   // halaman per berkas; lebih banyak dari ini dipecah agar memori browser aman
ACT.skPdfPilih = async el => {
  const pilih = (S.a.Sertifikat || []).filter(s => S.sk.sel[s.ID] && !s.FileID).sort((a, b) => String(a.NoSertifikat).localeCompare(String(b.NoSertifikat)));
  if (!pilih.length) { toast('Centang sertifikat digital terlebih dahulu. Sertifikat berkas unggahan tidak ikut digabung.', 'bad'); return; }
  const done = busy(el, 'Menyusun PDF…'), bagian = Math.ceil(pilih.length / SK_PDF_BAGIAN), sama = pilih.every(s => s.Jenis === pilih[0].Jenis);
  const nama = 'Sertifikat_' + (sama ? (petugasJenis(pilih[0].Jenis) ? PETUGAS[pilih[0].Jenis] : pilih[0].Jenis === 'prestasi' ? 'Prestasi' : 'Partisipasi').replace(/\s+/g, '-') : 'terpilih');
  const prog = t => { el.innerHTML = '<span class="skel" style="display:inline-block;width:16px;height:16px;border-radius:50%"></span> ' + esc(t); };
  try {
    for (let b = 0; b < bagian; b++) {
      const grup = pilih.slice(b * SK_PDF_BAGIAN, (b + 1) * SK_PDF_BAGIAN), hal = [];
      for (let i = 0; i < grup.length; i++) { prog('Menyusun ' + (b * SK_PDF_BAGIAN + i + 1) + ' / ' + pilih.length + '…'); hal.push(await sertPdf(sertData(grup[i]), true)); }
      saveBlob(makePdf(hal), nama + (bagian > 1 ? '_bagian-' + (b + 1) + '-dari-' + bagian : '') + '.pdf');
      if (b < bagian - 1) await new Promise(r => setTimeout(r, 800));
    }
    toast(pilih.length + ' sertifikat digabung menjadi ' + bagian + ' berkas PDF.' + (bagian > 1 ? ' Bila browser meminta, izinkan unduhan berganda.' : ''), 'ok');
  } catch (x) { toast(x.message || 'Gagal menyusun PDF.', 'bad'); } finally { done(); }
};
/* ══ v5.4.3 — UNDUH ZIP SERTIFIKAT ══
 * Satu berkas PDF per sertifikat, dikemas dalam ZIP. Nama berkas: "Nama Penerima - Nomor Lomba.pdf"
 * (petugas: "Nama - Peran"; partisipasi tanpa nomor: "Nama - Peserta"). Nama kembar diberi (2), (3), … agar tidak saling menimpa.
 * ZIP dibuat di browser tanpa pustaka luar (tanpa kompresi, karena PDF sudah terkompresi), sehingga tidak memakai kuota server.
 */
const SK_ZIP_BAGIAN = 60;   // sertifikat per berkas ZIP; lebih banyak dari ini dipecah agar memori browser aman
const CRC_TAB = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TAB[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
/** Penulis ZIP sederhana (metode simpan, nama berkas UTF-8). berkas = [{ name, bytes: Uint8Array }] → Blob ZIP. */
function zipBuat(berkas, waktu) {
  if (!berkas.length || berkas.length > 65535) throw new Error('Jumlah berkas ZIP tidak valid.');
  const te = new TextEncoder(), d = waktu || new Date(), dt = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const isi = [], dir = []; let off = 0, dirLen = 0;
  berkas.forEach(f => {
    const nm = te.encode(f.name), crc = crc32(f.bytes), n = f.bytes.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, tm, true); h.setUint16(12, dt, true);
    h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, tm, true); c.setUint16(14, dt, true);
    c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nm.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true); c.setUint32(38, 0, true); c.setUint32(42, off, true);
    isi.push(h, nm, f.bytes); dir.push(c, nm); off += 30 + nm.length + n; dirLen += 46 + nm.length;
  });
  if (off + dirLen > 0xFFFFFFF0) throw new Error('Berkas ZIP terlalu besar. Pilih lebih sedikit sertifikat.');
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(4, 0, true); e.setUint16(6, 0, true); e.setUint16(8, berkas.length, true); e.setUint16(10, berkas.length, true); e.setUint32(12, dirLen, true); e.setUint32(16, off, true); e.setUint16(20, 0, true);
  return new Blob(isi.concat(dir, [e]), { type: 'application/zip' });
}
/** Bersihkan teks menjadi bagian nama berkas yang aman di Windows, macOS, dan Android. */
const berkasAman = (t, maks) => String(t == null ? '' : t).normalize('NFC').replace(/\s[—–]\s/g, ' - ').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.]+/, '').slice(0, maks || 100).replace(/[\s.]+$/, '');
/** Nama berkas sertifikat tanpa ekstensi: "Nama Penerima - Nomor Lomba". */
function sertNamaBerkas(g) {
  const nama = berkasAman(g.nama, 70) || 'Tanpa nama', stf = petugasJenis(g.jenis);
  const lomba = berkasAman(stf ? (g.peran || PETUGAS[g.jenis]) : (g.nomor || (g.jenis === 'prestasi' ? 'Prestasi' : 'Peserta')), 110) || 'Sertifikat';
  return nama + ' - ' + lomba;
}
/** Nama berkas unik (huruf besar/kecil dianggap sama): bila sudah terpakai ditambah (2), (3), … */
function namaBerkasUnik(dasar, dipakai, ekstensi) {
  const ext = ekstensi || 'pdf'; let n = dasar, i = 1;
  while (dipakai[(n + '.' + ext).toLowerCase()]) { i++; n = dasar + ' (' + i + ')'; }
  dipakai[(n + '.' + ext).toLowerCase()] = 1; return n + '.' + ext;
}
const jedaUnduh = () => new Promise(r => setTimeout(r, 800));
ACT.skZipPilih = async el => {
  const semua = (S.a.Sertifikat || []).filter(s => S.sk.sel[s.ID]), pilih = semua.filter(s => !s.FileID).sort((a, b) => String(a.NoSertifikat).localeCompare(String(b.NoSertifikat)));
  if (!pilih.length) { toast('Centang sertifikat digital terlebih dahulu. Sertifikat berkas unggahan tidak ikut dimasukkan ke ZIP.', 'bad'); return; }
  const done = busy(el, 'Menyusun ZIP…'), bagian = Math.ceil(pilih.length / SK_ZIP_BAGIAN), sama = pilih.every(s => s.Jenis === pilih[0].Jenis), dipakai = {}, gagal = []; let ok = 0, nZip = 0, galat = '';
  const evs = Array.from(new Set(pilih.map(s => s.EventID))), ev1 = evs.length === 1 ? IX.ev[evs[0]] : null, kodeEv = ev1 ? berkasAman(ev1.Kode || ev1.Nama, 40).replace(/\s+/g, '-') : '';
  const label = sama ? (petugasJenis(pilih[0].Jenis) ? PETUGAS[pilih[0].Jenis] : pilih[0].Jenis === 'prestasi' ? 'Prestasi' : 'Partisipasi').replace(/\s+/g, '-') : 'terpilih';
  const nama = 'Sertifikat' + (kodeEv ? '_' + kodeEv : '') + '_' + label;
  const prog = t => { el.innerHTML = '<span class="skel" style="display:inline-block;width:16px;height:16px;border-radius:50%"></span> ' + esc(t); };
  try {
    for (let b = 0; b < bagian; b++) {
      const grup = pilih.slice(b * SK_ZIP_BAGIAN, (b + 1) * SK_ZIP_BAGIAN), berkas = [];
      for (let i = 0; i < grup.length; i++) {
        prog('Menyusun ' + (b * SK_ZIP_BAGIAN + i + 1) + ' / ' + pilih.length + '…');
        try { const g = sertData(grup[i]), blob = await sertPdf(g); berkas.push({ name: namaBerkasUnik(sertNamaBerkas(g), dipakai), bytes: new Uint8Array(await blob.arrayBuffer()) }); }
        catch (x) { gagal.push(sertNamaTampil(grup[i])); galat = x && x.message || 'galat tidak diketahui'; }
      }
      if (berkas.length) { prog('Mengemas ZIP…'); saveBlob(zipBuat(berkas), nama + (bagian > 1 ? '_bagian-' + (b + 1) + '-dari-' + bagian : '') + '.zip'); ok += berkas.length; nZip++; }
      if (b < bagian - 1) await jedaUnduh();
    }
    if (!ok) throw new Error('Tidak ada sertifikat yang berhasil disusun' + (galat ? ': ' + galat : '.'));
    const lewat = semua.length - pilih.length;
    toast(ok + ' sertifikat dikemas dalam ' + nZip + ' berkas ZIP.' + (nZip > 1 ? ' Bila browser meminta, izinkan unduhan berganda.' : '') + (lewat ? ' ' + lewat + ' sertifikat berkas unggahan tidak ikut.' : '') + (gagal.length ? ' ' + gagal.length + ' gagal disusun (' + gagal.slice(0, 3).join(', ') + (gagal.length > 3 ? ', …' : '') + ').' : ''), gagal.length ? 'info' : 'ok');
  } catch (x) { toast(x.message || 'Gagal menyusun ZIP.', 'bad'); } finally { done(); }
};
/** Pencarian sertifikat peserta: semua sertifikat milik atlet itu dalam satu ZIP. */
ACT.cfZip = async el => {
  const list = S.cfList || []; if (list.length < 2) return;
  const done = busy(el, 'Menyusun ZIP…'), dipakai = {}, berkas = []; let gagal = 0;
  const prog = t => { el.innerHTML = '<span class="skel" style="display:inline-block;width:16px;height:16px;border-radius:50%"></span> ' + esc(t); };
  try {
    for (let i = 0; i < list.length; i++) {
      prog('Mengambil ' + (i + 1) + ' / ' + list.length + '…');
      try {
        const r = await call('getCertificateFile', list[i].id, S.cfQ); if (!r.success) throw new Error(r.message);
        if (r.data.gen) { const blob = await sertPdf(r.data.gen); berkas.push({ name: namaBerkasUnik(sertNamaBerkas(r.data.gen), dipakai), bytes: new Uint8Array(await blob.arrayBuffer()) }); }
        else { const mx = /\.([A-Za-z0-9]{2,4})$/.exec(r.data.name || ''), ext = mx ? mx[1].toLowerCase() : 'pdf', blob = b64blob(r.data.b64, r.data.mime); berkas.push({ name: namaBerkasUnik((berkasAman(list[i].nama, 70) || 'Peserta') + ' - ' + (berkasAman(list[i].event, 80) || list[i].no), dipakai, ext), bytes: new Uint8Array(await blob.arrayBuffer()) }); }
      } catch (x) { gagal++; }
    }
    if (!berkas.length) throw new Error('Sertifikat gagal diambil. Coba lagi.');
    saveBlob(zipBuat(berkas), 'Sertifikat_' + (berkasAman(S.cfNama || list[0].nama, 60).replace(/\s+/g, '-') || 'peserta') + '.zip');
    toast(berkas.length + ' sertifikat diunduh dalam satu ZIP.' + (gagal ? ' ' + gagal + ' gagal diambil.' : ''), gagal ? 'info' : 'ok');
  } catch (x) { toast(x.message || 'Gagal menyusun ZIP.', 'bad'); } finally { done(); }
};
/* ══ v5.3.8 — SERTIFIKAT PETUGAS (panitia, wasit, juri, tim medis) ══
 * Panel di menu E-Sertifikat. Penerima berasal dari ID Card aktif (kategori PANITIA/WASIT/JURI/MEDIS) atau dari daftar nama yang
 * ditempel admin (boleh langsung dari Excel). Server menerbitkan nomor SRT-KODE-nnnnn + QR, melewati yang sudah punya sertifikat.
 * Ubah, hapus, unduh PDF (satu per satu / gabungan) memakai daftar "Sertifikat terbit" yang sama dengan sertifikat atlet.
 */
S.ptg = { ev: '', jenis: 'wasit' };
const PTG_KARTU = { PANITIA: 'panitia', WASIT: 'wasit', JURI: 'juri', MEDIS: 'medis' };
const PTG_MAKS = 500;
const ptgNorm = v => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
const ptgKunci = (j, nama, peran) => j + '|' + ptgNorm(nama) + '|' + ptgNorm(peran);
const ptgEv = () => S.ptg.ev || (S.cert || {}).ev || (activeEvent() || {}).ID || '';

function ptgPanel() {
  return '<div class="card-sk ptg-card" id="ptgBox" style="margin-bottom:16px;border-top:4px solid var(--navy)"><h3>' + ic('person-badge') + ' Sertifikat panitia, wasit, juri &amp; tim medis</h3>' +
    '<p class="muted" style="font-size:13px">Untuk petugas non-atlet. Ambil nama dari <b>ID Card</b> (kategori Panitia, Wasit, Juri, Medis) atau <b>tempel daftar nama</b> langsung dari Excel. Nomor dan QR dibuat otomatis; keaslian dicek lewat QR seperti sertifikat atlet.</p>' +
    '<div class="ptg-row"><select class="in" id="ptgEv" aria-label="Event sertifikat petugas" data-ch="ptgEv">' + selOpts(evOpts(), ptgEv(), 'Pilih event') + '</select>' +
    '<button class="btn-sk btn-red" data-act="ptgKartu">' + ic('person-vcard') + ' Terbitkan dari ID Card</button>' +
    '<button class="btn-sk btn-ghost" data-act="ptgTempel">' + ic('clipboard-plus') + ' Tempel daftar nama…</button></div>' +
    '<div id="ptgInfo" class="ptg-info" aria-live="polite"></div></div>';
}
function ptgInfo() {
  const box = $('#ptgInfo'); if (!box) return; const ev = ptgEv();
  if (!ev) { box.innerHTML = '<span class="muted">Pilih event untuk melihat ringkasannya.</span>'; return; }
  const sudah = (S.a.Sertifikat || []).filter(s => s.EventID === ev && petugasJenis(s.Jenis)), ada = {}, adaKartu = {};
  sudah.forEach(s => { ada[ptgKunci(s.Jenis, s.NamaCetak, s.Peran)] = 1; if (s.KartuID) adaKartu[s.KartuID + '|' + s.Jenis] = 1; });
  const hit = {}; Object.keys(PETUGAS).forEach(j => hit[j] = 0); let belum = 0;
  (S.a.IDCard || []).forEach(c => {
    const j = PTG_KARTU[String(c.Kategori).toUpperCase()]; if (c.EventID !== ev || c.Status !== 'aktif' || !j) return;
    hit[j]++; if (!ada[ptgKunci(j, c.Nama, c.Jabatan)] && !adaKartu[c.ID + '|' + j]) belum++;
  });
  const total = Object.keys(hit).reduce((t, j) => t + hit[j], 0), pakaiTpl = Object.keys(PETUGAS).map(j => !!sertTplLokal(ev, j));
  box.innerHTML = '<div><b>ID Card aktif:</b> ' + Object.keys(PETUGAS).map(j => PETUGAS[j] + ' <b>' + hit[j] + '</b>').join(' · ') + (total ? ' — <b>' + belum + '</b> belum bersertifikat' : ' <span class="muted">(belum ada kartu petugas di event ini)</span>') + '</div>' +
    '<div><b>Sertifikat petugas terbit:</b> ' + sudah.length + (sudah.length ? ' (' + Object.keys(PETUGAS).filter(j => sudah.some(s => s.Jenis === j)).map(j => PETUGAS[j] + ' ' + sudah.filter(s => s.Jenis === j).length).join(' · ') + ')' : '') + '</div>' +
    '<div class="muted">' + (pakaiTpl.every(Boolean) ? 'Desain: template unggahan.' : pakaiTpl.some(Boolean) ? 'Desain: sebagian jenis memakai template unggahan, sisanya desain standar sistem.' : 'Desain: standar sistem. Untuk desain sendiri, unggah template di menu Template Sertifikat (pilih "Semua petugas").') + '</div>';
}
INP.ptgEv = el => { S.ptg.ev = el.value; ptgInfo(); };

/* sisipkan panel tepat di bawah kartu "E-sertifikat digital ber-QR" */
const _sertRender3 = ROUTES['a-sert'].render;
ROUTES['a-sert'].render = function (el) {
  _sertRender3(el);
  const h = el.querySelector('.adm-h'), kartu = h && h.nextElementSibling;
  (kartu || h).insertAdjacentHTML('afterend', ptgPanel()); ptgInfo();
};

/* ── terbitkan dari ID Card ── */
ACT.ptgKartu = el => {
  const ev = ptgEv(); if (!ev) { toast('Pilih event terlebih dahulu.', 'bad'); return; }
  const done = busy(el, 'Menerbitkan…');
  persist('cert.issueStaff', { eventId: ev, sumber: 'kartu' }, { ok: r => { done(); toast(r.message, r.data && r.data.baru ? 'ok' : 'info'); reloadAdmin().then(() => mount('a-sert', true)); }, rollback: done });
};

/* ── tempel daftar nama ── */
function ptgParse(txt, peranDef, instDef) {
  const rows = [], lihat = {}; let kembar = 0;
  String(txt || '').split(/\r?\n/).forEach(ln => {
    ln = ln.replace(/^\s*\d+\s*[.)]\s+/, '').trim(); if (!ln) return;
    let c = ln.split(/\t|\||;/).map(x => x.trim());
    if (c.length > 1 && (/^\d+$/.test(c[0]) || (/^(no\.?|nomor|#)$/i.test(c[0]) && /^nama/i.test(c[1])))) c = c.slice(1);   // kolom nomor urut dari Excel (angka, atau judul "No")
    if (/^nama( lengkap)?$/i.test(c[0])) return;                             // baris judul kolom
    const nama = c[0].replace(/\s+/g, ' '); if (!nama) return;
    const peran = (c[1] || peranDef || '').replace(/\s+/g, ' '), instansi = (c[2] || instDef || '').replace(/\s+/g, ' '), k = ptgNorm(nama) + '|' + ptgNorm(peran);
    if (lihat[k]) { kembar++; return; } lihat[k] = 1;
    rows.push({ nama, peran, instansi });
  });
  return { rows, kembar };
}
ACT.ptgTempel = () => {
  if (!ptgEv()) { toast('Pilih event terlebih dahulu.', 'bad'); return; }
  const f = (id, lab, inp, hint) => '<div class="fld"><label for="' + id + '">' + lab + '</label>' + inp + (hint ? '<div class="sk-hint">' + hint + '</div>' : '') + '</div>';
  modal('Tempel daftar nama petugas', '<div class="grid g3">' +
    f('ptgJ', 'Jenis sertifikat', '<select id="ptgJ" class="in" data-ch="ptgT">' + selOpts(Object.keys(PETUGAS).map(j => [j, PETUGAS[j]]), S.ptg.jenis, '') + '</select>') +
    f('ptgPD', 'Peran bawaan (opsional)', '<input id="ptgPD" class="in" maxlength="80" data-in="ptgT" placeholder="mis. Wasit Lapangan">', 'Dipakai bila baris tidak punya kolom peran.') +
    f('ptgID', 'Instansi bawaan (opsional)', '<input id="ptgID" class="in" maxlength="160" data-in="ptgT" placeholder="mis. PB PERKEMI DKI">', 'Dipakai bila baris tidak punya kolom instansi.') + '</div>' +
    f('ptgTxt', 'Daftar nama — satu orang per baris', '<textarea id="ptgTxt" class="in" rows="9" data-in="ptgT" placeholder="Bambang Susilo | Wasit Lapangan | PB PERKEMI DKI&#10;Dewi Anggraini&#10;dr. Hendra, Sp.OT | Dokter Pertandingan"></textarea>', 'Bisa langsung tempel dari Excel (kolom: Nama, Peran, Instansi). Pemisah antar kolom: tab, <b>|</b> atau <b>;</b>. Peran dan instansi boleh kosong. Nomor urut di depan nama (1. 2. …) diabaikan.') +
    '<div id="ptgPrev" class="ptg-prev"></div>',
    { lg: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-red" id="ptgGo" data-act="ptgGo" disabled>' + ic('award') + ' Terbitkan</button>' });
  ptgPrev();
};
const ptgV = id => { const e = $('#' + id); return e ? String(e.value) : ''; };
function ptgPrev() {
  const box = $('#ptgPrev'), go = $('#ptgGo'); if (!box) return;
  const j = ptgV('ptgJ'), P = ptgParse(ptgV('ptgTxt'), ptgV('ptgPD').trim(), ptgV('ptgID').trim()), n = P.rows.length, lebih = n > PTG_MAKS;
  const ada = {}; (S.a.Sertifikat || []).forEach(s => { if (s.EventID === ptgEv() && petugasJenis(s.Jenis)) ada[ptgKunci(s.Jenis, s.NamaCetak, s.Peran)] = 1; });
  const sudah = P.rows.filter(r => ada[ptgKunci(j, r.nama, r.peran)]).length;
  box.innerHTML = !n ? '<span class="muted">Belum ada nama yang terbaca.</span>' :
    '<div><b>' + n + '</b> nama terbaca' + (P.kembar ? ' · ' + P.kembar + ' kembar di daftar diabaikan' : '') + (sudah ? ' · <span class="err-t">' + sudah + ' sudah punya sertifikat ' + esc(PETUGAS[j].toLowerCase()) + ' (akan dilewati)</span>' : '') + (lebih ? ' · <span class="err-t">maksimal ' + PTG_MAKS + ' sekali terbit</span>' : '') + '</div>' +
    '<div class="tbl-scroll"><table class="t"><thead><tr><th>#</th><th>Nama</th><th>Peran</th><th>Instansi</th></tr></thead><tbody>' + P.rows.slice(0, 8).map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.peran || '—') + '</td><td>' + esc(r.instansi || '—') + '</td></tr>').join('') + (n > 8 ? '<tr><td colspan="4" class="muted">… dan ' + (n - 8) + ' lainnya</td></tr>' : '') + '</tbody></table></div>';
  if (go) { go.disabled = !n || lebih || sudah === n; go.innerHTML = ic('award') + ' Terbitkan' + (n - sudah > 0 && !lebih ? ' ' + (n - sudah) + ' sertifikat' : ''); }
}
INP.ptgT = () => ptgPrev();
ACT.ptgGo = el => {
  const ev = ptgEv(), j = ptgV('ptgJ'), P = ptgParse(ptgV('ptgTxt'), ptgV('ptgPD').trim(), ptgV('ptgID').trim());
  if (!ev || !P.rows.length) return; const done = busy(el, 'Menerbitkan…');
  persist('cert.issueStaff', { eventId: ev, sumber: 'manual', jenis: j, orang: P.rows }, {
    ok: r => { done(); closeModal(); S.ptg.jenis = j; toast(r.message, r.data && r.data.baru ? 'ok' : 'info'); reloadAdmin().then(() => mount('a-sert', true)); },
    rollback: done
  });
};
/* ══ v5.3.9 — REKAP & DAFTAR JUARA (kroscek hasil pertandingan) ══
 * Menu admin untuk Super Admin, Operator Skor, dan Verifikator Berkas. Semua angka dihitung di server (juara.rekap):
 *   • Daftar juara per nomor (Juara 1–3, sekolah, dojo, status pendaftaran & sertifikat) + tanda "sudah dikroscek".
 *   • Rekap medali sekolah / dojo / atlet / cabor — hitungan yang sama dengan klasemen publik.
 *   • Temuan kroscek: juara tanpa pendaftaran, podium bolong, skor tidak sama dengan podium, klasemen usang, dsb.
 * Tanda kroscek disimpan di server (per event) dan otomatis berubah menjadi "Podium berubah" bila podium diganti sesudahnya.
 */
const JU_PER = 25;
const JU_TG = { err: ['pill-bad', 'Perbaiki'], warn: ['pill-warn', 'Periksa'], info: ['pill-gray', 'Info'] };
const JU_ST = { ok: ['pill-ok', 'Bersih'], warn: ['pill-warn', 'Periksa'], err: ['pill-bad', 'Perbaiki'], belum: ['pill-warn', 'Juara belum ditetapkan'], kosong: ['pill-gray', 'Belum ada pendaftar'] };
const JU_KODE = {
  YATIM_ATLET: ['Atlet tidak ada di data', 'Hasil mengacu atlet yang sudah dihapus atau ID-nya salah. Tetapkan ulang podium nomor ini.'],
  YATIM_NOMOR: ['Hasil tanpa nomor yang cocok', 'Baris hasil mengacu nomor yang sudah dihapus atau milik event lain. Baris itu terhitung ke event yang tertulis padanya, bukan ke event ini.'],
  PERINGKAT_ANEH: ['Peringkat tidak wajar', 'Peringkat harus bilangan bulat. Juara 1–3 membentuk podium dan medali; peringkat 4 dst. dari hasil resmi dicatat sebagai hasil, bukan kesalahan.'],
  GANDA_PERINGKAT: ['Atlet di lebih dari satu peringkat', 'Satu atlet tidak mungkin juara dua kali di nomor yang sama. Periksa salah pilih atlet.'],
  PODIUM_BOLONG: ['Podium bolong', 'Ada peringkat bawah yang terisi padahal peringkat di atasnya kosong.'],
  BELUM_TERDAFTAR: ['Juara tanpa pendaftaran', 'Atlet ini tidak punya pendaftaran di nomor tersebut. Periksa apakah salah pilih atlet atau pendaftarannya belum diinput.'],
  BERKAS_DITOLAK: ['Juara dengan pendaftaran ditolak', 'Pendaftaran atlet di nomor ini berstatus ditolak, tetapi ia tercatat sebagai juara.'],
  JK_BEDA: ['Jenis kelamin tidak sesuai nomor', 'Atlet putra di nomor putri atau sebaliknya. Periksa jenis kelamin atlet atau pilihan juaranya.'],
  MEDALI_BEDA: ['Klasemen medali tidak sinkron', 'Klasemen yang tampil di situs berbeda dengan podium. Super Admin dapat menekan "Hitung ulang klasemen medali".'],
  BELUM_JUARA: ['Juara belum ditetapkan', 'Sudah ada pendaftar atau skor, tetapi podium belum diisi.'],
  PODIUM_KURANG: ['Podium belum lengkap', 'Jumlah peserta mengharuskan lebih banyak juara daripada yang tercatat.'],
  JUARA_KEMBAR: ['Lebih dari satu juara di satu peringkat', 'Wajar bila nilainya seri atau ada dua perunggu. Pastikan bukan salah input.'],
  BERKAS_MENUNGGU: ['Pendaftaran juara belum disetujui', 'Berkas atau pendaftaran atlet ini masih menunggu verifikasi.'],
  DATA_KURANG: ['Data atlet juara belum lengkap', 'NISN, tanggal lahir, sekolah, atau jenis kelamin kosong. Lengkapi sebelum sertifikat dicetak.'],
  SKOR_BEDA: ['Podium berbeda dengan peringkat skor', 'Peringkat di hasil skor tidak sama dengan podium. Pastikan mana yang benar.'],
  SERTIF_BEDA: ['Peringkat sertifikat tidak sama', 'Sertifikat prestasi yang terbit memuat peringkat yang berbeda dari podium. Ubah atau terbitkan ulang sertifikatnya.'],
  SERTIF_YATIM: ['Sertifikat prestasi tanpa podium', 'Ada sertifikat prestasi untuk atlet yang tidak ada di podium nomor itu.'],
  SERTIF_BELUM: ['Sertifikat prestasi belum terbit', 'Belum ada sertifikat prestasi untuk juara ini (terbitkan di menu E-Sertifikat).']
};
function juBaru() { return { ev: '', uid: '', tab: 'daftar', d: null, loading: false, err: '', t: 0, q: '', cab: '', st: 'berjuara', only: '', page: 1, pilih: {}, open: {}, rk: 'sekolah', rq: '', rpage: 1, tl: '', tk: '', tpage: 1, mIds: [] }; }
S.ju = juBaru();
const juNomor = id => ((S.ju.d || {}).nomor || []).find(n => n.id === id);
const juRender = () => { if (S.view === 'a-juara') mount('a-juara', true); };
const juKodeNama = k => (JU_KODE[k] || [k])[0];
const juHay = n => n._h || (n._h = [n.nama, n.cabor, n.grup, n.kode].concat(n.podium.map(e => e.nama + ' ' + e.sekolah + ' ' + e.dojo)).join(' ').toLowerCase());
const juRegT = r => r === 'disetujui' ? 'Disetujui' : r === 'menunggu' ? 'Menunggu' : r === 'ditolak' ? 'Ditolak' : 'Belum terdaftar';
const juSertT = s => s === 'ada' ? 'Sudah terbit' : s === 'beda' ? 'Peringkat beda' : 'Belum terbit';
const juPill = (kls, t, x) => '<span class="pill ' + kls + '"' + (x ? ' ' + x : '') + '>' + t + '</span>';
const juRingkasHitung = () => { const d = S.ju.d; if (!d) return; d.ringkas.dicek = d.nomor.filter(n => n.cek && !n.cek.berubah).length; d.ringkas.berubah = d.nomor.filter(n => n.cek && n.cek.berubah).length; };

/* ── Rute & menu ── */
ROUTES['a-juara'] = {
  admin: true, roles: ['super', 'pengisi', 'pengecek'], title: 'Rekap & Daftar Juara', keep: true,
  onShow() {
    const s = S.ju, uid = S.me ? S.me.email : '';
    if (s.uid !== uid) { S.ju = juBaru(); S.ju.uid = uid; }
    const t = S.ju; if (!t.ev) t.ev = (activeEvent() || {}).ID || '';
    if (t.ev && !t.loading && (!t.d || Date.now() - t.t > 60000)) juMuat(); else juRender();
  },
  render(el) {
    const s = S.ju, adm = S.me && S.me.role;
    el.innerHTML = '<div class="adm-h"><div><h1>Rekap &amp; daftar juara</h1><div class="muted">Kroscek hasil pertandingan: daftar juara per nomor, rekap medali, dan temuan yang perlu diperbaiki sebelum sertifikat &amp; klasemen diumumkan.</div></div>' +
      '<div class="adm-actions"><button class="btn-sk btn-ghost" data-act="juSegar"' + (s.loading || !s.ev ? ' disabled' : '') + '>' + ic('arrow-clockwise') + ' Segarkan</button>' +
      '<button class="btn-sk btn-ghost" data-act="juCetak"' + (!s.d ? ' disabled' : '') + '>' + ic('printer') + ' Cetak</button>' +
      '<button class="btn-sk btn-green" data-act="juXls"' + (!s.d ? ' disabled' : '') + '>' + ic('file-earmark-spreadsheet') + ' Unduh Excel</button></div></div>' +
      '<div class="ju-bar"><div class="fld"><label for="juEv">Event</label><select id="juEv" class="in" data-ch="juEv">' + selOpts(evOpts(), s.ev, 'Pilih event') + '</select></div></div>' +
      '<div id="juMain" aria-live="polite">' + juIsi() + '</div>';
    juBadan();
  }
};
if (!ADM_MENU.some(m => m[0] === 'a-juara')) { const i = ADM_MENU.findIndex(m => m[0] === 'a-jadwal'); ADM_MENU.splice(i < 0 ? ADM_MENU.length : i + 1, 0, ['a-juara', 'Rekap & Daftar Juara', 'trophy', ['super', 'pengisi', 'pengecek']]); }

async function juMuat() {
  const s = S.ju, ev = s.ev;
  if (!ev) { s.d = null; s.err = ''; juRender(); return; }
  s.loading = true; s.err = ''; juRender();
  try {
    const r = await api('juara.rekap', { eventId: ev });
    if (S.ju !== s || s.ev !== ev) return;                       // event diganti / sesi berganti saat memuat
    s.loading = false;
    if (r && r.success) { s.d = r.data; s.t = Date.now(); s.pilih = {}; s.err = ''; } else { s.d = null; s.err = (r && r.message) || 'Gagal memuat rekap juara.'; }
  } catch (e) { if (S.ju !== s || s.ev !== ev) return; s.loading = false; s.d = null; s.err = e.message; }
  juRender();
}
INP.juEv = el => { const s = S.ju; s.ev = el.value; s.d = null; s.err = ''; s.pilih = {}; s.open = {}; s.only = ''; s.page = s.rpage = s.tpage = 1; juMuat(); };
ACT.juSegar = () => { if (!S.ju.loading) juMuat(); };

/* ── Isi utama: ringkasan + tab ── */
function juIsi() {
  const s = S.ju, d = s.d;
  if (!s.ev) return empty('calendar-event', 'Pilih event untuk melihat rekap juaranya.');
  if (s.loading) return '<div class="kpis" style="margin-bottom:14px">' + '<div class="skel" style="height:92px"></div>'.repeat(4) + '</div><div class="skel" style="height:260px"></div>';
  if (s.err) return '<div class="card-sk edge-red"><p class="err-t">' + ic('exclamation-triangle') + ' ' + esc(s.err) + '</p><button class="btn-sk btn-navy" data-act="juSegar">' + ic('arrow-clockwise') + ' Coba lagi</button></div>';
  if (!d) return '';
  const r = d.ringkas;
  return '<div class="kpis" style="margin-bottom:14px">' +
    '<div class="kpi"><small>Nomor sudah ada juara</small><b>' + r.berjuara + ' <span class="muted" style="font:600 16px Inter">/ ' + r.nomor + '</span></b><div class="muted" style="font-size:12px">' + (r.belum ? r.belum + ' belum ditetapkan • ' : '') + r.kosong + ' belum ada pendaftar</div></div>' +
    '<div class="kpi"><small>Medali dibagikan</small><b><span class="med g">' + r.emas + '</span> <span class="med s">' + r.perak + '</span> <span class="med b">' + r.perunggu + '</span></b><div class="muted" style="font-size:12px">emas • perak • perunggu</div></div>' +
    '<div class="kpi"><small>Temuan kroscek</small><b><span' + (r.err ? ' style="color:var(--danger)"' : '') + '>' + r.err + '</span> <span class="muted" style="font:600 16px Inter">perbaiki</span></b><div class="muted" style="font-size:12px">' + r.warn + ' perlu diperiksa • ' + r.info + ' info</div></div>' +
    '<div class="kpi"><small>Sudah dikroscek</small><b>' + r.dicek + ' <span class="muted" style="font:600 16px Inter">/ ' + r.berjuara + '</span></b><div class="muted" style="font-size:12px">' + (r.berubah ? '<span style="color:var(--danger)">' + r.berubah + ' podium berubah — cek ulang</span>' : 'nomor yang sudah ada juaranya') + '</div></div></div>' +
    '<div class="tabs" role="tablist">' + [['daftar', 'Daftar juara', 'list-ol'], ['rekap', 'Rekap medali', 'bar-chart-line'], ['temuan', 'Temuan kroscek', 'clipboard2-check']].map(t =>
      '<button role="tab" aria-selected="' + (s.tab === t[0]) + '" class="' + (s.tab === t[0] ? 'on' : '') + '" data-act="juTab" data-v="' + t[0] + '">' + ic(t[2]) + ' ' + t[1] +
      (t[0] === 'temuan' && (r.err + r.warn) ? ' <span class="pill ' + (r.err ? 'pill-bad' : 'pill-warn') + '" style="height:20px">' + (r.err + r.warn) + '</span>' : '') + '</button>').join('') + '</div><div id="juBody"></div>';
}
function juBadan() {
  const b = $('#juBody'), s = S.ju; if (!b || !s.d) return;
  b.innerHTML = s.tab === 'daftar' ? juDaftar() : s.tab === 'rekap' ? juRekap() : juTemuan();
  if (s.tab === 'daftar') juList(); else if (s.tab === 'rekap') juRekapList(); else juTemuanList();
}
ACT.juTab = el => { S.ju.tab = el.dataset.v; juRender(); };
ACT.juPg = el => { const s = S.ju, w = el.dataset.w, p = +el.dataset.p; if (w === 'd') { s.page = p; juList(); } else if (w === 'r') { s.rpage = p; juRekapList(); } else { s.tpage = p; juTemuanList(); } const t = $('#juBody'); if (t) t.scrollIntoView({ block: 'start' }); };
function juPager(w, page, total) {
  const pages = Math.max(1, Math.ceil(total / JU_PER)); if (pages < 2) return '';
  return '<div class="pager" style="display:flex;gap:6px;align-items:center;justify-content:center;margin:12px 0;flex-wrap:wrap"><button class="btn-sk btn-ghost btn-sm" data-act="juPg" data-w="' + w + '" data-p="' + Math.max(1, page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>' + ic('chevron-left') + ' Sebelumnya</button><span class="muted">Halaman ' + page + ' dari ' + pages + '</span><button class="btn-sk btn-ghost btn-sm" data-act="juPg" data-w="' + w + '" data-p="' + Math.min(pages, page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>Berikutnya ' + ic('chevron-right') + '</button></div>';
}

/* ── Tab 1: daftar juara ── */
const JU_FILTER = [['berjuara', 'Sudah ada juara'], ['semua', 'Semua nomor'], ['err', 'Perlu diperbaiki'], ['warn', 'Perlu diperiksa'], ['belumcek', 'Belum dikroscek'], ['sudahcek', 'Sudah dikroscek'], ['berubah', 'Podium berubah sesudah dikroscek'], ['belum', 'Juara belum ditetapkan'], ['kosong', 'Belum ada pendaftar']];
function juDaftar() {
  const s = S.ju, d = s.d, cabs = {}; d.nomor.forEach(n => { cabs[n.caborId] = n.cabor; });
  return '<div class="ju-bar"><div class="fld" style="flex:2 1 220px"><label for="juQ">Cari nomor / atlet / sekolah</label><input id="juQ" class="in" type="search" data-in="juQ" value="' + esc(s.q) + '" placeholder="mis. Tandoku, Budi, SDN 01"></div>' +
    '<div class="fld"><label for="juCab">Cabor</label><select id="juCab" class="in" data-ch="juCab">' + selOpts(Object.keys(cabs).map(k => [k, cabs[k]]), s.cab, 'Semua cabor') + '</select></div>' +
    '<div class="fld"><label for="juSt">Tampilkan</label><select id="juSt" class="in" data-ch="juSt">' + selOpts(JU_FILTER, s.st, '') + '</select></div></div>' +
    '<div id="juOnly"></div><div id="juBulk"></div><div id="juList"></div>';
}
INP.juQ = debounce(el => { S.ju.q = el.value; S.ju.page = 1; juList(); }, 150);
INP.juCab = el => { S.ju.cab = el.value; S.ju.page = 1; juList(); };
INP.juSt = el => { S.ju.st = el.value; S.ju.page = 1; juList(); };
function juRows() {
  const s = S.ju, d = s.d; if (!d) return [];
  if (s.only) return d.nomor.filter(n => n.id === s.only);
  const q = s.q.trim().toLowerCase();
  return d.nomor.filter(n => {
    if (s.cab && n.caborId !== s.cab) return false;
    if (q && juHay(n).indexOf(q) < 0) return false;
    const ada = n.podium.length > 0;
    switch (s.st) {
      case 'berjuara': return ada;
      case 'err': return n.err > 0;
      case 'warn': return ada && !n.err && n.warn > 0;
      case 'belumcek': return ada && !n.cek;
      case 'sudahcek': return !!n.cek && !n.cek.berubah;
      case 'berubah': return !!n.cek && n.cek.berubah;
      case 'belum': return n.status === 'belum';
      case 'kosong': return n.status === 'kosong';
      default: return true;
    }
  });
}
function juFlag(e) {
  const ag = e.anggota, nyata = ag.filter(a => !a.hilang), f = [], n = { '': 0, ditolak: 0, menunggu: 0 };
  if (ag.some(a => a.hilang)) f.push(juPill('pill-bad', 'Atlet tidak ada'));
  nyata.forEach(a => { if (a.reg !== 'disetujui') n[a.reg || '']++; });
  if (n['']) f.push(juPill('pill-bad', 'Belum terdaftar' + (ag.length > 1 ? ' ×' + n[''] : '')));
  if (n.ditolak) f.push(juPill('pill-bad', 'Ditolak' + (ag.length > 1 ? ' ×' + n.ditolak : '')));
  if (n.menunggu) f.push(juPill('pill-warn', 'Menunggu' + (ag.length > 1 ? ' ×' + n.menunggu : '')));
  const sc = { ada: 0, beda: 0, belum: 0 }; nyata.forEach(a => { sc[a.sert || 'belum']++; });
  if (sc.beda) f.push(juPill('pill-warn', 'Sertifikat beda')); else if (sc.belum) f.push(juPill('pill-gray', 'Belum bersertifikat')); else if (nyata.length) f.push(juPill('pill-ok', 'Bersertifikat'));
  return f.length ? '<div class="ju-fl">' + f.join('') + '</div>' : '';
}
function juPod(n, r) {
  const es = n.podium.filter(e => e.rank === r);
  if (!es.length) return '<span class="muted">—</span>';
  return es.map(e => '<div class="ju-ent"><b>' + esc(e.nama) + '</b>' + (e.tim ? ' ' + juPill('pill-up', 'tim') : '') + (e.tm ? ' ' + juPill('pill-gray', 'tanpa medali') : '') + '<div class="muted">' + esc([e.sekolah, e.dojo].filter(Boolean).join(' • ') || '—') + (e.nilai ? ' • nilai ' + esc(e.nilai) : '') + '</div>' + juFlag(e) + '</div>').join('');
}
function juCekSel(n) {
  if (!n.podium.length) return '<span class="muted">—</span>';
  const c = n.cek;
  if (!c) return '<button class="btn-sk btn-navy btn-sm" data-act="juTandai1" data-id="' + esc(n.id) + '" aria-label="Tandai sudah dikroscek: ' + esc(n.nama) + '">' + ic('check2-square') + ' Tandai</button>';
  return (c.berubah ? juPill('pill-bad', ic('exclamation-triangle') + ' Podium berubah') : juPill('pill-ok', ic('check2-circle') + ' Sudah dikroscek')) +
    '<div class="muted" style="font-size:12px;margin-top:3px">' + esc(c.oleh) + ' • ' + esc(String(c.waktu).slice(0, 16)) + (c.catatan ? '<br>' + esc(c.catatan) : '') + '</div>' +
    '<div class="ju-fl"><button class="btn-sk ' + (c.berubah ? 'btn-navy' : 'btn-ghost') + ' btn-sm" data-act="juTandai1" data-id="' + esc(n.id) + '">' + (c.berubah ? 'Tandai ulang' : 'Perbarui') + '</button><button class="btn-sk btn-ghost btn-sm" data-act="juBatal1" data-id="' + esc(n.id) + '">Batalkan</button></div>';
}
function juDetail(n) {
  const t = S.ju.d.temuan.filter(x => x.katId === n.id);
  return '<tr class="ju-det"><td colspan="7" data-l="">' + (!t.length ? '<span class="muted">' + ic('check2-circle') + ' Tidak ada temuan untuk nomor ini.</span>' :
    t.map(x => '<div class="ju-tm ' + x.tingkat + '"><div>' + juPill(JU_TG[x.tingkat][0], JU_TG[x.tingkat][1]) + ' <b>' + esc(juKodeNama(x.kode)) + '</b></div><div>' + esc(x.rincian) + '</div><div class="muted" style="font-size:12px">' + esc((JU_KODE[x.kode] || ['', ''])[1]) + '</div></div>').join('')) + '</td></tr>';
}
function juBaris(n) {
  const s = S.ju, st = JU_ST[n.status] || JU_ST.kosong, ada = n.podium.length > 0, buka = !!s.open[n.id], tm = n.err + n.warn;
  return '<tr data-who="' + esc(n.nama) + '"><td data-l="">' + (ada ? '<input type="checkbox" data-ch="juPil" data-id="' + esc(n.id) + '"' + (s.pilih[n.id] ? ' checked' : '') + ' aria-label="Pilih ' + esc(n.nama) + '">' : '') + '</td>' +
    '<td data-l="Nomor"><div style="text-align:left">' + cabPill((IX.cab || {})[n.caborId]) + '<div><b>' + esc(n.nama) + '</b></div><div class="muted" style="font-size:12px">' + (n.grup ? esc(n.grup) + ' • ' : '') + n.peserta + ' peserta' + (n.entri !== n.peserta ? ' / ' + n.entri + ' tim' : '') + '</div>' + ((n.lain || []).length ? '<div class="muted" style="font-size:12px" title="' + esc(n.lain.map(x => x.rank + '. ' + x.nama).join('\n')) + '">+ ' + n.lain.length + ' peringkat ' + n.lain[0].rank + '–' + n.lain[n.lain.length - 1].rank + '</div>' : '') + '</div></td>' +
    [1, 2, 3].map(r => '<td data-l="Juara ' + r + '"><div class="ju-pod">' + juPod(n, r) + '</div></td>').join('') +
    '<td data-l="Status"><div class="ju-cell">' + juPill(st[0], st[1]) + (tm ? '<div style="margin-top:4px"><button class="link" data-act="juBuka" data-id="' + esc(n.id) + '" aria-expanded="' + buka + '">' + ic(buka ? 'chevron-up' : 'chevron-down') + ' ' + (n.err ? n.err + ' perbaiki' : '') + (n.err && n.warn ? ', ' : '') + (n.warn ? n.warn + ' periksa' : '') + '</button></div>' : (ada ? '<div style="margin-top:4px"><button class="link" data-act="juBuka" data-id="' + esc(n.id) + '" aria-expanded="' + buka + '">' + ic(buka ? 'chevron-up' : 'chevron-down') + ' rincian</button></div>' : '')) + '</div></td>' +
    '<td data-l="Kroscek"><div class="ju-cell">' + juCekSel(n) + '</div></td></tr>' + (buka ? juDetail(n) : '');
}
function juList() {
  const b = $('#juList'), s = S.ju; if (!b || !s.d) return;
  const l = juRows(), pages = Math.max(1, Math.ceil(l.length / JU_PER)); if (s.page > pages) s.page = pages;
  const o = $('#juOnly'); if (o) o.innerHTML = s.only ? '<div class="box-soft" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 10px">' + ic('funnel') + ' Menampilkan satu nomor saja. <button class="btn-sk btn-ghost btn-sm" data-act="juSemua">Tampilkan semua nomor</button></div>' : '';
  b.innerHTML = !l.length ? empty('search', 'Tidak ada nomor yang cocok dengan filter.') :
    '<div class="muted" style="font-size:13px;margin-bottom:8px">' + l.length + ' nomor' + (l.length !== s.d.nomor.length ? ' (dari ' + s.d.nomor.length + ')' : '') + '</div>' +
    '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt ju-t"><thead><tr><th style="width:36px"><input type="checkbox" data-ch="juPilSemua" aria-label="Pilih semua nomor yang tampil"></th><th>Nomor</th><th>' + ic('trophy-fill') + ' Juara 1</th><th>Juara 2</th><th>Juara 3</th><th>Status</th><th>Kroscek</th></tr></thead><tbody>' +
    l.slice((s.page - 1) * JU_PER, s.page * JU_PER).map(juBaris).join('') + '</tbody></table></div></div>' + juPager('d', s.page, l.length);
  juBulk();
}
function juBulk() {
  const b = $('#juBulk'), s = S.ju; if (!b) return;
  const ids = Object.keys(s.pilih).filter(k => s.pilih[k]), n = ids.length;
  b.innerHTML = n ? '<div class="ju-bulk"><b>' + n + ' nomor dipilih</b><button class="btn-sk btn-navy btn-sm" data-act="juTandai">' + ic('check2-square') + ' Tandai sudah dikroscek</button><button class="btn-sk btn-ghost btn-sm" data-act="juBatal">Batalkan tanda</button><button class="btn-sk btn-ghost btn-sm" data-act="juLepas">Lepas pilihan</button></div>' : '';
  const all = $('[data-ch="juPilSemua"]'); if (all) { const vis = juRows().filter(x => x.podium.length).slice((s.page - 1) * JU_PER, s.page * JU_PER); all.checked = vis.length > 0 && vis.every(x => s.pilih[x.id]); }
}
INP.juPil = el => { if (el.checked) S.ju.pilih[el.dataset.id] = true; else delete S.ju.pilih[el.dataset.id]; juBulk(); };
INP.juPilSemua = el => { const s = S.ju; juRows().filter(x => x.podium.length).slice((s.page - 1) * JU_PER, s.page * JU_PER).forEach(x => { if (el.checked) s.pilih[x.id] = true; else delete s.pilih[x.id]; }); juList(); };
ACT.juLepas = () => { S.ju.pilih = {}; juList(); };
ACT.juSemua = () => { S.ju.only = ''; S.ju.page = 1; juList(); };
ACT.juBuka = el => { const s = S.ju, id = el.dataset.id; s.open[id] = !s.open[id]; juList(); const b = $('[data-act="juBuka"][data-id="' + id + '"]'); if (b) b.focus(); };

/* ── Tandai / batalkan "sudah dikroscek" ── */
function juPilihIds() { return Object.keys(S.ju.pilih).filter(k => S.ju.pilih[k] && juNomor(k)); }
function juModalTandai(ids) {
  const ns = ids.map(juNomor).filter(Boolean); if (!ns.length) return;
  const err = ns.filter(n => n.err).length, ubah = ns.filter(n => n.cek && n.cek.berubah).length;
  S.ju.mIds = ns.map(n => n.id);
  modal('Tandai sudah dikroscek', '<p><b>' + ns.length + ' nomor</b> akan ditandai sudah dikroscek atas nama <b>' + esc((S.me && (S.me.nama || S.me.email)) || '') + '</b>.' + (ns.length === 1 ? '<br><span class="muted">' + esc(ns[0].nama) + '</span>' : '') + '</p>' +
    (err ? '<div class="box-soft" style="border-left:4px solid var(--red)">' + ic('exclamation-triangle') + ' ' + err + ' nomor masih punya temuan <b>Perbaiki</b>. Sebaiknya diperbaiki dulu; tandai hanya bila Anda yakin datanya sudah benar.</div>' : '') +
    (ubah ? '<div class="box-soft">' + ic('info-circle') + ' ' + ubah + ' nomor sebelumnya sudah ditandai, tetapi podiumnya berubah. Menandai ulang berarti Anda sudah memeriksa podium yang baru.</div>' : '') +
    '<div class="fld"><label for="juCat">Catatan (opsional)</label><input id="juCat" class="in" maxlength="200" placeholder="mis. cocok dengan berita acara pertandingan"></div>' +
    '<div class="sk-hint">Bila podium nomor ini diubah setelah ditandai, tanda otomatis berubah menjadi "Podium berubah" agar diperiksa ulang.</div>',
    { foot: '<button class="btn-sk btn-ghost" data-act="mclose">Batal</button><button class="btn-sk btn-green" data-act="juTandaiGo">' + ic('check2-square') + ' Tandai ' + ns.length + ' nomor</button>' });
}
ACT.juTandai = () => { const ids = juPilihIds(); if (!ids.length) { toast('Pilih nomor terlebih dahulu.', 'bad'); return; } juModalTandai(ids); };
ACT.juTandai1 = el => juModalTandai([el.dataset.id]);
ACT.juTandaiGo = el => {
  const s = S.ju, ids = s.mIds || [], cat = ($('#juCat') || {}).value || ''; if (!ids.length) return; const done = busy(el, 'Menyimpan…');
  persist('juara.tandai', { eventId: s.ev, items: ids.map(id => ({ kategoriId: id, catatan: cat })) }, { ok: r => { done(); closeModal(); toast(r.message, 'ok'); juTerapkan(r.data.cek); }, rollback: done });
};
function juBatalKirim(ids) {
  const s = S.ju; if (!ids.length) return;
  persist('juara.tandai', { eventId: s.ev, items: ids.map(id => ({ kategoriId: id, ok: false })) }, { ok: r => { toast(r.message, 'ok'); juTerapkan(r.data.cek); } });
}
ACT.juBatal = () => { const ids = juPilihIds().filter(id => juNomor(id).cek); if (!ids.length) { toast('Tidak ada nomor terpilih yang sudah ditandai.', 'bad'); return; } confirmBox('Batalkan tanda "sudah dikroscek" pada ' + ids.length + ' nomor?', () => juBatalKirim(ids), 'Ya, batalkan tanda'); };
ACT.juBatal1 = el => { const n = juNomor(el.dataset.id); if (!n) return; confirmBox('Batalkan tanda "sudah dikroscek" pada nomor "' + n.nama + '"?', () => juBatalKirim([n.id]), 'Ya, batalkan tanda'); };
/** Terapkan balasan server ke data yang sudah dimuat (tanpa memuat ulang seluruh rekap). */
function juTerapkan(cek) {
  const s = S.ju; if (!s.d) return;
  Object.keys(cek || {}).forEach(id => { const n = juNomor(id); if (n) n.cek = cek[id]; });
  s.pilih = {}; juRingkasHitung(); juRender();
}

/* ── Tab 2: rekap medali ── */
const JU_RK = [['sekolah', 'Sekolah'], ['dojo', 'Dojo'], ['atlet', 'Atlet'], ['cabor', 'Per cabor']];
function juRekap() {
  const s = S.ju, d = s.d, beda = d.temuan.filter(t => t.kode === 'MEDALI_BEDA'), adm = S.me && S.me.role === 'super';
  return '<div class="sk-hint" style="margin-bottom:10px">Angka di sini dihitung dengan cara yang sama seperti klasemen medali di situs publik (satu medali per nomor untuk sekolah dan dojo, tim beregu dihitung sekali).</div>' +
    (beda.length ? '<div class="box-soft" style="border-left:4px solid var(--red)">' + ic('exclamation-triangle') + ' <b>Klasemen di situs belum sinkron dengan podium.</b> ' + esc(beda[0].rincian) + (adm ? ' <button class="btn-sk btn-red btn-sm" data-act="juHitung">' + ic('arrow-repeat') + ' Hitung ulang klasemen medali</button>' : ' Minta Super Admin menekan "Hitung ulang klasemen medali".') + '</div>' :
      '<div class="box-soft" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' + ic('check2-circle') + ' Klasemen di situs sudah sesuai dengan podium.' + (adm ? ' <button class="btn-sk btn-ghost btn-sm" data-act="juHitung">' + ic('arrow-repeat') + ' Hitung ulang klasemen medali</button>' : '') + '</div>') +
    '<div class="ju-bar"><div class="seg" role="tablist" aria-label="Rekap menurut">' + JU_RK.map(t => '<button role="tab" class="' + (s.rk === t[0] ? 'on' : '') + '" aria-selected="' + (s.rk === t[0]) + '" data-act="juRk" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
    (s.rk === 'cabor' ? '' : '<div class="fld" style="flex:1 1 220px;margin:0"><label for="juRq" class="sr-only">Cari</label><input id="juRq" class="in" type="search" data-in="juRq" value="' + esc(s.rq) + '" placeholder="Cari nama…" aria-label="Cari nama"></div>') + '</div><div id="juRekapList"></div>';
}
ACT.juRk = el => { S.ju.rk = el.dataset.v; S.ju.rpage = 1; S.ju.rq = ''; juRender(); };
INP.juRq = debounce(el => { S.ju.rq = el.value; S.ju.rpage = 1; juRekapList(); }, 150);
ACT.juHitung = el => { const done = busy(el, 'Menghitung…'); persist('maint.run', { op: 'medali' }, { ok: r => { done(); toast(r.message || 'Klasemen medali dihitung ulang.', 'ok'); juMuat(); }, rollback: done }); };
function juPeringkat(l) { let prev = null, no = 0; return l.map((x, i) => { if (!prev || x.emas !== prev.emas || x.perak !== prev.perak || x.perunggu !== prev.perunggu) no = i + 1; prev = x; return Object.assign({ _no: no }, x); }); }
function juRekapList() {
  const b = $('#juRekapList'), s = S.ju; if (!b || !s.d) return;
  const jenis = s.rk, R = s.d.rekap;
  if (jenis === 'cabor') {
    b.innerHTML = !R.cabor.length ? empty('trophy', 'Belum ada nomor.') : '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Cabor</th><th class="r">Nomor</th><th class="r">Sudah ada juara</th><th class="r">Emas</th><th class="r">Perak</th><th class="r">Perunggu</th></tr></thead><tbody>' +
      R.cabor.map(c => '<tr><td data-l="Cabor"><b>' + esc(c.nama) + '</b></td><td class="r tab-num" data-l="Nomor">' + c.nomor + '</td><td class="r tab-num" data-l="Sudah ada juara">' + c.berjuara + '</td><td class="r tab-num" data-l="Emas"><span class="med g">' + c.emas + '</span></td><td class="r tab-num" data-l="Perak"><span class="med s">' + c.perak + '</span></td><td class="r tab-num" data-l="Perunggu"><span class="med b">' + c.perunggu + '</span></td></tr>').join('') + '</tbody></table></div></div>' +
      '<div class="muted" style="font-size:12px;margin-top:6px">Angka per cabor menghitung jumlah podium (satu tim beregu = satu medali), bukan jumlah atlet.</div>';
    return;
  }
  const q = s.rq.trim().toLowerCase(), all = juPeringkat(R[jenis]), l = q ? all.filter(x => String(x.nama).toLowerCase().indexOf(q) >= 0) : all, pages = Math.max(1, Math.ceil(l.length / JU_PER)); if (s.rpage > pages) s.rpage = pages;
  b.innerHTML = !all.length ? empty('trophy', 'Belum ada medali yang tercatat untuk event ini.') : !l.length ? empty('search', 'Tidak ada yang cocok.') :
    '<div class="muted" style="font-size:13px;margin-bottom:8px">' + l.length + ' ' + (jenis === 'atlet' ? 'atlet' : jenis) + ' peraih medali</div><div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th style="width:56px">#</th><th>' + (jenis === 'atlet' ? 'Atlet' : jenis === 'dojo' ? 'Dojo' : 'Sekolah') + '</th><th class="r">Emas</th><th class="r">Perak</th><th class="r">Perunggu</th><th class="r">Total</th><th class="r">Poin</th></tr></thead><tbody>' +
    l.slice((s.rpage - 1) * JU_PER, s.rpage * JU_PER).map(x => '<tr><td data-l="Peringkat"><span class="rank' + (x._no <= 3 ? ' g' + x._no : '') + '">' + x._no + '</span></td><td data-l="' + (jenis === 'atlet' ? 'Atlet' : jenis === 'dojo' ? 'Dojo' : 'Sekolah') + '"><b>' + esc(x.nama) + '</b></td><td class="r tab-num" data-l="Emas"><span class="med g">' + x.emas + '</span></td><td class="r tab-num" data-l="Perak"><span class="med s">' + x.perak + '</span></td><td class="r tab-num" data-l="Perunggu"><span class="med b">' + x.perunggu + '</span></td><td class="r tab-num" data-l="Total">' + x.total + '</td><td class="r tab-num" data-l="Poin">' + x.poin + '</td></tr>').join('') + '</tbody></table></div></div>' + juPager('r', s.rpage, l.length);
}

/* ── Tab 3: temuan kroscek ── */
function juTemuan() {
  const s = S.ju, d = s.d, r = d.ringkas, kode = {}; d.temuan.forEach(t => { kode[t.kode] = (kode[t.kode] || 0) + 1; });
  return '<div class="ju-bar"><div class="seg" role="tablist" aria-label="Tingkat temuan">' + [['', 'Semua (' + d.temuan.length + ')'], ['err', 'Perbaiki (' + r.err + ')'], ['warn', 'Periksa (' + r.warn + ')'], ['info', 'Info (' + r.info + ')']].map(t => '<button role="tab" class="' + (s.tl === t[0] ? 'on' : '') + '" aria-selected="' + (s.tl === t[0]) + '" data-act="juTl" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
    '<div class="fld" style="flex:1 1 240px;margin:0"><label for="juTk" class="sr-only">Jenis temuan</label><select id="juTk" class="in" data-ch="juTk" aria-label="Jenis temuan">' + selOpts(Object.keys(kode).sort((a, b) => ['err', 'warn', 'info'].indexOf(JU_TINGKAT(a)) - ['err', 'warn', 'info'].indexOf(JU_TINGKAT(b)) || a.localeCompare(b)).map(k => [k, juKodeNama(k) + ' (' + kode[k] + ')']), s.tk, 'Semua jenis temuan') + '</select></div></div>' +
    '<div id="juTemuanList"></div>' +
    '<details class="faq-g" style="margin-top:14px"><summary><b>Arti setiap temuan</b></summary><div class="tbl-scroll"><table class="t"><thead><tr><th>Tingkat</th><th>Temuan</th><th>Artinya &amp; yang perlu dilakukan</th></tr></thead><tbody>' +
    Object.keys(JU_KODE).sort((a, b) => ['err', 'warn', 'info'].indexOf(JU_TINGKAT(a)) - ['err', 'warn', 'info'].indexOf(JU_TINGKAT(b))).map(k => '<tr><td>' + juPill(JU_TG[JU_TINGKAT(k)][0], JU_TG[JU_TINGKAT(k)][1]) + '</td><td><b>' + esc(JU_KODE[k][0]) + '</b></td><td>' + esc(JU_KODE[k][1]) + '</td></tr>').join('') + '</tbody></table></div></details>';
}
const JU_TK_MAP = { YATIM_ATLET: 'err', YATIM_NOMOR: 'err', PERINGKAT_ANEH: 'err', GANDA_PERINGKAT: 'err', PODIUM_BOLONG: 'err', BELUM_TERDAFTAR: 'err', BERKAS_DITOLAK: 'err', JK_BEDA: 'err', MEDALI_BEDA: 'err', BELUM_JUARA: 'warn', PODIUM_KURANG: 'warn', JUARA_KEMBAR: 'warn', BERKAS_MENUNGGU: 'warn', DATA_KURANG: 'warn', SKOR_BEDA: 'warn', SERTIF_BEDA: 'warn', SERTIF_YATIM: 'warn', SERTIF_BELUM: 'info' };
function JU_TINGKAT(k) { return JU_TK_MAP[k] || 'info'; }
ACT.juTl = el => { S.ju.tl = el.dataset.v; S.ju.tpage = 1; juRender(); };
INP.juTk = el => { S.ju.tk = el.value; S.ju.tpage = 1; juTemuanList(); };
function juTemuanData() {
  const s = S.ju, ord = { err: 0, warn: 1, info: 2 };
  return s.d.temuan.filter(t => (!s.tl || t.tingkat === s.tl) && (!s.tk || t.kode === s.tk)).sort((a, b) => ord[a.tingkat] - ord[b.tingkat] || a.kode.localeCompare(b.kode) || String(a.nomor).localeCompare(String(b.nomor)));
}
function juTemuanList() {
  const b = $('#juTemuanList'), s = S.ju; if (!b || !s.d) return;
  const l = juTemuanData(), pages = Math.max(1, Math.ceil(l.length / JU_PER)); if (s.tpage > pages) s.tpage = pages;
  b.innerHTML = !s.d.temuan.length ? '<div class="empty">' + ic('check2-circle') + '<div>Tidak ada temuan. Data juara tampak bersih.</div></div>' : !l.length ? empty('search', 'Tidak ada temuan untuk filter ini.') :
    '<div class="muted" style="font-size:13px;margin-bottom:8px">' + l.length + ' temuan</div><div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt"><thead><tr><th>Tingkat</th><th>Temuan</th><th>Nomor</th><th>Rincian</th><th></th></tr></thead><tbody>' +
    l.slice((s.tpage - 1) * JU_PER, s.tpage * JU_PER).map(t => '<tr><td data-l="Tingkat">' + juPill(JU_TG[t.tingkat][0], JU_TG[t.tingkat][1]) + '</td><td data-l="Temuan"><b>' + esc(juKodeNama(t.kode)) + '</b></td><td data-l="Nomor">' + (t.nomor ? esc(t.nomor) : '<span class="muted">Seluruh event</span>') + '</td><td data-l="Rincian" style="text-align:left">' + esc(t.rincian) + '</td><td data-l="">' + (t.katId ? '<button class="btn-sk btn-ghost btn-sm" data-act="juLihat" data-id="' + esc(t.katId) + '">' + ic('box-arrow-up-right') + ' Lihat nomor</button>' : '<button class="btn-sk btn-ghost btn-sm" data-act="juKeRekap">' + ic('bar-chart-line') + ' Lihat rekap</button>') + '</td></tr>').join('') + '</tbody></table></div></div>' + juPager('t', s.tpage, l.length);
}
ACT.juLihat = el => { const s = S.ju, id = el.dataset.id; if (!juNomor(id)) return; s.tab = 'daftar'; s.only = id; s.open[id] = true; s.page = 1; juRender(); };
ACT.juKeRekap = () => { S.ju.tab = 'rekap'; juRender(); };

/* ── Ekspor Excel & cetak ── */
const juKode = () => String((S.ju.d.event || {}).Kode || (S.ju.d.event || {}).ID || 'event').toLowerCase();
function juBarisFlat() {
  const rows = [];
  S.ju.d.nomor.forEach(n => {
    n.podium.forEach(e => e.anggota.forEach(a => rows.push({
      Cabor: n.cabor, Kode: n.kode, Nomor: n.nama, Peringkat: e.rank, 'Nama atlet': a.nama, JK: a.jk || '', Sekolah: a.sekolah || '', Dojo: a.dojo || '', Tim: e.tim ? 'ya' : '',
      Nilai: e.nilai || '', Medali: e.tm ? 'tidak (juara 3 tanpa medali)' : 'ya', Pendaftaran: a.hilang ? 'Atlet tidak ada' : juRegT(a.reg), Sertifikat: a.hilang ? '' : juSertT(a.sert), 'Status nomor': (JU_ST[n.status] || JU_ST.kosong)[1],
      'Dikroscek oleh': n.cek ? n.cek.oleh : '', 'Waktu kroscek': n.cek ? n.cek.waktu : '', 'Catatan kroscek': n.cek ? n.cek.catatan : '', 'Podium berubah': n.cek && n.cek.berubah ? 'ya' : ''
    })));
    (n.lain || []).forEach(e => rows.push({ Cabor: n.cabor, Kode: n.kode, Nomor: n.nama, Peringkat: e.rank, 'Nama atlet': e.nama, Sekolah: e.sekolah || '', Tim: e.tim ? 'ya' : '', Nilai: e.nilai || '', Medali: 'tidak (peringkat 4 dst.)', 'Status nomor': (JU_ST[n.status] || JU_ST.kosong)[1] }));
  });
  return rows;
}
ACT.juXls = async el => {
  const s = S.ju; if (!s.d) return; const done = busy(el, 'Menyiapkan…');
  try {
    const R = s.d.rekap, med = l => juPeringkat(l).map(x => ({ '#': x._no, Nama: x.nama, Emas: x.emas, Perak: x.perak, Perunggu: x.perunggu, Total: x.total, Poin: x.poin }));
    await xlsx('daftar-juara-' + juKode() + '.xlsx', [
      ['Daftar Juara', juBarisFlat()], ['Rekap Sekolah', med(R.sekolah)], ['Rekap Dojo', med(R.dojo)], ['Rekap Atlet', med(R.atlet)],
      ['Rekap Cabor', R.cabor.map(c => ({ Cabor: c.nama, Nomor: c.nomor, 'Sudah ada juara': c.berjuara, Emas: c.emas, Perak: c.perak, Perunggu: c.perunggu }))],
      ['Temuan', s.d.temuan.map(t => ({ Tingkat: JU_TG[t.tingkat][1], Temuan: juKodeNama(t.kode), Nomor: t.nomor || 'Seluruh event', Rincian: t.rincian }))]
    ]);
    toast('Excel daftar juara diunduh.', 'ok');
  } catch (e) { toast('Gagal membuat Excel: ' + e.message, 'bad'); }
  finally { done(); }
};
ACT.juCetak = () => {
  const s = S.ju; if (!s.d) return; const d = s.d, e = (S.a.Event || []).find(x => x.ID === s.ev) || d.event, cab = {};
  d.nomor.filter(n => n.podium.length).forEach(n => { (cab[n.cabor] = cab[n.cabor] || []).push(n); });
  const sel = (n, r) => n.podium.filter(x => x.rank === r).map(x => '<div><b>' + esc(x.nama) + '</b><br><span class="muted">' + esc([x.sekolah, x.dojo].filter(Boolean).join(' • ')) + '</span></div>').join('') || '—';
  const medT = (judul, l) => !l.length ? '' : '<h2>' + judul + '</h2><table><thead><tr><th>#</th><th>Nama</th><th class="r">Emas</th><th class="r">Perak</th><th class="r">Perunggu</th><th class="r">Total</th></tr></thead><tbody>' + juPeringkat(l).map(x => '<tr><td>' + x._no + '</td><td>' + esc(x.nama) + '</td><td class="r">' + x.emas + '</td><td class="r">' + x.perak + '</td><td class="r">' + x.perunggu + '</td><td class="r">' + x.total + '</td></tr>').join('') + '</tbody></table>';
  const mslh = d.temuan.filter(t => t.tingkat !== 'info');
  const html = phead(e, 'Daftar & Rekap Juara') + '<div class="muted">Dicetak ' + esc(nowId()) + ' • ' + d.ringkas.berjuara + ' dari ' + d.ringkas.nomor + ' nomor sudah ada juara • ' + d.ringkas.emas + ' emas, ' + d.ringkas.perak + ' perak, ' + d.ringkas.perunggu + ' perunggu</div>' +
    Object.keys(cab).sort().map(c => '<h2>' + esc(c) + '</h2><table><thead><tr><th>Nomor</th><th>Juara 1</th><th>Juara 2</th><th>Juara 3</th><th>Kroscek</th></tr></thead><tbody>' + cab[c].map(n => '<tr><td><b>' + esc(n.nama) + '</b></td><td>' + sel(n, 1) + '</td><td>' + sel(n, 2) + '</td><td>' + sel(n, 3) + '</td><td>' + (n.cek ? (n.cek.berubah ? 'Podium berubah' : '✓ ' + esc(n.cek.oleh)) : '') + '</td></tr>').join('') + '</tbody></table>').join('') +
    '<div class="pb"></div>' + medT('Klasemen medali sekolah', d.rekap.sekolah) + medT('Klasemen medali dojo', d.rekap.dojo) +
    (mslh.length ? '<h2>Temuan yang perlu ditindaklanjuti (' + mslh.length + ')</h2><table><thead><tr><th>Tingkat</th><th>Temuan</th><th>Nomor</th><th>Rincian</th></tr></thead><tbody>' + mslh.slice(0, 200).map(t => '<tr><td>' + esc(JU_TG[t.tingkat][1]) + '</td><td>' + esc(juKodeNama(t.kode)) + '</td><td>' + esc(t.nomor || 'Seluruh event') + '</td><td>' + esc(t.rincian) + '</td></tr>').join('') + '</tbody></table>' : '') +
    '<table style="margin-top:28px"><tbody><tr><td style="height:70px;width:50%">Dikroscek oleh:<br><br><br>(................................)</td><td>Disahkan oleh:<br><br><br>(................................)</td></tr></tbody></table>';
  printHtml('Daftar & Rekap Juara', html, 'daftar-juara-' + juKode() + '.html');
};
const nowId = () => new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });

/* ── ganti akun: kosongkan data lama ── */
const _juLogout = ACT.logout; ACT.logout = function (el) { S.ju = juBaru(); return _juLogout.apply(this, arguments); };
/* ══ v5.4.0 — CEK PESERTA (nama peserta, total peserta, dan edit data peserta) ══
 * Menu admin untuk Super Admin, Operator Skor, dan Verifikator Berkas. Semua penyaringan, hitungan, dan halaman dihitung di server
 * (peserta.cek / peserta.rekap), sehingga tetap ringan untuk puluhan ribu atlet:
 *   • Ringkasan angka: total atlet terdaftar, disetujui/menunggu/ditolak/belum daftar, putra/putri, entri nomor, kontingen, sekolah, dojo, official.
 *   • Daftar nama peserta + filter (nama/NIK/sekolah, status, JK, kondisi data, nomor, cabor) — tanpa menampilkan NIK/HP di daftar.
 *   • Rekap per sekolah / dojo / kontingen / nomor / cabor / wilayah / tingkat / jenis kelamin; klik "Lihat atlet" untuk menelusuri.
 *   • Lihat & ubah data peserta: validasi sama dengan pendaftaran, "Periksa perubahan" (dampak ke nomor, tim, ID card, medali) sebelum disimpan.
 */
const PC_ST = { disetujui: ['pill-ok', 'Disetujui'], menunggu: ['pill-warn', 'Menunggu'], ditolak: ['pill-bad', 'Ditolak'], belum: ['pill-gray', 'Belum daftar'] };
const PC_STATUS = [['daftar', 'Terdaftar (disetujui + menunggu)'], ['disetujui', 'Disetujui'], ['menunggu', 'Menunggu verifikasi'], ['ditolak', 'Ditolak'], ['belum', 'Belum mendaftar'], ['', 'Semua data induk']];
const PC_KOND = [['bio', 'Biodata kurang'], ['berkas', 'Berkas kurang'], ['lengkap', 'Biodata & berkas lengkap'], ['ganda', 'Kemungkinan data ganda'], ['ubah', 'Ada pengajuan perubahan']];
const PC_URUT = [['nama', 'Nama A–Z'], ['sekolah', 'Sekolah'], ['status', 'Status'], ['terbaru', 'Terbaru ditambahkan']];
const PC_GRUP = [['sekolah', 'Sekolah'], ['dojo', 'Dojo'], ['akun', 'Kontingen'], ['nomor', 'Nomor'], ['cabor', 'Cabor'], ['wilayah', 'Wilayah'], ['tingkat', 'Tingkat'], ['jk', 'Jenis kelamin']];
const PC_PERS = [[25, '25 / halaman'], [50, '50 / halaman'], [100, '100 / halaman'], [200, '200 / halaman']];
const PC_RPER = 50;
/* [kunci, label, jenis, maks, petunjuk] — urutan sama dengan formulir ubah */
const PC_FORM = [
  ['Identitas', [['Nama', 'Nama lengkap', 'text', 100], ['NIK', 'NIK (16 digit)', 'num', 16], ['NISN', 'NISN (10 digit)', 'num', 10], ['NIKKenshi', 'No. KTA / ID anggota federasi', 'text', 40],
    ['TempatLahir', 'Tempat lahir', 'text', 60], ['TglLahir', 'Tanggal lahir', 'date'], ['JK', 'Jenis kelamin', 'jk']]],
  ['Sekolah & klub', [['Tingkat', 'Tingkat sekolah', 'tingkat'], ['Kelas', 'Kelas (1–12)', 'num', 2], ['SekolahNama', 'Nama sekolah', 'text', 120], ['Wilayah', 'Wilayah / kota sekolah', 'text', 60],
    ['DojoNama', 'Dojo / klub', 'text', 120], ['Sabuk', 'Tingkatan / sabuk (mis. Kyu 5)', 'text', 20], ['Berat', 'Berat badan (kg)', 'dec', 6]]],
  ['Kontak', [['Telp', 'No. HP atlet', 'tel', 20], ['NamaOrtu', 'Nama orang tua / wali', 'text', 100], ['TelpOrtu', 'No. HP orang tua / wali', 'tel', 20], ['Email', 'Email', 'email', 120]]]
];
function pcBaru() { return { ev: '', uid: '', tab: 'daftar', d: null, loading: false, err: '', seq: 0, t: 0, q: '', status: 'daftar', jk: '', kond: '', nomorId: '', caborId: '', urut: 'nama', sp: null, hal: 1, per: 50,
  rk: 'sekolah', rd: null, rdG: '', rdEv: null, rLoad: false, rErr: '', rseq: 0, rq: '', rhal: 1, det: null }; }
S.pc = pcBaru();
const pcRender = () => { if (S.view === 'a-peserta') mount('a-peserta', true); };
const pcN = n => Number(n || 0).toLocaleString('id-ID');
const pcPill = (kls, t, x) => '<span class="pill ' + kls + '"' + (x ? ' ' + x : '') + '>' + t + '</span>';
const pcJk = jk => jk === 'L' ? 'Putra' : jk === 'P' ? 'Putri' : '—';

/* ── Rute & menu ── */
ROUTES['a-peserta'] = {
  admin: true, roles: ['super', 'pengisi', 'pengecek'], title: 'Cek Peserta', keep: true,
  onShow() {
    const uid = S.me ? S.me.email : '';
    if (S.pc.uid !== uid) { S.pc = pcBaru(); S.pc.uid = uid; }
    const s = S.pc; if (!s.ev && !s.d) s.ev = (activeEvent() || {}).ID || '';
    if (!s.loading && (!s.d || Date.now() - s.t > 60000)) pcMuat(); else pcRender();
  },
  render(el) {
    const s = S.pc;
    el.innerHTML = '<div class="adm-h"><div><h1>Cek peserta</h1><div class="muted">Lihat nama &amp; total peserta, telusuri per sekolah / dojo / nomor, dan perbaiki data peserta bila ada kesalahan isian.</div></div>' +
      '<div class="adm-actions"><button class="btn-sk btn-ghost" data-act="pcSegar"' + (s.loading ? ' disabled' : '') + '>' + ic('arrow-clockwise') + ' Segarkan</button>' +
      '<button class="btn-sk btn-ghost" data-act="pcCetak"' + (!s.d ? ' disabled' : '') + '>' + ic('printer') + ' Cetak</button>' +
      '<button class="btn-sk btn-green" data-act="pcXls"' + (!s.d ? ' disabled' : '') + '>' + ic('file-earmark-spreadsheet') + ' Unduh Excel</button></div></div>' +
      '<div class="ju-bar"><div class="fld"><label for="pcEv">Event</label><select id="pcEv" class="in" data-ch="pcEv">' + selOpts(evOpts(), s.ev, 'Semua event') + '</select></div></div>' +
      '<div id="pcMain" aria-live="polite">' + pcIsi() + '</div>';
    pcBadan();
  }
};
if (!ADM_MENU.some(m => m[0] === 'a-peserta')) { const i = ADM_MENU.findIndex(m => m[0] === 'a-master'); ADM_MENU.splice(i < 0 ? ADM_MENU.length : i + 1, 0, ['a-peserta', 'Cek Peserta', 'person-lines-fill', ['super', 'pengisi', 'pengecek']]); }

/* ── Parameter & pemuatan daftar ── */
function pcParam(x) {
  const s = S.pc, p = { eventId: s.ev, q: s.q, status: s.status, jk: s.jk, nomorId: s.nomorId, caborId: s.caborId, urut: s.urut, hal: s.hal, per: s.per };
  const k = s.kond; if (k === 'bio') p.bio = 'kurang'; else if (k === 'berkas') p.berkas = 'kurang'; else if (k === 'lengkap') { p.bio = 'lengkap'; p.berkas = 'lengkap'; } else if (k === 'ganda') p.ganda = true; else if (k === 'ubah') p.ubah = true;
  if (s.sp) p[s.sp.k] = s.sp.v;
  return Object.assign(p, x || {});
}
async function pcMuat() {
  const s = S.pc, my = ++s.seq; s.loading = true; s.err = '';
  if (!s.d) pcRender(); else pcBusy(true);
  try {
    const r = await api('peserta.cek', pcParam());
    if (S.pc !== s || my !== s.seq) return;                       // filter diganti / sesi berganti saat memuat
    s.loading = false;
    if (r && r.success) { s.d = r.data; s.hal = r.data.hal; s.t = Date.now(); s.err = ''; } else s.err = (r && r.message) || 'Gagal memuat daftar peserta.';
  } catch (e) { if (S.pc !== s || my !== s.seq) return; s.loading = false; s.err = e.message; }
  if (S.view !== 'a-peserta') return;
  if (s.tab === 'daftar' && $('#pcList')) { pcKpiIsi(); pcList(); pcBusy(false); } else pcRender();
}
function pcBusy(on) { const b = $('#pcList'); if (b) { b.classList.toggle('pc-busy', !!on); b.setAttribute('aria-busy', on ? 'true' : 'false'); } }
INP.pcEv = el => { const s = S.pc; s.ev = el.value; s.nomorId = ''; s.caborId = ''; s.hal = 1; s.rd = null; s.d = null; pcMuat(); };
ACT.pcSegar = () => { const s = S.pc; if (s.loading) return; s.rd = null; pcMuat(); };

/* ── Isi utama: ringkasan + tab ── */
function pcIsi() {
  const s = S.pc, d = s.d;
  if (s.loading && !d) return '<div class="kpis pc-kpis" style="margin-bottom:14px">' + '<div class="skel" style="height:92px"></div>'.repeat(5) + '</div><div class="skel" style="height:260px"></div>';
  if (s.err && !d) return '<div class="card-sk edge-red"><p class="err-t">' + ic('exclamation-triangle') + ' ' + esc(s.err) + '</p><button class="btn-sk btn-navy" data-act="pcSegar">' + ic('arrow-clockwise') + ' Coba lagi</button></div>';
  if (!d) return '';
  return '<div id="pcKpi">' + pcKpi() + '</div><div class="tabs" role="tablist">' + [['daftar', 'Daftar peserta', 'list-ul'], ['rekap', 'Rekap', 'bar-chart-line']].map(t =>
    '<button role="tab" aria-selected="' + (s.tab === t[0]) + '" class="' + (s.tab === t[0] ? 'on' : '') + '" data-act="pcTab" data-v="' + t[0] + '">' + ic(t[2]) + ' ' + t[1] + '</button>').join('') + '</div><div id="pcBody"></div>';
}
function pcKpi() {
  const d = S.pc.d, r = d.ringkas, ev = d.event, tanpaJk = r.atlet - r.putra - r.putri;
  const k = (judul, nilai, sub) => '<div class="kpi"><small>' + judul + '</small><b>' + nilai + '</b><div class="muted" style="font-size:12px">' + sub + '</div></div>';
  return '<div class="kpis pc-kpis" style="margin-bottom:14px">' +
    k('Atlet terdaftar', pcN(r.atlet), 'Disetujui ' + pcN(r.disetujui) + ' • menunggu ' + pcN(r.menunggu) + (r.ditolak ? ' • ditolak ' + pcN(r.ditolak) : '') + '<br>Belum daftar ' + pcN(r.belum) + ' dari ' + pcN(r.master) + ' data induk' + (ev && ev.kuota ? '<br>Kuota event ' + pcN(ev.kuota) + (r.atlet > ev.kuota ? ' <span style="color:var(--danger)">(melebihi ' + pcN(r.atlet - ev.kuota) + ')</span>' : ' • sisa ' + pcN(ev.kuota - r.atlet)) : '')) +
    k('Putra / Putri', '<span>' + pcN(r.putra) + '</span> <span class="muted" style="font:600 16px Inter">/</span> <span>' + pcN(r.putri) + '</span>', 'dari atlet terdaftar' + (tanpaJk > 0 ? '<br><span style="color:var(--danger)">' + pcN(tanpaJk) + ' belum diisi jenis kelaminnya</span>' : '')) +
    k('Entri nomor', pcN(r.entri), r.atlet ? 'rata-rata ' + (r.entri / r.atlet).toFixed(1).replace('.', ',') + ' nomor per atlet' : 'belum ada entri') +
    k('Kontingen', pcN(r.kontingen), pcN(r.sekolah) + ' sekolah • ' + pcN(r.dojo) + ' dojo<br>' + pcN(r.official) + ' official') +
    k('Kelengkapan data', pcN(r.lengkap) + ' <span class="muted" style="font:600 16px Inter">/ ' + pcN(r.atlet) + '</span>', 'lengkap biodata &amp; berkas' + '<div class="pc-lnk">' +
      (r.bioKurang ? '<button class="link" data-act="pcKond" data-v="bio">' + pcN(r.bioKurang) + ' biodata kurang</button>' : '') + (r.berkasKurang ? '<button class="link" data-act="pcKond" data-v="berkas">' + pcN(r.berkasKurang) + ' berkas kurang</button>' : '') +
      (r.ganda ? '<button class="link" data-act="pcKond" data-v="ganda">' + pcN(r.ganda) + ' mungkin ganda</button>' : '') + (r.ubah ? '<button class="link" data-act="pcKond" data-v="ubah">' + pcN(r.ubah) + ' pengajuan ubah</button>' : '') + '</div>') +
    '</div>';
}
function pcKpiIsi() { const b = $('#pcKpi'); if (b && S.pc.d) b.innerHTML = pcKpi(); const x = $('[data-act="pcXls"]'), c = $('[data-act="pcCetak"]'); if (x) x.disabled = !S.pc.d; if (c) c.disabled = !S.pc.d; }
function pcBadan() {
  const b = $('#pcBody'), s = S.pc; if (!b || !s.d) return;
  if (s.tab === 'daftar') { b.innerHTML = pcBarDaftar() + '<div id="pcChip"></div><div id="pcList" aria-live="polite"></div>'; pcList(); }
  else { b.innerHTML = pcBarRekap() + '<div id="pcRekap" aria-live="polite"></div>'; if (!s.rd || s.rdG !== s.rk || s.rdEv !== s.ev) pcRekapMuat(); else pcRekapList(); }
}
ACT.pcTab = el => { const s = S.pc; s.tab = el.dataset.v; pcRender(); };
ACT.pcKond = el => { const s = S.pc; s.kond = el.dataset.v; s.status = 'daftar'; s.hal = 1; s.tab = 'daftar'; pcRender(); pcMuat(); };

/* ── Tab 1: daftar peserta ── */
function pcOpsiNomor() {
  const s = S.pc; if (!s.ev) return [];
  return (S.a.Kategori || []).filter(k => k.EventID === s.ev).sort((a, b) => (Number(a.Urut) || 0) - (Number(b.Urut) || 0) || String(a.Kode).localeCompare(String(b.Kode))).map(k => [k.ID, (k.Kode ? k.Kode + ' · ' : '') + nomorNama(k)]);
}
function pcOpsiCabor() {
  const s = S.pc, ids = {}; (S.a.Kategori || []).forEach(k => { if (!s.ev || k.EventID === s.ev) ids[k.CaborID] = 1; });
  return (S.a.Cabor || []).filter(c => ids[c.ID]).map(c => [c.ID, c.Nama]);
}
function pcBarDaftar() {
  const s = S.pc;
  return '<div class="ju-bar pc-bar"><div class="fld" style="flex:2 1 260px"><label for="pcQ">Cari nama, NIK, NISN, sekolah, dojo, kontingen</label><input id="pcQ" class="in" type="search" data-in="pcQ" value="' + esc(s.q) + '" placeholder="mis. Andi, SDN 01, 3171…" autocomplete="off"></div>' +
    '<div class="fld"><label for="pcSt">Status pendaftaran</label><select id="pcSt" class="in" data-ch="pcSt">' + selOpts(PC_STATUS, s.status, '') + '</select></div>' +
    '<div class="fld"><label for="pcJk">Jenis kelamin</label><select id="pcJk" class="in" data-ch="pcJk">' + selOpts([['L', 'Putra'], ['P', 'Putri']], s.jk, 'Semua') + '</select></div>' +
    '<div class="fld"><label for="pcKd">Kondisi data</label><select id="pcKd" class="in" data-ch="pcKd">' + selOpts(PC_KOND, s.kond, 'Semua kondisi') + '</select></div>' +
    '<div class="fld"><label for="pcNo">Nomor</label><select id="pcNo" class="in" data-ch="pcNo"' + (s.ev ? '' : ' disabled') + '>' + selOpts(pcOpsiNomor(), s.nomorId, s.ev ? 'Semua nomor' : 'Pilih event dulu') + '</select></div>' +
    '<div class="fld"><label for="pcCb">Cabor</label><select id="pcCb" class="in" data-ch="pcCb">' + selOpts(pcOpsiCabor(), s.caborId, 'Semua cabor') + '</select></div>' +
    '<div class="fld"><label for="pcUr">Urutkan</label><select id="pcUr" class="in" data-ch="pcUr">' + selOpts(PC_URUT, s.urut, '') + '</select></div></div>';
}
const pcCari = (f) => { const s = S.pc; s.hal = 1; f(); pcMuat(); };
INP.pcQ = debounce(el => pcCari(() => { S.pc.q = el.value; }), 300);
INP.pcSt = el => pcCari(() => { S.pc.status = el.value; });
INP.pcJk = el => pcCari(() => { S.pc.jk = el.value; });
INP.pcKd = el => pcCari(() => { S.pc.kond = el.value; });
INP.pcNo = el => pcCari(() => { S.pc.nomorId = el.value; });
INP.pcCb = el => pcCari(() => { S.pc.caborId = el.value; });
INP.pcUr = el => pcCari(() => { S.pc.urut = el.value; });
INP.pcPer = el => pcCari(() => { S.pc.per = +el.value || 50; });
ACT.pcLepasSp = () => pcCari(() => { S.pc.sp = null; });
function pcChip() {
  const b = $('#pcChip'), s = S.pc; if (!b) return;
  b.innerHTML = s.sp ? '<div class="box-soft pc-chip">' + ic('funnel') + ' <span>Dibatasi pada <b>' + esc(s.sp.l) + '</b></span> <button class="btn-sk btn-ghost btn-sm" data-act="pcLepasSp">Lepas pembatasan</button></div>' : '';
}
function pcFlag(b) {
  const f = [];
  if (b.kb.length) f.push(pcPill('pill-warn', 'Biodata kurang', 'title="Kurang: ' + esc(b.kb.join(', ')) + '"'));
  if (b.bk.length) f.push(pcPill('pill-gray', 'Berkas kurang ' + b.bk.length, 'title="Kurang: ' + esc(b.bk.join(', ')) + '"'));
  if (b.gd) f.push(pcPill('pill-bad', 'Mungkin ganda', 'title="Ada atlet lain dengan nama dan tanggal lahir yang sama"'));
  if (b.ub) f.push(pcPill('pill-up', 'Pengajuan ubah', 'title="Ada pengajuan perubahan biodata dari akun yang menunggu diperiksa"'));
  return f.length ? '<div class="ju-fl">' + f.join('') + '</div>' : '';
}
function pcNomor(b) {
  if (!b.n.length) return '<span class="muted">—</span>';
  const l = b.n.slice(0, 3).map(x => '<span class="pill pill-gray pc-no' + (x[3] === 'ditolak' ? ' pc-no-x' : '') + '" title="' + esc(x[2] + ' • ' + (PC_ST[x[3]] || ['', x[3]])[1] + (x[4] ? ' • ' + x[4] : '')) + '">' + esc(x[1] || x[2]) + '</span>');
  return '<div class="pc-cell">' + l.join(' ') + (b.n.length > 3 ? ' <span class="muted" style="font-size:12px">+' + (b.n.length - 3) + ' lagi</span>' : '') + '</div>';
}
function pcBaris(b) {
  const st = PC_ST[b.st] || PC_ST.belum;
  return '<tr data-who="' + esc(b.nama) + '"><td data-l="Atlet"><div class="pc-cell"><b>' + esc(b.nama) + '</b><div class="muted tab-num" style="font-size:12px">' + esc(b.id) + '</div>' + pcFlag(b) + '</div></td>' +
    '<td data-l="JK / umur"><div class="pc-cell">' + pcJk(b.jk) + (b.umur >= 0 ? ' • ' + b.umur + ' th' : '') + '<div class="muted" style="font-size:12px">' + esc([b.tingkat && b.kelas ? b.tingkat + ' kelas ' + b.kelas : b.tingkat, b.sabuk].filter(Boolean).join(' • ') || '—') + '</div></div></td>' +
    '<td data-l="Sekolah / dojo"><div class="pc-cell">' + (b.sek ? esc(b.sek) : '<span class="err-t">belum diisi</span>') + '<div class="muted" style="font-size:12px">' + esc([b.doj, b.wil].filter(Boolean).join(' • ') || '—') + '</div></div></td>' +
    '<td data-l="Kontingen"><div class="pc-cell">' + (b.an ? esc(b.an) : '<span class="muted">—</span>') + (b.at ? '<div class="muted" style="font-size:12px">' + esc(b.at) + '</div>' : '') + '</div></td>' +
    '<td data-l="Nomor">' + pcNomor(b) + '</td>' +
    '<td data-l="Status"><div class="pc-cell">' + pcPill(st[0], st[1]) + (b.entri ? '<div class="muted" style="font-size:12px;margin-top:3px">' + b.entri + ' entri</div>' : '') + '</div></td>' +
    '<td data-l="" class="r"><button class="btn-sk btn-navy btn-sm" data-act="pcBuka" data-id="' + esc(b.id) + '" aria-label="Lihat dan ubah data ' + esc(b.nama) + '">' + ic('pencil-square') + ' Lihat / ubah</button></td></tr>';
}
function pcPager(d) {
  const pages = Math.max(1, Math.ceil(d.total / d.per));
  return '<div class="pc-pager"><button class="btn-sk btn-ghost btn-sm" data-act="pcPg" data-p="' + Math.max(1, d.hal - 1) + '"' + (d.hal <= 1 ? ' disabled' : '') + '>' + ic('chevron-left') + ' Sebelumnya</button><span class="tab-num">Halaman ' + d.hal + ' dari ' + pages + '</span>' +
    '<button class="btn-sk btn-ghost btn-sm" data-act="pcPg" data-p="' + Math.min(pages, d.hal + 1) + '"' + (d.hal >= pages ? ' disabled' : '') + '>Berikutnya ' + ic('chevron-right') + '</button>' +
    '<select class="in" data-ch="pcPer" aria-label="Jumlah baris per halaman">' + selOpts(PC_PERS, d.per, '') + '</select></div>';
}
ACT.pcPg = el => { const s = S.pc; s.hal = +el.dataset.p || 1; pcMuat(); const t = $('#pcBody'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
function pcList() {
  const b = $('#pcList'), s = S.pc, d = s.d; if (!b || !d) return;
  pcChip();
  if (s.err) { b.innerHTML = '<div class="card-sk edge-red"><p class="err-t">' + ic('exclamation-triangle') + ' ' + esc(s.err) + '</p><button class="btn-sk btn-navy" data-act="pcSegar">' + ic('arrow-clockwise') + ' Coba lagi</button></div>'; return; }
  const dari = (d.hal - 1) * d.per + 1, ke = Math.min(d.total, d.hal * d.per);
  b.innerHTML = !d.total ? empty('search', s.q || s.kond || s.sp || s.jk || s.nomorId || s.caborId || s.status !== 'daftar' ? 'Tidak ada peserta yang cocok dengan filter.' : 'Belum ada peserta terdaftar' + (s.ev ? ' di event ini.' : '.')) :
    '<div class="muted" style="font-size:13px;margin-bottom:8px"><b>' + pcN(d.total) + '</b> peserta' + (d.total > d.baris.length ? ' • menampilkan ' + pcN(dari) + '–' + pcN(ke) : '') + '</div>' +
    '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt pc-t"><thead><tr><th>Atlet</th><th>JK / umur</th><th>Sekolah / dojo</th><th>Kontingen</th><th>Nomor</th><th>Status</th><th></th></tr></thead><tbody>' +
    d.baris.map(pcBaris).join('') + '</tbody></table></div></div>' + pcPager(d);
}

/* ── Tab 2: rekap ── */
function pcBarRekap() {
  const s = S.pc;
  return '<div class="ju-bar pc-bar"><div class="seg" role="tablist" aria-label="Kelompokkan rekap menurut">' + PC_GRUP.map(g => '<button role="tab" class="' + (s.rk === g[0] ? 'on' : '') + '" aria-selected="' + (s.rk === g[0]) + '" data-act="pcGrup" data-v="' + g[0] + '">' + g[1] + '</button>').join('') + '</div>' +
    '<div class="fld" style="flex:1 1 220px"><label for="pcRq" class="sr-only">Cari di rekap</label><input id="pcRq" class="in" type="search" data-in="pcRq" value="' + esc(s.rq) + '" placeholder="Cari di rekap…" aria-label="Cari di rekap" autocomplete="off"></div></div>';
}
ACT.pcGrup = el => { const s = S.pc; s.rk = el.dataset.v; s.rhal = 1; s.rq = ''; s.rd = null; pcRender(); };
INP.pcRq = debounce(el => { S.pc.rq = el.value; S.pc.rhal = 1; pcRekapList(); }, 150);
async function pcRekapMuat() {
  const s = S.pc, my = ++s.rseq, g = s.rk, ev = s.ev; s.rLoad = true; s.rErr = ''; pcRekapList();
  try {
    const r = await api('peserta.rekap', { eventId: ev, kelompok: g });
    if (S.pc !== s || my !== s.rseq) return;
    s.rLoad = false;
    if (r && r.success) { s.rd = r.data; s.rdG = g; s.rdEv = ev; } else { s.rd = null; s.rErr = (r && r.message) || 'Gagal memuat rekap.'; }
  } catch (e) { if (S.pc !== s || my !== s.rseq) return; s.rLoad = false; s.rd = null; s.rErr = e.message; }
  pcRekapList();
}
const pcRekapBaris = () => { const s = S.pc, q = s.rq.trim().toLowerCase(); return !s.rd ? [] : s.rd.baris.filter(b => !q || (b.nama + ' ' + b.sub + ' ' + (b.kode || '')).toLowerCase().indexOf(q) >= 0); };
function pcRekapList() {
  const b = $('#pcRekap'), s = S.pc; if (!b) return;
  if (s.rLoad) { b.innerHTML = '<div class="skel" style="height:220px"></div>'; return; }
  if (s.rErr) { b.innerHTML = '<div class="card-sk edge-red"><p class="err-t">' + ic('exclamation-triangle') + ' ' + esc(s.rErr) + '</p><button class="btn-sk btn-navy" data-act="pcSegar">' + ic('arrow-clockwise') + ' Coba lagi</button></div>'; return; }
  const d = s.rd; if (!d) { b.innerHTML = ''; return; }
  const l = pcRekapBaris(), pages = Math.max(1, Math.ceil(l.length / PC_RPER)); if (s.rhal > pages) s.rhal = pages;
  const nama = (PC_GRUP.find(g => g[0] === s.rk) || [0, ''])[1], j = d.jumlah, tim = s.rk === 'nomor';
  b.innerHTML = !d.baris.length ? empty('bar-chart-line', 'Belum ada peserta terdaftar untuk direkap.') : !l.length ? empty('search', 'Tidak ada yang cocok.') :
    '<div class="muted" style="font-size:13px;margin-bottom:8px"><b>' + pcN(l.length) + '</b> ' + esc(nama.toLowerCase()) + (l.length !== d.baris.length ? ' (dari ' + pcN(d.banyak) + ')' : '') + ' • ' + pcN(d.atletUnik) + ' atlet terdaftar (tiap atlet dihitung sekali)</div>' +
    '<div class="tbl-wrap"><div class="tbl-scroll"><table class="t rt pc-t"><thead><tr><th>' + esc(nama) + '</th><th class="r">Atlet</th><th class="r">Putra</th><th class="r">Putri</th><th class="r">Entri</th><th class="r">Disetujui</th><th class="r">Menunggu</th><th class="r">Biodata kurang</th><th class="r">Berkas kurang</th><th></th></tr></thead><tbody>' +
    l.slice((s.rhal - 1) * PC_RPER, s.rhal * PC_RPER).map(x => '<tr><td data-l="' + esc(nama) + '"><div class="pc-cell"><b>' + esc((x.kode ? x.kode + ' · ' : '') + x.nama) + '</b>' + (x.sub ? '<div class="muted" style="font-size:12px">' + esc(x.sub) + '</div>' : '') + (tim && x.kuota ? '<div class="muted" style="font-size:12px">kuota ' + x.kuota + (x.atlet > x.kuota ? ' <span style="color:var(--danger)">• melebihi</span>' : '') + '</div>' : '') + '</div></td>' +
      '<td class="r tab-num" data-l="Atlet"><b>' + pcN(x.atlet) + '</b></td><td class="r tab-num" data-l="Putra">' + pcN(x.putra) + '</td><td class="r tab-num" data-l="Putri">' + pcN(x.putri) + '</td><td class="r tab-num" data-l="Entri">' + pcN(x.entri) + '</td>' +
      '<td class="r tab-num" data-l="Disetujui">' + pcN(x.disetujui) + '</td><td class="r tab-num" data-l="Menunggu">' + pcN(x.menunggu) + '</td><td class="r tab-num" data-l="Biodata kurang">' + (x.kb ? '<span class="err-t">' + pcN(x.kb) + '</span>' : '0') + '</td><td class="r tab-num" data-l="Berkas kurang">' + pcN(x.bk) + '</td>' +
      '<td data-l="" class="r">' + (x.atlet ? '<button class="btn-sk btn-ghost btn-sm" data-act="pcLihat" data-g="' + esc(s.rk) + '" data-k="' + esc(x.k) + '" data-n="' + esc(x.nama) + '">' + ic('people') + ' Lihat atlet</button>' : '') + '</td></tr>').join('') +
    '</tbody><tfoot><tr><td data-l=""><b>Jumlah baris</b></td><td class="r tab-num" data-l="Atlet"><b>' + pcN(j.atlet) + '</b></td><td class="r tab-num" data-l="Putra">' + pcN(j.putra) + '</td><td class="r tab-num" data-l="Putri">' + pcN(j.putri) + '</td><td class="r tab-num" data-l="Entri">' + pcN(j.entri) + '</td><td class="r tab-num" data-l="Disetujui">' + pcN(j.disetujui) + '</td><td class="r tab-num" data-l="Menunggu">' + pcN(j.menunggu) + '</td><td data-l=""></td><td data-l=""></td><td data-l=""></td></tr></tfoot></table></div></div>' +
    (pages > 1 ? '<div class="pc-pager"><button class="btn-sk btn-ghost btn-sm" data-act="pcRpg" data-p="' + Math.max(1, s.rhal - 1) + '"' + (s.rhal <= 1 ? ' disabled' : '') + '>' + ic('chevron-left') + ' Sebelumnya</button><span class="tab-num">Halaman ' + s.rhal + ' dari ' + pages + '</span><button class="btn-sk btn-ghost btn-sm" data-act="pcRpg" data-p="' + Math.min(pages, s.rhal + 1) + '"' + (s.rhal >= pages ? ' disabled' : '') + '>Berikutnya ' + ic('chevron-right') + '</button></div>' : '') +
    (d.catatan ? '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(d.catatan) + '</div>' : '');
}
ACT.pcRpg = el => { S.pc.rhal = +el.dataset.p || 1; pcRekapList(); };
ACT.pcLihat = el => {
  const s = S.pc, g = el.dataset.g, k = el.dataset.k, n = el.dataset.n;
  s.status = 'daftar'; s.kond = ''; s.q = ''; s.jk = ''; s.nomorId = ''; s.caborId = ''; s.sp = null; s.hal = 1;
  const sp = { sekolah: ['sekolah', 'Sekolah: '], dojo: ['dojo', 'Dojo: '], akun: ['akunId', 'Kontingen: '], wilayah: ['wilayah', 'Wilayah: '], tingkat: ['tingkat', 'Tingkat: '] }[g];
  if (sp) s.sp = { k: sp[0], v: k, l: sp[1] + n };
  else if (g === 'jk') { if (k === 'L' || k === 'P') s.jk = k; else s.sp = { k: 'jk', v: '-', l: 'Jenis kelamin: belum diisi' }; }
  else if (g === 'nomor') s.nomorId = k; else if (g === 'cabor') s.caborId = k;
  s.tab = 'daftar'; pcRender(); pcMuat();
};

/* ── Lihat & ubah data peserta ── */
ACT.pcBuka = async el => {
  const id = el.dataset.id, done = busy(el, 'Membuka…');
  try {
    const r = await api('peserta.detail', { id });
    if (!r || !r.success) { toast((r && r.message) || 'Gagal membuka data peserta.', 'bad'); return; }
    S.pc.det = { id, d: r.data, v: Object.assign({}, r.data.peserta), step: 'form', galat: [], rev: null, ack: false };
    pcModal();
  } catch (e) { toast(e.message, 'bad'); } finally { done(); }
};
function pcInput(f, v) {
  const id = 'pcf_' + f[0], base = 'id="' + id + '" class="in" data-f="' + f[0] + '"';
  let h;
  if (f[2] === 'jk') h = '<select ' + base + '>' + selOpts([['L', 'Putra (L)'], ['P', 'Putri (P)']], v, 'Belum diisi') + '</select>';
  else if (f[2] === 'tingkat') h = '<select ' + base + '>' + selOpts([['SD', 'SD / sederajat'], ['SMP', 'SMP / sederajat'], ['SMA', 'SMA / sederajat']], v, 'Belum diisi') + '</select>';
  else if (f[2] === 'date') h = '<input ' + base + ' type="date" value="' + esc(v) + '">';
  else h = '<input ' + base + ' type="' + (f[2] === 'email' ? 'email' : f[2] === 'tel' ? 'tel' : 'text') + '"' + (f[2] === 'num' ? ' inputmode="numeric"' : f[2] === 'dec' ? ' inputmode="decimal"' : '') + (f[3] ? ' maxlength="' + f[3] + '"' : '') + ' autocomplete="off" value="' + esc(v) + '">';
  return '<div class="fld"><label for="' + id + '">' + esc(f[1]) + '</label>' + h + '</div>';
}
function pcRiwayat(d) {
  if (!d.daftar.length) return '<div class="muted">Belum pernah mendaftar ke event mana pun.</div>';
  return d.daftar.map(r => '<div class="pc-hist"><div><b>' + esc(r.event) + '</b> ' + pcPill((PC_ST[r.status] || PC_ST.belum)[0], (PC_ST[r.status] || ['', r.status])[1]) + (r.pengajuan ? ' <span class="muted tab-num" style="font-size:12px">' + esc(r.pengajuan) + '</span>' : '') + '</div>' +
    '<div class="ju-fl">' + (r.nomor.length ? r.nomor.map(n => '<span class="pill pill-gray" style="height:auto;min-height:20px;padding:2px 8px;white-space:normal">' + esc(n.nama) + (n.tim ? ' • tim ' + esc(n.tim) : '') + '</span>').join('') : '<span class="muted">tanpa nomor</span>') + '</div></div>').join('');
}
function pcFormHtml() {
  const t = S.pc.det, d = t.d, p = d.peserta, v = t.v;
  return (t.galat.length ? '<div class="box-soft pc-galat" id="pcGalat" role="alert" style="border-left:4px solid var(--red)"><b>' + ic('exclamation-triangle') + ' Periksa isian berikut:</b><ul>' + t.galat.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') +
    '<div class="pc-sum"><div><span class="muted">ID</span> <b class="tab-num">' + esc(p.ID) + '</b>' + (d.akun.id ? ' • <span class="muted">Akun</span> <b>' + esc(d.akun.nama) + '</b> <span class="muted">(' + esc(d.akun.tipe) + (d.akun.wilayah ? ' • ' + esc(d.akun.wilayah) : '') + ')</span>' : ' • <span class="muted">tanpa akun</span>') + '</div>' +
    '<div class="ju-fl">' + (d.terkunci ? pcPill('pill-ok', 'Sudah disahkan (terkunci bagi akun)') : pcPill('pill-gray', 'Belum disahkan')) + (d.kartu ? pcPill('pill-gray', d.kartu + ' ID card aktif') : '') + (d.hasil ? pcPill('pill-gray', d.hasil + ' hasil pertandingan') : '') + (d.sert ? pcPill('pill-gray', d.sert + ' sertifikat') : '') + (d.kb.length ? pcPill('pill-warn', 'Biodata kurang: ' + esc(d.kb.join(', '))) : pcPill('pill-ok', 'Biodata lengkap')) + (d.bk.length ? pcPill('pill-gray', 'Berkas kurang: ' + esc(d.bk.join(', '))) : '') + '</div></div>' +
    (d.ubah.length ? '<div class="box-soft pc-dmp warn">' + ic('exclamation-triangle') + ' Ada <b>' + d.ubah.length + ' pengajuan perubahan biodata</b> dari akun yang masih menunggu (menu <b>Perubahan Biodata</b>). Periksa dulu agar perubahan tidak saling menimpa.</div>' : '') +
    (d.ganda.length ? '<div class="box-soft pc-dmp warn">' + ic('files') + ' <b>Kemungkinan data ganda</b> — nama &amp; tanggal lahir sama dengan: ' + d.ganda.map(g => '<button class="link" data-act="pcBuka" data-id="' + esc(g.id) + '">' + esc(g.nama) + ' (' + esc(g.id) + ')</button>' + (g.sek ? ' <span class="muted">' + esc(g.sek) + '</span>' : '')).join(', ') + '</div>' : '') +
    '<h4 class="pc-h">Riwayat pendaftaran</h4>' + pcRiwayat(d) +
    PC_FORM.map(g => '<h4 class="pc-h">' + esc(g[0]) + '</h4><div class="grid g2 pc-grid">' + g[1].map(f => pcInput(f, v[f[0]] == null ? '' : v[f[0]])).join('') + '</div>').join('') +
    '<div class="sk-hint">Foto &amp; dokumen berkas diunggah oleh akun pendaftar (atau lewat Verifikasi Berkas) dan tidak diubah dari sini. Perubahan dicatat di Log aktivitas atas nama Anda; isian pribadi (NIK, NISN, HP, tanggal lahir) hanya dicatat <i>nama isiannya</i>, bukan nilainya.</div>';
}
function pcReviewHtml() {
  const t = S.pc.det, r = t.rev, warn = r.dampak.some(x => x.t === 'warn');
  return '<p style="margin-top:0">Periksa perubahan untuk <b>' + esc(t.d.peserta.Nama) + '</b> sebelum disimpan.</p>' +
    '<div class="tbl-scroll"><table class="t rt pc-diff"><thead><tr><th>Isian</th><th>Sebelum</th><th>Sesudah</th></tr></thead><tbody>' + r.diff.map(x => '<tr><td data-l="Isian"><b>' + esc(x.l) + '</b></td><td data-l="Sebelum">' + (x.a ? '<span class="pc-old">' + esc(x.a) + '</span>' : '<span class="muted">(kosong)</span>') + '</td><td data-l="Sesudah">' + (x.b ? '<b>' + esc(x.b) + '</b>' : '<span class="muted">(dikosongkan)</span>') + '</td></tr>').join('') + '</tbody></table></div>' +
    '<h4 class="pc-h">Dampak perubahan</h4>' + (r.dampak.length ? r.dampak.map(x => '<div class="box-soft pc-dmp ' + (x.t === 'warn' ? 'warn' : 'info') + '">' + ic(x.t === 'warn' ? 'exclamation-triangle' : 'info-circle') + ' ' + esc(x.x) + '</div>').join('') : '<div class="box-soft pc-dmp info">' + ic('check2-circle') + ' Tidak ada dampak ke nomor, tim, ID card, maupun medali.</div>') +
    (warn ? '<label class="chk" style="margin-top:12px"><input type="checkbox" data-ch="pcAck"' + (t.ack ? ' checked' : '') + '><span>Saya sudah membaca peringatan di atas dan tetap ingin menyimpan perubahan ini.</span></label>' : '');
}
function pcModal() {
  const t = S.pc.det; if (!t) return; const p = t.d.peserta, judul = 'Cek & ubah data — ' + (p.Nama || p.ID);
  if (t.step === 'review') {
    const warn = t.rev.dampak.some(x => x.t === 'warn');
    modal(judul, pcReviewHtml(), { lg: true, noFocus: true, foot: '<button class="btn-sk btn-ghost" data-act="pcKembali">' + ic('arrow-left') + ' Kembali ubah</button><button class="btn-sk btn-green" id="pcSimpan" data-act="pcSimpan"' + (warn && !t.ack ? ' disabled' : '') + '>' + ic('cloud-arrow-up') + ' Simpan perubahan</button>' });
  } else modal(judul, pcFormHtml(), { lg: true, foot: '<button class="btn-sk btn-ghost" data-act="mclose">Tutup</button><button class="btn-sk btn-navy" data-act="pcPeriksa">' + ic('shield-check') + ' Periksa perubahan</button>' });
}
function pcAmbil() { const t = S.pc.det; if (!t) return; $$('#modalRoot [data-f]').forEach(el => { t.v[el.dataset.f] = String(el.value == null ? '' : el.value).trim(); }); }
ACT.pcKembali = () => { const t = S.pc.det; if (!t) return; t.step = 'form'; t.rev = null; t.ack = false; pcModal(); };
INP.pcAck = el => { const t = S.pc.det; if (!t) return; t.ack = el.checked; const b = $('#pcSimpan'); if (b) b.disabled = !el.checked; };
ACT.pcPeriksa = async el => {
  const t = S.pc.det; if (!t) return; pcAmbil(); const done = busy(el, 'Memeriksa…');
  try {
    const r = await api('peserta.periksa', { id: t.id, data: t.v });
    if (r && r.success) { t.rev = r.data; t.step = 'review'; t.galat = []; t.ack = false; pcModal(); }
    else { t.galat = r && r.errors && r.errors.length ? r.errors : [(r && r.message) || 'Gagal memeriksa perubahan.']; pcModal(); const g = $('#pcGalat'); if (g) g.scrollIntoView({ block: 'nearest' }); }
  } catch (e) { toast(e.message, 'bad'); } finally { done(); }
};
function pcTerapkan(r) {
  if (!r || !r.rec) return;
  if (S.a) {
    const i = (S.a.Peserta || []).findIndex(p => p.ID === r.id); if (i >= 0) Object.assign(S.a.Peserta[i], r.rec);
    [['Sekolah', r.rec.SekolahID, r.rec.SekolahNama, r.rec.Wilayah], ['Dojo', r.rec.DojoID, r.rec.DojoNama, '']].forEach(x => { if (x[1] && S.a[x[0]] && !S.a[x[0]].some(y => y.ID === x[1])) S.a[x[0]].push(x[0] === 'Dojo' ? { ID: x[1], Nama: x[2], Kota: x[3], Pelatih: '' } : { ID: x[1], Nama: x[2], Kota: x[3], Jenjang: '' }); });
  }
  Object.keys(ROUTES).forEach(k => { if (k !== 'a-peserta') S.dirty[k] = true; });
}
ACT.pcSimpan = async el => {
  const t = S.pc.det; if (!t || !t.rev) return; const done = busy(el, 'Menyimpan…');
  try {
    const r = await api('peserta.ubah', { id: t.id, data: t.v });
    if (r && r.success) {
      if (r.ver) S.ver = r.ver; setSync('ok'); pcTerapkan(r.data); S.pc.det = null; closeModal(); toast(r.message, 'ok');
      S.pc.rd = null; pcMuat();
    } else { t.step = 'form'; t.rev = null; t.galat = r && r.errors && r.errors.length ? r.errors : [(r && r.message) || 'Gagal menyimpan.']; pcModal(); }
  } catch (e) { toast(e.message, 'bad'); } finally { done(); }
};

/* ── Ekspor Excel & cetak (seluruh hasil filter, bukan hanya halaman yang tampil) ── */
const pcKode = () => { const e = (S.a.Event || []).find(x => x.ID === S.pc.ev); return e ? String(e.Kode || e.ID).toLowerCase() : 'semua-event'; };
async function pcSemua() {
  const out = []; let hal = 1, total = 0;
  do {
    const r = await api('peserta.cek', pcParam({ hal, per: 1000 })); if (!r || !r.success) throw new Error((r && r.message) || 'Gagal memuat data.');
    total = r.data.total; out.push.apply(out, r.data.baris); hal++;
  } while (out.length < total && hal <= 60);
  return out;
}
const pcFlat = (b, i) => ({ No: i + 1, ID: b.id, Nama: b.nama, JK: pcJk(b.jk) === '—' ? '' : pcJk(b.jk), Umur: b.umur >= 0 ? b.umur : '', Tingkat: b.tingkat, Kelas: b.kelas, Sabuk: b.sabuk, Sekolah: b.sek, Dojo: b.doj, Wilayah: b.wil, Kontingen: b.an, 'Jenis akun': b.at,
  Status: (PC_ST[b.st] || PC_ST.belum)[1], 'Jumlah entri': b.entri, Nomor: b.n.filter(x => x[3] !== 'ditolak').map(x => x[1] || x[2]).join(', '), 'Biodata kurang': b.kb.join(', '), 'Berkas kurang': b.bk.join(', '), 'Mungkin ganda': b.gd ? 'ya' : '', 'Pengajuan ubah': b.ub || '' });
function pcRingkasBaris() {
  const r = S.pc.d.ringkas, e = S.pc.d.event;
  return [['Event', e ? e.nama : 'Semua event'], ['Atlet terdaftar (disetujui + menunggu)', r.atlet], ['Disetujui', r.disetujui], ['Menunggu', r.menunggu], ['Ditolak', r.ditolak], ['Belum daftar', r.belum], ['Data induk', r.master], ['Putra', r.putra], ['Putri', r.putri], ['Entri nomor', r.entri],
    ['Kontingen', r.kontingen], ['Sekolah', r.sekolah], ['Dojo', r.dojo], ['Official', r.official], ['Biodata kurang', r.bioKurang], ['Berkas kurang', r.berkasKurang], ['Mungkin ganda', r.ganda], ['Pengajuan perubahan menunggu', r.ubah]].map(x => ({ Keterangan: x[0], Jumlah: x[1] }));
}
const pcRekapFlat = () => (S.pc.rd ? S.pc.rd.baris : []).map(x => ({ [(PC_GRUP.find(g => g[0] === S.pc.rk) || [0, 'Nama'])[1]]: (x.kode ? x.kode + ' · ' : '') + x.nama, Keterangan: x.sub, Atlet: x.atlet, Putra: x.putra, Putri: x.putri, Entri: x.entri, Disetujui: x.disetujui, Menunggu: x.menunggu, 'Biodata kurang': x.kb, 'Berkas kurang': x.bk }));
ACT.pcXls = async el => {
  const s = S.pc; if (!s.d) return; const done = busy(el, 'Menyiapkan…');
  try {
    if (s.tab === 'rekap' && s.rd) await xlsx('rekap-peserta-' + s.rk + '-' + pcKode() + '.xlsx', [['Rekap ' + s.rk, pcRekapFlat()], ['Ringkasan', pcRingkasBaris()]]);
    else { const l = await pcSemua(); await xlsx('peserta-' + pcKode() + '.xlsx', [['Daftar peserta', l.map(pcFlat)], ['Ringkasan', pcRingkasBaris()]]); }
    toast('Excel diunduh. NIK, NISN, dan No. HP tidak disertakan — gunakan "Ekspor Biodata" di Laporan bila memang perlu.', 'ok');
  } catch (e) { toast('Gagal membuat Excel: ' + e.message, 'bad'); } finally { done(); }
};
ACT.pcCetak = async el => {
  const s = S.pc; if (!s.d) return; const done = busy(el, 'Menyiapkan…');
  try {
    const e = (S.a.Event || []).find(x => x.ID === s.ev) || { ID: '', Nama: 'Semua event', TglMulai: '', TglSelesai: '', Lokasi: '' }, r = s.d.ringkas;
    let tabel;
    if (s.tab === 'rekap' && s.rd) {
      const g = (PC_GRUP.find(x => x[0] === s.rk) || [0, 'Nama'])[1], j = s.rd.jumlah;
      tabel = '<h2>Rekap peserta menurut ' + esc(g.toLowerCase()) + '</h2><table><thead><tr><th>' + esc(g) + '</th><th class="r">Atlet</th><th class="r">Putra</th><th class="r">Putri</th><th class="r">Entri</th><th class="r">Disetujui</th><th class="r">Menunggu</th></tr></thead><tbody>' +
        s.rd.baris.map(x => '<tr><td><b>' + esc((x.kode ? x.kode + ' · ' : '') + x.nama) + '</b></td><td class="r">' + x.atlet + '</td><td class="r">' + x.putra + '</td><td class="r">' + x.putri + '</td><td class="r">' + x.entri + '</td><td class="r">' + x.disetujui + '</td><td class="r">' + x.menunggu + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td><b>Jumlah baris</b></td><td class="r"><b>' + j.atlet + '</b></td><td class="r">' + j.putra + '</td><td class="r">' + j.putri + '</td><td class="r">' + j.entri + '</td><td class="r">' + j.disetujui + '</td><td class="r">' + j.menunggu + '</td></tr></tfoot></table>' + (s.rd.catatan ? '<div class="muted">' + esc(s.rd.catatan) + '</div>' : '');
    } else {
      const l = await pcSemua();
      tabel = '<h2>Daftar peserta (' + l.length + ')</h2><table><thead><tr><th>No</th><th>Nama</th><th>JK</th><th>Sekolah</th><th>Dojo</th><th>Kontingen</th><th>Nomor</th><th>Status</th></tr></thead><tbody>' +
        l.map((b, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + esc(b.nama) + '</b></td><td>' + esc(pcJk(b.jk)) + '</td><td>' + esc(b.sek) + '</td><td>' + esc(b.doj) + '</td><td>' + esc(b.an) + '</td><td>' + esc(b.n.filter(x => x[3] !== 'ditolak').map(x => x[1] || x[2]).join(', ')) + '</td><td>' + esc((PC_ST[b.st] || PC_ST.belum)[1]) + '</td></tr>').join('') + '</tbody></table>';
    }
    const html = phead(e, 'Cek Peserta') + '<div class="muted">Dicetak ' + esc(new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })) + ' • ' + pcN(r.atlet) + ' atlet terdaftar (' + pcN(r.disetujui) + ' disetujui, ' + pcN(r.menunggu) + ' menunggu) • ' + pcN(r.putra) + ' putra, ' + pcN(r.putri) + ' putri • ' + pcN(r.entri) + ' entri nomor • ' + pcN(r.sekolah) + ' sekolah, ' + pcN(r.dojo) + ' dojo</div>' + tabel;
    printHtml('Cek Peserta', html, 'cek-peserta-' + pcKode() + '.html');
  } catch (x) { toast('Gagal menyiapkan cetak: ' + x.message, 'bad'); } finally { done(); }
};

/* ── ganti akun: kosongkan data lama ── */
const _pcLogout = ACT.logout; ACT.logout = function (el) { S.pc = pcBaru(); return _pcLogout.apply(this, arguments); };

init();
})();
