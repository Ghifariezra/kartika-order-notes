# Panduan Penggunaan Asah-Capstone

> **Untuk pengguna akhir (Pak Gerry / Masakan Kartika):** Lihat panduan langkah demi langkah berbahasa non-teknis di [`PANDUAN_PAK_GERRY.md`](PANDUAN_PAK_GERRY.md).

Monorepo berisi tiga layanan terpisah:

| Folder | Fungsi | Teknologi | Package manager |
|--------|--------|-----------|-----------------|
| `express/` | Backend API (Masakan Kartika API) | Node.js, TypeScript, Express 5, PostgreSQL (`pg`), Zod | pnpm |
| `vite/` | Frontend | React 19, TypeScript, Vite | pnpm |
| `fastapi/` | Service Python | FastAPI | pip + venv |

Setiap folder berdiri sendiri: punya dependensi, lockfile, dan `.env` masing-masing. Tidak ada workspace di root, jadi perintah dijalankan **dari dalam folder layanan** yang bersangkutan.

---

## 1. Struktur Proyek

```
Asah-Capstone/
├── express/
│   ├── src/                 # Kode sumber (entrypoint: src/index.ts)
│   ├── db/                  # File database (migrasi di db/migrations/)
│   ├── docs/                # Kontrak API & skema data (api-contract.md)
│   ├── postman/             # Postman collection & dokumentasi API test
│   ├── scripts/             # Script bantu (migrate.ts, seed-postman.ts)
│   ├── tests/               # Test Mocha (tests/units/, tests/integrations/, dll.)
│   ├── reports/             # Hasil laporan test dan coverage
│   ├── biome.json           # Konfigurasi lint dan format
│   ├── .mocharc.json        # Konfigurasi Mocha
│   ├── .c8rc.json           # Konfigurasi coverage
│   ├── .env.example         # Contoh environment
│   ├── .env.test            # Environment khusus test
│   └── pnpm-workspace.yaml  # Pengaturan pnpm (approve build script)
├── vite/
│   ├── src/
│   ├── public/
│   ├── index.html
│   ├── vite.config.ts
│   ├── biome.json           # Konfigurasi lint dan format
│   └── .env.example         # Contoh environment
├── fastapi/
│   ├── app/                 # Kode sumber
│   ├── requirements.txt
│   └── .env.example
├── README.md
└── .gitignore
```

## 2. Prasyarat

| Kebutuhan | Keterangan |
|-----------|------------|
| Node.js (LTS terbaru) | Untuk `express` dan `vite` |
| pnpm 11 | `npm install -g pnpm` atau `corepack enable` |
| Python 3.10+ | Untuk `fastapi` |
| Git | Version control |
| Akses database PostgreSQL | Proyek memakai Neon (ada *test branch* terpisah untuk test) |

Cek versi:

```powershell
node -v
pnpm -v
python --version
git --version
```

## 3. Clone dan Setup Awal

```powershell
git clone https://github.com/Ghifariezra/kartika-order-notes.git Asah-Capstone
cd Asah-Capstone
```

### Environment (.env)

File `.env` tidak ikut ter-commit. Buat dari contoh:

```powershell
Copy-Item express\.env.example express\.env
Copy-Item fastapi\.env.example fastapi\.env
Copy-Item vite\.env.example vite\.env.development.local
```

Isi nilai sesuai kebutuhan: untuk Express isi kredensial Neon (`USER_NEON`, `PASS_NEON`, `POLLER_NEON` yang mengandung `-pooler`, `DB_NEON`), `AUTH_JWT_SECRET`, `COOKIE_SESSION_KEYS`, dan `CORS_ORIGINS`; untuk Vite isi `VITE_API_BASE_URL` (wajib berakhiran `/api/v1`, misalnya `http://localhost:4000/api/v1`).

Khusus Express, ada tambahan `express\.env.test` yang dipakai saat menjalankan test (`NODE_ENV=test`). Isinya harus mengarah ke **database test**, bukan database utama.

> Jangan pernah commit file `.env` berisi kredensial asli.

---

## 4. Express (Backend)

### Instalasi

```powershell
cd express
pnpm install
```

Jika muncul `ERR_PNPM_IGNORED_BUILDS` (misalnya untuk `esbuild`), jalankan:

```powershell
pnpm approve-builds
```

Pilih paket yang diminta lalu setujui. Hasilnya tersimpan di `pnpm-workspace.yaml` dan harus ikut di-commit.

### Menjalankan server

```powershell
pnpm dev      # mode development, auto-reload (tsx watch)
pnpm start    # mode biasa tanpa watch
```

Server berjalan di **http://localhost:4000**. Cek kesehatan API:

```
GET http://localhost:4000/api/v1/health
```

### Daftar script

| Perintah | Fungsi |
|----------|--------|
| `pnpm dev` | Jalankan server dengan auto-reload |
| `pnpm start` | Jalankan server sekali (`dist/index.js`) |
| `pnpm build` | Compile TypeScript ke `dist/` + resolve alias `@/` |
| `pnpm typecheck` | Cek tipe TypeScript (`tsc`) |
| `pnpm lint` | Cek kode dengan Biome |
| `pnpm lint:fix` | Cek dan perbaiki otomatis |
| `pnpm format` | Format kode dengan Biome |
| `pnpm db:migrate` | Terapkan migrasi database baru |
| `pnpm test` | Jalankan semua test (Mocha, `NODE_ENV=test`) |
| `pnpm test:report` | Test dengan laporan HTML (Mochawesome) |
| `pnpm test:coverage` | Test dengan laporan coverage (c8) |
| `pnpm verify` | Lint fix, typecheck, build, lalu test |
| `pnpm run ci` | Versi CI: `biome ci`, typecheck, lalu test report |

> `pnpm verify` menjalankan `lint:fix`, yang **mengubah file** jika ada yang perlu dirapikan. Periksa `git diff` sebelum commit.

### Database dan migrasi

File migrasi ada di `express/db/migrations/` dan dijalankan berurutan berdasarkan nama file (`001_...`, `002_...`).

```powershell
pnpm db:migrate
```

Jika tidak ada yang baru, outputnya `Tidak ada migrasi baru`.

Menambah migrasi baru:

1. Buat file SQL baru dengan nomor berikutnya, misalnya `007_nama_perubahan.sql`.
2. Jalankan `pnpm db:migrate`.
3. Jangan mengubah file migrasi yang sudah pernah diterapkan atau di-push. Buat migrasi baru.

### Testing

```powershell
pnpm test
```

Test dijalankan terhadap **Neon test branch** (sesuai `.env.test`). Sebelum test, global fixture memastikan skema test sudah terbaru, dan setelahnya melakukan teardown.

Laporan HTML:

```powershell
pnpm test:report
```

Hasilnya ada di `express/reports/mocha/index.html` (judul laporan: *Masakan Kartika API*). Buka file itu di browser.

Coverage:

```powershell
pnpm test:coverage
```

Laporan coverage disimpan di folder `express/reports/`, sesuai pengaturan di `.c8rc.json`.

### Lint dan format

Memakai Biome (`biome.json`):

```powershell
pnpm lint        # hanya cek
pnpm lint:fix    # cek dan perbaiki
pnpm format      # format saja
```

---

## 5. Vite (Frontend)

```powershell
cd vite
pnpm install
pnpm dev
```

Dev server berjalan di **http://localhost:5173** (default Vite).

| Perintah | Fungsi |
|----------|--------|
| `pnpm dev` | Dev server dengan hot reload |
| `pnpm build` | Cek tipe (`tsc -b`) lalu build produksi ke `dist/` |
| `pnpm preview` | Pratinjau hasil build |
| `pnpm test` | Jalankan unit & component test (Vitest) |
| `pnpm test:e2e` | Jalankan E2E test browser (Playwright) |
| `pnpm check` | Cek lint, format, dan urutan import (Biome) |
| `pnpm check:write` | Cek dan perbaiki otomatis (Biome) |
| `pnpm lint` | Jalankan Biome lint |
| `pnpm format` | Format kode dengan Biome |

Set `VITE_API_BASE_URL` di `vite/.env.development.local` berakhiran `/api/v1` (misalnya `http://localhost:4000/api/v1`, atau `/api/v1` dengan `API_PROXY_TARGET=http://localhost:4000`), dan pastikan `CORS_ORIGINS` di Express mengizinkan origin `http://localhost:5173`.

---

## 6. FastAPI

```powershell
cd fastapi

# Buat virtual environment (lewati jika .venv sudah ada)
python -m venv .venv

# Aktifkan
.\.venv\Scripts\Activate.ps1

# Install dependensi
pip install -r requirements.txt

# Jalankan server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Dokumentasi API interaktif (Swagger UI) tersedia di `http://127.0.0.1:8000/docs` dan endpoint kesehatan di `http://127.0.0.1:8000/health`.

Jika PowerShell menolak mengaktifkan venv:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Keluar dari venv dengan `deactivate`.

> Detail environment variable (`OPENROUTER_API_KEY`, `INTERNAL_KEY`, `ALLOW_RULE_FALLBACK`), arsitektur preprocessing PII, dan deploy Railway ada di [`fastapi/README.md`](fastapi/README.md).

---

## 7. Menjalankan Semua Layanan

Buka tiga terminal dari root repo:

```powershell
# Terminal 1 - Express (port 4000)
cd express; pnpm dev

# Terminal 2 - Vite (port 5173)
cd vite; pnpm dev

# Terminal 3 - FastAPI (port 8000)
cd fastapi; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --reload
```

## 8. Alur Kerja Git

Pesan commit ditulis dalam bahasa Inggris dengan format Conventional Commits, seperti `chore: init monorepo (express, fastapi, vite)`.

```powershell
git status
git checkout -b feat/nama-fitur
# ... kerjakan perubahan ...
cd express; pnpm verify; cd ..     # jika menyentuh backend
# cd vite; pnpm check; pnpm build; cd ..  # jika menyentuh frontend
git add .
git commit -m "feat(express): add order endpoint"
git push -u origin feat/nama-fitur
```

| Tipe | Kegunaan |
|------|----------|
| `feat` | Fitur baru |
| `fix` | Perbaikan bug |
| `docs` | Dokumentasi |
| `test` | Menambah atau mengubah test |
| `refactor` | Refactor tanpa mengubah perilaku |
| `chore` | Pemeliharaan (dependensi, konfigurasi) |

Scope yang dipakai: `express`, `fastapi`, `vite`.

Lockfile `pnpm-lock.yaml` di `express/` dan `vite/` **harus ikut di-commit**. Jangan membuat `package-lock.json` atau `yarn.lock`. Gunakan hanya pnpm di dua folder tersebut.

## 9. Troubleshooting

| Masalah | Solusi |
|---------|--------|
| `ERR_PNPM_IGNORED_BUILDS` | Jalankan `pnpm approve-builds` di folder terkait, lalu commit `pnpm-workspace.yaml` |
| `pnpm install` gagal saat `pnpm run verify` | Biasanya masalah build script yang belum di-approve (lihat baris di atas) |
| Port 4000 / 5173 sudah dipakai | Hentikan proses yang memakainya atau ubah port di konfigurasi |
| Test gagal koneksi database | Periksa `express/.env.test` dan pastikan Neon test branch aktif |
| `Cannot find module` | Jalankan `pnpm install` di folder terkait |
| `ModuleNotFoundError` (Python) | Pastikan venv aktif lalu `pip install -r requirements.txt` |
| Warning `LF will be replaced by CRLF` | Tidak berbahaya, hanya soal line ending Git di Windows |
| Frontend gagal memanggil API | Cek URL backend dan pengaturan CORS |

## 10. Catatan

- `node_modules`, `.venv`, dan `.env` tidak boleh di-commit.
- `express/codebase-dump.txt` adalah hasil dump kode, bukan bagian dari aplikasi.
- Update pnpm: `pnpm self-update`. Versi yang dipakai saat dokumen ini ditulis adalah pnpm 11.20.0.
- Jalankan `pnpm install` ulang setiap kali `package.json` atau lockfile berubah setelah `git pull`.