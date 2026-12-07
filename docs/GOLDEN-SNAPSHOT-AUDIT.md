# Audit snapshot asli — Golden Moment

Hasil deskriptif: **8 sinyal, 5 selesai (0 untung / 5 rugi), net -5.00R**. Winrate sampel: **0.00%**. **Target 80% belum terbukti.**

Audit ini hanya smoke/replay teknikal pada data bawaan. Tidak ada fundamental historis point-in-time maupun data gold; hasil ini tidak menilai performa sinyal live teknikal+fundamental. Tidak ada pencarian parameter, penggandaan candle, agregasi timeframe, atau penggeseran tanggal untuk memperbaiki hasil.

## Protokol dan cakupan

- Jalankan ulang: `npm run audit:golden`. Perintah ini sengaja menulis ulang JSON dan Markdown audit di folder `docs`.
- Engine: 3.0.0. Parameter default engine dipakai tanpa perubahan.
- 25 snapshot asli Binance Spot, 7475 candle jika seluruh timeframe dijumlahkan; ini bukan 7475 observasi harga yang independen.
- Jumlah candle per file: 299. Batas crypto tetap **400** per timeframe; batas gold/forex tetap **180**. Tidak ada data buatan untuk memenuhi batas maksimum.
- M30 dan W1 tidak tersedia. Engine tidak menganggap timeframe kosong sebagai konfirmasi.
- Ledger replay memakai OHLC timeframe sumber. Lifecycle live memakai M5 bersama; tidak ada klaim kesetaraan fill broker.

Timestamp awal/akhir dan jumlah candle sama untuk kelima simbol pada masing-masing timeframe. Hash SHA-256 setiap file, waktu pengambilan per file, coverage engine, alasan penolakan, kandidat, serta seluruh objek sinyal tercatat dalam JSON audit.

| Timeframe | Candle asli / terpakai | Cap | Awal candle pertama | Akhir candle terakhir |
| --- | ---: | ---: | --- | --- |
| 5m | 299 / 299 | 400 | 2026-11-22 14:45:00 UTC | 2026-11-23 15:40:00 UTC |
| 15m | 299 / 299 | 400 | 2026-11-20 12:45:00 UTC | 2026-11-23 15:30:00 UTC |
| 30m | 0 / 0 | 400 | Tidak tersedia | Tidak tersedia |
| 1h | 299 / 299 | 400 | 2026-11-11 04:00:00 UTC | 2026-11-23 15:00:00 UTC |
| 4h | 299 / 299 | 400 | 2026-10-04 16:00:00 UTC | 2026-11-23 12:00:00 UTC |
| 1d | 299 / 299 | 400 | 2026-01-28 00:00:00 UTC | 2026-11-23 00:00:00 UTC |
| 1w | 0 / 0 | 400 | Tidak tersedia | Tidak tersedia |

Waktu evaluasi memakai timestamp pengambilan asli per simbol:

| Simbol | As-of asli |
| --- | --- |
| BTCUSDT | 2026-11-23 15:41:21 UTC |
| ETHUSDT | 2026-11-23 15:41:26 UTC |
| SOLUSDT | 2026-11-23 15:41:32 UTC |
| BNBUSDT | 2026-11-23 15:41:36 UTC |
| XRPUSDT | 2026-11-23 15:41:41 UTC |

## Hasil sampel

| Simbol | Sinyal | Selesai | Untung | Rugi | Winrate | Net R | Pending / aktif | Expired / batal / unresolved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BTCUSDT | 3 | 2 | 0 | 2 | 0.00% | -2.00 | 0 / 0 | 1 / 0 / 0 |
| ETHUSDT | 0 | 0 | 0 | 0 | — | 0.00 | 0 / 0 | 0 / 0 / 0 |
| SOLUSDT | 2 | 2 | 0 | 2 | 0.00% | -2.00 | 0 / 0 | 0 / 0 / 0 |
| BNBUSDT | 1 | 0 | 0 | 0 | — | 0.00 | 0 / 0 | 1 / 0 / 0 |
| XRPUSDT | 2 | 1 | 0 | 1 | 0.00% | -1.00 | 0 / 0 | 1 / 0 / 0 |

Gabungan equal-risk 1R/sinyal: expectancy -1.00R; profit factor 0.00; drawdown urutan hasil 5.00R. Gabungan ini bukan simulasi modal/portofolio. Hasil pending, aktif, expired, batal, dan unresolved tidak dimasukkan sebagai kemenangan.

Interval Wilson 95% deskriptif: 0.00%–43.45%. Karena observasi dapat berkorelasi dan jumlahnya terbatas, interval ini tidak memvalidasi target winrate.

## Asumsi biaya

Biaya diambil tepat dari `initialGoldenCosts(market, closeM5Terakhir)`, dalam satuan harga, sekali per simbol. Nilainya tetap sepanjang replay. Komisi default crypto pada UI saat audit adalah 0,2% round-trip dari harga referensi; ini asumsi, bukan tarif exchange yang diverifikasi.

| Simbol | Close M5 referensi | Spread | Komisi round-trip | Slippage stop |
| --- | ---: | ---: | ---: | ---: |
| BTCUSDT | 63193.25 | 9.4789875 | 126.3865 | 12.63865 |
| ETHUSDT | 1782.05 | 0.2673075 | 3.5641 | 0.35641 |
| SOLUSDT | 75.94 | 0.011391 | 0.15188 | 0.015188 |
| BNBUSDT | 572.04 | 0.085806 | 1.14408 | 0.114408 |
| XRPUSDT | 1.0035 | 0.000150525 | 0.002007 | 0.0002007 |

## Semua sinyal yang diterbitkan replay

| Simbol | TF | Metode | Arah | Terbit | Status | Entry | SL | TP | Hasil R |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| BTCUSDT | 1h | trend-pullback | sell | 2026-11-13 15:00:00 UTC | expired | 69877.13 | 70556.46 | 68085.6 | — |
| BTCUSDT | 1h | break-retest | sell | 2026-11-21 06:00:00 UTC | sl | 56349.15 | 57196.7 | 54221.18 | -1.00 |
| BTCUSDT | 1h | liquidity-sweep | sell | 2026-11-21 16:00:00 UTC | sl | 60240.92 | 61229.29 | 57895 | -1.00 |
| SOLUSDT | 1h | trend-pullback | sell | 2026-11-15 05:00:00 UTC | sl | 72.07 | 73.53 | 68.77 | -1.00 |
| SOLUSDT | 15m | break-retest | sell | 2026-11-22 05:45:00 UTC | sl | 69.1 | 69.92 | 66.94 | -1.00 |
| BNBUSDT | 1h | liquidity-sweep | sell | 2026-11-13 15:00:00 UTC | expired | 642.42 | 651.26 | 623.14 | — |
| XRPUSDT | 1h | break-retest | sell | 2026-11-14 19:00:00 UTC | expired | 0.9661 | 0.9795 | 0.9324 | — |
| XRPUSDT | 1h | break-retest | sell | 2026-11-20 21:00:00 UTC | sl | 0.8992 | 0.9136 | 0.8635 | -1.00 |

## Batas kesimpulan

- Audit smoke/in-sample deskriptif pada sampel yang pendek dan tidak seragam antar-timeframe; bukan validasi strategi menyeluruh.
- Tidak ada arsip fundamental point-in-time. Filter actual/consensus, blackout, dan sinyal live teknikal+fundamental tidak diuji oleh replay ini.
- Tidak ada snapshot gold/forex asli dalam paket. Akurasi atau winrate XAUUSD belum dapat diukur dari berkas ini.
- M30 dan W1 tidak tersedia; tidak dibuat dari candle lain. Setup yang memerlukan konfirmasi timeframe tersebut tetap dibatasi engine.
- OHLC tidak memperlihatkan seluruh urutan intrabar. Hasil menggunakan konvensi konservatif engine dan bukan konfirmasi fill broker.
- Biaya merupakan asumsi UI dalam satuan harga, tetap sepanjang replay; belum diverifikasi terhadap venue atau setiap harga historis.
- Sinyal lintas timeframe/simbol dapat berkorelasi. CI Wilson deskriptif dan drawdown 1R/sinyal bukan interval/jumlah risiko portofolio yang terverifikasi.
- Tidak ada tuning terhadap hasil ini; winrate 80% belum terbukti, termasuk jika persentase sampel kecil kebetulan melebihi target.

JSON: `GOLDEN-SNAPSHOT-AUDIT.json`. Manifest mencakup hash engine, helper biaya, skrip audit, dan setiap snapshot agar perubahan input/versi dapat diketahui saat reproduksi.
