# AzusaTrade

Golden Moment v3 merombak metode sinyal menjadi setup struktural dengan limit entry, level tetap, dan filter fundamental. Batas input tetap 180 candle gold/forex dan 400 crypto. Panel aplikasi menyediakan ledger semua timeframe serta prediksi news bersyarat. Target winrate 80% belum merupakan hasil yang terverifikasi.

Terminal analisis pasar dengan Next.js, TypeScript, Tailwind CSS, dan Lightweight Charts. Workspace mendukung chart utama, chart pembanding kripto, analisis lintas timeframe, indikator, gambar chart, berita, kalender, paper trading, dan backtest EMA/SMA.

## Pengembangan

Gunakan Node.js 24.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Buka http://localhost:3000. Jalankan `npm run build` dan `npm start` untuk menguji hasil build produksi. Gunakan `npm test` dan `npm run benchmark` untuk memeriksa engine. Hasil pengukuran tercatat di [BENCHMARK.md](BENCHMARK.md).

## Deploy ke Vercel

Impor direktori ini sebagai proyek Next.js atau jalankan Vercel CLI dari root. Build menggunakan `npm run build`. Simpan konfigurasi server sebagai Environment Variables pada proyek.

```bash
npx vercel login
npx vercel
npx vercel --prod
```

| Konfigurasi | Kegunaan |
| --- | --- |
| Tanpa API key | Histori dan streaming spot kripto Binance/OKX, berita RSS Federal Reserve, BEA dan CoinDesk, jadwal resmi BLS/Fed, serta observasi FRED US10Y. |
| **Tanpa API key** | Forex dan Metals menggunakan biquote MT5 (REST OHLC + SignalR WebSocket). Harga bergantung sumber broker biquote, bukan harga referensi universal. |
| Streaming Forex | SignalR langsung dari browser ke `https://biquote.io/hubs/tick`. Tidak diperlukan relay, WebSocket server Vercel, atau key. |
| Economic calendar | biquote public API, no key; BLS schedule fallback. |
| `DATABASE_URL` | Pasang Neon untuk proyek ini melalui Vercel Marketplace. Jalankan `db/schema.sql` di Neon untuk mengaktifkan backup dan sinkronisasi admin. |
| `AZUSA_ADMIN_PASSWORD_HASH` | Hash password untuk akun `admin`. Buat dengan `node scripts/admin-password.mjs`, lalu simpan sebagai variabel rahasia di Vercel dan redeploy. |
| `JUDGE0_URL`, `JUDGE0_AUTH_TOKEN`, `JUDGE0_C_LANGUAGE_ID`, `JUDGE0_JAVA_LANGUAGE_ID`, `RUNNER_ACCESS_KEY` | Compiler C dan Java opsional. Gunakan URL HTTPS, token API, dan ID bahasa dari instans Judge0 terisolasi. |

Anggap kunci pemulihan Neon sebagai kredensial. Backup dipicu dari menu Pengaturan. Setiap simpan memeriksa revisi sehingga satu perangkat tidak menimpa backup yang telah diperbarui perangkat lain. Library script lokal memakai IndexedDB tanpa batas jumlah dari aplikasi. Ukuran transfer snapshot mengikuti batas HTTP Vercel.

Untuk sinkronisasi otomatis, buka **Setelan → Akun admin**. Login pertama mengunggah workspace perangkat tersebut jika Neon masih kosong. Tunggu status **Tersinkron ke Neon** sebelum membuka perangkat lain. Login berikutnya memuat workspace dari Neon, termasuk layout, favorit, indikator dan script, gambar chart, alert, paper trading, dan catatan. Jika dua perangkat mengubah revisi yang sama, perubahan cloud bisa diambil dari menu akun.

### Forex, emas dan perak (biquote, tanpa API key)

1. Deploy source AzusaTrade ini ke Vercel menggunakan Node 24.
2. Periksa `/api/config` -> `forexProvider: "biquote"` dan `forexStream: "https://biquote.io/hubs/tick"`.
3. Periksa `/api/history?symbol=XAUUSD&frame=5m&limit=10` dan `/api/price?symbol=XAUUSD`. Status `stale`/`quoteStale` menandai data yang tidak segar.
4. Buka chart XAUUSD. Status `LIVE` hanya muncul setelah tick asli dari SignalR masuk; jika negosiasi/stream gagal, chart memakai snapshot REST bertanda `POLLING`. Harga tidak dibuat-buat.
5. biquote hanya mendokumentasikan OHLC native 1m, 5m, 15m, 30m, 1h, 4h, 1d. Timeframe lain di atas 1 menit diagregasi dari yang tersedia; di bawah 1 menit tidak ditawarkan untuk Forex. Histori terbatas pada rolling window penyedia; fitur load-older dapat habis tanpa error sistem.
6. `DXY` hanya akan tampil jika simbol itu benar-benar tersedia pada feed biquote. `US10Y` tetap memakai FRED dan tidak disimulasikan sebagai tick.

Dokumentasi resmi: https://biquote.io/docs/ . Pastikan hak penggunaan/redistribusi sesuai tujuan website publik sebelum digunakan secara komersial. Kualitas, waktu, ketahanan, dan cakupan feed tidak dikendalikan AzusaTrade.

## Runtime indikator

- Maksimal 10 indikator aktif pada chart utama. Indikator dapat dibuka pada timeframe berbeda. Dasbor editor menampilkan hasil compile dan runtime serta menyediakan impor dan ekspor kode sumber.
- JavaScript/TypeScript dapat memakai `function calculate(candles)` dengan hasil array plot `{ name, values, color?, type? }`. Satu nilai angka atau `null` per candle. Opsional gunakan `const title` dan `const overlay`. QuickJS/Wasm berjalan di Web Worker dengan batas waktu dan memori. Formula deklaratif `plot()` yang sudah disimpan tetap didukung.
- Pine v6 sederhana memakai interpreter deklaratif; script lanjutan dirutekan ke PineTS 0.13.1 di Web Worker. Companion Golden v3 sudah diuji pada runtime lokal dengan batas 180/400, tetapi kesetaraan dengan TradingView belum dinyatakan. Panel Golden Moment aplikasi memakai mesin kanonik tersendiri agar ledger tetap sama saat berpindah timeframe.
- C dan Java memiliki mode formula lokal dan opsi compiler Judge0. Opsi compiler menjalankan program dari editor pada instans Judge0. Contoh input stdin dan format output tersedia sebagai template. Setiap baris stdin berisi `time,open,high,low,close,volume`, setiap baris stdout berisi satu angka atau `null`. Operator memasukkan `RUNNER_ACCESS_KEY` di editor. Runner harus mengaktifkan mode sinkron `wait=true`, menolak jaringan dari program, dan menjalankan sandbox proses sesuai konfigurasi Judge0. Script native diperbarui pada candle baru atau terkonfirmasi, dengan jeda minimal antareksekusi.
- Price alert dan indicator alert berjalan pada pasar dan timeframe chart aktif saat workspace terbuka. Indicator alert memakai nilai candle terkonfirmasi. Paper trading adalah simulasi berdasarkan harga stream chart aktif. Backtest menggunakan candle tertutup dan fill pada pembukaan berikutnya.

## Golden Moment dan companion Pine

Mesin utama di aplikasi menghitung setup memakai candle terkonfirmasi, menunggu limit terisi, dan menjaga entry/SL/TP yang sudah diterbitkan. Fundamental yang tidak tersedia, kedaluwarsa, atau belum diketahui pada waktu keputusan menahan sinyal baru. Kalender dan skenario news tidak diperlakukan sebagai ramalan actual atau kepastian arah pasar.

`indicators/GoldGuard.pine` dan `indicators/GoldGuard-Golden-Moment.pine` adalah companion Pine v6 yang identik. Companion menggunakan input fundamental manual dan timeframe chart; ia tidak mengambil API fundamental server dan tidak menggantikan ledger semua timeframe aplikasi. Lihat [panduan Pine](docs/GOLDGUARD-PINE.md) untuk aturan, asumsi biaya, dan batasannya. Sumber dapat dimuat dari editor pada deployment jika `GOLDGUARD_SOURCE_PUBLIC=1` diatur.

Metode lama tidak lagi menjadi default. Sumber legacy disimpan hanya sebagai referensi di `indicators/archive/GoldGuard-legacy.pine`. Perintah parity lama berlaku untuk ekspor legacy yang memiliki kolom audit lama; jangan memakainya untuk mengklaim v3 identik dengan strategi v2.

```bash
npm run check:goldguard:180
node --test tests/golden-pine.test.mjs tests/pine-advanced.test.mjs
npm run test:goldguard:historical -- BTCUSDT 15m
```

Nama perintah `check:goldguard:180` dipertahankan untuk kompatibilitas, tetapi sekarang memverifikasi kontrak 180/400 dan perilaku baru. Tes sintetis membuktikan aspek implementasi seperti urutan fill dan level tetap; tes tersebut tidak membuktikan profitabilitas. Pengukuran winrate memerlukan observasi forward atau pengujian di luar sampel dengan biaya dan rekaman fundamental sesuai waktu aslinya.
