#!/bin/sh
# Update frontend Penggerak Olahraga Indonesia ke GitHub Pages (Mac / Linux / Git Bash).
# Pakai:  sh update-frontend.sh /jalur/ke/folder-repo-anda
# Jalankan dari folder paket update (yang berisi update-frontend/index.html).
set -e
AKAR="$(cd "$(dirname "$0")" && pwd)"
SUMBER="$AKAR/update-frontend"
REPO="${1:-}"
[ -z "$REPO" ] && { printf 'Jalur folder repo GitHub Anda: '; read REPO; }
REPO="$(eval echo "$REPO")"
[ -f "$SUMBER/index.html" ] || { echo "GAGAL: $SUMBER/index.html tidak ditemukan."; exit 1; }
[ -d "$REPO/.git" ] || { echo "GAGAL: $REPO bukan folder git (tidak ada .git)."; exit 1; }
VER="$(sed -n 's/.*app\.js?v=\([0-9.]*\).*/\1/p' "$SUMBER/index.html" | head -1)"
echo "== Versi yang dipasang: $VER =="
mkdir -p "$REPO/js"
cp "$SUMBER/index.html" "$REPO/index.html"
cp "$SUMBER/js/app.js" "$REPO/js/app.js"
[ -f "$SUMBER/css/style.css" ] && { mkdir -p "$REPO/css"; cp "$SUMBER/css/style.css" "$REPO/css/style.css"; }
echo "Berkas disalin (js/config.js milik Anda TIDAK disentuh)."
cd "$REPO"
git add index.html js/app.js css 2>/dev/null || git add index.html js/app.js
if git diff --cached --quiet; then echo "Tidak ada perubahan — versi ini sudah terpasang."; else
  git commit -m "Update v$VER"
  git push
  echo "Terkirim. Tunggu 1–3 menit sampai 'pages build and deployment' hijau di tab Actions."
fi
# cek versi backend (opsional)
URL="$(sed -n "s/.*GAS_URL *: *['\"]\([^'\"]*\)['\"].*/\1/p" js/config.js 2>/dev/null | head -1)"
if [ -n "$URL" ] && command -v curl >/dev/null 2>&1; then
  B="$(curl -sL "$URL?action=ping" | sed -n 's/.*"versi":"\([0-9.]*\)".*/\1/p')"
  echo "Versi backend Apps Script: ${B:-tidak terbaca}   |   Versi frontend: $VER"
  [ -n "$B" ] && [ "$B" != "$VER" ] && echo "PERHATIAN: backend belum $VER → ganti Rest.gs (dan .gs lain bila ada) lalu Deploy → Versi baru."
fi
echo "Selesai. Buka situs lalu tekan Ctrl+Shift+R."
