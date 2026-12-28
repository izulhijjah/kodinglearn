# Struktur Kursus Introduction to Python

**Sumber referensi:** [Sololearn — Introduction to Python](https://www.sololearn.com/en/learn/courses/python-introduction)  
**Kursus CodingLearn:** [index.html](./index.html) · [sololearn-python-introduction.html](./sololearn-python-introduction.html)
**Bahasa:** Indonesia · **Level:** Pemula

## Struktur materi

Kursus Sololearn yang menjadi referensi mencantumkan 34 pelajaran dan tujuh topik utama. Isi kursus aslinya dimuat dinamis; CodingLearn menggunakan materi dan soal contoh buatan sendiri, bukan salinan konten Sololearn.

1. **Foundational Concepts** — dasar program Python
2. **Strings** — teks dan karakter
3. **User Inputs** — menerima masukan pengguna
4. **Variables** — menyimpan dan menggunakan data
5. **If and Else Statements** — percabangan
6. **Lists** — kumpulan nilai dan indeks
7. **Functions** — fungsi bawaan dan fungsi buatan sendiri

## Konten CodingLearn

Halaman interaktif mengelompokkan materi menjadi empat modul. Setiap modul memiliki Lesson, Practice, Quiz, dan Exam.

| Modul | Materi | Exam akhir |
| --- | --- | --- |
| 1 · Python Basics | output, string, input, dan dasar variabel | 30 soal |
| 2 · Variables & Data Types | variabel, tipe data, konversi, dan operasi | 30 soal |
| 3 · Decisions & Lists | kondisi, list, indeks, dan operasi list | 30 soal |
| 4 · Functions | definisi fungsi, parameter, dan nilai kembali | 30 soal |

Saat ini terdapat **16 unit reguler dan 4 exam (20 unit seluruhnya)**. Setiap exam terdiri dari 10 soal Easy, 10 Medium, dan 10 Hard. Dengan 52 soal reguler, jumlah keseluruhan adalah **172 soal contoh**.

Jenis soal mencakup pilihan ganda dan menulis kode Python. Setiap jawaban mendapat umpan balik, dan halaman menampilkan nilai setelah seluruh soal unit diselesaikan. Editor memberi warna sintaks dan menyimpan draft serta jawaban pada akun. Pemeriksaan kode saat ini menggunakan pola jawaban dan **tidak menjalankan interpreter Python**.

## Akun, progres, dan ranking

Autentikasi dan penyimpanan menggunakan Supabase:

- Masuk dengan Google OAuth atau kode OTP melalui email.
- Progres, jawaban, dan draft disimpan per akun; unit yang belum selesai dapat dilanjutkan.
- Nilai exam disimpan sebagai attempt. Ranking menjumlahkan jawaban benar dari unit reguler yang selesai dan seluruh attempt exam; jumlah exam menjadi pemecah seri.
- Ranking menampilkan semua akun Supabase Auth yang terverifikasi melalui provider Google/email, dengan penanda emas, perak, perunggu, atau default; filter nama dan kelas tersedia. Profil ranking terhubung ke `auth.users`, bukan data dummy/seed, dan label provider ditampilkan pada setiap akun. Informasi publiknya mencakup foto, nama, level, kelas, skor, dan preview deskripsi Markdown.
- Pengaturan akun mendukung foto PNG/JPG/WebP hingga 2 MB, nama, kelas 7A–7K/8A–8K/9A–9K, deskripsi Markdown, logout, dan penghapusan akun CodingLearn beserta progres/nilai.
- Ranking diperbarui dengan polling setiap 20 detik. Preview Markdown mendukung heading, daftar, bold, italic, inline code, dan tautan HTTP(S).
- Skema memberi batas baca/tulis data akun menggunakan Row Level Security (RLS).

> **Batas keamanan demo:** penilaian reguler dan exam masih dilakukan di browser. Pengguna yang mengubah request dapat memalsukan skor; ranking ini belum anti-cheat dan tidak cocok untuk sertifikasi atau hadiah. Skor tepercaya membutuhkan grading di server (misalnya Supabase Edge Function) dengan answer key yang tidak dikirim ke browser.

## Menjalankan dan mengonfigurasi

1. Buat project Supabase, lalu jalankan [`supabase/schema.sql`](./supabase/schema.sql) di SQL Editor. Skema menyiapkan bucket publik `avatars`, kebijakan unggah/hapus foto per akun, kolom profil, leaderboard lengkap, dan RPC penghapusan akun.
2. Aktifkan provider Google dan email di **Authentication → Providers**. Untuk email OTP, atur template email agar mengirim token, misalnya `{{ .Token }}`; sesuaikan SMTP bila ingin mengirim melalui Gmail/provider sendiri. Rahasia Google OAuth tetap disimpan di Supabase, bukan di JavaScript browser.
3. Tambahkan alamat callback lengkap `https://izulhijjah.github.io/kodinglearn/` ke **Authentication → URL Configuration → Redirect URLs** di Supabase. Set **Site URL** ke alamat tersebut. Untuk Google OAuth, tambahkan callback URI Supabase yang ditampilkan di pengaturan provider ke **Authorized redirect URIs** di Google Cloud Console.
4. Untuk uji lokal, salin `config.example.js` menjadi `config.js`, kemudian isi URL project dan publishable/anon key. Jalankan server lokal, misalnya `python -m http.server 8000`, lalu buka halaman melalui `http://localhost:8000/` (jangan gunakan `file://` untuk OAuth). `config.js` diabaikan Git; jangan commit file tersebut. Publishable/anon key boleh digunakan di browser jika RLS Supabase dikonfigurasi dengan benar.
5. Di **Settings → Pages → Build and deployment**, pilih **GitHub Actions** sebagai source (jangan pilih branch/Jekyll). Build Jekyll otomatis dari branch dapat menimpa artifact dan tidak menyertakan `config.js` yang dibuat saat workflow deploy. Tambahkan repository Actions secrets `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di repo `kodinglearn`, lalu jalankan ulang workflow [deploy-pages.yml](./.github/workflows/deploy-pages.yml). Jika secret belum tersedia, halaman tetap diterbitkan tetapi fitur akun dinonaktifkan dengan pesan konfigurasi.

Login dan penyimpanan akun memerlukan konfigurasi project Supabase yang valid; halaman tidak menyediakan penyimpanan akun lokal sebagai pengganti backend.

## Fitur antarmuka

- Bar progres hijau beranimasi, animasi typing untuk prompt, dan pewarnaan sintaks kode.
- Dropdown kelas memiliki animasi, indikator kelas, filter, serta navigasi keyboard.
- Efek suara interaksi dapat dinyalakan atau dimatikan.
- Dashboard menampilkan status belajar, jumlah poin, exam yang diselesaikan, dan ranking.
- Preferensi gerakan dikurangi mengikuti pengaturan `prefers-reduced-motion` perangkat.

## Catatan sumber

Jumlah 34 pelajaran dan tujuh topik di atas mengacu pada halaman kursus Sololearn. Unit, penjelasan, latihan, dan exam di CodingLearn adalah konten contoh orisinal dan tidak mengklaim mencakup seluruh kurikulum Sololearn.
