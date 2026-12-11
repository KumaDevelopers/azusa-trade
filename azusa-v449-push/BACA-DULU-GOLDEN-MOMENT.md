# AzusaTrade — Golden Moment v3.1 Free

## Status hasil revisi

Mesin sinyal sudah dirombak dan terintegrasi dengan aplikasi. Ini versi untuk observasi/paper/forward test. **Target winrate 80% belum terpenuhi atau terverifikasi.** Tidak ada jaminan profit, bebas SL, ataupun perlindungan pasti dari manipulasi harga.

Audit terhadap snapshot yang tersedia menghasilkan 17 rencana, 13 trade selesai, 4 win dan 9 loss (30,77%; sekitar −1,00R bersih). Empat rencana lain expired. Hasil ini tidak menunjukkan perbaikan performa. Data hanya mencakup lima crypto, tanpa gold dan tanpa fundamental historis point-in-time. Baca laporan lengkap di `docs/GOLDEN-SNAPSHOT-AUDIT.md`; jangan menafsirkan lolos tes perangkat lunak sebagai bukti strategi menguntungkan.

## Jalur penggunaan utama

Gunakan **aplikasi dalam ZIP ini** untuk sinyal lintas timeframe dan koneksi fundamental. Golden Moment aktif secara default setelah konfigurasi biaya dan data siap. Script Pine tambahan merupakan companion manual; menempelkan Pine itu saja tidak mengaktifkan koneksi news atau ledger seluruh timeframe.

### Jalankan lokal

Buka terminal pada folder yang berisi `package.json`, lalu:

```bat
npm ci
if not exist .env.local copy .env.example .env.local
```

Kalender ekonomi memakai biquote gratis tanpa API key. Tidak perlu menambah environment variable.

Jalankan:

```bat
npm run dev
```

Buka `http://localhost:3000`. Pilih **Golden → Sinyal semua timeframe** atau sidebar **Sinyal**. Prediksi news tersedia di tab **Prediksi news**. Sesuaikan asumsi biaya dengan broker/bursa pada bagian **Biaya & metode penghitungan**.

### Vercel / server yang sudah ada

1. Gunakan source revisi ini di project AzusaTrade yang sama.
2. Pertahankan environment variable lama yang masih diperlukan.
3. Hapus `TRADING_ECONOMICS_API_KEY` jika pernah disetel (opsional; tidak dipakai), lalu redeploy.
4. Tidak ada migrasi database baru yang dibutuhkan untuk fitur ini.
5. Periksa panel Prediksi news: status **Data actual & consensus terhubung** harus sesuai respons provider. Jika status kalender saja/tidak tersedia, sinyal baru ditahan.

Jika biquote tidak tersedia, jadwal resmi BLS dapat tampil sebagai fallback. Jadwal tersebut tidak menyediakan consensus untuk mesin ini sehingga tidak mengizinkan sinyal Golden baru. Ini kondisi yang disengaja, bukan bug yang diselesaikan dengan membuat sinyal palsu.

## Metode baru

Tiga rute setup menggantikan kombinasi metode lama:

- **Liquidity sweep + reclaim:** sapuan ekstrem harga, reclaim, dan close yang melewati struktur mikro.
- **Break + retest:** breakout terkonfirmasi diikuti retest pada candle terpisah dan rejection.
- **Trend pullback:** tren, impuls, lalu pullback dan reclaim struktur.

Setiap setup harus memenuhi konfirmasi timeframe utama yang lebih tinggi. Timeframe konfirmasi kedua memberi tambahan skor atau veto ketika tersedia; tidak dianggap konfirmasi jika datanya tidak tersedia. W1 memakai struktur/tren W1 sendiri. Tidak ada pembalikan paksa crypto M5.

Syarat lain meliputi candle tertutup, displacement, jarak retracement yang sesuai limit, volatilitas, partisipasi volume crypto jika tersedia, ruang target, rasio imbal hasil/risiko bersih, serta izin fundamental. Default minimum skor aturan 82 (86 saat bias makro netral), minimum net RR 1,45. **Skor 90/100 tidak berarti peluang menang 90%.**

Tidak ada kuota sinyal harian. Mesin memindai M5, M15, M30, H1, H4, D1, W1; satu rencana/posisi yang belum selesai per timeframe membatasi duplikasi dari setup yang sama. Tidak ada sinyal jika data tidak cukup atau syarat tidak terpenuhi.

## Batas candle tetap

| Instrumen | Batas input per timeframe |
| --- | ---: |
| Crypto | 400 |
| Gold / forex | 180 |

Batas ini diterapkan pada input mesin dan adapter Pine v3. Batas maksimum tidak berarti provider selalu mengirim jumlah sebanyak itu. Jika hanya 179 atau 299 candle tertutup tersedia, jumlah tersebut ditampilkan; tidak dilakukan penggandaan harga, penambahan candle palsu, atau backfill v3 untuk melewati batas. Timeframe yang datanya kurang tetap ditandai belum siap. Chart visual sendiri masih dapat memiliki histori yang lebih panjang; histori visual tersebut tidak memperbesar window mesin.

## Fundamental dan prediksi news

Endpoint `/api/fundamentals` memisahkan actual, consensus, previous, revisi previous dari biquote; proyeksi independen tidak tersedia. Data ditandai berdasarkan waktu benar-benar diamati; snapshot sekarang tidak dipakai untuk membenarkan trade masa lalu.

- CPI, core CPI, PPI, NFP, unemployment, upah, PCE, dan beberapa rilis USD lain diklasifikasikan sesuai jenisnya.
- Unemployment/jobless claims tidak memakai arah surprise yang sama dengan NFP.
- Rilis bersamaan dan revisi yang bertentangan menahan sinyal.
- News berdampak tinggi memberi blackout 30 menit sebelum dan minimal 20 menit sesudah rilis.
- Actual yang tertunda tidak dianggap netral hanya karena jadwal blackout berakhir.
- Konfirmasi teknikal pascanews harus berasal dari candle yang tutup setelah waktu penenangan news; candle H4/D1 sebelum news tidak boleh dipakai sebagai konfirmasi baru.
- Pending ditinjau setiap polling. Jika mungkin sudah terisi sebelum pembatalan dan urutannya tidak dapat dipastikan, hasil dilaporkan `unresolved`.
- Posisi yang sudah terbukti terisi tetap memakai SL/TP awal; perubahan bias tidak menghapus potensi loss.

Prediksi news berisi skenario actual di atas, di bawah, atau dekat consensus. Tidak ada persentase ramalan buatan. Bias gold/crypto melalui USD bersifat kondisional dan tetap memerlukan konfirmasi harga. Mesin ini belum mencakup semua fundamental khusus koin, arus ETF, order book, atau seluruh risiko non-USD.

## Entry, SL, TP, dan model hasil

Setiap rencana memiliki ID, timeframe asal, waktu publikasi, **waktu limit mulai aktif**, masa berlaku, entry tepat, area entry, SL, TP, dan biaya yang disimpan tetap.

Untuk hasil forward yang dapat diaudit dengan OHLC, limit aktif mulai awal candle **M5 penuh setelah publikasi**, apa pun timeframe asal sinyal. Jangan menganggap rencana itu sudah aktif sebelum waktu mulai yang ditampilkan. Aplikasi tidak mengirim order ke broker/bursa.

- Entry selalu limit retracement; tidak ada market chase.
- SL berada di luar invalidasi struktur, dengan minimum volatilitas serta buffer biaya/tick.
- TP berada sebelum pivot lawan terdekat, dibatasi proyeksi maksimum 2R net. Jika tidak ada pivot lawan terkonfirmasi dalam window, proyeksi 2R ditandai demikian.
- Tidak ada smart cut dini, trailing otomatis, ataupun pemindahan SL ke BE pada mesin v3.
- Sentuhan tipis pada entry belum tentu fill: model memerlukan penetrasi satu tick.
- SL dan TP tersentuh pada candle yang sama diperlakukan konservatif; gap dan slippage tidak dipaksa menjadi rugi persis 1R.
- Jika target mungkin terjadi sebelum fill pada candle yang sama, profit tidak otomatis dikreditkan.
- Candle eksekusi yang hilang membuat hasil `unresolved`, bukan otomatis win, loss, atau expired.

Hasil adalah simulasi berbasis OHLC, bukan konfirmasi fill broker. Pengamatan live memakai M5; audit snapshot teknikal memakai candle timeframe sumber karena snapshot M5 tidak mencakup seluruh sejarah H4/D1. Perbedaan model tersebut dijelaskan di laporan audit.

## Semua timeframe dan riwayat

Perhitungan tidak bergantung pada timeframe chart yang dipilih. Berpindah M5 ke H1 atau D1 menampilkan ledger instrumen/feed yang sama. Label ringkas menunjukkan timeframe asal; pilih kartu sinyal untuk melihat level tetap pada chart. Daftar **Semua** menampilkan rencana aktif, hasil, expired, cancelled, dan unresolved.

Ledger disimpan pada browser dan feed yang sama, termasuk loss. Penggantian timeframe atau biaya tidak menghapus hasil lama dan tidak mengubah level/biaya sinyal yang sudah terbit. Riwayat rusak tidak ditimpa dengan ledger baru; ada pesan penahanan dan tombol unduh riwayat untuk pemulihan.

Pemindaian berjalan selama halaman terbuka. Tab yang ditangguhkan, koneksi terputus, atau jendela data yang bergeser melewati 180/400 candle dapat menyebabkan hasil tidak dapat direkonstruksi. Riwayat belum disinkronkan antarperangkat. Unduh ledger melalui ikon unduh pada panel Sinyal.

## Validasi dan reproduksi

```bat
npm test
npm run typecheck
npm run build
npm run audit:golden
```

Tes memeriksa perilaku perangkat lunak: input caps, konfirmasi candle, lookahead, publikasi, fill, news, data gap, source matching, levels tetap, dan kompatibilitas PineTS. Audit menghitung hasil apa adanya; tidak ada tuning untuk mengejar angka 80% dari snapshot yang sama.

Baca juga:

- `docs/GOLDEN-SNAPSHOT-AUDIT.md` — hasil audit dan keterbatasan data.
- `docs/FUNDAMENTAL-SOURCES.md` — sumber data dan kontrak fundamental.
- `docs/GOLDGUARD-PINE.md` — kemampuan dan keterbatasan companion Pine.
- `docs/VALIDASI-REVISI.md` — hasil pemeriksaan paket ini.

Source lama disimpan di `indicators/archive/` untuk referensi. Dokumen perbaikan lama diberi penanda historis; panduan v3 ini menjadi acuan penggunaan revisi.

## Catatan v3.1
Perubahan hanya konektor fundamental dan kalender. Tidak ada klaim peningkatan winrate. Tes fixture biquote ditambahkan; koneksi live belum dapat diverifikasi di lingkungan revisi ini.
