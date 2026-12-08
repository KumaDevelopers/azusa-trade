# Golden Moment Native v4.0

XAUUSD sekarang menerbitkan limit setelah breakout dan retest M30 mendapat konfirmasi tambahan dari candle M5 yang sudah tutup. Retest yang masuk terlalu dalam ke range breakout ditolak. Sistem mengabaikan kandidat yang sudah menyentuh batas invalidasi sebelum konfirmasi. Saat sinyal terbit, entry dihitung dari area retest yang teramati. SL tetap berada di luar struktur dan TP dibatasi pivot lawan atau proyeksi 1,75R bersih. RR bersih setelah konfirmasi harus minimal 1,35. Pemeriksaan berita dan konfirmasi H1/H4 tetap berlaku. Ledger lama masih memakai level saat sinyal terbit.

## Replay XAUUSD

| Rentang yang diperiksa | v3.9 TP / SL | v3.9 net R | v4.0 TP / SL | v4.0 net R |
| --- | ---: | ---: | ---: | ---: |
| Sep–Nov 2024 | 3 / 5 | +0,64 | 2 / 2 | +1,50 |
| Des 2024–Feb 2025, uji setelah aturan dikunci | 7 / 5 | +9,00 | 5 / 3 | +5,75 |
| Mar–Mei 2025 | 3 / 11 | −5,52 | 2 / 3 | +0,50 |
| Jun–Agu 2025 | 0 / 2 | −2,00 | 0 / 2 | −2,00 |
| Okt–Des 2025 | 3 / 5 | +1,00 | 4 / 1 | +5,76 |
| Jan–Mar 2026 | 4 / 4 | +4,00 | 2 / 1 | +2,50 |
| Apr–Jun 2026 | 5 / 6 | +3,64 | 2 / 2 | +1,50 |
| Jul–Okt 2026 | 4 / 3 | +4,78 | 2 / 1 | +2,50 |
| Nov–awal Des 2026 | 2 / 1 | +3,00 | 1 / 1 | +0,75 |
| **Total** | **31 / 42** | **+18,53** | **20 / 16** | **+18,76** |

Pada empat sampel yang dipakai di audit v3.9, hasilnya berubah dari 14 TP dan 15 SL menjadi 9 TP dan 5 SL. Pada gabungan sembilan rentang, winrate hasil tertutup naik dari 42,5% ke 55,6%. Sinyal yang terbit turun dari 181 ke 55. Pada cuplikan biquote yang memicu revisi sebelumnya, kedua versi tidak menerbitkan setup. Performa live dan target 80% masih perlu dibuktikan.

Setiap evaluasi menggunakan maksimum 180 candle terbaru per timeframe dan simulasi publikasi lima detik setelah close M5. Spread 0,30, komisi 0,10, dan slippage stop 0,10 dicatat dalam satuan harga. Fundamental diasumsikan netral di replay teknikal. Hasil belum pasti dan limit yang tidak terisi tercatat dengan status masing-masing. Periode Desember 2024 hingga Februari 2025 diproses setelah kode strategi dikunci. Rentang lain dipakai untuk pengembangan atau perbandingan.

Ledger per sinyal, batas waktu UTC, dan hash data tersedia di `docs/XAUUSD-V40-AUDIT.json`. Gunakan `node scripts/replay-xau.mjs MID-M5.csv FROM-UTC TO-UTC OUTPUT.json` untuk menguji data M5 sendiri. [Dukascopy M1 via Market-Data-Lab](https://github.com/kevingtlin/Market-Data-Lab/blob/main/XAUUSD_DUKASCOPY_M1_BID_ASK_README.md) · [Dukascopy tick 2026](https://github.com/Touhid-HZ/xauusd-tick-data-2026) · [GetData Finance](https://github.com/getdata-finance/xauusd-5m-ohlcv-metals-historical-data)

Seluruh 133 tes dan build produksi lulus. Setelah ZIP diterapkan, panel Indicators menampilkan **Golden Moment · Native v4.0**.
