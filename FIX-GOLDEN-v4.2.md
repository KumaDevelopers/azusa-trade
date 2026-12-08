# Golden Moment Native v4.2

Target default untuk entry baru XAUUSD adalah sekitar **0,5R bersih**. Mesin menghitung TP setelah konfirmasi M5, memasukkan spread, komisi, dan slippage stop dalam model risiko, lalu membatasi TP pada pivot lawan jika lebih dekat. Batas RR minimum setelah konfirmasi adalah 0,475R. Sebuah limit batal jika harga telah mencapai TP sebelum limit terisi. Entry, TP, dan SL dari sinyal lama tetap memakai level saat diterbitkan.

## Replay XAUUSD

Hasil dari sepuluh rentang tanggal yang sama, dengan biaya dan asumsi data yang sama untuk kedua versi.

| Versi | Rencana | TP | SL | Winrate hasil tertutup | Net setelah biaya |
| --- | ---: | ---: | ---: | ---: | ---: |
| v4.1 · target sekitar 1,75R | 58 | 21 | 16 | 56,8% | +20,51R |
| v4.2 · target sekitar 0,5R | 50 | 12 | 1 | 92,3% | +5,00R |

Pada v4.2, 35 rencana batal ketika harga menyentuh TP sebelum limit terisi. Satu trade masih aktif dan satu hasil tidak dapat dipastikan karena data terputus. Winrate hanya menghitung 13 trade v4.2 yang selesai.

Target 0,5R dipilih setelah membandingkan hasil pada sepuluh rentang replay di atas. Dua rentang tambahan, September 2025 dan 1–14 Juli 2026, menghasilkan nol trade tertutup pada v4.2 sehingga belum memberi estimasi winrate tambahan. Performa live belum diukur.

Replay memakai DXY H1 historis dan mengasumsikan kalender AS netral karena data actual dan consensus saat kejadian belum tersedia untuk semua rentang. Native memakai feed DXY biquote dan kalender AS. Ledger setiap sinyal, periode pengujian, dan hash input tersedia di `docs/XAUUSD-V42-AUDIT.json`.

Gunakan `node scripts/replay-xau.mjs XAUUSD-M5.csv FROM-UTC TO-UTC OUTPUT.json --dxy DXY-H1.csv` untuk menguji versi ini pada data lain.
