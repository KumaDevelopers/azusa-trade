# Golden Moment v3 — Pine companion

## Pilih versi yang sesuai

Mesin utama aplikasi berada di `lib/golden-engine.mjs`, dengan kalender/fundamental melalui `/api/fundamentals`. Panel Golden Moment aplikasi menyediakan ledger yang sama ketika chart berpindah timeframe. Semua keputusan menggunakan candle yang telah selesai dan informasi fundamental yang sudah diketahui saat keputusan dibuat.

`indicators/GoldGuard.pine` dan `indicators/GoldGuard-Golden-Moment.pine` adalah file yang identik: companion Pine v6 untuk pemeriksaan teknikal atau input fundamental manual. File ini **bukan salinan satu banding satu mesin aplikasi**. Ia tidak bisa mengambil API key server aplikasi, tidak membaca rilis CPI/NFP/PPI secara otomatis, dan tidak mewakili ledger seluruh timeframe. Memasang Pine saja tidak mengaktifkan integrasi fundamental aplikasi.

Pine menggunakan timeframe chart serta satu timeframe lebih tinggi sebagai konteks. Contohnya M5 menggunakan M15, M15 menggunakan H1, M30/H1 menggunakan H4, H4 menggunakan D1, D1 menggunakan W1. W1 memerlukan data bulanan yang didukung provider. Gunakan panel Golden Moment aplikasi untuk daftar sinyal M5 sampai W1 yang konsisten di semua tampilan chart.

## Aturan yang berubah

Tiga setup struktur menggantikan banyak metode lama: sweep dan reclaim likuiditas; breakout yang diikuti retest pada candle berikutnya; pullback ke rata-rata dengan struktur tren searah. Setiap setup wajib memenuhi arah tren lokal dan HTF, penutupan candle konfirmasi, jarak entry yang wajar, ruang menuju target, serta net reward/risk minimum.

Sinyal hanya berupa buy/sell **limit**. Candle pembentuk sinyal tidak boleh sekaligus digunakan untuk menganggap order terisi. Entry, SL, TP, dan asumsi biaya disimpan saat rencana terbit. SL berada di luar struktur dengan buffer volatilitas dan biaya. Tidak ada reverse otomatis M5 crypto, smart cut, pemindahan ke BE, trailing, atau pelebaran SL setelah publikasi.

Target berada sebelum resistance/support lawan bila level itu diketahui. Setup dibatalkan jika ruang yang tersedia tidak memenuhi reward/risk minimum. Satu rencana per timeframe chart dapat pending atau aktif. Rencana baru di struktur yang sama membutuhkan pembaruan struktur, bukan sekadar kuota/jeda untuk memaksakan frekuensi sinyal.

## Batas candle

Adapter Azusa benar-benar memangkas input utama dan input HTF menjadi **180 candle gold/forex** atau **400 candle crypto**. V3 tidak melakukan backfill dan tidak mengambil arsip tambahan di luar batas itu.

Pada TradingView, dataset chart dikendalikan platform. Parameter `indicator(calc_bars_count)` bertipe konstanta sehingga tidak dapat berganti otomatis berdasarkan jenis simbol. Companion tidak mengklaim mengatur jumlah data chart TradingView: kalkulasi lokal hanya menggunakan jendela 180/400 harga terbaru, dan setiap permintaan HTF dibatasi 180/400. SMA/ATR lokal menerima `na` di luar jendela tersebut. Batas input jaringan yang pasti berlaku di adapter aplikasi.

Window yang singkat bukan bukti keandalan statistik. Reload pada window baru dapat menghilangkan transaksi lama dari simulasi Pine; ledger aplikasi menangani kebutuhan riwayat secara terpisah.

## Fundamental dan news pada Pine

Mode awal v3.4 adalah **Uji teknikal saja** (SIM, bukan sinyal live). Jika memilih **Fundamental manual**, tidak ada rencana terbit sebelum pengguna mengisi bias aset, waktu informasi diketahui, masa berlaku, dan konfirmasi bahwa fundamental serta kalender sudah diperiksa. Waktu berlaku yang kosong/kedaluwarsa memblokir setup. Bias yang diisi adalah bias aset yang sedang dilihat, bukan arah USD.

Tiga slot kalender manual tersedia. Jeda minimal 30 menit sebelum dan 20 menit setelah rilis. Pending limit dibatalkan saat candle beririsan dengan jendela news atau informasi manual tidak lagi valid. Posisi simulasi yang sudah aktif tetap menggunakan SL/TP awal. Kalender manual harus diisi lengkap oleh pengguna; Pine tidak mengetahui berita yang tidak dimasukkan.

Mode **Uji teknikal saja** sengaja diberi label berbeda dan tidak boleh diartikan sebagai validasi fundamental. Jangan mengisi bias yang baru diketahui hari ini seolah-olah sudah diketahui sebelum news. Tidak ada ramalan angka actual atau persentase probabilitas buatan pada companion.

## Simulasi dan statistik

Jika TP dan SL tersentuh pada candle yang sama, hasil dihitung merugikan (SL) karena urutan intrabar tidak diketahui. Target di candle pengisian limit hanya dihitung jika order jelas sudah terisi di pembukaan, atau penutupan membuktikan target dicapai sesudah fill. Gap menembus stop menggunakan harga pembukaan yang lebih buruk ditambah slippage. Biaya diambil dari rencana awal.

Pending yang expired atau dibatalkan tidak dianggap TP. Panel menunjukkan jumlah transaksi selesai, TP/SL, winrate pengamatan beserta jumlah sampelnya, net R, dan expectancy. Tulisan target 80% selalu **belum terverifikasi**; persentase pengamatan dari window pendek bukan jaminan hasil berikutnya.

Asumsi biaya otomatis adalah nilai ilustratif, bukan spread/komisi broker nyata. Masukkan biaya round-trip dalam satuan harga dan slippage tick yang sesuai instrumen sebelum menggunakan simulasi untuk penilaian.

## Pengujian

- `npm run check:goldguard:180`: memeriksa kontrak sumber 180/400, HTF terkonfirmasi, dan penghapusan aturan lama.
- `node --test tests/golden-pine.test.mjs tests/pine-advanced.test.mjs`: menjalankan PineTS asli pada fixture sintetis untuk menguji default fundamental tertutup, limit setelah candle setup, level tetap, candle TP+SL ambigu, tidak ada kebocoran candle masa depan, serta cap/no-backfill pada adapter.
- `npm run test:goldguard:historical -- BTCUSDT 15m`: smoke pada snapshot/arsip lokal nyata dengan cap yang sama. Tidak menghasilkan klaim winrate live.

PineTS 0.13.1 dapat menjalankan companion dalam pengujian lokal. Itu bukan bukti kompilasi pada editor TradingView atau kesetaraan hasil platform. Tidak ada order broker yang dikirim oleh tes maupun companion ini.

## Referensi teknis primer

- TradingView, data/timeframe dan konfirmasi HTF: https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/
- TradingView, repainting dan batas lower-timeframe security: https://www.tradingview.com/pine-script-docs/faq/other-data-and-timeframes/
- TradingView, deklarasi dan `calc_bars_count`: https://www.tradingview.com/pine-script-docs/language/declaration-statements/
- TradingView, referensi `indicator` (`calc_bars_count` konstanta): https://www.tradingview.com/pine-script-reference/v6/#fun_indicator
