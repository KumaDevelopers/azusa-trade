# Golden Moment Native v4.1

XAUUSD memperoleh tiga jalur setup M30. Semua limit menunggu konfirmasi dari candle M5 yang sudah tutup sebelum diterbitkan.

| Jalur | Yang diperiksa |
| --- | --- |
| Breakout dan retest | Penembusan struktur, perubahan peran support/resistance, retest yang bertahan, dan penolakan harga M5. |
| Pola candle pada SNR/SND | Hammer, Shooting Star, bullish/bearish engulfing, atau Morning/Evening Star di dekat pivot support/resistance terkonfirmasi atau zona supply/demand yang masih valid. Close M5 juga harus menembus struktur mikro. |
| SMC sweep dan reclaim | Wick menyapu pivot terkonfirmasi, harga kembali ke range, lalu close mematahkan struktur mikro. FVG yang belum tertutup dipakai bila dekat dengan level retest. Konfirmasi M5 tetap diperlukan. |

Setiap sinyal menyimpan alasan setup. Bila tersedia, kartu detail menampilkan batas zona, level sweep, BOS, titik tengah FVG, dan kondisi DXY saat limit diterbitkan. SL posisi yang sudah terbit tetap di level awal.

## Pembacaan USD

- Feed live menggunakan DXY H1 dari biquote. Arah dibaca dari perubahan enam jam pada candle tertutup serta keselarasan EMA 6/18. Perubahan di bawah 0,10% atau EMA yang tidak searah dianggap netral.
- DXY yang menguat memberi prioritas SELL XAUUSD. DXY yang melemah memberi prioritas BUY. Tanpa surprise aktif, perubahan moderat memengaruhi urutan kandidat, sedangkan perubahan minimal 0,20% yang dikonfirmasi EMA memfilter entry yang berlawanan.
- Kalender AS tetap memeriksa CPI, PPI, NFP, dan rilis lain dengan actual dan consensus. Konflik arah DXY dengan surprise aktif menahan entry baru. Blackout berita tetap berlaku. Perubahan DXY hanya dipakai saat memilih entry baru. Limit yang sudah diterbitkan tetap mengikuti aturan berita dan harga.
- Setup zona dan SMC pada mode live memerlukan DXY segar yang searah atau netral, penolakan harga, serta close M5 melewati struktur mikro. Saat DXY tidak tersedia, panel menampilkan status data dan breakout dapat tetap dinilai dengan kalender.

## Perbandingan replay XAUUSD

| Versi | Rencana | TP | SL | Winrate hasil tertutup | Net setelah biaya |
| --- | ---: | ---: | ---: | ---: | ---: |
| v4.0 | 57 | 20 | 16 | 55,6% | +18,76R |
| v4.1 | 58 | 21 | 16 | 56,8% | +20,51R |

Replay teknikal point-in-time memakai sepuluh rentang tanggal. Pembanding v4.0 memakai aturan kalender netral yang sama. v4.1 memakai DXY H1 historis dari Yahoo Finance, tersedia dalam simulasi lima detik sesudah close, serta kalender yang diasumsikan netral karena arsip actual dan consensus saat kejadian belum tersedia. Live memakai penyedia DXY biquote. Feed dan harga broker aktual bisa berbeda.

Setup candle pada zona menambah satu TP pada sampel. Setup SMC terdeteksi sebagai kandidat di pengujian teknis, tetapi tidak mencatat trade selesai pada replay final. Mengizinkan semua pola terbit bersamaan pada uji awal menurunkan performa. Kenaikan winrate versi ini kecil dan belum memvalidasi target 80% atau hasil live.

Ledger pengujian, rentang tanggal, dan sumber data ada di `docs/XAUUSD-V41-AUDIT.json`. Gunakan `node scripts/replay-xau.mjs XAUUSD-M5.csv FROM-UTC TO-UTC OUTPUT.json --dxy DXY-H1.csv` untuk mengulang replay dengan data lain. Kedua CSV menggunakan kolom `datetime,open,high,low,close,volume`. [DXY historis](https://finance.yahoo.com/quote/DX-Y.NYB/history/) · [Data M1 XAUUSD](https://github.com/kevingtlin/Market-Data-Lab/blob/main/XAUUSD_DUKASCOPY_M1_BID_ASK_README.md) · [Data tick XAUUSD](https://github.com/Touhid-HZ/xauusd-tick-data-2026) · [GetData Finance](https://github.com/getdata-finance/xauusd-5m-ohlcv-metals-historical-data)

142 tes dan build produksi lulus. Setelah ZIP diterapkan, panel Indicators menampilkan **Golden Moment · Native v4.1**.
