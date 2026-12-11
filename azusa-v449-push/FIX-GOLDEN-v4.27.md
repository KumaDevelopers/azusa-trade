# AzusaTrade Golden Moment v4.27.0 — XAUUSD

Patch incremental di atas v4.26.0. Salin isi `azusa-trade-main` ke root repo, bukan mengganti seluruh repo. Jangan gunakan `/MIR`, hapus localStorage, atau reset ledger.

## Eksekusi virtual
- Pending XAU: close/observasi harga segar setelah issue dan sebelum validFrom di luar SL atau TP membatalkan setup, tanpa fill, exit, atau R. Wick sebelum publikasi tidak dijadikan bukti.
- Open pertama di luar SL: CANCEL, bukan SL. Gap pada open berikutnya tanpa bukti fill: unresolved. Jika sudah aktif, SL dan biaya/slippage tetap dihitung.
- Pending XAU diperiksa setiap 15 detik saat worker browser aktif; request/response tetap bisa terlambat. Shock gap 1.25 ATR atau range 2.2 ATR (atau range 1.8 ATR dengan body adverse 1.25 ATR) menggunakan ATR candle M5 tertutup sebelumnya. Jika shock dan fill terjadi dalam satu candle dengan urutan tidak diketahui, unresolved, bukan cancel palsu. Crypto/forex mempertahankan threshold lama.
- Koreksi ledger LIVE lama hanya untuk SL virtual yang tercatat terisi pada open pertama padahal candle sebelumnya ditutup di luar SL dan open pertama juga di luar SL. Wajib dua candle M5 tertutup dan berurutan. Catatan `outcomeCorrection` menyimpan status/R/exit/fill/resolve asli dan bukti. Tanpa candle bukti, hasil lama tetap. Tidak berlaku untuk broker order atau SL posisi aktif sebelumnya. Storage schema `golden-v3.0` dipertahankan, versi engine 4.26 tetap dapat dibaca.

## Kualitas XAUUSD
- M5 RR net minimum 1.30, atau minimum metode/opsi yang lebih tinggi. Sweep M5 proyeksi maksimum 1.65R (sebelumnya 1.1R), dibatasi pivot lawan, bukan TP yang dipaksakan. Target extension struktural M5 tetap berlaku, tanpa memperlebar SL.
- Cegah reversal range M5–H1 dengan tekanan adverse 3 candle >=1.5 ATR dan body reclaim <0.45 ATR; sweep M5 juga dicek jika momentum adverse >=1 ATR dan body <0.25 ATR. Candle ekstrem >=2.5 ATR tanpa HTF searah ditolak.
- Semua filter lama, fundamental, dedup LIVE/SIM, seluruh timeframe, dan limit 180/400 candle dipertahankan. Entry/SL/TP yang sudah terbit tidak diganti.
- Ambang adalah desain heuristik awal; perlu full replay dan validasi independen, tidak ada jaminan winrate atau frekuensi.

## Uji
- `node --test tests/golden-xau-v427.test.mjs` — 11/11 PASS di lingkungan patch.
- `node --test tests/golden-engine.test.mjs` — tidak dapat dijalankan di lingkungan patch, karena `lib/instruments.mjs` dan banyak dependency project tidak disertakan. Build Next.js belum dijalankan; jalankan full regression dan build di repo lengkap.
- `node scripts/audit-xau-v427.mjs "path-ke-diagnostic.json"` — memeriksa ledger dan kualitas setup lama, lalu melakukan fresh technical replay jika seluruh dependency tersedia. Hasil audit terbatas tersedia di `docs/XAUUSD-V427-LIMITED-AUDIT.json`.
- Audit diagnostic user 1796803679: 5 catatan LIVE, SL 2 -> 1, CANCEL 1 -> 2 setelah koreksi model virtual 3760.66. Tidak ada win baru; SL buy 3756.44 sah tetap dipertahankan. Filter tekanan baru menolak setup lama buy 3756.44; RR plan lama winner 3752.72 hanya 1.038R sehingga perlu target/entry alternatif yang benar-benar layak untuk lolos. Belum diketahui apakah fresh replay menghasilkan winrate lebih tinggi atau berapa banyak sinyal.
