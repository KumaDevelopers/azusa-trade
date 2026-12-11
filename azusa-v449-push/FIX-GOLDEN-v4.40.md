# AzusaTrade v4.40 · XAUUSD

- Continuation M15–H1 menunggu harga menutup melewati batas struktur ketika wick menembus batas yang sama dan TP berada di balik batas tersebut.
- Reversal menunggu reclaim setelah break ke arah lawan. Retest SNR flip tetap bisa lolos jika harga bertahan pada level flip yang sudah dikonfirmasi.
- Saat blackout FOMC atau rilis USD berdampak tinggi, tampilkan NEWS WATCH dan tahan publikasi sinyal baru. Posisi yang sudah aktif tetap dipantau.
- Hasil SIM XAUUSD tersimpan di browser untuk versi mesin dan biaya yang sama. Pada pembaruan berikutnya mesin membawa hasil lama dan mengevaluasi waktu setelah pembaruan terakhir. Catatan terminal SIM disimpan hingga 90 hari. Batas masukan tetap 180 candle per timeframe.
- Label hasil XAUUSD menampilkan sumber LIVE atau SIM serta waktu selesai. Performa harian memakai WIB dan menghitung CUT PROFIT sebagai win serta CUT LOSS sebagai loss.

## Replay diagnostic

| Tanggal selesai WIB | Input | TP | SL | CUT LOSS | Win rate | Net R |
|---|---|---:|---:|---:|---:|---:|
| 9 Des 2026 | v4.39 pada diagnostic terbaru | 1 | 2 | 0 | 33,33% | −0,50 |
| 9 Des 2026 | v4.40 pada diagnostic terbaru | 1 | 0 | 0 | 100% | +1,50 |
| 9 Des 2026 | v4.40 meneruskan diagnostic 9 Des 17.51 WIB | 5 | 0 | 0 | 100% | +7,42 |
| 10 Des 2026 sampai 07.02 WIB | v4.40 | 0 | 0 | 0 | — | 0,00 |

Diagnostic lebih awal mencakup candle M5 yang sudah keluar dari jendela 180 candle pada diagnostic terbaru. Simulasi lanjutan membawa hasil dari tangkapan lebih awal. Angka tersebut berasal dari sampel yang dipakai untuk pengembangan. Target win rate LIVE harian ≥70% masih perlu diuji dengan data di luar sampel.
