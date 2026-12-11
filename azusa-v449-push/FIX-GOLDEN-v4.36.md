# AzusaTrade v4.36 | Konflik arah XAUUSD

- Berlaku pada M5, M15, M30, dan H1. Kandidat yang searah tetap mengikuti batas dan verifikasi entry biasa. Kandidat lawan melewati seleksi struktur, timeframe, dan konfluensi sebelum bisa mengganti posisi lama. M15 SELL bisa menggantikan M30 BUY jika M30 sudah menutup break bearish baru, M15 juga mengonfirmasi struktur sell, dan konfluensinya lebih kuat. Jika dua keputusan terjadi bersamaan, timeframe lebih tinggi diperiksa dulu.
- Jika kandidat lawan lolos, limit lama yang terbukti belum terisi berstatus CANCEL. Posisi yang sudah terisi secara virtual ditutup berdasarkan harga yang teramati. Label CUT LOSS merah tua tampil pada harga exit jika hasil bersih negatif. Exit konflik yang impas atau positif memakai label EARLY EXIT.
- Pemindaian menyelesaikan TP dan SL yang sudah teramati sebelum memeriksa konflik. Jika harga exit, fill, atau urutan peristiwa belum jelas, sinyal lawan ditahan. Catatan TP dan SL yang sudah selesai tetap dipertahankan. CUT LOSS dihitung sebagai loss dalam win rate harian WIB.
- Gold LIVE memakai observasi M1 atau M5. Replay teknikal memakai harga yang tersedia sesuai jam keputusan, dengan OHLC sumber bila histori halus belum tersedia. Posisi, fill, dan exit pada aplikasi adalah virtual. Perubahan berlaku ke pemindaian baru pada LIVE. Replay dihitung ulang dari candle yang tersedia.

## Hasil uji

Snapshot `Golden-Diagnostic-XAUUSD-1796813499.json` berhenti pada 9 Desember 2026 pukul 17.51 WIB. Data chart dalam screenshot sesudah jam itu belum tersedia sebagai OHLC.

| Replay 9 Des | Terbit | Fill | TP | SL | CUT LOSS | Win rate | Net R |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| v4.35 | 24 | 10 | 5 | 2 | 0 | 71,43% | +5,42 |
| v4.36 | 19 | 7 | 4 | 2 | 0 | 66,67% | +3,92 |

Pemindaian baru pada snapshot menahan 15 kandidat karena konflik arah, sebelum pengelompokan kandidat menjadi sinyal. Pada data ini tidak ada pergantian arah terkonfirmasi yang memicu CUT LOSS. Jalur pemicu CUT LOSS diuji dengan posisi awal simulasi dan candle yang teramati. Hasil LIVE dan win rate di luar sampel belum diverifikasi.

Audit dengan `node scripts/audit-golden-xau.mjs "Golden-Diagnostic-XAUUSD-1796813499.json" audit-xau.json`. Verifikasi lokal dengan Node 24, `npm test`, dan `npm run build`.
