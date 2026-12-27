# egitaufqh.web.id

Porto Egi Taufik H. Situs statis di Cloudflare Workers, tanpa langkah build. File situs ada di folder `public/`.

- Coba di komputer: `npx wrangler dev`
- Deploy: `npx wrangler deploy`

Nama Worker dan setting-nya ada di `wrangler.jsonc`.

## Kalau mau mengubah

- Teks: `public/index.html`. Teks Indonesia ada di dalam elemen, versi Inggrisnya di atribut `data-en` pada elemen yang sama.
- Tambah project: salin satu `<section class="beat project">`, ganti `data-key`, `data-name`, `data-url`, dan isinya. Rak dan rute forklift menyesuaikan sendiri sampai 7 project; lebih dari itu, geser `CAREER_X` dan nomor petak karier (14 dan 15) di `public/js/scene.js`.
- Gambar layar project: `public/assets/project/<data-key>-id.webp` dan `-en.webp`, ukuran 1024x2560 (tangkapan halaman dari atas ke bawah).
- Warna halaman: `:root` di `public/css/site.css`. Warna gudang 3D: `LOOK` di `public/js/scene.js`.
- Gerakan forklift dan kamera: `setBeats()` di `public/js/scene.js`.
- `public/js/app.js`: bahasa, lampu gudang, salin email, gulir, dan mode setir.

Three.js 0.180 (MIT) ada di `public/assets/vendor/`, font Anybody dan Familjen Grotesk (OFL 1.1) di `public/assets/font/`.
