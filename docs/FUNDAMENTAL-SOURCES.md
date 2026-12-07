# Fundamental dan skenario news Golden Moment

## Sambungan data

Kalender USD memakai API publik biquote tanpa key atau pendaftaran.

Endpoint aplikasi `/api/fundamentals` meminta kalender USD untuk tiga hari sebelumnya sampai tujuh hari mendatang. Provider di-cache 20 detik di proses server, permintaan dibatasi waktu tujuh detik, dan snapshot live berlaku 120 detik. Status `live` menyatakan provider berhasil memberi respons terstruktur, bukan jaminan real-time tanpa latensi. Data ini menggunakan polling; untuk trading berlatensi sangat rendah dibutuhkan feed/transport lain. Tidak ada kredensial provider.

Saat sambungan biquote belum tersedia, aplikasi mencoba kalender resmi BLS. Fallback ini **hanya jadwal**, bukan actual/consensus, dan tidak mencakup seluruh kalender USD (misalnya Federal Reserve atau BEA). Statusnya `calendar_only`, bukan live. Sinyal Golden baru tetap diblokir. Kegagalan kedua sumber menghasilkan `unavailable`; kegagalan pembaruan dari feed yang sebelumnya hidup menghasilkan `stale`. Kalender kosong, respons dengan negara lain, tanggal tidak dapat dibaca, atau respons yang mungkin terpotong tidak dianggap lengkap.

## Interpretasi dan prediksi

`forecast` adalah consensus; `previous` adalah nilai sebelumnya dan `revisedPrevious` adalah nilai yang direvisi. Adapter menyimpan nilai revisi sebagai previous internal dan nilai original sebagai revision internal agar perbandingan arah tetap benar. Tidak ada proyeksi independen. Null tidak diubah menjadi nol. Actual sebelum jadwal dibuang.

Prediksi news berupa tiga skenario: actual di atas consensus, actual di bawah consensus, atau hasil mendekati consensus/bercampur. Jika proyeksi provider tersedia, selisihnya terhadap consensus ditampilkan sebagai dugaan arah kejutan, bukan probabilitas maupun signal entry. Tidak ada persentase keyakinan buatan; properti `probability` tetap `null` dan `calibrated` bernilai `false`.

Logika arah USD merupakan **hipotesis ekonomi kondisional**: angka inflasi/aktivitas/pekerjaan di atas consensus cenderung dibaca sebagai dukungan USD melalui ekspektasi kebijakan; pengangguran dan klaim pengangguran memakai arah kebalikan. Untuk gold dan crypto yang dikutip dalam USD/USDT, mesin memetakan kanal USD secara terbalik, tetapi mewajibkan konfirmasi harga. Ini bukan hukum korelasi: risk appetite, posisi pasar, komponen laporan, likuiditas, dan faktor khusus aset dapat membalik respons. Sistem ini belum menganalisis teks pidato, geopolitik, order book institusional, seluruh berita crypto, atau niat pelaku besar.

Rilis berdekatan dalam satu kelompok diperiksa bersama. Arah komponen yang bertentangan, atau revisi yang melawan headline, menghasilkan `mixed` dan tidak memberi izin sinyal baru. Saat consensus tidak tersedia, previous/proyeksi tidak dipakai sebagai penggantinya. Bias rilis berlaku paling lama 12 jam; di luar itu kalender dapat valid dengan bias netral. Bias netral tetap memerlukan persyaratan teknikal kuat pada mesin sinyal.

## Waktu dan pencegahan look-ahead

Semua waktu internal memakai UNIX seconds. Waktu ISO dari biquote diproses sebagai UTC sesuai skema. Jadwal BLS dalam Eastern Time dikonversi menggunakan zona IANA `America/New_York`, termasuk daylight saving pada tanggal rilis.

Snapshot mendapat `observedAt` pada saat aplikasi benar-benar mengamatinya. Actual, forecast, previous, revisi, dan proyeksi memiliki waktu observasi terpisah; perubahan nilai mendapat waktu baru. Kegagalan pembaruan juga menjadi snapshot baru, dengan `dataObservedAt` menunjuk data terakhir yang berhasil, sehingga kegagalan saat ini tidak menimpa observasi baik di masa lalu. Snapshot tidak boleh dipakai pada timestamp sebelum `observedAt`. `LastUpdate` provider tidak dipakai untuk berpura-pura bahwa aplikasi mengetahui data tersebut di masa lalu. Restart proses tidak membangun ulang observasi lampau. Backtest fundamental memerlukan arsip point-in-time asli; kalender terkini/revisi bukan penggantinya.

`buildMacroContext(snapshot, asOfSeconds, market)` (alias `macroAt`) mengembalikan `available`, `fresh`, `allowNewSignals`, `blocked`, `bias`, `reason`, `knownAt`, dan `validUntil`, ditambah rincian blackout. Array `entryBlackouts` berisi `{from, until, knownAt}` seluruh jadwal high-impact yang telah diketahui, termasuk waktu mendatang, agar satu candle H4/D1/W1 yang melintasi seluruh blackout tidak luput dari pemeriksaan. Field `priceConfirmationAfter` berisi akhir blackout terakhir dalam horizon aktif; candle setup yang menutup sebelum batas itu belum membuktikan respons harga pascanews. Root caller harus menyimpan rangkaian snapshot dan memakai snapshot yang benar-benar diketahui saat keputusan dibuat. `predictionScenarios(snapshot, market)` membangun skenario dari data tersebut.

High-impact news memblokir sinyal baru mulai 30 menit sebelum sampai sekurangnya 20 menit setelah jadwal. Actual yang terlambat tetap diblokir sepanjang horizon news aktif 12 jam; hilangnya actual tidak diam-diam dianggap sebagai bias netral. Waktu rilis estimasi memblokir tanggal UTC yang bersangkutan beserta buffer 30 menit sebelumnya dan 20 menit sesudahnya. Selesainya blackout bukan perintah entry: struktur harga, volatilitas, spread, dan aturan teknikal masih harus lolos. Pembatalan pending limit ketika blackout dilakukan oleh mesin sinyal yang menggunakan konteks ini; modul news tidak mengirim order ke broker.

## Sumber primer untuk skema dan perilaku data

- biquote, schema and limits: <https://biquote.io/docs/>
- biquote, terms: <https://api.biquote.io/terms.html>
- BLS, kalender resmi: <https://www.bls.gov/schedule/news_release/bls.ics>
- BLS, jadwal dan Eastern Time: <https://www.bls.gov/schedule/>
- BLS, kebijakan revisi: <https://www.bls.gov/about-bls/revisions.htm>

Pengujian unit memakai fixture sintetis untuk memeriksa parsing, waktu, arah kondisional, konflik, kedaluwarsa, dan kegagalan provider. Fixture tersebut bukan hasil pasar atau bukti winrate.
