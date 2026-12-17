# Masakan Kartika API (Express)

Backend REST API untuk aplikasi pencatatan pesanan catering **Masakan Kartika**, bagian dari proyek Asah Capstone (tim Polaris, A26-CS163). Dibangun dengan Express 5, TypeScript, dan PostgreSQL (Neon).

Bagian dari monorepo Kartika Order Notes (lihat [README root](../README.md)). Frontend-nya ada di [`vite/`](../vite/README.md). Kontrak API dan skema data bersama terdokumentasi di [`docs/api-contract.md`](./docs/api-contract.md).

## Daftar Isi

- [Masakan Kartika API (Express)](#masakan-kartika-api-express)
  - [Daftar Isi](#daftar-isi)
  - [Tech Stack](#tech-stack)
  - [Prasyarat](#prasyarat)
  - [Quick Start](#quick-start)
  - [Environment Variables](#environment-variables)
  - [Scripts](#scripts)
  - [Struktur Folder](#struktur-folder)
  - [Arsitektur](#arsitektur)
  - [Database](#database)
    - [Migrasi](#migrasi)
    - [Entitas utama](#entitas-utama)
    - [Seed data untuk Postman](#seed-data-untuk-postman)
    - [Order lama tanpa pemilik](#order-lama-tanpa-pemilik)
  - [Autentikasi dan Hak Akses](#autentikasi-dan-hak-akses)
    - [Sesi](#sesi)
    - [Proteksi CSRF](#proteksi-csrf)
    - [Matriks akses](#matriks-akses)
    - [Rate limit](#rate-limit)
    - [Pengamanan lain](#pengamanan-lain)
  - [Format Response](#format-response)
    - [Kode error](#kode-error)
  - [Referensi Endpoint](#referensi-endpoint)
    - [Health](#health)
    - [Auth](#auth)
    - [Orders](#orders)
    - [Order Services (jadwal makan)](#order-services-jadwal-makan)
    - [Users](#users)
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
| Database | PostgreSQL (Neon) via `pg` |
| Validasi | `zod` `4` |
| Auth | `argon2` (hash password, Argon2id), `jose` (JWT HS256), `cookie-session` |
| Keamanan | `helmet`, `cors`, `express-rate-limit`, `disposable-email-domains` |
| Logging | `morgan` (nonaktif saat `NODE_ENV=test`) |
| Testing | `mocha`, `chai`, `supertest`, `c8`, `mochawesome` |
| Lint / format | Biome |
| Build | `tsc` + `tsc-alias` (resolve alias `@/`) |

## Prasyarat

- Node.js `22.23.5` (sesuai field `engines`)
- pnpm `11.20.0`
- Database PostgreSQL di Neon. Aplikasi memakai hostname **pooled** (`-pooler`); migrasi memakai hostname direct yang diturunkan otomatis dari hostname pooled.
- Postman 11+ (opsional, untuk collection API test)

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

Server berjalan di `http://localhost:4000` (`PORT`, default `4000`). Cek dengan:

```bash
curl http://localhost:4000/api/v1/health
```

Response yang diharapkan:

```json
{ "success": true, "data": { "status": "ok" } }
```

Untuk menjalankan frontend bersamaan, ikuti [panduan Vite](../vite/README.md#getting-started) dan pastikan `CORS_ORIGINS` memuat `http://localhost:5173`.

## Environment Variables

File env dipilih berdasarkan `NODE_ENV` (lihat `src/configs/env.config.ts`):

| `NODE_ENV` | File yang dibaca | Catatan |
|---|---|---|
| `test` | `.env.test` | Selalu; `ENV_FILE` diabaikan. Gunakan branch/database Neon khusus test. |
| `development` (default) | `.env.dev`, fallback `.env` | `ENV_FILE` dapat meng-override. |
| `production` | `.env` | Di hosting biasanya tidak ada file; semua dari environment variables. |

`.env.example` adalah template yang di-commit. Jangan pernah commit `.env`, `.env.dev`, atau `.env.test` yang berisi kredensial asli.

| Variable | Wajib | Default | Keterangan |
|---|---|---|---|
| `NODE_ENV` | tidak | `development` | `development`, `test`, atau `production`. |
| `PORT` | tidak | `4000` | Port server (bind ke `0.0.0.0`). |
| `USER_NEON` | ya | | Username database. Hanya `[\w.-]`. |
| `PASS_NEON` | ya | | Password database. |
| `POLLER_NEON` | ya | | Hostname **pooled** lengkap, harus mengandung `-pooler` (mis. `ep-xxx-pooler.region.aws.neon.tech`). Hostname direct untuk migrasi (`DIRECT_URL`) diturunkan dengan menghapus `-pooler`. |
| `DB_NEON` | ya | | Nama database. |
| `SSL_NEON` | tidak | `verify-full` | Nilai `sslmode`. |
| `CHANNEL_NEON` | tidak | `require` | Nilai `channel_binding`. |
| `CORS_ORIGINS` | ya | | Daftar origin tepercaya dipisah koma, tanpa path. Dipakai CORS, `requireTrustedOrigin`, dan pengecekan CSRF. Server gagal start bila kosong. |
| `AUTH_JWT_SECRET` | production | key dev bawaan | Secret JWT, minimal 32 karakter. |
| `COOKIE_SESSION_KEYS` | production | key dev bawaan | Key penanda tangan cookie dipisah koma, masing-masing minimal 32 karakter. |
| `ENABLE_OPEN_API` | tidak | `false` | `true` membuka Users API tanpa autentikasi. **Ditolak di production** (server tidak mau start). |
| `AI_SERVICE_URL` | tidak | `http://localhost:8000` | URL layanan AI (FastAPI). |
| `AI_INTERNAL_KEY` | tidak | kosong | Key internal untuk layanan AI. |

> Di luar production, bila `AUTH_JWT_SECRET` / `COOKIE_SESSION_KEYS` tidak diisi, dipakai key development bawaan. Itu hanya untuk lokal; di production keduanya wajib diisi.

## Scripts

| Script | Perintah | Fungsi |
|---|---|---|
| `pnpm dev` | `tsx watch src/index.ts` | Server development dengan auto-reload. |
| `pnpm start` | `node dist/index.js` | Jalankan hasil build. |
| `pnpm build` | `tsc -p tsconfig.build.json && tsc-alias ...` | Compile ke `dist/` dan resolve path alias. |
| `pnpm typecheck` | `tsc` | Type-check tanpa emit. |
| `pnpm db:migrate` | `tsx scripts/migrate.ts` | Terapkan migrasi database. |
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
├── db/
│   └── migrations/
│       ├── init/       # 001_init, 002_scratch_test
│       ├── create/     # 004 catering, 005 users, 006 auth_sessions
│       └── cleanup/    # 003_cleanup_test_tables
├── dist/               # Output build (generated)
├── docs/               # Kontrak API & skema data (api-contract.md)
├── postman/            # Postman collection + dokumentasi test
├── reports/            # Laporan test/coverage (generated)
├── scripts/            # Script utilitas (migrate, seed Postman)
├── src/
│   ├── configs/        # env, auth, koneksi Neon
│   ├── controllers/    # Adapter HTTP (auth, catering-orders, order-services, users)
│   ├── errors/         # HttpError dan turunannya
│   ├── infrastructure/ # Abstraksi Database
│   ├── middlewares/    # error-handler, rate-limit, require-auth, require-order-owner, require-trusted-origin
│   ├── repositories/   # Akses data PostgreSQL
│   ├── routes/         # Router factory
│   ├── schemas/        # Skema Zod (env, auth, chat, orders, users)
│   ├── services/       # Use case / aturan bisnis
│   ├── utils/          # pagination, password, email-domain, allowed-origins, dll.
│   ├── app.factory.ts  # createApp(): merakit middleware dan route
│   ├── container.ts    # Composition root: membuat instance dan menyuntikkan dependency
│   ├── app.ts          # Re-export app
│   └── index.ts        # Entry point (listen + graceful shutdown)
├── tests/
│   ├── units/          # Test tanpa database (HTTP via supertest, service, schema, middleware)
│   ├── integrations/   # Test dengan database (repository, skema)
│   ├── helpers/        # App test, fixture, seed
│   ├── fixtures/       # Data JSON contoh
│   └── setup/          # Global fixtures Mocha
├── .env.example        # Template environment (di-commit)
├── .env, .env.dev, .env.test  # Konfigurasi lokal (jangan di-commit)
├── .c8rc.json, .mocharc.json, biome.json
├── tsconfig.json, tsconfig.build.json
├── pnpm-workspace.yaml
└── package.json
```

Source memakai path alias `@/` (contoh: `@/configs/env.config.js`) yang di-resolve saat build oleh `tsc-alias`.

## Arsitektur

Lapisan: **route → controller → service → repository → database**.

- `container.ts` adalah satu-satunya tempat instance konkret dibuat dan disuntikkan; `createApp()` di `app.factory.ts` menerima dependency lewat parameter sehingga mudah dites secara terisolasi.
- Controller hanya memvalidasi input (`parseRequest` + Zod) dan menyerialisasi response. Aturan bisnis ada di service; SQL ada di repository.
- Guard order: `requireAuth` dipasang di level app untuk path `/api/v1/orders`, sedangkan `requireOrderOwner` dipasang di level app untuk `/api/v1/orders/:orderId/services` dan langsung di `catering-orders.route.ts` untuk `GET /api/v1/orders/:orderId`.
- Semua error dilempar sebagai `HttpError` (atau turunannya) dan diubah menjadi envelope error oleh `errorHandler`.

## Database

### Migrasi

```bash
pnpm db:migrate
```

Script `scripts/migrate.ts` menjalankan `runMigrations()` memakai koneksi direct, lalu mencetak daftar migrasi yang diterapkan, atau `Tidak ada migrasi baru` jika sudah up to date.

| Migrasi | Isi |
|---|---|
| `001_init`, `002_scratch_test` | Inisialisasi dan tabel scratch untuk test. |
| `003_cleanup_test_tables` | Pembersihan tabel test. |
| `004_create_catering_schema` | `catering_orders`, `order_services`, `order_menu_items` + index. |
| `005_create_users_schema` | `users` dan kolom `catering_orders.user_id` (nullable, FK ke `users`). |
| `006_create_auth_sessions_schema` | `auth_sessions` (hanya digest SHA-256 token yang disimpan). |

### Entitas utama

- `catering_orders`: pesanan catering (`user_id`, `event_label`, `source_channel`, `delivery_address`, `total_amount`, `notes`). `user_id` adalah pemilik order.
- `order_services`: jadwal makan di dalam sebuah order (tanggal, waktu makan, jumlah porsi, harga).
- `order_menu_items`: daftar menu per service, diurutkan lewat `sort_order`.
- `users`: akun pengguna (`full_name`, `email`, `password_hash`, `is_active`).
- `auth_sessions`: sesi login (`token_hash`, `expires_at`, `revoked_at`).

### Seed data untuk Postman

Collection Postman butuh minimal satu `catering_orders` sebagai parent:

```bash
# Buat seed milik akun tertentu (idempotent; akunnya harus sudah ada)
pnpm tsx scripts/seed-postman.ts --owner postman.owner@example.com

# Tanpa --owner: seed dibuat tanpa pemilik (user_id NULL) dan tidak terjangkau API
pnpm tsx scripts/seed-postman.ts

# Hapus seed
pnpm tsx scripts/seed-postman.ts --remove
```

Perilaku script:

- Membuat satu order dengan `event_label = 'Postman seed'`, `source_channel = 'langsung'`.
- `--owner <email>` mengisi `user_id` dengan user aktif ber-email itu; script berhenti dengan error jika user tidak ditemukan.
- Bila seed sudah ada tanpa pemilik, `--owner` meng-claim-nya. Bila sudah dimiliki user lain, script hanya memberi peringatan dan tidak mengubah apa pun.
- Aman dijalankan berulang kali; tidak membuat duplikat.
- **Ditolak** saat `NODE_ENV=production`.
- Saat `NODE_ENV=test`, hanya mode `--remove` yang diizinkan.
- Mencetak target (host, database, schema) sebelum mengubah data, jadi cek dulu supaya tidak salah database.

> Tanpa `--owner`, order seed tidak punya pemilik (`user_id` NULL) sehingga **tidak muncul lewat API**. Pakai `--owner`, atau claim manual seperti di bagian berikut.

### Order lama tanpa pemilik

Order dengan `user_id IS NULL` (data lama sebelum kepemilikan diperkenalkan, atau order seed) tidak bisa dijangkau lewat API. Untuk meng-claim ke satu user:

```sql
UPDATE catering_orders SET user_id = <user id> WHERE user_id IS NULL;
```

Untuk hanya order seed Postman:

```sql
UPDATE catering_orders
SET user_id = (SELECT id FROM users WHERE email = 'postman.owner@example.com')
WHERE event_label = 'Postman seed' AND user_id IS NULL;
```

Endpoint `POST /orders` otomatis mengisi `user_id` dari principal yang login (tidak dikirim dari client).

## Autentikasi dan Hak Akses

### Sesi

- Sign up dan sign in membuat sesi berbasis **cookie** `kartika_session` (signed oleh `cookie-session`, sehingga ada juga `kartika_session.sig`) yang berisi JWT HS256 (issuer `kartika-order-notes-api`, audience `kartika-order-notes-client`).
- Cookie `HttpOnly`, `path=/`, berlaku **7 hari**. Di development `SameSite=Lax`; di production `Secure` dan `SameSite=None`.
- JWT **tidak** dikembalikan di body response (tidak ada `access_token`); body hanya berisi `user`, `token_type`, `session_type`, dan `expires_at`.
- Setiap JWT juga dicatat di `auth_sessions` (hanya digest SHA-256). Token valid hanya bila sesinya aktif, tidak dicabut, belum kedaluwarsa, dan `sub` cocok dengan pemilik sesi. Logout dan penonaktifan user mencabut sesi.
- `requireAuth` juga menerima header `Authorization: Bearer <JWT>`. Karena JWT tidak dikembalikan di body, saat ini token hanya didapat dari cookie.
- Password di-hash dengan **Argon2id**. Hash scrypt lama masih bisa diverifikasi dan di-upgrade otomatis saat sign in berikutnya.
- Aturan input: `full_name` 1-120 karakter, `email` valid (disimpan lowercase, maks 254), `password` 12-128 karakter.
- Sign up menolak email dari domain **disposable** dan domain tanpa mail server (cek MX, fallback A record). Cek DNS yang timeout tidak memblokir sign up. Ini tidak membuktikan alamat email itu benar-benar milik user.
- Menonaktifkan user (`DELETE /users/:userId`) bersifat soft delete dan me-revoke sesi aktif user tersebut.

### Proteksi CSRF

- Request yang diautentikasi lewat **cookie** dengan method selain `GET`/`HEAD`/`OPTIONS` wajib punya header `Origin` yang ada di `CORS_ORIGINS`. Jika tidak, server menjawab `403 UNTRUSTED_ORIGIN`. Klien yang memakai Bearer tidak terkena aturan ini.
- Seluruh router `/auth/*` menolak `Origin` yang tidak terdaftar (`403 UNTRUSTED_ORIGIN`) bila header itu ada.

### Matriks akses

| Path | Akses |
|---|---|
| `GET /health`, `GET /health/db` | Publik. |
| `POST /auth/signup`, `/auth/signin`, `/auth/login` | Publik (kena rate limit). |
| `GET /auth/me`, `POST /auth/logout` | Sesi valid. |
| `GET /orders`, `POST /orders` | Sesi valid. Hanya order milik user (`user_id`); `POST` mengisi `user_id` dari sesi. |
| `GET /orders/:orderId`, `/orders/:orderId/services/*` | Sesi valid **dan** order milik user. Order milik user lain atau yang tidak ada → `404 ORDER_NOT_FOUND` (sama, supaya ID tidak bisa ditebak). |
| `/users/*` | Tertutup: `403 USERS_API_DISABLED`. Terbuka tanpa autentikasi hanya jika `ENABLE_OPEN_API=true` di luar production (selalu terbuka saat `NODE_ENV=test`). Belum ada role; `GET /auth/me` menggantikan profil sendiri. |

Urutan pengecekan pada `GET /orders/:orderId` dan `/orders/:orderId/services/*`: sesi → validasi `orderId` (`400`) → kepemilikan (`404`) → validasi body/aturan bisnis.

### Rate limit

Memakai memory store per IP (reset saat server restart) dan header `RateLimit` standar (draft-7). Respons `429` memakai envelope error dengan code `RATE_LIMITED`. Dilewati saat `NODE_ENV=test`.

| Scope | Batas |
|---|---|
| Seluruh `/api/v1` (kecuali `/health*`) | 300 request / 15 menit |
| `POST /auth/signin` dan `/auth/login` (berbagi counter) | 10 / 15 menit; login berhasil tidak dihitung |
| `POST /auth/signup` | 5 / jam |

### Pengamanan lain

- `helmet` untuk header keamanan.
- CORS: origin dari `CORS_ORIGINS`, `credentials: true`, method `GET, POST, PATCH, DELETE, OPTIONS`, header `Content-Type` dan `Authorization`. Request tanpa header `Origin` (CLI, server-to-server) tidak diblokir CORS.
- Body JSON dibatasi `100kb`; JSON rusak menjawab `400 INVALID_JSON`.
- Di production `trust proxy` diset `1` (TLS diterminasi reverse proxy).
- Pelanggaran constraint database yang lolos validasi diterjemahkan menjadi `400`/`409` dengan code `DATABASE_CONSTRAINT_ERROR`; error tak terduga menjadi `500 INTERNAL_ERROR` tanpa detail.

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
| 400 | `VALIDATION_ERROR` | Body/query/ID tidak valid, atau email disposable/tanpa mail server saat sign up. `details` memuat field yang bermasalah. |
| 400 | `INVALID_JSON` | Body bukan JSON yang valid. |
| 400 / 409 | `DATABASE_CONSTRAINT_ERROR` | Constraint database dilanggar dan lolos dari validasi request. |
| 401 | `INVALID_CREDENTIALS` | Email tidak terdaftar atau password salah. |
| 401 | `AUTHENTICATION_REQUIRED` / `INVALID_SESSION` | Tidak ada sesi valid, atau sesi sudah dicabut/kedaluwarsa. |
| 403 | `UNTRUSTED_ORIGIN` | Header `Origin` tidak ada di `CORS_ORIGINS` (atau tidak ada pada request ber-cookie non-GET). |
| 403 | `USERS_API_DISABLED` | Users API ditutup. |
| 404 | `USER_NOT_FOUND` | User tidak ditemukan. |
| 404 | `ORDER_NOT_FOUND` | Order tidak ada atau bukan milik user. |
| 404 | `ORDER_SERVICE_NOT_FOUND` | Service tidak ditemukan pada order tersebut. |
| 409 | `USER_EMAIL_EXISTS` | Email sudah terdaftar. |
| 429 | `RATE_LIMITED` | Melebihi rate limit. |
| 500 | `INTERNAL_ERROR` | Kesalahan server yang tidak terduga. |

> Semua ID (`id`, `order_id`, `user_id`, dst.) dikirim sebagai **string** BIGINT positif tanpa leading zero (maksimum `9223372036854775807`), bukan number.

## Referensi Endpoint

Base path: `/api/v1`

### Health

| Method | Path | Fungsi |
|---|---|---|
| GET | `/health` | Cek aplikasi hidup (tidak menyentuh database). Response `data.status = "ok"`. |
| GET | `/health/db` | Cek koneksi database (`SELECT 1`). Response `data.database = "ok"`. |

### Auth

| Method | Path | Fungsi | Sukses |
|---|---|---|---|
| POST | `/auth/signup` | Buat akun + sesi cookie | 201 |
| POST | `/auth/signin` | Masuk | 200 |
| POST | `/auth/login` | Alias dari `/auth/signin` | 200 |
| GET | `/auth/me` | Profil user dari sesi yang aktif | 200 |
| POST | `/auth/logout` | Keluar dan revoke sesi (cookie dibersihkan) | 200 |

Body signup: `{ "full_name", "email", "password" }`. Body signin/login: `{ "email", "password" }`.

Response sign up/sign in/me: `{ user: { id, full_name, email }, token_type: "Bearer", session_type: "cookie" | "bearer", expires_at }`.

### Orders

| Method | Path | Fungsi | Sukses |
|---|---|---|---|
| GET | `/orders` | Daftar order milik user + pencarian | 200 |
| POST | `/orders` | Buat order lengkap (header + `services[]` + `menu_items[]` dalam 1 transaksi) | 201 |
| GET | `/orders/:orderId` | Detail satu order lengkap dengan `services[]` & `menu_items[]` (milik user) | 200 |

- `POST /orders`: minimal 1 item di `services[]`, `user_id` otomatis diambil dari sesi user yang login, dan seluruh header + jadwal + menu disimpan dalam satu transaksi atomik (lihat format request/response lengkap di [`docs/api-contract.md`](./docs/api-contract.md#33-post-apiv1orders--simpan-pesanan-lengkap)).
- `GET /orders/:orderId`: wajib kepemilikan; order yang tidak ada atau milik user lain sama-sama menjawab `404 ORDER_NOT_FOUND`.

Query `GET /orders`:

| Param | Aturan |
|---|---|
| `q` | Cari di `event_label`, alamat, dan nama menu (1-100 karakter). |
| `source_channel` | `whatsapp` \| `tiktok` \| `langsung` \| `lainnya`. |
| `date_from`, `date_to` | `YYYY-MM-DD`, berdasarkan tanggal jadwal makan. `date_from` tidak boleh setelah `date_to`. |
| `page` | >= 1, default 1. |
| `limit` | 1-100, default 20. |

Urutan: `created_at` menurun, lalu `id` menurun. Setiap item memuat header order beserta `services` (lengkap dengan `menu_items`):

```json
{
  "id": "12",
  "user_id": "3",
  "event_label": "Pernikahan",
  "source_channel": "whatsapp",
  "delivery_address": "Jl. Contoh No. 1",
  "total_amount": "1750000",
  "notes": null,
  "created_at": "2026-11-20T03:00:00.000Z",
  "updated_at": "2026-11-20T03:00:00.000Z",
  "services": []
}
```

> Status saat ini: `GET /orders`, `POST /orders`, dan `GET /orders/:orderId` sudah terpasang. Route `PATCH /orders/:orderId`, `DELETE /orders/:orderId`, `GET /orders/recap`, dan `POST /orders/parse-chat` belum dipasang (kontrak dan skema Zod tersedia di [`docs/api-contract.md`](./docs/api-contract.md)).

### Order Services (jadwal makan)

Semua endpoint di bawah butuh sesi valid dan order harus milik user.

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
| `package_name` | Opsional/nullable. String 1-120 karakter. |
| `unit_price`, `service_amount` | Opsional/nullable. Bilangan bulat rupiah `>= 0` di request; dikembalikan sebagai string digit. |
| `notes` | Opsional/nullable. String maksimal 2000 karakter. |
| `menu_items[].item_name` | Wajib. 1-180 karakter setelah trim. |
| `menu_items[].quantity` | Opsional/nullable. `0.01` sampai `99999999.99`, maksimal 2 angka desimal. |
| `menu_items[].quantity_unit` | Opsional/nullable. String 1-24 karakter. |
| `menu_items[].sort_order` | Opsional. Integer `1` sampai `32767`; default mengikuti urutan array. |
| `menu_items[].notes` | Opsional/nullable. String maksimal 2000 karakter. |

**Semantik PATCH**

- Hanya field yang dikirim yang diubah; field lain dipertahankan.
- `null` eksplisit mengosongkan field nullable (mis. `{ "ready_time": null }`).
- `menu_items` yang dikirim **mengganti seluruh menu**; `[]` menghapus semua menu.
- Body `{}` ditolak dengan `400 VALIDATION_ERROR`.
- Kepemilikan order dicek lebih dulu; order yang bukan milik user (atau tidak ada) memberi `ORDER_NOT_FOUND` sebelum lookup service.

### Users

Tertutup secara default: semua method di `/users/*` menjawab `403 USERS_API_DISABLED`. Endpoint berikut hanya aktif bila `ENABLE_OPEN_API=true` di luar production (dan otomatis saat `NODE_ENV=test`), tanpa autentikasi:

| Method | Path | Fungsi | Sukses |
|---|---|---|---|
| POST | `/users` | Buat user | 201 |
| GET | `/users` | Daftar user | 200 |
| GET | `/users/:userId` | Detail user | 200 |
| PATCH | `/users/:userId` | Ubah user (minimal satu field) | 200 |
| DELETE | `/users/:userId` | Nonaktifkan user (soft delete) | 200 |

Query `GET /users`: `q` (nama/email, 1-100 karakter), `is_active` (`true` \| `false`), `page` (>= 1), `limit` (1-100, default 20).
Field `PATCH`: `full_name`, `email`, `password`, `is_active`. Body kosong ditolak dengan `400`.

## Testing

### Automated test (Mocha)

```bash
pnpm test               # jalankan semua test
pnpm test:coverage      # dengan coverage (c8)
pnpm test:report        # laporan HTML (mochawesome) di reports/mocha/index.html
```

Test berjalan dengan `NODE_ENV=test` dan membaca `.env.test`. Gunakan database khusus test, jangan database development atau production.

- `tests/units/`: test tanpa database. Mencakup HTTP (supertest) untuk auth, order, kepemilikan order, dan users; service; skema Zod; rate limit; konfigurasi env; password; cek domain email.
- `tests/integrations/`: test dengan database untuk repository (auth, catering orders, order services, users, **order ownership**) dan skema.
- Rate limit dilewati saat `NODE_ENV=test`, dan Users API terbuka di mode test.

### API test (Postman)

Collection ada di folder [`postman/`](./postman):

- `Asah Capstone.postman_collection.json`: collection (folder `Express` berisi Health, HealthDB, Auth, Orders, Users, Session Teardown; folder `FastAPI` masih kosong).
- `README-POSTMAN-EXPRESS.md`: penjelasan teknik test (EP, BVA, decision table), mekanisme autentikasi, dan rate limit.

Langkah singkat:

1. Pastikan server aktif (`pnpm dev`) dan `CORS_ORIGINS` memuat `http://localhost:5173`.
2. Jalankan folder `Express` sekali supaya akun `postman.owner@example.com` terbentuk, lalu buat seed milik akun itu: `pnpm tsx scripts/seed-postman.ts --owner postman.owner@example.com`.
3. Import collection ke Postman (v11+) dan cek collection variable: `ExpressBaseURL`, `ExpressOrigin`, `authPassword`, `ownerEmail`, `usersApiOpen`.
4. Jalankan folder `Express` lewat Collection Runner **secara berurutan**. `Setup - Owner Sign In` membuat sesi, `Order List` mengisi `orderId`, dan request lain bergantung padanya. `Session Teardown` harus terakhir.

> Catatan: request POST, PATCH, dan DELETE benar-benar mengubah data. Jangan jalankan collection ke database production. Sign up dibatasi 5/jam per IP; restart server untuk mereset counter saat development.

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

Di production wajib diisi: `NODE_ENV=production`, kredensial Neon (`USER_NEON`, `PASS_NEON`, `POLLER_NEON`, `DB_NEON`), `AUTH_JWT_SECRET` (>= 32 karakter), `COOKIE_SESSION_KEYS` (tiap key >= 32 karakter), dan `CORS_ORIGINS` (harus memuat origin frontend produksi di GitHub Pages, tanpa path). `ENABLE_OPEN_API=true` ditolak di production. Cookie sesi memakai `Secure` + `SameSite=None`, jadi frontend dan API harus diakses lewat HTTPS. Jalankan `pnpm db:migrate` sebelum start jika ada migrasi baru. Seed Postman sengaja tidak bisa dijalankan di production.