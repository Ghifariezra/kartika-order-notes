# Kartika Order Notes

Aplikasi web pencatatan pesanan catering terpusat untuk Masakan Kartika (Asah 2026, tim Polaris, A26-CS163).

## Daftar Isi

- [Kartika Order Notes](#kartika-order-notes)
  - [Daftar Isi](#daftar-isi)
  - [Struktur Repositori](#struktur-repositori)
  - [Alur](#alur)
  - [Prasyarat](#prasyarat)
  - [Memulai Cepat](#memulai-cepat)
  - [Port Default](#port-default)
  - [Perintah Penting](#perintah-penting)
    - [Express](#express)
    - [Vite](#vite)
  - [API Testing (Postman)](#api-testing-postman)
  - [Deployment](#deployment)
  - [Dokumentasi Lengkap](#dokumentasi-lengkap)
  - [Kontribusi](#kontribusi)

## Struktur Repositori

| Folder / File | Fungsi | Teknologi | Package manager |
|---|---|---|---|
| [`vite/`](vite/README.md) | Frontend (tempel chat, formulir koreksi, daftar, rekap) | React, TypeScript, Vite | pnpm |
| [`express/`](express/README.md) | Backend API (validasi, autentikasi, database, rekap) | Node.js, TypeScript, Express, PostgreSQL | pnpm |
| `fastapi/` | Layanan AI pembaca chat (REST API) | Python, FastAPI | pip + venv |
| `data-science/` | Dataset & pekerjaan data science tim | - | - |
| [`express/postman/`](express/postman/README-POSTMAN-EXPRESS.md) | Postman collection `Asah Capstone` (folder `Express` dan `FastAPI`) | Postman | - |
| `.github/` | Konfigurasi GitHub (workflow CI/CD) | GitHub Actions | - |
| [`express/docs/api-contract.md`](express/docs/api-contract.md) | Skema data & kontrak API bersama | Markdown | - |
| [`PANDUAN_PENGGUNAAN.md`](PANDUAN_PENGGUNAAN.md) | Panduan penggunaan lengkap | - | - |

Setiap folder layanan punya README sendiri yang menjelaskan setup, environment variable, dan referensi API secara rinci.

## Alur

```mermaid
flowchart LR
    A[vite<br/>Frontend] -->|HTTP| B[express<br/>Backend API]
    B -->|REST| C[fastapi<br/>Layanan AI]
    B --> D[(PostgreSQL<br/>Neon)]
```

Frontend tidak memanggil layanan AI langsung. Semua permintaan melewati backend Express, yang menangani autentikasi (cookie session `kartika_session`), validasi, dan penyimpanan ke database.

## Prasyarat

- Node.js 22 (backend mengunci versi `22.23.5` lewat field `engines`, lihat [`express/README.md`](express/README.md))
- pnpm 11.20.0
- Python 3.10+
- Akses ke database PostgreSQL

## Memulai Cepat

Setiap layanan punya dependensi dan file environment sendiri, jadi jalankan perintah dari dalam foldernya masing-masing. Blok `Terminal 1` sampai `Terminal 3` di bawah dijalankan di terminal terpisah, masing-masing dimulai dari root repositori.

```powershell
# Environment (dari root repositori)
Copy-Item express\.env.example express\.env
Copy-Item fastapi\.env.example fastapi\.env
Copy-Item vite\.env.example vite\.env.development.local

# Terminal 1: Express (http://localhost:4000)
cd express
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev

# Terminal 2: Vite (http://localhost:5173)
cd vite
pnpm install --frozen-lockfile
pnpm dev

# Terminal 3: FastAPI
cd fastapi
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Catatan penting sebelum menjalankan:

- Isi kredensial Neon (`USER_NEON`, `PASS_NEON`, `POLLER_NEON` yang mengandung `-pooler`, dan `DB_NEON`) di `express/.env` sebelum `pnpm db:migrate` — `DATABASE_URL` dan `DIRECT_URL` diturunkan otomatis oleh `env.config.ts`.
- Isi `VITE_API_BASE_URL` di `vite/.env.development.local` (wajib berakhiran `/api/v1`, misalnya `http://localhost:4000/api/v1`). Frontend tidak akan jalan jika variable ini kosong.
- Tambahkan `http://localhost:5173` ke `CORS_ORIGINS` di `express/.env` agar frontend boleh memanggil backend.
- Jika `pnpm install` menampilkan `ERR_PNPM_IGNORED_BUILDS`, jalankan `pnpm approve-builds` di folder tersebut.

## Port Default

| Layanan | URL |
|---|---|
| Express | http://localhost:4000 |
| Vite (dev) | http://localhost:5173 |

## Perintah Penting

### Express

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Server dengan auto-reload |
| `pnpm build` / `pnpm start` | Build ke `dist/` lalu jalankan hasil build |
| `pnpm db:migrate` | Terapkan migrasi database |
| `pnpm test` | Jalankan test |
| `pnpm test:report` | Test dengan laporan HTML (`reports/mocha/index.html`) |
| `pnpm test:coverage` | Test dengan coverage |
| `pnpm verify` | Lint fix, typecheck, build, lalu test |
| `pnpm run ci` | Pemeriksaan non-mutating untuk CI (lint, typecheck, test dengan laporan) |

### Vite

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Server development |
| `pnpm build` | Type-check lalu build produksi ke `dist/` |
| `pnpm preview` | Pratinjau hasil build |
| `pnpm check` | Biome check (lint, format, urutan import) |
| `pnpm check:write` | Terapkan perbaikan otomatis Biome |

## API Testing (Postman)

Import collection `Asah Capstone` dari folder `express/postman/`. Folder `Express` berisi test untuk Orders, Users, Auth, dan health check. Folder `FastAPI` masih kosong.

Sebelum menjalankan Collection Runner, buat data parent milik akun owner dengan seed script (hanya untuk database development/testing; tanpa `--owner`, order seed punya `user_id IS NULL` dan tidak dapat diakses lewat API):

```powershell
cd express
pnpm tsx scripts/seed-postman.ts --owner postman.owner@example.com  # buat/claim seed
pnpm tsx scripts/seed-postman.ts --remove                           # hapus seed
```

Penjelasan teknik test (EP, BVA, decision table) ada di [`express/postman/README-POSTMAN-EXPRESS.md`](express/postman/README-POSTMAN-EXPRESS.md).

## Deployment

- **Frontend (`vite/`)**: di-deploy ke GitHub Pages lewat GitHub Actions, dengan base path `/kartika-order-notes/`. URL backend produksi dibaca dari `VITE_API_BASE_URL` saat build.
- **Backend (`express/`)**: build dengan `pnpm build`, jalankan dengan `pnpm start` (CI di `main` otomatis menjalankan test, `pnpm db:migrate`, dan deploy ke Render). Pastikan `NODE_ENV=production`, kredensial Neon (`USER_NEON`, `PASS_NEON`, `POLLER_NEON`, `DB_NEON`), `AUTH_JWT_SECRET`, `COOKIE_SESSION_KEYS`, dan `CORS_ORIGINS` (termasuk origin GitHub Pages tanpa path seperti `https://<username>.github.io`) sudah diset.
- **Database**: PostgreSQL di Neon.

## Dokumentasi Lengkap

- [`express/README.md`](express/README.md): setup backend, environment variable, referensi endpoint, format response, dan testing.
- [`express/docs/api-contract.md`](express/docs/api-contract.md): skema database & kontrak API bersama (Express, Vite, FastAPI).
- [`vite/README.md`](vite/README.md): setup frontend, environment variable, koneksi ke backend, shadcn/ui, dan deployment.
- [`PANDUAN_PENGGUNAAN.md`](PANDUAN_PENGGUNAAN.md): panduan penggunaan per layanan, alur migrasi database, testing, alur Git, dan troubleshooting.

## Kontribusi

- Pesan commit ditulis dalam bahasa Inggris dengan format Conventional Commits, misalnya `feat(express): add order endpoint`.
- Jalankan `pnpm verify` di `express/` sebelum commit jika menyentuh backend, dan `pnpm check` di `vite/` jika menyentuh frontend.
- Jangan commit file environment berisi kredensial (`express/.env`, `express/.env.dev`, `express/.env.test`, `vite/.env.development.local`). Template `.env.example` boleh di-commit.
- `vite/.env.production` dibaca saat build frontend, jadi hanya isi dengan nilai publik (misalnya URL backend), tidak boleh ada secret.