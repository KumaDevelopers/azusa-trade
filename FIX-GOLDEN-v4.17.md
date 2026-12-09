# Golden Moment v4.17 — konfirmasi entry dan struktur target

Revisi ini memperbaiki kondisi entry yang dapat lolos setelah harga terlalu jauh bergerak, serta target forex yang melewati struktur lawan. Target winrate pengguna adalah 70–80%. Target tersebut **belum terverifikasi** sebagai performa LIVE atau di luar sampel.

## Temuan dari diagnostic terbaru

Snapshot Gold 9 Desember 2026 pukul 09:58:13 WIB membawa 14 catatan LIVE: 3 TP, 2 SL, 4 cancelled, 1 expired, 1 unresolved, dan 3 active. Winrate trade selesai adalah **60% (3/5)**. Catatan itu berasal dari beberapa versi penerbitan; nomor versi signal tidak menunjukkan versi aplikasi yang sedang terpasang.

Ledger USDJPY dan EURUSD pada snapshot terbaru kosong. Hasil SIM di chart merupakan replay teknikal tersendiri, bukan hasil order broker yang terverifikasi. Tiga signal Gold M5/M15/H1 yang aktif pada waktu berdekatan dapat merupakan satu gerakan harga yang berkorelasi.

## Perubahan method

### Gold

- `structure-retest` menunggu break yang sudah ditutup, pengujian level pada candle berikutnya, lalu close yang melanjutkan arah. Break pertama saja tidak lagi dianggap retest selesai.
- Setiap close selama pengujian harus bertahan di luar level lama. Penetrasi wick dibatasi; stop mengacu ke ekstrem struktur break/retest yang benar-benar teramati.
- Jalur `gold-swing-structure` dan `gold-swing-trigger` menahan kelanjutan ketika close sumber sudah lebih dari 2 ATR dari EMA20. Setup menunggu pullback baru. Range, sweep, dan koreksi channel mempunyai aturan tersendiri.
- Continuation Gold/forex ditolak bila candle tertutup terbaru pada timeframe konfirmasi menunjukkan break struktur berlawanan, walaupun EMA belum berbalik. Konfirmasi diperiksa kembali pada waktu publikasi LIVE.
- W1 tidak diperlakukan seolah memiliki timeframe lebih tinggi yang tidak tersedia. Jalur pemicu lebih rendah tetap bisa mengonfirmasi pullback W1 sesuai aturan sumbernya.

### Forex

- `forex-position-retest` memerlukan pullback selesai, pivot dengan dua candle kiri dan dua candle kanan yang sudah ditutup, serta close BOS yang nyata. Dua close kecil searah saja tidak cukup.
- Stop ditempatkan di luar pivot pullback sebenarnya. Pivot yang baru keluar dari jendela enam candle tidak boleh terabaikan sehingga stop terlalu rapat. Jika struktur memerlukan risiko melampaui batas, setup ditolak.
- Target lanjutan ditolak jika struktur timeframe target sudah berlawanan. Planner tidak boleh melompati timeframe terdekat yang bertentangan untuk mencari pembenaran pada timeframe lebih jauh.
- Support/resistance material pada timeframe target terdekat tetap membatasi TP walaupun tren timeframe itu netral.
- Anchor setup memakai timestamp pivot agar satu pullback tidak diterbitkan berulang sebagai setup baru.

Minimum rencana TP **bersih setelah spread dan komisi** tetap:

| TF | Minimum pips |
|---|---:|
| M5 | 30 |
| M15 | 40 |
| M30 | 60 |
| H1 | 100 |
| H4 | 150 |
| D1 | 250 |
| W1 | 400 |

Minimum adalah syarat penerbitan, bukan janji hasil. Jika struktur tidak menyediakan ruangnya, signal ditahan.

### Panel dan diagnostic

- Statistik utama berlabel LIVE semua versi penerbitan; sampel versi terbaru ditampilkan terpisah.
- SIM tujuh hari dihitung berdasarkan waktu terbit. Statistik arsip ditampilkan saat tab Arsip dipilih. Retensi visual status abu-abu tidak menghapus data statistik.
- Kartu menampilkan versi penerbitan, waktu, skor konfluensi, rencana pips forex dan timeframe target. Penjelasan TP ditampilkan sesuai `targetBasis`, bukan selalu dianggap 2R.
- Export diagnostic schema 2 menyertakan versi engine, ledger LIVE, serta metrics dan signal SIM secara terpisah.

## Perbandingan pada input dan biaya yang sama

Setiap baris memakai signal yang **terbit dalam tujuh hari sebelum timestamp diagnostic itu sendiri**. Rencana mencakup semua status; winrate hanya menggunakan hasil TP/SL yang sudah selesai.

| Snapshot | v4.16: rencana, TP/SL | v4.17: rencana, TP/SL | WR v4.17 |
|---|---|---|---:|
| XAUUSD, 9 Des 09:58 WIB | 26; 5 TP / 3 SL | 19; 5 TP / 0 SL | 100% dari 5 hasil |
| XAUUSD, 8 Des 15:44 WIB | 32; 7 TP / 5 SL | 25; 7 TP / 2 SL | 77,8% dari 9 hasil |
| XAUUSD, 9 Des 08:53 WIB | 20; 5 TP / 2 SL | 15; 5 TP / 0 SL | 100% dari 5 hasil |
| EURUSD, 9 Des 09:58 WIB | 7; 0 TP / 1 SL | 4; belum ada hasil selesai | — |
| USDJPY, 9 Des 09:58 WIB | 2; belum ada hasil selesai | 1; belum ada hasil selesai | — |
| GBPUSD, 9 Des 08:53 WIB | 1; 0 TP / 1 SL | 1; 0 TP / 1 SL | 0% dari 1 hasil |
| BTCUSDT, 9 Des 08:53 WIB | 8; 2 TP / 0 SL | 8; 2 TP / 0 SL | 100% dari 2 hasil |

Hasil ini adalah **pengujian pada data yang ikut diperiksa saat memperbaiki aturan**, bukan validasi independen. Snapshot Gold banyak tumpang tindih; jangan menjumlahkan barisnya sebagai sampel berbeda. Replay tidak memiliki arsip fundamental historis. Nol SL dengan nol trade selesai bukan winrate 100%.

Pengurangan frekuensi nyata: Gold terbaru 26→19 rencana, EURUSD 7→4, USDJPY 2→1. M5 forex masih belum menerbitkan signal pada snapshot ini. Gold H4/W1 belum mempunyai rencana baru dalam jendela tujuh hari terbaru. Revisi tidak membuat kuota signal agar angka terlihat ramai.

Filter juga menolak satu kandidat D1 Gold pada arsip 18 Agustus yang dahulu berakhir TP, karena close-nya melewati batas ekstensi baru. Tidak semua setup yang ditolak adalah calon loss. GBPUSD tetap mempunyai SL; arsip USDJPY juga masih memuat SL W1 di luar jendela tujuh hari.

Ledger LIVE Gold tetap 3 TP / 2 SL (60%) pada snapshot yang dikirim. Replay hasil revisi tidak mengganti hasil LIVE tersebut. Saat timestamp ekspor direproduksi dengan ledger kosong, seluruh market dalam audit mempunyai nol penerbitan LIVE baru.

## Yang tetap dipertahankan

- Batas 180 candle per timeframe untuk Gold/forex dan 400 untuk crypto.
- Method crypto terpisah; keputusan, level, dan hasil BTC pada diagnostic pembanding tetap sama.
- Semua timeframe sumber M5/M15/M30/H1/H4/D1/W1; perubahan chart tidak mengubah identitas signal.
- Limit entry; entry, area, TP, SL dan biaya dikunci setelah terbit. Ledger versi sebelumnya tetap diterima.
- Model fill konservatif, biaya, slippage/gap, dan status unresolved ketika pengamatan tidak lengkap. Tidak ada trailing/BE otomatis atau pengubahan SL menjadi TP.
- Pending biru; retensi visual status abu-abu 72 jam. TP/SL lama dan ledger audit tetap tercatat.
- Filter fundamental LIVE dan blackout news tetap berlaku.

## Validasi kode

- Baseline v4.16: 260/260 tes lulus.
- Revisi v4.17: **282/282 tes lulus**.
- `npm run typecheck`: lulus setelah build selesai.
- `npm run build`: lulus, produksi Next.js.
- Audit tujuh snapshot: semua pemeriksaan cap, waktu publikasi, floor pips, level ledger lama dan hasil terminal lulus.

Tes mencakup BUY/SELL di tujuh timeframe, urutan break–retest–resumption, candle masa depan/open, HTF berlawanan, pivot stop, hambatan target dekat, news, biaya, immutable ledger, serta perilaku eksekusi konservatif. Tes kode tidak membuktikan winrate pasar. Tidak ada uji fill broker atau forward test setelah revisi.

## Memasang patch dari v4.16

1. Ekstrak ZIP patch. Salin isi folder `azusa-trade-main` ke project, termasuk file baru di `lib`, `scripts`, dan `tests`.
2. Jalankan berurutan di root project:

```bat
npm run typecheck
npm test
npm run build
```

3. Jalankan ulang aplikasi, refresh browser, dan pastikan judul **Native v4.17.0**. Hasil LIVE lama tetap muncul dengan versi penerbitannya.
4. Commit hanya setelah ketiga perintah berhasil. Daftar file patch tersedia dalam `RELEASE-v4.17.json` di akar ZIP. File `COMMIT-v4.17.patch` merekam commit lokal revisi; belum ada push ke repository GitHub pengguna.

Jika versi source lokal tidak lengkap, ZIP Full-Source menyertakan seluruh source hasil rekonstruksi dan verifikasi. Arsip tidak menyertakan dependencies, build cache, `.git`, atau credential lokal.

## Mengulang audit

```bat
node scripts/audit-golden-revision.mjs --output Audit-Baru.json Golden-Diagnostic-XAUUSD.json Golden-Diagnostic-EURUSD.json
```

Untuk perbandingan v4.16→v4.17, sediakan checkout/source v4.16 terpisah:

```bat
node scripts/audit-golden-revision.mjs --baseline D:\source-v4.16 --output Audit-Banding.json Golden-Diagnostic-XAUUSD.json
```

Audit menyimpan input, SHA-256 input, hasil sebelum/sesudah, perubahan keputusan, serta checks. Script offline; tidak meminta data pasar baru atau mengirim order.

## Batas yang belum terselesaikan

Winrate LIVE 70–80% belum terbukti. Data timeframe rendah pendek, timeframe saling berkorelasi, dan perubahan diperiksa pada sampel yang sudah diketahui. Veto HTF memakai displacement candle tertutup terakhir, bukan state struktur permanen sampai reclaim berikutnya. Konfirmasi swing mengikuti candle sumber sehingga kadang menunggu lebih lama walaupun timeframe lebih kecil mulai membaik. Audit/forward berikutnya harus memakai signal yang benar-benar diterbitkan setelah versi ini berjalan, dengan timestamp dan versi tetap tercatat.
