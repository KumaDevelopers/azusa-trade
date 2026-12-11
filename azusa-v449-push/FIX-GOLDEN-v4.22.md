# Golden Moment v4.22.0 - scanner lintas tab dan profil forex

## Instalasi
Patch kumulatif untuk source v4.18-v4.21. Salin direktori `azusa-trade-main` ke repo lokal dengan Robocopy tanpa `.git`, `.env`, `node_modules`, `.next`. Jalankan typecheck/test/build sebelum commit. Tidak menggunakan `git am`.

## Perubahan yang benar-benar dibuat
- Satu worker Golden per tab pasar terbuka (maksimum lima tab aplikasi), dikunci berdasarkan simbol dan konfigurasi provider, tidak berdasarkan tab aktif atau timeframe chart. Saat berpindah tab, scanner yang sebelumnya aktif tidak dihentikan. Menutup tab/halaman atau mematikan Golden menghentikan scanner terkait. Bukan layanan server atau scanner ketika browser tidur/ditutup. Calendar request dibagi antarkerja; startup polling di-offset per simbol dan replay tidak dihitung ulang ketika tidak ada refresh candle/konfigurasi. Belum diuji pada browser dan rate limit produksi.
- LIVE regime route boleh memeriksa hingga tiga close terbaru (sebelumnya banyak route hanya close terbaru), tetap memeriksa path OHLC, news, HTF, validFrom dan expiry. Tidak menerbitkan ulang setup yang sudah menyentuh entry/TP.
- Crypto boleh menambah setup searah setelah posisi pertama benar-benar aktif, maksimal dua setup per timeframe, maksimal satu pending. Entry harus berbeda berdasarkan ATR/risk, source close dan setupKey harus berbeda. Forex/Gold tetap satu per timeframe. Posisi berkorelasi; bukan simulasi sizing portofolio atau order broker.
- Forex Extended tetap default. Opsi Intraday eksperimental per pair: minimum TP bersih lokal M5/M15/M30 8/12/18 pip (bukan target tetap), jalur position/horizon dan H1-W1 tetap memakai minimum panjang. Tidak otomatis beralih atau mengubah TP/SL ledger lama. Opsi ini dapat menambah SL; tidak direkomendasikan sebagai pengganti pengujian forward. Export diagnostic mencatat profil dan replay CLI membaca profil itu.
- Gold M5 tetap memakai logika kualitas v4.21. Percobaan entry range yang lebih dangkal menghasilkan SL tambahan dan dibuang. Risiko terencana tetap maksimal 80 pip termasuk biaya, risiko aktual dapat melebihi batas saat gap. Tidak ada klaim peningkatan winrate/frekuensi Gold.
- Batas 180 Gold/Forex, 400 Crypto per source timeframe, semua tujuh TF, fundamental USD biquote, biaya yang sudah dikunci, format label dan warna status tetap. Ledger v4.21 diterima.

## Data dan hasil
Jendela 7 hari sebelum tiap ekspor, ledger kosong, biaya identik, technical replay tanpa fundamental historis. Angka tidak mewakili 7 hari M5 penuh; data dibatasi 180/400 per source. Snapshot yang tumpang tindih bukan pengujian independen. Semua empat snapshot terbaru masih 0 keputusan LIVE ketika diambil. Screenshot terbaru tidak punya OHLC baru yang bisa direplay tepat.

| Pair | v4.21 rencana / TP / SL | v4.22 default rencana / TP / SL |
|---|---|---|
| BTCUSDT | 9 / 2 / 0 | 10 / 3 / 0 |
| XAUUSD | 19 / 5 / 1 | 19 / 5 / 1 |
| EURUSD | 4 / 0 / 0 | 4 / 0 / 0 |
| GBPUSD | 2 / 0 / 1 | 2 / 0 / 1 |
| USDJPY | 2 / 0 / 0 | 2 / 0 / 0 |

Intraday eksperimental: EURUSD 5 rencana, 0 TP/SL; GBPUSD 3 rencana, 0 TP/2 SL; USDJPY 5 rencana, 2 TP/0 SL. Jangan samakan perubahan profil dengan peningkatan strategi default. BTC tambahan TP berasal dari replay historis, bukan TP live hari ini.

Gold walk: 385 candle M5 unik dari 5 ekspor, 331 evaluasi dengan batas 180 setiap evaluasi. Asumsi macro netral, 22 rencana (3 TP, 1 SL, 13 cancel, 4 expired, 1 unresolved); 75% dari 4 hasil selesai, +2.93041958R. Sama dengan v4.21 setelah perhitungan pada kode dan data ini; tidak ada bukti peningkatan. Sampel in-sample dan tidak independen, bukan validasi 70-80% LIVE.

## Pengujian
247/247 native + fundamental lulus. npm test 293/299 lulus; 6 gagal karena dependency acorn, PineTS, QuickJS tidak tersedia. File TS/TSX perubahan lolos transpile/syntax, bukan full typecheck. Build produksi, browser multi-tab, dan kapasitas API belum diverifikasi. Tidak ada order yang dikirim. Uji paper trading lokal sebelum deploy.
