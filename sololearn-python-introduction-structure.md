# Struktur Kursus Introduction to Python

**Sumber referensi:** [Sololearn — Introduction to Python](https://www.sololearn.com/en/learn/courses/python-introduction)  
**Kursus Kodinglearn:** [index.html](./index.html) · [sololearn-python-introduction.html](./sololearn-python-introduction.html)
**Bahasa:** Indonesia · **Level:** Pemula

## Struktur materi

Kursus Sololearn yang menjadi referensi mencantumkan 34 pelajaran dan tujuh topik utama. Isi kursus aslinya dimuat dinamis; Kodinglearn menggunakan materi dan soal contoh buatan sendiri, bukan salinan konten Sololearn.

1. **Foundational Concepts** — dasar program Python
2. **Strings** — teks dan karakter
3. **User Inputs** — menerima masukan pengguna
4. **Variables** — menyimpan dan menggunakan data
5. **If and Else Statements** — percabangan
6. **Lists** — kumpulan nilai dan indeks
7. **Functions** — fungsi bawaan dan fungsi buatan sendiri

## Konten Kodinglearn

Halaman interaktif mengelompokkan materi menjadi empat modul. Setiap modul memiliki Lesson, Practice, Quiz, dan Exam.

| Modul | Materi | Exam akhir |
| --- | --- | --- |
| 1 · Python Basics | output, string, input, dan dasar variabel | 30 soal |
| 2 · Variables & Data Types | variabel, tipe data, konversi, dan operasi | 30 soal |
| 3 · Decisions & Lists | kondisi, list, indeks, dan operasi list | 30 soal |
| 4 · Functions | definisi fungsi, parameter, dan nilai kembali | 30 soal |

Saat ini terdapat **16 unit reguler dan 4 exam (20 unit seluruhnya)**. Setiap exam terdiri dari 10 soal Easy, 10 Medium, dan 10 Hard. Dengan 52 soal reguler, jumlah keseluruhan adalah **172 soal contoh**.

Jenis soal mencakup pilihan ganda dan menulis kode Python. Setiap jawaban mendapat umpan balik, dan halaman menampilkan nilai setelah seluruh soal unit diselesaikan. Editor memberi warna sintaks dan menyimpan draft serta jawaban di penyimpanan lokal browser. Pemeriksaan kode menggunakan pola jawaban dan **tidak menjalankan interpreter Python**.

## Sesi, progres, dan ranking

- Tidak ada Firebase atau login email. Sebelum memulai sesi, halaman membuat kode lokal enam karakter dari `0–9` dan `A–Z`; kode ditampilkan di halaman, diperiksa di browser, dan otomatis diperbarui setelah kedaluwarsa satu menit. Checkbox “I'm not a robot” hanya tampilan/cek lokal, bukan reCAPTCHA resmi. OTP dan checkbox dapat dilihat atau dilewati, jadi **bukan autentikasi keamanan**. Setiap browser membuat ID pengunjung anonim; menghapus data situs atau berganti perangkat membuat identitas baru.
- Progres, jawaban, dan draft belajar disimpan di browser. Progres tidak tersinkron antarperangkat dan tidak dikirim ke Worker.
- Tanpa URL Cloudflare Worker, kursus tetap dapat dipakai dalam mode lokal. Profil dan foto lokal disimpan di browser; ranking online tidak tersedia.
- Dengan Worker yang dikonfigurasi, nama, kelas, deskripsi, foto, dan ringkasan skor disimpan bersama di Cloudflare D1/R2. Foto lokal memakai IndexedDB browser, sedangkan foto yang dibagikan ke ranking memerlukan Worker dan bucket R2.
- Ranking hanya menampilkan pengunjung dengan heartbeat dalam **75 detik terakhir**. Halaman mengirim heartbeat setiap 20 detik selama tab aktif dan saat tab kembali terlihat.
- Skor dinilai di browser dan dikirim sebagai ringkasan; pengguna dapat memalsukan skor. Ranking belum anti-cheat dan tidak cocok untuk sertifikasi atau hadiah.
- Filter nama/kelas dan preview Markdown tetap tersedia. Preview mendukung heading, daftar, bold, italic, inline code, dan tautan HTTP(S).

Cloudflare memiliki kuota dan batas pemakaian pada paket gratis; paket gratis bukan layanan tanpa batas atau jaminan gratis selamanya. Periksa batas dan ketentuan Cloudflare terbaru sebelum membuka Worker untuk penggunaan publik berskala besar.

> **Penting:** OTP yang ditampilkan pada halaman dan divalidasi oleh JavaScript tidak dapat mengamankan akun atau data. Checkbox tanpa verifikasi layanan juga bukan reCAPTCHA dan tidak mendeteksi bot. OTP sungguhan harus diverifikasi oleh backend dan dikirim melalui kanal terpisah. Implementasi lokal ini tidak mengirim email dan tidak membuktikan identitas pengunjung.

## Menyiapkan backend Cloudflare (opsional)

Backend hanya diperlukan untuk ranking bersama, profil/foto lintas pengunjung, dan deteksi siapa yang sedang online. Belajar dan progres lokal tetap dapat dipakai tanpa langkah ini.

1. Pasang Wrangler dan autentikasi:

   ```powershell
   npm install --global wrangler
   wrangler login
   ```

2. Buat database D1:

   ```powershell
   wrangler d1 create kodinglearn
   ```

   Salin `database_id` dari output ke `database_id` pada [`wrangler.toml`](./wrangler.toml), menggantikan `REPLACE_WITH_DATABASE_ID`.

3. Terapkan skema tabel dan buat bucket avatar:

   ```powershell
   wrangler d1 migrations apply kodinglearn --remote
   wrangler r2 bucket create kodinglearn-avatars
   ```

4. Atur secret sesi, lalu deploy Worker dari folder repository:

   ```powershell
   wrangler secret put SESSION_SECRET
   wrangler deploy
   ```

   Masukkan secret acak yang panjang saat diminta. Jangan simpan secret di Git. `ALLOWED_ORIGINS` di [`wrangler.toml`](./wrangler.toml) harus mencakup origin Pages dan origin lokal yang digunakan; nilainya berupa origin tanpa path atau garis miring di akhir. Pastikan binding D1 bernama `DB` dan binding bucket R2 bernama `AVATARS` tetap cocok dengan konfigurasi.

5. Salin URL Worker hasil deploy, misalnya `https://kodinglearn-api.<akun>.workers.dev`, ke GitHub Actions secret `CLOUDFLARE_API_URL` pada repository Pages. Jalankan workflow [`deploy-pages.yml`](./.github/workflows/deploy-pages.yml) untuk membangun dan menerbitkan situs.

6. Untuk uji lokal, salin [`config.example.js`](./config.example.js) menjadi `config.js`, ganti URL contoh dengan URL Worker, lalu jalankan `python -m http.server 8000` dan buka `http://localhost:8000/`. `config.js` diabaikan Git. Jika URL Worker dikosongkan, aplikasi menggunakan mode lokal.

Pastikan origin produksi tepat, database migration sudah diterapkan, dan secret `SESSION_SECRET` sudah ada sebelum menguji ranking. Jika bucket R2 belum tersedia atau binding `AVATARS` salah, unggah foto untuk ranking online akan mengembalikan error konfigurasi; foto di mode lokal tidak memerlukan R2.

## Fitur antarmuka

- Bar progres hijau beranimasi, animasi typing untuk prompt, dan pewarnaan sintaks kode.
- Dropdown kelas memiliki animasi, indikator kelas, filter, serta navigasi keyboard.
- Efek suara interaksi dapat dinyalakan atau dimatikan.
- Dashboard menampilkan status belajar, jumlah poin, exam yang diselesaikan, dan ranking pengunjung online.
- Preferensi gerakan dikurangi mengikuti pengaturan `prefers-reduced-motion` perangkat.

## Catatan sumber

Jumlah 34 pelajaran dan tujuh topik di atas mengacu pada halaman kursus Sololearn. Unit, penjelasan, latihan, dan exam di Kodinglearn adalah konten contoh orisinal dan tidak mengklaim mencakup seluruh kurikulum Sololearn.
