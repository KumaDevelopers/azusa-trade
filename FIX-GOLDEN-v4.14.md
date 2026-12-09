# Golden Moment v4.14 — kandidat strategi terpisah

Basis: full source v4.11 + patch v4.12, chart fix v4.12.1, v4.13. Tidak mengubah dependency, format chart, warna pending biru atau retensi status abu-abu 72 jam. Tidak mengganti level sinyal yang pernah diterbitkan; ledger v4.13 tetap diterima.

- Gold: range rotation menolak primary HTF berlawanan dan impuls enam candle (>=4 close melawan arah, perpindahan >1,35 ATR). Tambahan channel correction/directional retest pada M15–W1; tidak mengambil alih breakout lama yang masih perlu retest. Hasil sampel belum menunjukkan peningkatan swing H4/D1/W1.
- Crypto: compression breakout harus punya primary HTF searah dan risiko <=2,4 ATR; tambah rolling VWAP dan breakout yang telah diuji kembali dengan volume exchange. Biaya tetap sama, bukan diperkecil; warning jika batas risiko tidak mungkin menampung biaya aktual yang dikonfigurasi. Eksperimen cap biaya 30% ditolak (3 SL tambahan).
- Forex: reclaim EMA terpisah; break-retest membutuhkan close di luar struktur; buffer risiko 1,25 ATR pada metode tertentu, target dibatasi pivot. Eksperimen channel tambahan ditolak karena SL meningkat. Kalender masih USD, bukan seluruh agenda GBP/EUR.
- H1–W1 LIVE: bila M5 terlalu pendek, jalur sebelum publikasi dapat diperiksa dari bar tertutup yang menutup interval secara utuh, tanpa menyentuh entry/TP. Tidak boleh memakai coarse OHLC untuk mengasumsikan fill. Pasca news, dua M5 tertutup dan struktur aktual baru harus mengonfirmasi arah, tanpa memintas blokir fundamental, HTF atau validasi path. Eksekusi LIVE tetap M5.
- Gold/forex 180, crypto 400; semua TF; fixed limit; tidak ada transaksi otomatis. SIM dan LIVE dipisah.

## Replay terbaru (ekspor 9 Des 2026 sekitar 08:54 WIB)

7d (rencana/TP/SL/net R): BTC 12/2/5/-1,20 -> 6/2/0/+3,40; GBPUSD 3/1/2/-0,40 -> 4/2/1/+1,81; XAUUSD 11/1/2/-0,64 -> 9/2/0/+2,78. 24h: BTC 0 -> 0; GBPUSD 2 SL -> 1 SL dan 1 aktif; XAUUSD 1 TP/2 SL -> 2 TP/0 SL (M5 dan M15), 5 batal/expired. Seluruh replay LIVE dengan ledger kosong pada waktu ekspor masih 0. Tidak menjanjikan peningkatan frekuensi. Replay menggunakan data input dan biaya asli, bukan fundamental historis atau forward test. Gold ekspor sebelumnya 8 Des mengalami regresi 4 TP/0 SL -> 4 TP/2 SL pada 7d; snapshot crypto bawaan 22 ->25 rencana, 7 TP/6 SL tetap, net 7,60 ->7,21R. Semua sampel pendek dan digunakan dalam pengembangan; bukan validasi independen.

## Tes

168/168 native (tanpa golden-pine.test.mjs); 172/176 test:golden; 212/218 seluruh unit tests; kegagalan dependency pinets/acorn/quickjs-emscripten. TSX transpile berhasil, bukan typecheck penuh. Build produksi belum diuji.

Terapkan di atas v4.13. Uji `npm run typecheck`, `npm test`, `npm run build` dan `node scripts/replay-golden-diagnostic.mjs "D:\\Downloads\\Golden-Diagnostic-XAUUSD-1796781237.json"`. Ulangi untuk BTCUSDT dan GBPUSD. Jangan menganggap hasil replay sebagai trade live atau target winrate yang telah tercapai. Gunakan kandidat ini untuk paper/observasi; jangan langsung jadikan strategi produksi untuk dana riil.
