# Masakan Kartika API (Express)

Backend REST API untuk aplikasi pencatatan pesanan catering **Masakan Kartika**, bagian dari proyek Asah Capstone (tim Polaris, A26-CS163). Dibangun dengan Express 5, TypeScript, dan PostgreSQL.

Bagian dari monorepo Kartika Order Notes (lihat [README root](../README.md)). Frontend-nya ada di [`vite/`](../vite/README.md).

## Daftar Isi

- [Masakan Kartika API (Express)](#masakan-kartika-api-express)
  - [Daftar Isi](#daftar-isi)
  - [Tech Stack](#tech-stack)
  - [Prasyarat](#prasyarat)
  - [Quick Start](#quick-start)
  - [Environment Variables](#environment-variables)
  - [Scripts](#scripts)
  - [Struktur Folder](#struktur-folder)
  - [Database](#database)
    - [Migrasi](#migrasi)
    - [Seed data untuk Postman](#seed-data-untuk-postman)
    - [Entitas utama](#entitas-utama)
  - [Autentikasi](#autentikasi)
  - [Format Response](#format-response)
    - [Kode error](#kode-error)
  - [Referensi Endpoint](#referensi-endpoint)
    - [Health](#health)
    - [Auth](#auth)
    - [Users](#users)
    - [Orders](#orders)
    - [Order Services (jadwal makan)](#order-services-jadwal-makan)
  - [Testing](#testing)
    - [Automated test (Mocha)](#automated-test-mocha)
    - [API test (Postman)](#api-test-postman)
  - [Kualitas Kode](#kualitas-kode)
  - [Build \& Menjalankan di Production](#build--menjalankan-di-production)

## Tech Stack

| Kategori | Library / Tool |
|---|---|
| Runtime | Node.js `22.23.5`, ESM (`"type": "module"`) |
| Package manager | pnpm `11.20.0` |
| Framework | Express `5` |
| Bahasa | TypeScript `7` (dijalankan dengan `tsx` saat dev) |
| Database | PostgreSQL via `pg` |
| Validasi | `zod` |
| Auth | `argon2` (hash password), `jose` (JWT), `cookie-session` |
| Keamanan & logging | `helmet`, `cors`, `morgan` |
| Testing | `mocha`, `chai`, `supertest`, `c8`, `mochawesome` |
| Lint / format | Biome |
| Build | `tsc` + `tsc-alias` (resolve alias `@/`) |

## Prasyarat

- Node.js `22.23.5` (sesuai field `engines`)
- pnpm `11.20.0`
- PostgreSQL yang bisa diakses lewat connection string (`DIRECT_URL`); proyek ini memakai Neon
- Postman (opsional, untuk menjalankan collection API test)

## Quick Start

```bash
# 1. Install dependency
pnpm install --frozen-lockfile

# 2. Siapkan environment
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
# lalu isi nilainya (lihat bagian Environment Variables)

# 3. Jalankan migrasi database
pnpm db:migrate

# 4. Jalankan server development (watch mode)
pnpm dev
```

Server berjalan di `http://localhost:4000` (sesuai default collection Postman). Cek dengan:

```bash
curl http://localhost:4000/api/v1/health
```

Response yang diharapkan:

```json
{ "success": true, "data": { "status": "ok" } }
```

Untuk menjalankan frontend bersamaan, ikuti [panduan Vite](../vite/README.md#getting-started) dan pastikan `CORS_ORIGINS` memuat `http://localhost:5173`.

## Environment Variables

Repo ini memakai beberapa file env:

| File | Kegunaan |
|---|---|
| `.env.example` | Template yang di-commit. Salin menjadi `.env`. |
| `.env` | Konfigurasi lokal default. |
| `.env.dev` | Konfigurasi development. |
| `.env.test` | Konfigurasi untuk test (`NODE_ENV=test`), sebaiknya menunjuk ke database terpisah. |

Variable yang dipakai oleh script dan dokumentasi API:

| Variable | Keterangan |
|---|---|
| `NODE_ENV` | `development`, `test`, atau `production`. Beberapa script menolak berjalan di `production`/`test`. |
| `DIRECT_URL` | Connection string PostgreSQL. Dipakai oleh `db:migrate` dan seed script. |
| `CORS_ORIGINS` | Daftar origin yang dipercaya. Dipakai oleh CORS dan pengecekan `Origin` (mis. pada logout). Isi dengan origin frontend tanpa path: `http://localhost:5173` untuk Vite dev, dan origin GitHub Pages (mis. `https://<username>.github.io`) untuk produksi. |

> Daftar lengkap variable ada di `.env.example`. Jangan pernah commit `.env`, `.env.dev`, atau `.env.test` yang berisi kredensial asli.

## Scripts

| Script | Perintah | Fungsi |
|---|---|---|
| `pnpm dev` | `tsx watch src/index.ts` | Server development dengan auto-reload. |
| `pnpm start` | `node dist/index.js` | Jalankan hasil build. |
| `pnpm build` | `tsc -p tsconfig.build.json && tsc-alias ...` | Compile ke `dist/` dan resolve path alias. |
| `pnpm typecheck` | `tsc` | Type-check tanpa emit. |
| `pnpm db:migrate` | `tsx scripts/migrate.ts` | Terapkan migrasi database via `DIRECT_URL`. |
| `pnpm test` | `cross-env NODE_ENV=test mocha` | Jalankan test suite. |
| `pnpm test:coverage` | `c8 mocha --no-parallel` | Test dengan laporan coverage. |
| `pnpm test:report` | `mocha --reporter mochawesome ...` | Test dengan laporan HTML di `reports/mocha/index.html`. |
| `pnpm lint` | `biome check .` | Cek lint dan format. |
| `pnpm lint:fix` | `biome check --write .` | Lint sekaligus auto-fix. |
| `pnpm format` | `biome format --write .` | Format kode. |
| `pnpm verify` | lint:fix, typecheck, build, test | Pemeriksaan lengkap sebelum commit/PR. |
| `pnpm run ci` | `biome ci .`, typecheck, test:report | Pemeriksaan non-mutating untuk CI. |

## Struktur Folder

```text
express/
├── .vscode/            # Pengaturan editor
├── db/                 # File terkait database (migrasi)
├── dist/               # Output build (generated)
├── postman/            # Postman collection + dokumentasi test
├── reports/            # Laporan test/coverage (generated)
├── scripts/            # Script utilitas (migrate, seed Postman, dll.)
├── src/                # Source code aplikasi
├── tests/              # Test suite (Mocha + Chai + Supertest)
├── .c8rc.json          # Konfigurasi coverage
├── .env.example        # Template environment (di-commit)
├── .env, .env.dev, .env.test  # Konfigurasi lokal (jangan di-commit)
├── .mocharc.json       # Konfigurasi Mocha
├── biome.json          # Konfigurasi Biome
├── tsconfig.json       # Konfigurasi TypeScript (dev)
├── tsconfig.build.json # Konfigurasi TypeScript (build)
├── pnpm-workspace.yaml # Konfigurasi pnpm
└── package.json
```

Source memakai path alias `@/` (contoh: `@/configs/env.config.js`, `@/utils/migrate.js`) yang di-resolve saat build oleh `tsc-alias`.

## Database

### Migrasi

```bash
pnpm db:migrate
```

Script `scripts/migrate.ts` menjalankan `runMigrations()` menggunakan `DIRECT_URL`, lalu mencetak daftar migrasi yang diterapkan, atau `Tidak ada migrasi baru` jika sudah up to date.

### Seed data untuk Postman

Collection Postman butuh minimal satu `catering_orders` sebagai parent. Gunakan seed script:

```bash
# Buat seed (idempotent: kalau sudah ada, hanya menampilkan id-nya)
pnpm tsx scripts/seed-postman.ts

# Hapus seed
pnpm tsx scripts/seed-postman.ts --remove
```

Perilaku script:

- Membuat satu order dengan `event_label = 'Postman seed'`, `source_channel = 'langsung'`.
- Aman dijalankan berulang kali; tidak membuat duplikat.
- **Ditolak** saat `NODE_ENV=production`.
- Saat `NODE_ENV=test`, hanya mode `--remove` yang diizinkan.
- Mencetak target (host, database, schema) sebelum mengubah data, jadi cek dulu supaya tidak salah database.

### Entitas utama

- `catering_orders`: pesanan catering (`event_label`, `source_channel`, `delivery_address`, `total_amount`, `notes`).
- `order_services`: jadwal makan di dalam sebuah order (tanggal, waktu makan, jumlah porsi, harga).
- Menu items: daftar menu per service, diurutkan lewat `sort_order`.
- Users: akun pengguna (`full_name`, `email`, `is_active`).

## Autentikasi

- Sign up dan sign in membuat sesi berbasis **cookie HttpOnly** bernama `kartika_session` yang berisi JWT.
- JWT **tidak** dikembalikan di body response (tidak ada `access_token`); body hanya berisi `user`, `token_type`, `session_type`, dan `expires_at`.
- Alternatif untuk klien non-browser: header `Authorization: Bearer <JWT>`.
- Request yang membawa cookie ke endpoint yang dilindungi (contoh: logout) wajib punya header `Origin` yang terdaftar di `CORS_ORIGINS`. Jika tidak, server menjawab `403 UNTRUSTED_ORIGIN`.
- Password di-hash dengan Argon2. Aturan input: `full_name` 1-120 karakter, `email` valid (disimpan lowercase), `password` 12-128 karakter.
- Menonaktifkan user (`DELETE /users/:userId`) bersifat soft delete dan me-revoke sesi aktif user tersebut.

## Format Response

Semua response memakai envelope yang konsisten.

**Sukses**

```json
{ "success": true, "data": { } }
```

**Sukses dengan pagination** (`GET /orders`, `GET /users`)

```json
{
  "success": true,
  "data": {
    "items": [],
    "pagination": { "page": 1, "limit": 20, "total": 0, "total_pages": 0 }
  }
}
```

**Error**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "...",
    "details": [{ "field": "email", "message": "..." }]
  }
}
```

### Kode error

| HTTP | Code | Kondisi |
|---:|---|---|
| 400 | `VALIDATION_ERROR` | Body/query/ID tidak valid. `details` memuat field yang bermasalah. |
| 401 | `INVALID_CREDENTIALS` | Email tidak terdaftar atau password salah. |
| 401 | `AUTHENTICATION_REQUIRED` / `INVALID_SESSION` | Tidak ada sesi valid (mis. logout dua kali). |
| 403 | `UNTRUSTED_ORIGIN` | Header `Origin` tidak ada di `CORS_ORIGINS`. |
| 404 | `USER_NOT_FOUND` | User tidak ditemukan. |
| 404 | `ORDER_NOT_FOUND` | Parent order tidak ditemukan. |
| 404 | `ORDER_SERVICE_NOT_FOUND` | Service tidak ditemukan pada order tersebut. |
| 409 | `USER_EMAIL_EXISTS` | Email sudah terdaftar. |

> Semua ID (`id`, `order_id`, dst.) dikirim sebagai **string** BIGINT positif tanpa leading zero (maksimum `9223372036854775807`), bukan number.

## Referensi Endpoint

Base path: `/api/v1`

### Health

| Method | Path | Fungsi |
|---|---|---|
| GET | `/health` | Cek aplikasi hidup. Response `data.status = "ok"`. |
| GET | `/health/db` | Cek koneksi database. Response `data.database = "ok"`. |

### Auth

| Method | Path | Fungsi | Sukses |
|---|---|---|---|
| POST | `/auth/signup` | Buat akun + sesi cookie | 201 |
| POST | `/auth/signin` | Masuk | 200 |
| POST | `/auth/login` | Alias dari `/auth/signin` | 200 |
| POST | `/auth/logout` | Keluar dan revoke sesi (wajib header `Origin` terpercaya) | 200 |

Body signup: `{ "full_name", "email", "password" }`. Body signin/login: `{ "email", "password" }`.

### Users

| Method | Path | Fungsi | Sukses |
|---|---|---|---|
| POST | `/users` | Buat user | 201 |
| GET | `/users` | Daftar user | 200 |
| GET | `/users/:userId` | Detail user | 200 |
| PATCH | `/users/:userId` | Ubah user (minimal satu field) | 200 |
| DELETE | `/users/:userId` | Nonaktifkan user (soft delete) | 200 |

Query `GET /users`: `q` (nama/email, 1-100 karakter), `is_active` (`true` \| `false`), `page` (>= 1), `limit` (1-100, default 20).
Field `PATCH`: `full_name`, `email`, `password`, `is_active`. Body kosong ditolak dengan `400`.

### Orders

| Method | Path | Fungsi | Sukses |
|---|---|---|---|
| GET | `/orders` | Daftar order + pencarian | 200 |

Query `GET /orders`:

| Param | Aturan |
|---|---|
| `q` | Cari di `event_label`, alamat, dan nama menu (1-100 karakter). |
| `source_channel` | `whatsapp` \| `tiktok` \| `langsung` \| `lainnya`. |
| `date_from`, `date_to` | `YYYY-MM-DD`, berdasarkan tanggal jadwal makan. `date_to` tidak boleh sebelum `date_from`. |
| `page` | >= 1, default 1. |
| `limit` | 1-100, default 20. |

### Order Services (jadwal makan)

| Method | Path | Fungsi | Sukses |
|---|---|---|---|
| GET | `/orders/:orderId/services` | Daftar service milik order | 200 |
| POST | `/orders/:orderId/services` | Tambah service | 201 |
| GET | `/orders/:orderId/services/:serviceId` | Detail service | 200 |
| PATCH | `/orders/:orderId/services/:serviceId` | Update parsial | 200 |
| DELETE | `/orders/:orderId/services/:serviceId` | Hapus service | 200 |

Daftar service diurutkan berdasarkan `service_date`, lalu `meal_period` (`pagi` < `siang` < `malam`), lalu `id`.

**Contoh body POST**

```json
{
  "service_date": "2026-12-01",
  "meal_period": "siang",
  "ready_time": "11:30",
  "portion_count": 50,
  "serving_style": "nasi_kotak",
  "package_name": "Paket A",
  "unit_price": 35000,
  "service_amount": 1750000,
  "menu_items": [
    { "item_name": "Nasi putih", "quantity": 50, "quantity_unit": "porsi" },
    { "item_name": "Ayam bakar", "quantity": 50, "quantity_unit": "potong" }
  ]
}
```

**Aturan field service**

| Field | Aturan |
|---|---|
| `service_date` | Wajib. Tanggal kalender valid `YYYY-MM-DD` (mis. `2026-02-31` ditolak). |
| `meal_period` | Wajib. `pagi` \| `siang` \| `malam`. |
| `ready_time` | Opsional/nullable. `HH:MM` dalam `00:00` sampai `23:59`. |
| `portion_count` | Wajib. Integer `1` sampai `2147483647`. |
| `serving_style` | Opsional/nullable. `prasmanan` \| `nasi_kotak` \| `lainnya`. |
| `package_name` | Opsional/nullable. String. |
| `unit_price`, `service_amount` | Opsional/nullable. Dikembalikan sebagai string digit non-negatif. |
| `notes` | Opsional/nullable. String. |
| `menu_items[].item_name` | Wajib. 1-180 karakter setelah trim. |
| `menu_items[].quantity` | Opsional/nullable. `0.01` sampai `99999999.99`, maksimal 2 angka desimal. |
| `menu_items[].quantity_unit` | Opsional/nullable. String. |
| `menu_items[].sort_order` | Opsional. Integer `1` sampai `32767`; default mengikuti urutan array. |

**Semantik PATCH**

- Hanya field yang dikirim yang diubah; field lain dipertahankan.
- `null` eksplisit mengosongkan field nullable (mis. `{ "ready_time": null }`).
- `menu_items` yang dikirim **mengganti seluruh menu**; `[]` menghapus semua menu.
- Body `{}` ditolak dengan `400 VALIDATION_ERROR`.
- Parent dicek lebih dulu: parent tidak ada memberi `ORDER_NOT_FOUND` sebelum lookup service.

## Testing

### Automated test (Mocha)

```bash
pnpm test               # jalankan semua test
pnpm test:coverage      # dengan coverage (c8)
pnpm test:report        # laporan HTML (mochawesome) di reports/mocha/index.html
```

Test berjalan dengan `NODE_ENV=test` dan membaca `.env.test`. Gunakan database khusus test, jangan database development atau production.

### API test (Postman)

Collection ada di folder [`postman/`](./postman):

- `Asah Capstone.postman_collection.json`: collection (folder `Express` berisi Orders, Users, Auth, Health, HealthDB; folder `FastAPI` masih kosong).
- `README-POSTMAN-EXPRESS.md`: penjelasan teknik test (EP, BVA, decision table) pada endpoint order services.

Langkah singkat:

1. Pastikan server aktif (`pnpm dev`) dan database punya minimal satu order (`pnpm tsx scripts/seed-postman.ts`).
2. Import collection ke Postman.
3. Cek collection variable: `ExpressBaseURL` (default `http://localhost:4000`), `ExpressOrigin` (default `http://localhost:5173`, harus ada di `CORS_ORIGINS`), dan `authPassword`.
4. Jalankan folder `Express` lewat Collection Runner **secara berurutan**. Request `Order List` mengisi variable `orderId` dari item pertama, lalu request lain bergantung padanya.

> Catatan: request POST, PATCH, dan DELETE benar-benar mengubah data. Jangan jalankan collection ke database production.

## Kualitas Kode

Proyek memakai [Biome](https://biomejs.dev) untuk lint dan format.

```bash
pnpm lint        # cek saja
pnpm lint:fix    # cek + perbaiki otomatis
pnpm verify      # lint:fix + typecheck + build + test (jalankan sebelum membuka PR)
```

Pipeline CI sebaiknya memakai `pnpm run ci` (Biome non-mutating, typecheck, test dengan report).

## Build & Menjalankan di Production

```bash
pnpm build
pnpm start       # node dist/index.js
```

Pastikan `NODE_ENV=production`, `DIRECT_URL`, dan `CORS_ORIGINS` diset di environment server (`CORS_ORIGINS` harus memuat origin frontend produksi di GitHub Pages, tanpa path), lalu jalankan `pnpm db:migrate` sebelum start jika ada migrasi baru. Seed Postman sengaja tidak bisa dijalankan di production.