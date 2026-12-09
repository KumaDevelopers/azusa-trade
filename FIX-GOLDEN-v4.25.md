# AzusaTrade Golden Moment v4.25.0

## Instalasi Windows

Patch kumulatif yang dapat langsung disalin ke repo v4.22–v4.24. Ekstrak ZIP ke `D:\Downloads`, lalu jalankan di CMD.

```cmd
robocopy "D:\Downloads\AzusaTrade-Golden-Moment-v4.25-Live-Recovery-Patch\azusa-trade-main" "D:\Downloads\azusa-trade" /E /R:2 /W:2
```

## Perubahan

- Crypto dapat memindai swing D1 dengan pemicu volume dan struktur pada H4 tertutup. Pada jalur swing crypto, primary HTF yang netral dapat lolos jika tren sumber searah dan tren atau struktur tertutup pada HTF mendukung arah tersebut. Konflik tren atau struktur HTF tetap memblokir penerbitan. Batas RR, spread, komisi, dan aturan fill sama.
- Forex Balanced dapat memakai TP lokal H1 dengan minimum 24 pip bersih. Position Retest H1 hanya memilih target lokal saat batas pip dan RR bersih terpenuhi. Jika target lokal gagal, jalur posisi tetap memakai target Extended. Preferensi per pair tersimpan dan level limit yang sudah terbit tetap berlaku.
- Scanner LIVE memeriksa hingga tiga pemicu tertutup terbaru dan menilai ulang jalur harga, kondisi kalender serta kelayakan level saat scan berjalan. Jika pemicu sebelumnya lolos, limit diterbitkan pada waktu scan terbaru. Saat browser kembali terlihat atau koneksi kembali, pemindaian langsung dijalankan bila tidak sedang memproses data. Panel membuka tab Aktif ketika sebuah limit LIVE tersedia dan menampilkannya di atas kartu SIM.

## Hasil replay per pair

Perbandingan pada diagnostik dengan OHLC dan asumsi biaya identik. Winrate memakai jumlah TP dibagi jumlah hasil TP dan SL. Posisi aktif, limit batal dan data terputus berada di luar penyebut tersebut. Batas candle tetap 400 untuk crypto dan 180 untuk Gold/Forex per timeframe.

| Pair | v4.24 TP / SL | v4.25 TP / SL | Net R v4.24 → v4.25 |
| --- | ---: | ---: | ---: |
| BTCUSDT | 7 / 3 | 10 / 3 | +8,63 → +12,68 |
| XAUUSD | 14 / 4 | 14 / 4 | +14,45 → +14,45 |
| EURUSD | 2 / 0 | 3 / 1 | +5,53 → +6,53 |
| USDJPY | 3 / 1 | 4 / 1 | +3,25 → +4,70 |
| GBPUSD | 1 / 1 | 1 / 1 | +1,00 → +1,00 |

BTCUSDT mencapai 10 TP / 3 SL pada seluruh cakupan diagnostik. Tiga kemenangan tambahan terbit di luar jendela tujuh hari, yang tetap mencatat 5 TP / 1 SL. Snapshot BTC lama di repo masih mencatat 1 TP / 3 SL pada kedua versi. Diagnostik yang bertumpang tindih dipakai saat pengembangan, jadi angka tersebut tidak memverifikasi target kinerja LIVE.

Pada waktu ketiga ekspor terbaru, tidak ada kandidat yang memenuhi syarat untuk diterbitkan LIVE. Verifikasi regresi memakai kondisi terkendali: scanner menemukan pemicu BTC yang terlewat satu polling, menerbitkan dan menyimpan BUY LIMIT pada waktu terbaru, lalu menampilkan kartu LIVE di browser. Uji otomatis juga memastikan kandidat diblokir jika jalur harga menyentuh entry ketika belum terbit.
