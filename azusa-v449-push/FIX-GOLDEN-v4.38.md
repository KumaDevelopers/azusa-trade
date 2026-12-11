# AzusaTrade v4.38 | Konfirmasi entry XAUUSD

Seleksi entry baru berlaku pada M5–H1. Kandidat BUY LIMIT dan SELL LIMIT diperiksa pada harga rencana yang akan diterbitkan, setelah konfirmasi atau penyesuaian entry.

- **Continuation di ujung harga.** Jika limit sudah terlalu dekat support atau resistance sebelah depan dan TP memerlukan tembus level itu, sistem menunggu close yang benar-benar menembus batas. Zona SND, FVG, dan Fibonacci tetap memakai konfirmasi struktur dan zona mereka.
- **Reversal.** Saat dorongan lawan ke zona masih kuat, candle harus menembus struktur pendek dua candle sebelumnya. Syarat itu berlaku pada reversal M5 yang melawan tren M15 dan pada reclaim yang masih melawan tekanan tiga candle. Setup range box juga memerlukan close searah setelah pivot.
- Pemeriksaan menggunakan candle yang sudah tertutup saat keputusan. Aturan konflik arah, trailing SL, dan perhitungan CUT PROFIT/CUT LOSS tetap berlaku. Level atau hasil sinyal yang sudah tercatat di ledger LIVE tetap dipertahankan.

## Replay dengan input yang sama

| Snapshot WIB | Versi | Sinyal terbit | Fill | TP | SL | Win rate | Net R |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 9 Des 2026, 17.51 | v4.37 | 19 | 7 | 4 | 2 | 66,67% | +3,92 |
| 9 Des 2026, 17.51 | v4.38 | 15 | 6 | 5 | 0 | 100,00% | +7,42 |
| 8 Des 2026, 15.44 | v4.37 | 20 | 8 | 4 | 2 | 66,67% | +3,32 |
| 8 Des 2026, 15.44 | v4.38 | 18 | 8 | 4 | 1 | 80,00% | +4,23 |

Tanggal hasil dihitung dari waktu posisi selesai. Sinyal terbit, fill, dan hasil memakai tanggal observasi masing-masing. Tidak ada CUT PROFIT atau CUT LOSS di baris perbandingan ini. Exit dengan hasil bersih positif tetap masuk win.

Contoh yang diverifikasi pada 9 Desember adalah SELL M5 pukul 13.20, yang sebelumnya terbit dengan limit terlalu dekat support yang belum ditembus pada close. Audit memakai dua snapshot pengembangan dengan cakupan waktu dan candle terbatas. Hasil LIVE dan ambang 70% di luar sampel belum diverifikasi.

Verifikasi dengan `npm test`, `npm run build`, dan `node scripts/audit-golden-xau.mjs "<diagnostic.json>" audit-xau.json`.
