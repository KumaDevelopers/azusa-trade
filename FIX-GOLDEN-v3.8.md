# Golden Moment Native v3.8

## Perubahan sinyal

- Pullback BUY perlu close di atas high tertinggi dari tiga candle sebelumnya. SELL perlu close di bawah low terendah dari tiga candle sebelumnya. Untuk sweep, konfirmasi melewati dua candle sebelumnya. Sinyal tetap berupa limit dengan entry, TP, dan SL tetap.
- Break-and-retest menunggu close lanjutan searah breakout. Close yang kembali masuk range di antara breakout dan retest membatalkan konfirmasi.
- Limit baru berakhir jika harga jelas mencapai target sebelum limit terisi. Jika urutan fill dan TP/SL dalam candle masih ambigu, aturan OHLC konservatif tetap berlaku.
- Garis dan kotak trade selesai berhenti pada waktu penyelesaian. Panel Simulasi menampilkan jumlah untung, rugi, dan net R setelah biaya. Ledger live yang sudah tersimpan tetap dibaca dengan aturan eksekusi saat sinyal terbit.
- Batas input per timeframe tetap 180 untuk gold/forex dan 400 untuk crypto. Pemeriksaan fundamental dan timeframe atas tetap berlaku pada sinyal live.

## Perbandingan replay dengan v3.7

BUY LIMIT XAUUSD M5 pada 7 Desember 2026 pukul 22.35 WIB berhasil direproduksi, dengan entry 3.771,31, TP 3.784,89, dan SL 3.765,22. Pada v3.7, candle konfirmasi ditutup di 3.775,854, di bawah puncak pullback 3.780,443. Harga kemudian menyentuh entry dan SL. Pada v3.8, close itu gagal melewati swing tiga candle sehingga limit tidak diterbitkan.

| Sampel replay | v3.7 | v3.8 |
| --- | --- | --- |
| XAUUSD M5 dari cuplikan biquote | 1 SL, −1,00 R | 0 sinyal |
| XAUUSD semua timeframe tersedia pada cuplikan yang sama | 0 TP, 2 SL, −2,00 R | 0 TP, 1 SL, −1,00 R |
| Snapshot crypto bawaan, 5 simbol | 4 TP, 9 SL, −1,00 R | 5 TP, 6 SL, +4,00 R |
| Binance BTCUSDT dan ETHUSDT pada periode lanjutan | 2 TP, 3 SL, +0,82 R | 3 TP, 1 SL, +4,82 R |

Uji gold memakai candle tertutup biquote M5 hingga D1 pada 8 Desember 2026 pukul 09.23 WIB, dengan biaya harga 0,30 spread, 0,10 komisi, dan 0,10 slippage stop. Dua hasil lintas timeframe tetap belum dapat dipastikan karena ada celah data. Endpoint biquote menyimpan rentang berjalan dan hasil pada cuplikan ini bergantung pada candle yang sempat diambil. [Dokumentasi biquote](https://api.biquote.io/docs/)

Periode lanjutan memakai `GET /api/v3/klines` Binance Spot dengan `limit=400` dan `endTime=1796695200000`, memakai tujuh timeframe native. Hanya sinyal dari close setelah 23 November 2026 pukul 22.42 WIB hingga 8 Desember 2026 pukul 09.00 WIB yang dihitung. Pada hasil v3.8, empat trade selesai seluruhnya dari BTCUSDT, termasuk dua TP lintas timeframe dari waktu sinyal yang sama. Sinyal ETHUSDT batal sebelum fill. [Dokumentasi Binance Spot](https://developers.binance.com/en/docs/products/spot/rest-api/market-data-endpoints)

Hasil memakai data OHLC dan biaya asumsi UI, tanpa arsip fundamental point-in-time. Sampel gold masih menghasilkan satu SL dan belum cukup untuk mengukur winrate live. Target 80% belum terverifikasi.

Audit snapshot bawaan dapat dijalankan ulang dengan `npm run audit:golden`. Rincian hasil dan asumsi ada di `docs/GOLDEN-SNAPSHOT-AUDIT.md`.

## Verifikasi

`npm test` lulus 127 pengujian. `npm run typecheck` dan `npm run build` berhasil dengan Node.js 24. Setelah ZIP diterapkan dan aplikasi dibangun, panel Indicators menampilkan **Golden Moment · Native v3.8**.
