# AzusaTrade v4.37 | Trailing SL dan CUT PROFIT XAUUSD

Trailing SL berlaku untuk posisi virtual XAUUSD M5–H1 yang sudah terisi. Kemajuan diukur dari harga close terhadap jarak entry ke TP. LIVE memakai close M1/M5 sesuai bukti eksekusi. SELL memakai aturan yang sama dari arah sebaliknya.

| Close mencapai | SL virtual |
| --- | --- |
| 70% jarak ke TP | Melampaui entry sebesar perkiraan spread, komisi, slippage, dan satu tick |
| 80% jarak ke TP | Mengunci minimal 50% jarak harga entry ke TP |
| 90% jarak ke TP | Mengunci minimal 70% jarak harga entry ke TP |
| 95% jarak ke TP | Mengunci minimal 80% jarak harga entry ke TP |

SL awal disimpan sebagai acuan risiko. SL efektif hanya mengetat dan berlaku mulai candle berikutnya. TP tetap aktif. Jika posisi mengenai TP pada candle yang sama dengan kenaikan tahap, aturan TP dan SL yang berlaku sebelum candle itu digunakan. Bila trailing SL yang sudah aktif dan TP sama-sama tersentuh, simulator memakai trailing SL lebih dulu, kecuali open sudah memenuhi TP.

Label chart pindah ke harga exit untuk posisi yang ditutup melalui trailing SL atau konflik arah. Hasil bersih positif tampil sebagai CUT PROFIT (hijau tua), hasil negatif sebagai CUT LOSS (merah tua), dan nol sebagai EXIT BE. Label menunjukkan hasil bersih dalam R, level entry/TP/SL, timeframe, serta harga dan alasan exit. Exit akibat gap memakai harga open yang lebih buruk ditambah slippage terencana. Posisi lama yang masih terbuka mengadopsi aturan mulai candle tertutup berikutnya setelah pemindaian pertama dengan versi ini. Catatan yang telah selesai tetap utuh.

## Validasi

Replay snapshot 9 Desember 2026 hingga 17.51 WIB mengaktifkan trailing pada empat sinyal dalam seluruh cakupan data. Hasil harian 9 Desember tetap 4 TP, 2 SL, 0 CUT PROFIT, 0 CUT LOSS, 66,67% dan +3,92R pada sampel ini. Jalur retracement, TP, gap, mirror SELL, dan migrasi LIVE diuji terpisah dengan fixture. Status dan level AzusaTrade bersifat virtual. Perubahan SL pada broker dilakukan secara terpisah.

Jalankan `node scripts/audit-golden-xau.mjs "<diagnostic.json>" audit-xau.json` untuk membandingkan versi pada input yang sama.
