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

Autentikasi dan penyimpanan menggunakan Firebase Authentication, Cloud Firestore, dan Firebase Storage:

- Masuk dengan Google atau tautan masuk sekali pakai yang dikirim melalui email. Tautan email harus dibuka pada browser yang sama.
- Progres, jawaban, dan draft disimpan per akun; unit yang belum selesai dapat dilanjutkan.
- Nilai exam disimpan sebagai attempt. Ranking menjumlahkan jawaban benar dari unit reguler yang selesai dan seluruh attempt exam; jumlah exam menjadi pemecah seri.
- Ranking menampilkan akun Firebase yang emailnya terverifikasi, dengan penanda emas, perak, perunggu, atau default; filter nama dan kelas tersedia. Profil publik berisi foto, nama, level, kelas, skor, dan preview deskripsi Markdown; alamat email tidak disimpan di profil publik.
- Pengaturan akun mendukung foto PNG/JPG/WebP hingga 2 MB, nama, kelas 7A–7K/8A–8K/9A–9K, deskripsi Markdown, logout, dan penghapusan akun CodingLearn beserta progres/nilai.
- Ranking diperbarui dengan polling setiap 20 detik. Preview Markdown mendukung heading, daftar, bold, italic, inline code, dan tautan HTTP(S).
- [Firestore Rules](./firebase/firestore.rules) membatasi profil dan progres ke akun pemilik, serta hanya membuka profil ranking untuk pengguna terverifikasi. [Storage Rules](./firebase/storage.rules) membatasi foto ke pemilik akun.

> **Batas keamanan demo:** penilaian reguler dan exam masih dilakukan di browser. Pengguna dapat mengubah skor miliknya sendiri; ranking belum anti-cheat dan tidak cocok untuk sertifikasi atau hadiah. Skor tepercaya membutuhkan grading server-side dengan answer key yang tidak dikirim ke browser.

## Menjalankan dan mengonfigurasi

1. Buat project Firebase, aktifkan **Authentication** dengan provider Google dan **Email link**, buat database **Cloud Firestore**, lalu aktifkan **Firebase Storage**.
2. Tambahkan `izulhijjah.github.io` ke daftar **Authorized domains** Firebase Authentication. Untuk link email, pastikan alamat `https://izulhijjah.github.io/kodinglearn/` diizinkan sebagai URL lanjutan. Google OAuth dikonfigurasi melalui provider Google di Firebase Console.
3. Deploy aturan keamanan dari root repository dengan Firebase CLI: jalankan `firebase use --add` untuk memilih project, lalu `firebase deploy --only firestore:rules,storage`. Konfigurasi path aturan berada di [`firebase.json`](./firebase.json).
4. Untuk uji lokal, salin [`firebase-config.example.js`](./firebase-config.example.js) menjadi `firebase-config.js` dan isi konfigurasi aplikasi web dari Firebase Console. Jalankan `python -m http.server 8000`, lalu buka `http://localhost:8000/`; jangan gunakan `file://` untuk login. `firebase-config.js` diabaikan Git.
5. Di **Settings → Pages → Build and deployment**, pilih **GitHub Actions** sebagai source, bukan branch/Jekyll. Jekyll otomatis dari branch dapat menimpa artifact dan menghilangkan konfigurasi yang dihasilkan workflow. Tambahkan enam **repository variables** berikut di repo `kodinglearn`: `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, dan `FIREBASE_APP_ID`. Variabel konfigurasi web Firebase memang publik; lindungi data dengan Rules di atas, lalu jalankan ulang [deploy-pages.yml](./.github/workflows/deploy-pages.yml).

Data akun dan progres lama di Supabase tidak otomatis dipindahkan. Pengguna perlu masuk/mendaftar lagi melalui Firebase.

## Fitur antarmuka

- Bar progres hijau beranimasi, animasi typing untuk prompt, dan pewarnaan sintaks kode.
- Dropdown kelas memiliki animasi, indikator kelas, filter, serta navigasi keyboard.
- Efek suara interaksi dapat dinyalakan atau dimatikan.
- Dashboard menampilkan status belajar, jumlah poin, exam yang diselesaikan, dan ranking.
- Preferensi gerakan dikurangi mengikuti pengaturan `prefers-reduced-motion` perangkat.

## Catatan sumber

Jumlah 34 pelajaran dan tujuh topik di atas mengacu pada halaman kursus Sololearn. Unit, penjelasan, latihan, dan exam di CodingLearn adalah konten contoh orisinal dan tidak mengklaim mencakup seluruh kurikulum Sololearn.
