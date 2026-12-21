# PawPals

**PawPals** adalah website untuk menemukan dan mengajukan adopsi hewan —
anjing, kucing, kelinci, hamster, dan burung — yang membutuhkan rumah.

Versi ini **sepenuhnya statis**: hanya menggunakan **HTML5, CSS3, dan Vanilla
JavaScript (ES6+)**. Tidak ada PHP, framework, backend, database, dependency
Composer, maupun proses build. Aplikasi dapat dijalankan lewat static web
server atau static hosting apa pun.

---

## Perubahan arsitektur (PHP → Static Web)

| Sebelumnya (PHP) | Sekarang (Static) |
|---|---|
| 6 entry point `public/*.php` + `app/bootstrap.php` | 6 halaman statis `public/*.html` |
| `resources/views/layout.php` + `partials/` + `pages/` | Markup hasil render ditulis langsung di tiap file HTML (header, footer, dan isi halaman yang identik) |
| `config/site.php` (nav, statistik, testimoni, kontak, footer) | Konten statis ditulis langsung di HTML; data yang dirender berulang tetap diatur oleh JS |
| `app/Data/PetRepository.php` | `public/assets/js/data.js` → `window.PAWPALS_DATA.pets` (data statis, JSON dalam JS) |
| `window.PAWPALS_DATA` disuntik inline oleh `layout.php` | Dimuat lewat `<script src="assets/js/data.js">` sebelum `script.js` |
| Active state navigasi dihitung di server | Class `active` sudah ada di HTML tiap halaman |
| Tahun copyright dari `date('Y')` PHP | Span `[data-current-year]` diisi tahun berjalan oleh `script.js` (fallback 2026 di HTML) |
| Tombol filter jenis dirender PHP dari `PetRepository::types()` | Tetap dibangun otomatis oleh `script.js` dari data hewan (`renderSearchFilters()`) agar `data.js` tetap menjadi satu-satunya sumber data |
| Tautan `*.php` | Tautan `*.html` (termasuk deep-link `adopt.html?pet=ID`) |

Tidak ada database yang perlu dimigrasikan — versi PHP pun hanya memakai array
statis sebagai sumber data. Seluruh 8 data hewan dipindahkan apa adanya ke
`data.js`, dan preferensi tema yang sudah tersimpan di browser tetap memakai key
`pawpals-theme` sehingga tidak hilang.

### Struktur direktori

```
Web-Projek/
├── public/                        # DOCROOT — sajikan folder ini sebagai root
│   ├── index.html                 # Beranda
│   ├── about.html                 # Tentang
│   ├── pets.html                  # Hewan
│   ├── search.html                # Cari
│   ├── adopt.html                 # Adopsi
│   ├── contact.html               # Hubungi Kami
│   └── assets/
│       ├── css/style.css          # Seluruh gaya (satu file)
│       └── js/
│           ├── data.js            # Sumber kebenaran tunggal data hewan
│           ├── script.js          # Seluruh logika interaksi
│           └── theme-boot.js      # Skrip anti-kilat (FOUC) Night Mode
├── tests/
│   ├── static-server.mjs          # Static server khusus pengujian (dev tooling)
│   └── e2e/pawpals.spec.js        # 15 tes end-to-end Playwright
├── playwright.config.js           # Konfigurasi Playwright (webServer + Chromium)
├── opencode.json                  # Konfigurasi Playwright MCP untuk OpenCode
├── package.json                   # DevDependencies & skrip pengujian (bukan runtime)
├── .gitignore
└── README.md
```

`public/assets/js/*.js` dan `style.css` di HTML memakai query `?v=3` untuk
cache-busting agar browser yang pernah membuka versi lama mengambil aset baru.

> **Catatan runtime:** `package.json`, `node_modules/`, dan Playwright hanya
> digunakan untuk *tooling pengujian di lingkungan pengembang*. Aplikasi yang
> disajikan dari folder `public/` tetap 100% statis dan tidak membutuhkan Node,
> npm, atau dependency apa pun saat dijalankan/di-hosting.

---

## Menjalankan secara lokal

Cukup jalankan static web server apa pun dengan root di folder `public/`.
Karena semua tautan dan aset memakai path relatif, aplikasi juga dapat dibuka
langsung melalui `file://` (tanpa fetch/API).

Contoh dengan Python (hanya sebagai static server, bukan runtime aplikasi):

```bash
cd Web-Projek
python -m http.server 8000 --directory public
```

Lalu buka <http://localhost:8000>. Di static hosting, unggah isi folder
`public/` sebagai document root.

---

## Pengujian dengan Playwright & Playwright MCP

Playwright dan Playwright MCP sudah ditambahkan sebagai **tooling pengujian**
(devDependencies), bukan runtime aplikasi.

### Instalasi

```bash
npm install
```

### Menjalankan tes E2E

```bash
npm test          # menjalankan 15 tes Playwright (Chromium headless)
npm run test:e2e:ui   # mode UI interaktif
npm run test:e2e:report  # membuka laporan HTML (playwright-report/)
```

`npm test` otomatis menjalankan `tests/static-server.mjs` di
`http://127.0.0.1:4173` (folder `public/`), lalu menguji seluruh halaman dan
fitur. Tidak perlu menyalakan server manual. Untuk menjalankan server saja:

```bash
npm run serve     # http://127.0.0.1:4173
```

### Playwright MCP

Konfigurasi MCP ada di `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "playwright": {
        "type": "local",
        "command": ["npx", "@playwright/mcp@latest", "--headless"],
        "cwd": "."
      }
    }
  }
}
```

- Cek koneksi: `opencode mcp list` → `✓ playwright  connected`.
- Jalankan server MCP secara manual: `npm run mcp:playwright`.
- Saat menguji lewat MCP, jalankan dulu server statis (`npm run serve`)
  agar halaman dapat dibuka di `http://127.0.0.1:4173`.

---

## Fitur yang dimigrasikan

| Fitur | Status |
|---|---|
| 6 halaman (Beranda, Tentang, Hewan, Cari, Adopsi, Kontak) | Berfungsi, desain dan konten dipertahankan |
| Navigasi header/footer + active state + CTA | Berfungsi, semua tautan `.html` |
| Katalog hewan (8 hewan, 4 featured di beranda) | Berfungsi, data dari `data.js` |
| Pencarian multi-field (nama, jenis, usia, gender, deskripsi) | Berfungsi, case-insensitive |
| Filter cepat per jenis (Semua, Anjing, Kucing, Kelinci, Hamster, Burung) | Berfungsi, dibangun dari data hewan |
| Form adopsi: validasi, opsi "Lainnya", reset, deep-link `?pet=ID`, radio keyboard | Berfungsi |
| Form kontak & newsletter: validasi email/pesan, status, toast | Berfungsi |
| Night Mode + anti-FOUC + ikuti preferensi sistem + simpan di `localStorage` | Berfungsi |
| Toast notifikasi dengan batas maksimal 3 | Berfungsi |
| Menu hamburger (klik, Escape, klik di luar, klik tautan) | Berfungsi |
| Aksesibilitas (ARIA, fokus, error/success state) | Dipertahankan |
| Tahun copyright otomatis | Berfungsi |
| Responsif ≤360px tanpa scroll horizontal | Berfungsi (diperbaiki untuk kontak, Tentang, dan grid emoji hero) |

---

## Fitur yang memiliki keterbatasan

Keterbatasan ini **disengaja dan dijelaskan apa adanya** di UI — tidak ada
simulasi fitur server-side:

- **Form adopsi, kontak, dan newsletter tetap hanya validasi di browser.**
  Karena tidak ada backend, data tidak dikirim ke mana pun dan tidak disimpan.
  UI menampilkan pesan "mode demo"; formulir adopsi/kontak mempertahankan isian
  pengguna. Tidak ada klaim palsu "terkirim" atau "berlangganan berhasil".
- **Tidak ada pengiriman email, autentikasi, sinkronisasi multi-user, atau
  penyimpanan permohonan di server.** Fitur-fitur tersebut memang belum ada di
  versi PHP dan tidak mungkin dijalankan aman tanpa backend.
- **Data hewan bersifat statis** di `public/assets/js/data.js` (bukan CRUD
  runtime/admin). Mengubah katalog dilakukan dengan mengedit file tersebut;
  beranda, daftar hewan, pencarian, filter, dan pemilih hewan ikut berubah.
  Versi lama juga tidak memiliki fitur CRUD, sorting, atau database.
- **Tidak ada data pribadi yang disimpan di browser.** `localStorage` hanya
  menyimpan preferensi tema (`pawpals-theme`); jika storage diblokir, tema tetap
  berlaku untuk halaman saat ini saja.
- **Tautan sosial, FAQ, Syarat & Ketentuan, Kebijakan Privasi** tetap berstatus
  "segera hadir" seperti sebelumnya.
- **Google Fonts** memerlukan koneksi internet; saat luring, font fallback
  sistem digunakan tanpa merusak tampilan.

### Titik integrasi backend di masa depan

`submitAdoptionRequest(payload)`, `submitContactMessage(payload)`, dan
`submitNewsletter(email)` di `public/assets/js/script.js` tetap menjadi titik
integrasi. Saat ini ketiganya mengembalikan `{ delivered: false }`; alur
validasi, status, anti-double-submit, dan toast tidak perlu ditulis ulang bila
nanti backend ditambahkan.

---

## Hasil pengujian

### Temuan & perbaikan bug

Pengujian manual/otomatis via Playwright MCP dan suite Playwright menemukan
beberapa masalah yang sudah diperbaiki dan divalidasi ulang:

| Temuan | Dampak | Perbaikan |
|---|---|---|
| Teks HTML rusak encoding-nya (mojibake), mis. title menjadi `PawPals ┬╖ Beranda` dan emoji menjadi karakter aneh | Judul tab, ikon, dan sebagian teks tidak terbaca | Semua file HTML dipulihkan ke UTF-8 yang benar; BOM dihapus; diverifikasi tidak ada karakter `U+2500–U+257F` / `U+FFFD` di halaman |
| Menu mobile yang tertutup hanya memakai `opacity: 0` + `pointer-events: none` | Tautan di menu tersembunyi masih bisa menerima fokus keyboard (`Tab`/programatis) | Ditambahkan `visibility: hidden` beserta transisi `visibility`; saat terbuka menjadi `visible`; fokus tidak bisa masuk saat menu tertutup |
| Tautan navigasi aktif tidak memiliki `aria-current="page"` (termasuk CTA Adopsi) | Screen reader tidak mengetahui halaman aktif | `aria-current="page"` ditambahkan pada link aktif di semua halaman |
| Overflow horizontal di layar ≤360px pada Beranda, Tentang, dan Kontak (sudah diperbaiki sebelumnya) | Halaman bisa digeser ke samping di ponsel | Aturan responsif tambahan di `style.css`; diuji 320–768px tanpa overflow |
| Aset lama bisa terbawa cache browser | CSS/JS lama tetap terpakai setelah perbaikan | Query cache-busting dinaikkan ke `?v=3` |

### Ringkasan pengujian otomatis

`npm test` — **15 lulus / 15 tes (Chromium)**, 0 gagal, termasuk:

- **Muat halaman**: keenam halaman 200, tanpa error JavaScript, tanpa response
  ≥400, judul & `h1` benar, hanya satu `aria-current="page"` di halaman yang
  sesuai, footer tahun berjalan, tanpa scroll horizontal di desktop.
- **Navigasi & tautan**: semua tautan internal mengembalikan 200; header, logo,
  footer, dan kartu hewan (`adopt.html?pet=1`) berfungsi.
- **Katalog**: beranda 4 hewan featured (Milo, Luna, Coco, Bella); halaman Hewan
  8 kartu; testimoni dan statistik hero tampil.
- **Pencarian & filter**: `luna` → 1, `anjing` → 3, `kucing` → 2, `KUCING` → 2,
  `  LuNa  ` → 1, `senior` → Lucky, `betina` → 4, `zzzz` → panel kosong; chip
  filter mengosongkan input dan memperbarui `aria-pressed`; tombol clear
  (event `search`) dan tombol Escape mengembalikan 8 hasil.
- **Night Mode**: toggle menyimpan `pawpals-theme`, bertahan antar halaman dan
  setelah reload; tanpa pilihan tersimpan tema mengikuti `prefers-color-scheme`
  secara live; pilihan manual tidak ditimpa perubahan preferensi sistem;
  `theme-boot.js` mencegah kilatan tema.
- **Form adopsi**: submit kosong memunculkan 4 error; email/telepon tidak valid
  ditolak; nama hanya spasi ditolak; opsi "Lainnya" membuka kolom wajib; deep-link
  `?pet=2`/`?pet=other` benar dan `?pet=999` tidak memilih apa pun; submit valid
  menampilkan status mode demo dan mempertahankan isian; tidak ada PII di
  `localStorage`; Reset mengosongkan form/error/pilihan; navigasi keyboard
  panah dan Space pada radio berfungsi. Uji MCP tambahan juga memastikan
  double-submit tidak menggandakan pesan.
- **Form kontak & newsletter**: validasi error/valid berfungsi; status jujur
  "mode demo" dan "belum dikirim dan tidak disimpan"; email tidak tersimpan.
- **Toast**: dibatasi maksimal 3 dan tombol tutup berfungsi.
- **Responsif 320–768px**: tidak ada elemen keluar viewport atau scroll
  horizontal di keenam halaman; Tentang & Kontak satu kolom di 360px; menu
  hamburger buka/tutup via klik, Escape (fokus kembali ke tombol), klik di luar,
  dan klik tautan; di desktop (1024px) hamburger tersembunyi dan menu terlihat.
- **Audit aksesibilitas dasar**: tidak ada ID duplikat, `label[for]` valid,
  referensi `aria-describedby`/`aria-labelledby`/`aria-controls` valid, semua
  kontrol punya label, semua tombol punya `type`.
- **Uji tambahan via Playwright MCP**: judul halaman bersih tanpa mojibake,
  halaman dapat dibuka langsung lewat `file://` (pencarian `luna` → 1 kartu),
  tidak ada error console/404.

### Pengujian sebelumnya (sebelum tooling Playwright ditambahkan)

- **Sintaks JS**: `node --check` lulus untuk `data.js`, `script.js`,
  `theme-boot.js`.
- **Kebersihan proyek**: tidak ada file `.php`, `composer.*`, `vendor/`,
  `app/`, `config/`, atau `resources/` yang tersisa; tidak ada referensi `.php`
  di HTML/JS/CSS.
- **Favicon**: inline SVG di semua halaman mencegah 404 `/favicon.ico`.

---

## Lisensi

Dibuat sebagai tugas pembelajaran coursework.
