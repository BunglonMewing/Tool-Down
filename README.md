# Tool-Down

UI berbahasa Indonesia untuk kategori downloader yang tersedia dari scraper API.
Kategori dan provider dimuat dari `/api/scraper/categories`; yang ditampilkan hanya
kategori media sosial, musik/audio, Pixiv, dan TeraBox. Resolver, komik, dan anime
tidak ditampilkan.

## Jalankan

```sh
node server.js
```

Buka `http://localhost:4173`. Untuk mengganti base API:

```sh
SCRAPER_API_BASE=http://host:port node server.js
```

Server ini menyajikan aset statis sekaligus menjadi proxy same-origin untuk
API scraper. Jangan expose endpoint ke publik tanpa kontrol trafik yang sesuai.
API upstream saat ini menggunakan HTTP; di hosting HTTPS, browser hanya meminta
origin situs sendiri dan server meneruskan permintaan. Infrastruktur hosting
harus mengizinkan koneksi keluar ke API tersebut.

## Batas penggunaan

Gunakan hanya tautan media yang kontennya Anda miliki atau Anda berhak unduh.
Tool-Down tidak melewati DRM, login, paywall, atau pembatasan akses. API eksternal
menentukan ketersediaan, provider, hasil, serta format URL unduh. Hasil dibuka
di tab baru dan tidak diproksi sebagai berkas unduhan langsung oleh Tool-Down.
