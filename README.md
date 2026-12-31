# Portofolio Annisa Illiyina

Portofolio Annisa Illiyina, dibangun dengan Next.js 16 (App Router), React 19, dan TypeScript. Langit, planet, huruf, dan benda kacanya digambar langsung dengan WebGL 2, tanpa library 3D.

## Menjalankan

Butuh Node.js 20.9 atau lebih baru.

```sh
npm install
npm run dev      # http://localhost:3200
```

Untuk memeriksa hasil produksi:

```sh
npm run build
npm run start
```

`npm run lint` menjalankan ESLint.

## Arah desain

Langit dari serat, bendanya dari kaca. Halamannya satu perjalanan turun: Bima Sakti di hero, proyek sebagai planet, permukaan Bulan di Tentang, manik di sehelai benang untuk Perjalanan, lalu bunga Venus saat fajar di Kontak.

- **Langit sungguhan:** 5.080 bintang di tempatnya masing-masing, dilihat dari Tangerang pada 15 Agustus 2024 pukul 20.00, bulan pertama Annisa kuliah. Makin ke bawah halaman, langitnya berputar dari Scorpius melewati Orion ke utara.
- **Planetnya menceritakan proyeknya:** riak gempa di planet air (tsunami), bulan dari titik cetak yang membesar seperti progres magang (Grafika), dua bintang yang terhubung sehelai serat seperti pelanggan dan freelancer (DIGITASK), dan planet berlipat kain dengan selendang (Fathanaya).
- **Bunga Venus:** garis antara Bumi dan Venus tiap lima hari selama delapan tahun memang membentuk bunga berkelopak lima.
- **Warna:** malam `#131b3f`, `#1a2550`, dan `#263163`, mawar `#f7b9cb`, denim `#a3c4e8`, dan bougenvil `#cf1f63` sebagai aksen. Denim dan bougenvil diambil dari foto Annisa: kemejanya dan bunga di belakangnya. Teksnya `#fdf1ec` di atas malam dan `#1d2149` di atas Bulan. Semuanya variabel di awal `app/globals.css`.
- **Huruf:** Kalnia untuk judul, karena goresannya setipis benang dan ujungnya membulat seperti manik. Jost untuk teks, karena lengkungnya bulat seperti orbit dan tetap jelas di ukuran kecil. Keduanya font lokal berlisensi OFL di `app/fonts/`.
- **Kaca hanya untuk yang melayang:** navbar, filter, tombol dan ikon di hero, cincin foto, serta Bumi dan Venus di bunganya. Kartu, dialog, dan tombol lain tetap solid supaya mudah dibaca.
- **Gerak harus punya alasan:** menjawab kursor atau jari, menunjukkan kedalaman, atau menceritakan isi. Gerak yang jalan sendiri dibuat pelan dan bisa dijeda.

## Pembuka

Halamannya dibuka dengan Bima Sakti dilihat dari luar: menyala dari satu titik, lengannya mengurai, lalu kamera menukik ke tempat Matahari. Piringannya rebah jadi pita dan menyambung ke Bima Sakti di hero, yang memang galaksi yang sama dilihat dari dalam. Baru saat itu huruf namanya timbul dan Annisa melompat masuk.

- **Kapan tampil:** utuh di kunjungan pertama pada satu tab. Saat dimuat ulang versinya singkat, sepanjang waktu yang dibutuhkan langitnya untuk siap. Klik, guliran roda, Esc, atau Tab melewatinya.
- **Kapan tidak:** gerak sedang dijeda, `prefers-reduced-motion`, tanpa JavaScript, atau alamatnya menuju satu bagian. Jadi `/#home` membuka hero tanpa pembuka, misalnya untuk mengambil gambar preview.
- **Letaknya:** `lib/boot.ts` memutuskan sebelum halamannya tergambar, `lib/intro.ts` mengatur waktunya (`ARRIVAL`, `EXIT`), `components/intro.tsx` susunannya, dan gerak `intro-*` ada di `globals.css`.
- **Gambarnya:** `public/assets/langit/galaksi.webp`, digambar untuk situs ini. Kalau diganti, latarnya harus persis `--night-deep`, dan letak Mataharinya (24,85% di bawah pusat) disesuaikan di `globals.css`.

Gerak pembuka hanya boleh mengubah `transform` dan `opacity`. Selama ia tampil, halaman di baliknya menyiapkan enam kanvas WebGL, dan gerak lain akan ikut tersendat.

## Yang bisa dimainkan

- **Langit:** sutra Bima Sakti tersibak mengikuti kursor. Rasi di dekat kursor, atau yang disentuh di ponsel, menyala dengan nama dan jaraknya.
- **Nama dan angka tahun:** huruf mutiara 3D yang menoleh ke kursor dan berputar kalau diketuk.
- **Annisa di hero:** melayang pelan dan melompat kecil kalau diketuk.
- **Proyek:** planetnya diputar dengan digeser. Klik planet atau "Lihat kontribusi" untuk membuka rinciannya.
- **Tentang:** arah matahari di Bulan mengikuti kursor, dan ketukan di tanahnya meninggalkan kawah.
- **Perjalanan:** benangnya bisa disibak dan berputar bersama guliran.
- **Kontak:** bunga Venus bisa ditarik untuk dilihat dari samping.
- **Tombol jeda** di pojok layar menghentikan semua gerak. Pilihannya diingat.

Semua isi dan tautan tetap bisa dipakai tanpa memainkan satu pun, termasuk lewat keyboard. Dengan `prefers-reduced-motion`, halamannya mulai dalam keadaan dijeda. Tanpa WebGL 2 atau tanpa JavaScript, yang tampil gambar diamnya.

## Struktur

- `app/`: layout, halaman utama, `globals.css`, ikon tab, dan gambar preview tautan.
- `components/`: satu file per bagian halaman.
- `lib/projects.ts`, `lib/profile.ts`, `lib/site.ts`: isi halaman.
- `lib/boot.ts`, `lib/intro.ts`: pembuka, dan unduhan awal bahan langit.
- `lib/motion.ts`: satu loop animasi untuk seluruh halaman, pegas, dan jeda.
- `lib/sky.ts`: langit di belakang halaman, termasuk kamera, rasi, dan labelnya. Di kanvas yang sama digambar huruf (`letters.ts`), Bulan (`moon.ts`), benang (`thread.ts`), dan bunga Venus (`rose.ts`).
- `lib/planet.ts`: keempat planet. `lib/glass.ts`: cincin foto, serta Bumi dan Venus dari kaca.
- `lib/*-shader.ts`: shader untuk modul bernama sama. `lib/gl.ts`: perkakas WebGL bersama.
- `public/assets/`: foto dan PDF. `public/assets/langit/`: gambar dan data langit.
- `legacy/`: versi HTML pertama bergaya scrapbook, dan `tema-bugenvil.zip` yang berisi tema bugenvil sebelum langit ini. Tidak ikut di-build dan aman dihapus.

## Mengubah isi

- **Proyek:** `PROJECTS` di `lib/projects.ts`. Untuk proyek baru, tambahkan juga:
  1. `id` barunya di tipe `Project`,
  2. gambar diam planetnya di `components/planet.tsx`,
  3. sifat putarannya (`NATURE`) di `lib/planet.ts`,
  4. shader (`PLANET`) dan warnanya (`RAMPS`) di `lib/planet-shader.ts`.

  TypeScript menandai bagian yang belum diisi. Kalau letak planetnya perlu digeser, pakai `.project-<id>` di `globals.css`.
- **Alat, pengalaman, organisasi, sertifikat:** `lib/profile.ts`. Benang 3D memuat paling banyak 16 pengalaman (`BEADS` di `lib/thread.ts`).
- **Email, LinkedIn, judul tab, deskripsi, alamat PDF, menu:** `lib/site.ts`.
- **Teks hero, Tentang, dan Kontak:** langsung di komponennya.
- **Foto:** `annisa.jpg` dipakai di Tentang. `annisa-cutout.webp` adalah figur yang sama dengan latar transparan untuk hero (519 × 667 px). Kalau figurnya diganti, sesuaikan `clip-path` di `.hero-figure img` dan `POSE` di `lib/sky.ts`, karena keduanya mengikuti bentuk badannya.
- **Gambar preview:** `app/opengraph-image.jpg` (1200 × 630 px) adalah tangkapan hero. Perbarui kalau heronya berubah (buka `/#home` supaya tanpa pembuka).
- **Tempat dan waktu langit:** sudah dihitung ke dalam `bintang.bin` dan gambar `bima-sakti*.webp`, jadi tidak bisa diganti dari kode saja.

## Navbar

`components/site-header.tsx`, dengan susunan dan gerak yang sama seperti navbar di porto Rayhandi: kapsul selebar isi halaman yang mengetat begitu digulir, tab di tengah yang penandanya bisa ditahan lalu digeser, tombol CV, dan garis kemajuan baca di tepi atas layar. Sampai lebar 900 px tautannya pindah ke menu layar penuh. Nama tabnya di `lib/site.ts`.

Di tombol CV (`components/cv-button.tsx`) duduk selembar CV kecil berwajah yang sesekali melompat, lalu terjun berpayung tiap diklik. Lompatannya berhenti selama geraknya dijeda. Kalau perangkatnya diatur untuk mengurangi gerak, CV-nya terunduh tanpa animasi.

Di atas permukaan Bulan dan fajar (`data-tone="light"`), kapsulnya berganti terang. Kalau isian kacanya (`--nav-fill` di `globals.css`) ditipiskan, ukur lagi kontras tulisannya di atas planet yang terang.

## Kaca di tiap browser

Cincin foto, Bumi, dan Venus digambar WebGL, jadi sama di semua browser. Navbar, tombol hero, dan filter proyek memakai [@zakisheriff/liquid-glass](https://liquidglass.theatom.lk/): Chrome, Edge, dan browser Chromium lain membiaskan halaman di belakangnya, sedangkan Firefox dan Safari hanya memburamkannya, dengan kilau pinggir yang sama.

## Guliran

Roda mouse dan tautan di dalam halaman meluncur halus dengan [Lenis](https://github.com/darkroomengineering/lenis), dipasang di `components/smooth-scroll.tsx`. Makin kecil `lerp`-nya, makin panjang luncurannya. Lenis maju di loop `lib/motion.ts` sebelum gerak lain, supaya langit dan planetnya tidak tertinggal dari halamannya.

Papan ketik, batang gulir, dan layar sentuh memakai guliran bawaan browser. Begitu juga semuanya selama geraknya dijeda. Elemen baru yang punya guliran sendiri, seperti dialog proyek, perlu atribut `data-lenis-prevent`.

## Performa

Semua gerak berbagi satu loop yang tidur begitu tidak ada yang bergerak. Yang di luar layar tidak digambar. Perangkat yang tidak mengejar 30 gambar per detik otomatis mendapat resolusi lebih rendah.

Halamannya memakai enam konteks WebGL: langit, kaca, dan empat planet. Browser membatasi jumlahnya, jadi benda kaca baru sebaiknya memakai `openGlass` dari `lib/glass.ts`, bukan kanvas WebGL sendiri.

Membuka kanvas WebGL menunggu shader yang sudah mengantre, dan Firefox menahan halamannya tiap kali melukis kanvas yang shadernya belum jadi. Karena itu shader baru disusun setelah semua kanvas dibuka (`unwound` di `lib/intro.ts`), dan kanvasnya disembunyikan sampai semuanya siap (`allBuilt` di `lib/gl.ts`).

## Sumber dan lisensi

- **Bintang:** Yale Bright Star Catalogue. Jarak dan nama bintangnya dari [HYG Database](https://codeberg.org/astronexus/hyg), CC BY-SA 4.0. Karena itu `bintang.bin` dan `rasi.json` ikut berlisensi CC BY-SA 4.0.
- **Garis rasi:** [d3-celestial](https://github.com/ofrohn/d3-celestial) oleh Olaf Frohn, BSD 3-Clause.
- **Bulan:** [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) dari NASA's Scientific Visualization Studio.
- **Nama rasi Jawa:** Waluku, Gubug Penceng, dan Kalapa Doyong dari tulisan tentang pranata mangsa ([detikJogja](https://www.detik.com/jogja/budaya/d-7337799/mengenal-lintang-waluku-rasi-bintang-fenomenal-yang-menjadi-pranata-mangsa), [BRIN](https://penerbit.brin.go.id/press/catalog/download/691/633/15208?inline=1)).

Kredit lengkapnya di `public/assets/langit/SUMBER.txt`, yang juga ditautkan dari kaki halaman. Berkas itu harus tetap tersaji selama data langitnya dipakai.

## Deploy

Halamannya statis dan tidak butuh environment variable. Di Vercel cukup hubungkan repo-nya; alamat gambar preview terisi otomatis dari domain Vercel. Di hosting lain, isi `metadataBase` di `app/layout.tsx` dengan alamat situsnya.

CV di `public/assets/` memuat nomor telepon dan ikut terpublikasi saat deploy.

## Catatan konten

Isi berdasarkan CV dan portofolio PDF. Planetnya ilustrasi dari tema tiap proyek, bukan tampilan produknya. Metrik hasil proyek tidak ditambahkan.
