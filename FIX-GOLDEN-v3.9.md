# Golden Moment Native v3.9

XAUUSD memakai setup **M30**. H1 dan H4 memberi konteks tren, dan M5 mengamati fill, TP, serta SL. Chart tetap menampilkan sinyal M30 ketika timeframe tampilan diganti ke M5 atau timeframe lain. Level entry, TP, dan SL tetap sepanjang umur sinyal. Pemeriksaan berita dan batas 180 candle per timeframe tetap berlaku. Ledger yang sudah terbit pada v3.8 tetap dapat digunakan.

M5 sebagai sumber entry diuji dengan metode sweep/reclaim baru, tetapi kandidat tersebut rugi pada rentang Oktober–Desember 2025. M30 menghasilkan net R positif pada empat rentang yang dibandingkan. Karena frekuensi sinyal ikut turun, penurunan jumlah SL harus dibaca bersama jumlah TP dan net R.

## Replay XAUUSD

| Periode sampel | v3.8 TP / SL | v3.8 net R | v3.9 TP / SL | v3.9 net R |
| --- | ---: | ---: | ---: | ---: |
| Okt–Des 2025, Dukascopy M1 bid/ask | 22 / 62 | −20,14 | 3 / 5 | +1,00 |
| Apr–Jun 2026, GetData Finance M5 | 15 / 34 | −5,18 | 5 / 6 | +3,64 |
| Jul–Okt 2026, Dukascopy M1 bid/ask | 21 / 58 | −17,51 | 4 / 3 | +4,78 |
| Nov–awal Des 2026, Dukascopy tick bid/ask | 12 / 15 | +7,29 | 2 / 1 | +3,00 |
| Total empat periode | 70 / 169 | −35,54 | 14 / 15 | +12,41 |

Target **8 TP dan 0 SL belum tercapai**. Pada cuplikan biquote 8 Desember 2026 sebelumnya, v3.8 mencatat 1 SL dan v3.9 tidak menerbitkan setup baru. Cuplikan tersebut tidak memiliki TP pada kedua versi.

## Metode pengujian

- Setiap evaluasi memakai maksimum 180 candle tertutup terbaru per timeframe. Sinyal dan fill diproses sejalan dengan urutan data, dengan simulasi publikasi lima detik setelah close M5.
- Arsip bid/ask M1 dijadikan perkiraan OHLC mid dengan merata-ratakan komponen bid dan ask pada menit yang sama, lalu diagregasi ke M5. Arsip tick menggunakan mid setiap tick sebelum agregasi M5. Sampel GetData sudah berupa candle M5. Timeframe yang lebih tinggi dibentuk dari M5.
- Semua periode memakai biaya harga 0,30 spread, 0,10 komisi round-trip dan 0,10 slippage stop. Kalender diasumsikan netral untuk simulasi teknikal. Data, spread, urutan intrabar, dan pengisian broker live bisa berbeda.
- Sampel dipakai dalam pemilihan metode. Hasilnya belum memverifikasi akurasi live atau target winrate. Trade tidak terisi, batal, terbuka, dan yang datanya terputus tercatat dalam ledger audit.
- Sumber data dan sidik jari berkas tersedia bersama ledger ringkas di `docs/XAUUSD-V39-AUDIT.json`. [Dukascopy M1 via Market-Data-Lab](https://github.com/kevingtlin/Market-Data-Lab/blob/main/XAUUSD_DUKASCOPY_M1_BID_ASK_README.md) · [Dukascopy tick 2026](https://github.com/Touhid-HZ/xauusd-tick-data-2026) · [GetData Finance](https://github.com/getdata-finance/xauusd-5m-ohlcv-metals-historical-data)

`node scripts/replay-xau.mjs MID-M5.csv FROM-UTC TO-UTC OUTPUT.json` menjalankan replay teknikal point-in-time dengan CSV M5 berheader `datetime,open,high,low,close,volume`. Gunakan ISO 8601 UTC dan sertakan candle pemanasan sebelum periode evaluasi.

## Verifikasi

130 pengujian lulus. Build produksi dan pemeriksaan TypeScript berhasil. Setelah ZIP diterapkan, panel Indicators menampilkan **Golden Moment · Native v3.9**.
