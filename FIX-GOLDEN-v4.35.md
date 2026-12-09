# AzusaTrade v4.35 | XAUUSD Golden Moment

Seleksi baru aktif untuk XAUUSD M5, M15, M30 dan H1. Kandidat dari SNR, SND, Fibonacci, candlestick pada level, SMC/FVG, serta Trend/Range bersaing berdasarkan konfluensi, posisi limit, dan RR bersih. H4–W1 memakai strategi swing yang sudah ada.

- FVG memerlukan displacement yang menembus struktur dan penolakan pada retest pertama. Pantulan range memerlukan batas teruji dan close kembali ke dalam range. Pullback tren bisa memakai struktur pendek saat koreksi belum sampai EMA20.
- Momentum dan struktur timeframe atas menahan break awal yang berlawanan dengan tren dominan, pantulan dangkal yang belum terkonfirmasi, dan continuation yang sudah terlalu jauh dari area nilai.
- Entry hanya BUY LIMIT atau SELL LIMIT. SL tetap di luar invalidasi struktur. TP dibatasi level lawan yang teramati. Jalur lokal memerlukan RR bersih minimal 1,15 setelah biaya, dengan batas risiko intraday yang sama.
- M5/M15 dapat menerbitkan setup searah kedua pada level terpisah setelah posisi pertama bergerak minimal 1R dan SL setup tambahan berada di luar area risiko posisi pertama. Maksimal satu pending per timeframe.
- LIVE tetap memakai pemeriksaan fundamental, DXY, berita dan feed segar sebelum publikasi. Limit yang sudah diterbitkan mempertahankan level asal. Ledger LIVE lama tetap terbaca. Gold tetap memakai maksimal 180 candle per timeframe.

## Replay per hari WIB

Semua perbandingan memakai snapshot `Golden-Diagnostic-XAUUSD-1796813499.json` dan berhenti pada 9 Desember 2026 pukul 17.51 WIB. WIN/LOSS berdasarkan tanggal hasil teramati. Kolom Terbit dan Fill memakai tanggal masing-masing.

| Hari WIB | Versi SIM | Terbit | Fill | TP | SL | Win rate | Net R |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 9 Des | Diagnostic v4.32 | 23 | 8 | 2 | 4 | 33,33% | −1,08 |
| 9 Des | Replay v4.34 | 27 | 10 | 4 | 4 | 50,00% | +1,92 |
| 9 Des | Replay v4.35 | 24 | 10 | 5 | 2 | 71,43% | +5,42 |
| 8 Des | Diagnostic v4.32 | 10 | 3 | 3 | 0 | 100,00% | +4,02 |
| 8 Des | Replay v4.34 | 11 | 3 | 3 | 0 | 100,00% | +3,95 |
| 8 Des | Replay v4.35 | 7 | 3 | 3 | 0 | 100,00% | +3,95 |

Replay 9 Des v4.35 juga mencatat 12 CANCEL, 2 kedaluwarsa dan 1 hasil belum dapat dipastikan. Snapshot LIVE 9 Des mencatat 0 TP, 1 SL, 2 CANCEL dan 1 posisi aktif. Angka 71,43% berasal dari tujuh posisi selesai dalam replay teknikal pada sampel pengembangan. Performa LIVE, data fundamental historis, serta hasil pada hari lain di luar sampel belum diverifikasi. Cakupan M5 dalam input terbaru mulai 9 Des pukul 01.55 WIB.

Reproduksi dengan `node scripts/audit-golden-xau.mjs "Golden-Diagnostic-XAUUSD-1796813499.json" audit-xau.json`. JSON hasil audit memuat rincian per metode dan timeframe. Untuk verifikasi source jalankan `npm ci`, `npm test`, dan `npm run build` dengan Node 24.
