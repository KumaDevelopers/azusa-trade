# AzusaTrade v4.39 | NEWS WATCH XAUUSD

- **FOMC**: sinyal baru LIVE dan SIM dijeda mulai 120 menit sebelum keputusan suku bunga sampai 60 menit setelah jadwal mulai konferensi pers. CPI, NFP, PPI, dan rilis USD berdampak tinggi lain memakai jeda 30 menit sebelum dan sesudah jadwal.
- Selama jeda, panel menampilkan **NEWS WATCH** dengan alasan dan waktu akhir jadwal. Kandidat dapat dilihat sebagai WATCH. Kandidat tersebut tidak menjadi order virtual atau hasil WIN/LOSS.
- Limit lama yang diketahui masih pending dibatalkan di batas jadwal. Jika urutan fill dan pembatalan tidak bisa dipastikan dari data harga, statusnya tidak pasti. Posisi yang sudah terbukti terisi masih dipantau dengan TP, SL, dan trailing yang ada.
- XAUUSD M5–H1 menahan setup ketika waktu yang tersisa menuju jeda lebih singkat dari 30 menit atau tiga candle source, mana yang lebih panjang. Setelah jeda, struktur baru harus terlihat pada candle pascaberita yang sudah tutup. Pemeriksaan fundamental LIVE tetap berlaku.
- Reversal yang melawan dua timeframe atas perlu break struktur yang lebih jelas. Posisi lama tidak dipotong karena proposal berlawanan yang TP-nya sudah jauh lebih dekat dari retracement ke entry.
- SIM memakai jadwal yang telah diketahui pada waktu keputusan. Snapshot setelah event tidak digunakan untuk menyisipkan kalender pada waktu lampau. Browser menyimpan waktu jadwal pertama kali terlihat. Jadwal keputusan FOMC 2026–2027 yang diumumkan sebelumnya juga tersedia saat feed kalender gagal. Actual, consensus, dan DXY historis tidak direkonstruksi.

## Diagnostic 10 Desember 2026 pukul 07.02 WIB

Pada diagnostic v4.38 tidak ada sinyal LIVE di ledger. SL yang terlihat berasal dari SIM. Pada 10 Desember, BUY M5 pukul 00.15 dan BUY M30 pukul 22.30 hari sebelumnya masing-masing berakhir SL. Jadwal FOMC 10 Desember menurut WIB adalah keputusan pukul 02.00 dan konferensi pers pukul 02.30. Aplikasi menerapkan satu jeda dari 00.00 hingga 03.30 WIB.

| Hasil menurut tanggal posisi selesai | Versi SIM | TP | SL | CUT LOSS | Win rate | Net R |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 9 Des | v4.38 | 0 | 2 | 2 | 0% | −2,99 |
| 9 Des | v4.39 | 1 | 2 | 0 | 33,33% | −0,50 |
| 10 Des sampai 07.02 | v4.38 | 0 | 2 | 0 | 0% | −2,00 |
| 10 Des sampai 07.02 | v4.39 | 0 | 0 | 0 | — | 0,00 |

Perbandingan memakai candle dan biaya yang sama. v4.39 memakai waktu observasi jadwal dari diagnostic 9 Desember juga. Tanggal 10 Desember tidak memiliki posisi selesai pada replay v4.39, sehingga win rate belum terukur. Catatan LIVE yang sudah selesai tidak ditulis ulang.

Audit dengan `node scripts/audit-golden-xau.mjs "<diagnostic-latest.json>" audit-xau.json "<diagnostic-earlier.json>"`.

Sumber jadwal resmi [FOMC 2026](https://www.federalreserve.gov/newsevents/pressreleases/monetary20240809a.htm) dan [revisi FOMC 2027](https://www.federalreserve.gov/newsevents/pressreleases/monetary20261112a.htm).
