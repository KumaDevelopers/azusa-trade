# AzusaTrade v4.40.1 · Gold M5 Market Reverse

- Basis rilis adalah arsip v4.40 yang diberikan pengguna. Mode bawaan AzusaTrade membalik arah khusus XAUUSD M5 saat aktivasi diamati. BUY menjadi SELL MARKET dan SELL menjadi BUY MARKET.
- Sebelum aktivasi, aplikasi memantau pemicu internal tanpa menampilkan order limit. Saat candle sumber eksekusi M1 atau M5 tertutup dan mengonfirmasi aktivasi, posisi market virtual langsung dicatat aktif pada harga penutupan candle. Awal evaluasi TP dan SL memakai candle setelah aktivasi.
- Jarak SL dan TP berasal dari setup asli v4.40 dan dipasang ulang di sisi yang sesuai dengan harga entry market. Catatan transaksi lama tetap membawa harga dan sisi saat terbit.
- Pembalikan Gold M5 dikelola di buku M5. Timeframe lain tetap memakai mode standar. LIVE adalah pelacakan virtual dari feed yang teramati. SIM adalah replay OHLC. Keduanya tidak mengirim order ke broker.

Replay dua diagnostic yang tersedia untuk 9 Desember WIB menghasilkan 0 win dan 4 SL khusus M5. Diagnostic 10 Desember berhenti pada 07.02 WIB dan belum mencatat hasil selesai M5.
