# Asah Capstone — Express Postman Test Documentation

Dokumentasi ini menjelaskan **folder `Express` saja** dari Postman collection `Asah Capstone`. Folder `FastAPI` masih kosong dan tidak dibahas.

Collection ini sinkron dengan backend Express setelah PR #39 (auth hardening) dan PR #40 (autentikasi + kepemilikan order):

- `GET /orders` dan `/orders/:orderId/services/*` **wajib login**, dan order harus **milik user yang login**.
- Order milik user lain dan order yang tidak ada sama-sama menjawab `404 ORDER_NOT_FOUND`.
- Users API **tertutup** (`403 USERS_API_DISABLED`) kecuali server dijalankan dengan `ENABLE_OPEN_API=true` di luar production.
- Auth punya endpoint `GET /auth/me`, rate limit, dan pengecekan domain email disposable.

Collection memakai Postman Collection v2.1.

## 1. Cakupan Collection

```text
Express
├── Health                         GET    /api/v1/health
├── HealthDB                       GET    /api/v1/health/db
├── Auth
│   ├── Sign Up                    POST   /api/v1/auth/signup
│   ├── Sign Up - Duplicate Email
│   ├── Sign Up - Invalid Body
│   ├── Sign Up - Disposable Email
│   ├── Sign In                    POST   /api/v1/auth/signin
│   ├── Login (alias of Sign In)   POST   /api/v1/auth/login
│   ├── Sign In - Wrong Password
│   ├── Sign In - Unknown Email
│   ├── Sign In - Invalid Body
│   └── Me                         GET    /api/v1/auth/me
├── Orders                         (butuh sesi login pemilik order)
│   ├── Setup - Owner Sign Up (one-time)
│   ├── Setup - Owner Sign In
│   ├── Order List                 GET    /api/v1/orders
│   ├── Order List - Filter Source Channel
│   ├── Order List - Invalid Date Range
│   ├── Order List - Invalid Limit
│   ├── Order List - Invalid Source Channel
│   ├── Service List               GET    /api/v1/orders/:orderId/services
│   ├── Service Create             POST   /api/v1/orders/:orderId/services
│   ├── Service Create - Malformed JSON
│   ├── Service Get By ID          GET    /api/v1/orders/:orderId/services/:serviceId
│   ├── Service Get By ID - Not Found
│   ├── Service Get By ID - Invalid ID
│   ├── Service Update             PATCH  /api/v1/orders/:orderId/services/:serviceId
│   └── Service Delete             DELETE /api/v1/orders/:orderId/services/:serviceId
├── Users                          (hanya jalan bila usersApiOpen=true)
│   ├── Users API - Disabled by Default   (jalan bila usersApiOpen=false)
│   └── User Create / Duplicate / Invalid Body / List / Get / Not Found /
│       Invalid ID / Update / Empty Body / Deactivate
└── Session Teardown
    ├── Logout - Untrusted Origin
    ├── Logout
    ├── Logout - Without Session
    ├── Me - After Logout
    ├── Order List - Unauthenticated
    └── Service List - Unauthenticated
```

Request order service diganti namanya dari `Order Get By ID / Add Order / Update Order / Delete Order` menjadi `Service List / Create / Get By ID / Update / Delete` karena endpoint-nya memang CRUD `order_services` (jadwal makan), bukan CRUD order. Collection ini saat ini hanya mencakup `GET /orders` dan CRUD `order_services` (endpoint `POST /orders` dan `GET /orders/:orderId` sudah tersedia di backend, namun belum ditambahkan ke collection).

## 2. Prasyarat

1. **Postman 11 atau lebih baru.** Collection memakai `pm.execution.skipRequest()` untuk melewati request yang prasyaratnya belum terpenuhi.
2. Server Express aktif (`pnpm dev`) dengan database **development/testing**, bukan production. Request POST/PATCH/DELETE benar-benar mengubah data.
3. `CORS_ORIGINS` di `.env` server harus memuat nilai variable `ExpressOrigin` (default `http://localhost:5173`). Request ber-cookie yang bukan GET ditolak `403 UNTRUSTED_ORIGIN` tanpa header `Origin` yang terdaftar. Pre-request level collection menambahkan header itu otomatis.
4. **User pemilik order harus punya minimal satu order.** Karena collection ini belum menyertakan request `POST /orders`, order parent disiapkan lewat seed script dengan `--owner` (satu kali).

### Menyiapkan order untuk akun Postman

```bash
# 1. Jalankan folder Express di Runner sekali. 'Setup - Owner Sign Up' membuat akun
#    postman.owner@example.com. 'Order List' akan gagal karena akun belum punya order,
#    dan request yang bergantung padanya otomatis di-skip.

# 2. Buat order seed milik akun itu (idempotent)
pnpm tsx scripts/seed-postman.ts --owner postman.owner@example.com
```

Lalu jalankan ulang folder `Express`. Nilai `--owner` harus sama dengan variable `ownerEmail`. Jika seed sudah pernah dibuat tanpa pemilik, perintah yang sama meng-claim-nya. Order dengan `user_id IS NULL` tidak bisa diakses lewat API sama sekali, jadi tanpa `--owner` `Order List` selalu kosong.

Alternatif lewat SQL (tanpa mengubah script):

```sql
UPDATE catering_orders
SET user_id = (SELECT id FROM users WHERE email = 'postman.owner@example.com')
WHERE event_label = 'Postman seed' AND user_id IS NULL;
```

## 3. Collection Variables

| Variable | Nilai awal | Keterangan |
|---|---|---|
| `ExpressBaseURL` | `http://localhost:4000` | Base URL server Express. |
| `ExpressOrigin` | `http://localhost:5173` | Origin yang dikirim di setiap request. Harus ada di `CORS_ORIGINS`. |
| `authPassword` | `PasswordKuat-123456` | Password akun test (12–128 karakter). |
| `authEmailDomain` | `example.com` | Domain untuk email `Sign Up` acak. Server mengecek domain bukan disposable dan punya MX/A record; ganti bila DNS kamu menolaknya. |
| `ownerEmail` | `postman.owner@example.com` | Akun tetap pemilik order Postman. Harus sama dengan email di SQL claim. |
| `usersApiOpen` | `false` | Ubah ke `true` hanya bila server memakai `ENABLE_OPEN_API=true`. |
| `authEmail`, `userEmail` | runtime | Email acak per run (`qa.auth.<timestamp>`, `qa.user.<timestamp>`). |
| `ownerReady` | runtime | `true` setelah akun owner ada; `Setup - Owner Sign Up` di-skip setelahnya. |
| `ownerUserId` | runtime | ID user owner dari `Setup - Owner Sign In`; dipakai untuk mengecek `user_id` tiap order. |
| `orderId` | runtime | Diisi `Order List` dari item pertama (order terbaru milik owner). |
| `serviceId`, `createdServiceSnapshot` | runtime | Diisi `Service List` / `Service Create`, dibersihkan `Service Delete`. |
| `userId` | runtime | Diisi `User Create`. |

`ExpressBaseURL`, `ExpressOrigin`, `authPassword`, `authEmailDomain`, `ownerEmail` dan `usersApiOpen` adalah satu-satunya variable yang perlu kamu sesuaikan manual.

## 4. Cara Menjalankan

1. Import `Asah Capstone.postman_collection.json` ke Postman.
2. Pastikan variable di atas benar dan order sudah di-claim (bagian 2).
3. Buka **Runner**, pilih folder `Express`, jalankan **berurutan** dengan satu iteration.
4. Cek tab **Test Results** dan **Console** untuk kegagalan.

Urutan folder penting: `Health → Auth → Orders → Users → Session Teardown`. `Session Teardown` mencabut sesi dan harus terakhir, karena request Orders memakai cookie sesi owner dari cookie jar Postman.

## 5. Mekanisme Autentikasi di Collection

- Sign up/sign in mengembalikan sesi lewat cookie `kartika_session` (signed, HttpOnly). JWT **tidak** ada di body response, jadi collection tidak memakai header `Authorization: Bearer`.
- Cookie disimpan cookie jar Postman dan otomatis terkirim di request berikutnya. Untuk probe via `pm.sendRequest`, script juga menambahkan header `Cookie` (`kartika_session` + `kartika_session.sig`) secara eksplisit.
- Pre-request level collection menambahkan header `Origin: {{ExpressOrigin}}` bila belum ada. Ini mencegah `403 UNTRUSTED_ORIGIN` pada POST/PATCH/DELETE ber-cookie. `Logout - Untrusted Origin` memakai Origin sendiri dan tidak ditimpa.
- Test level collection mendeteksi `429` dan memberi pesan akar masalah yang jelas (lihat bagian 8).

## 6. Ringkasan Test per Folder

### 6.1 Health

`Health` (`data.status = "ok"`) dan `HealthDB` (`data.database = "ok"`). Keduanya tanpa autentikasi dan dikecualikan dari rate limit global.

### 6.2 Auth

| Request | Expected |
|---|---|
| Sign Up | `201`, body hanya `user`, `token_type`, `session_type=cookie`, `expires_at`; tidak ada `access_token`; cookie `kartika_session` terpasang. |
| Sign Up - Duplicate Email | `409 USER_EMAIL_EXISTS`. |
| Sign Up - Invalid Body | `400 VALIDATION_ERROR`, `details` memuat `full_name`, `email`, `password`. |
| Sign Up - Disposable Email | `400 VALIDATION_ERROR` pada field `email` (domain `mailinator.com`). |
| Sign In / Login | `200`, hasil sesi cookie yang sama dengan sign up. |
| Sign In - Wrong Password / Unknown Email | `401 INVALID_CREDENTIALS` (pesan sama untuk keduanya). |
| Sign In - Invalid Body | `400 VALIDATION_ERROR`. |
| Me | `200`, `user` sesuai akun yang login, `session_type=cookie`. |

### 6.3 Orders — setup dan Order List

`Setup - Owner Sign Up (one-time)` menerima `201` atau `409`, lalu menandai `ownerReady`. `Setup - Owner Sign In` menyimpan `ownerUserId`.

`Order List` memeriksa:

- `200`, envelope sukses, `items` + `pagination` (`total_pages = ceil(total / limit)`).
- Setiap order punya field `id`, `user_id`, `event_label`, `source_channel`, `delivery_address`, `total_amount`, `notes`, `created_at`, `updated_at`, `services`.
- **`user_id` setiap order sama dengan `ownerUserId`** (scoping per user).
- `source_channel` ∈ `whatsapp | tiktok | langsung | lainnya` atau `null`; `total_amount` string digit atau `null`.
- Setiap `services[].order_id` sama dengan `id` order induknya.
- Urutan `created_at` menurun.
- Owner punya minimal satu order. Jika tidak, test ini gagal dan request yang bergantung pada `orderId` di-skip.

Request validasi query dipisah satu pelanggaran per request supaya `details` pasti memuat field yang dituju:

| Request | Query | Expected |
|---|---|---|
| Filter Source Channel | `source_channel=langsung&page=1&limit=5` | `200`, semua item `langsung`, `limit=5`. |
| Invalid Date Range | `date_from=2026-12-31&date_to=2026-12-01` | `400`, `details` memuat `date_from`. |
| Invalid Limit | `limit=500` | `400`, `details` memuat `limit`. |
| Invalid Source Channel | `source_channel=email` | `400`, `details` memuat `source_channel`. |

### 6.4 Orders — Order Services

Guard berjalan berurutan: `requireAuth` → `requireOrderOwner` → controller. Efeknya pada probe:

| Teknik | Input | Expected |
|---|---|---|
| EP | `orderId = 0` atau `abc` | `400 VALIDATION_ERROR` (divalidasi guard ownership). |
| BVA | `orderId = 9223372036854775808` | `400 VALIDATION_ERROR`. |
| Ownership | `orderId = 9223372036854775807` (tidak ada / milik user lain) | `404 ORDER_NOT_FOUND`, sama persis untuk keduanya. |
| Decision table | Parent milik user, child tidak ada | `404 ORDER_SERVICE_NOT_FOUND`. |

**Service List** — kontrak lengkap setiap service (ID BIGINT string, `service_date` valid, enum, `ready_time`, `portion_count` 1–2147483647, harga string digit, menu item `quantity` NUMERIC(10,2), `sort_order` 1–32767), `order_id` sama dengan URL, urutan tanggal → `pagi < siang < malam` → ID. Menyimpan `serviceId` pertama.

**Service Create** — `201`, nilai tersimpan sama dengan payload, menu item urut sesuai request dengan `sort_order` default `index + 1`. Probe EP/BVA:

| Skenario | Expected |
|---|---|
| `service_date` hilang / `2026-02-31` | `400 VALIDATION_ERROR` |
| `meal_period = brunch`, `serving_style = buffet` | `400` |
| `portion_count` `0` / `2147483648` | `400` |
| `unit_price = -1` | `400` |
| `notes` 2001 karakter | `400` |
| `quantity` `0` / `100000000` / `1.001` | `400` |
| `item_name` 181 karakter | `400` |
| `ready_time = 24:00` | `400` |
| Order tidak ada / milik user lain | `404 ORDER_NOT_FOUND` |
| Boundary diterima: `portion_count=1`/`quantity=0.01` dan `portion_count=2147483647`/`quantity=99999999.99` | `201`, lalu langsung dihapus |

`Service Create - Malformed JSON` mengirim body JSON rusak dan mengharapkan `400 INVALID_JSON`.

**Service Update** — hanya field yang dikirim berubah; field lain sama dengan snapshot hasil POST. Probe: body `{}`, `portion_count` `0` / `2147483648`, `serviceId = 0`, child tidak ada (`ORDER_SERVICE_NOT_FOUND`), parent tidak ada (`ORDER_NOT_FOUND`). Tahap stateful (hanya untuk service hasil POST): `portion_count=1`, `portion_count=2147483647`, `menu_items=[]` (mengosongkan menu), `ready_time=null`.

**Service Delete** — `200` dengan `{ id, deleted: true }`, hapus kedua kali `404 ORDER_SERVICE_NOT_FOUND`, parent tidak ada `404 ORDER_NOT_FOUND`, `orderId`/`serviceId` `0` → `400`, dan service tidak muncul lagi di list.

### 6.5 Users

Users API tertutup. Folder ini punya dua mode, ditentukan variable `usersApiOpen`:

| `usersApiOpen` | Server | Yang berjalan |
|---|---|---|
| `false` (default) | normal / production | Hanya `Users API - Disabled by Default` → `403 USERS_API_DISABLED`. |
| `true` | `ENABLE_OPEN_API=true`, bukan production | CRUD Users lengkap (tanpa autentikasi). Request probe 403 di-skip. |

### 6.6 Session Teardown

| Request | Expected |
|---|---|
| Logout - Untrusted Origin | `403 UNTRUSTED_ORIGIN` (Origin `https://evil.example.com`), sesi tidak dicabut. |
| Logout | `200`, `logged_out = true`. |
| Logout - Without Session | `401 AUTHENTICATION_REQUIRED` atau `INVALID_SESSION`. |
| Me - After Logout | `401 AUTHENTICATION_REQUIRED`. |
| Order List - Unauthenticated | `401 AUTHENTICATION_REQUIRED`. |
| Service List - Unauthenticated | `401 AUTHENTICATION_REQUIRED` (auth dicek sebelum ownership). |

## 7. Response Error yang Diharapkan

| HTTP | Error code | Kondisi |
|---:|---|---|
| 400 | `VALIDATION_ERROR` | ID, body, atau query tidak valid. `details` berisi `field` dan `message`. |
| 400 | `INVALID_JSON` | Body bukan JSON valid. |
| 401 | `INVALID_CREDENTIALS` | Email tidak terdaftar atau password salah. |
| 401 | `AUTHENTICATION_REQUIRED` / `INVALID_SESSION` | Tidak ada sesi valid. |
| 403 | `UNTRUSTED_ORIGIN` | Origin tidak ada di `CORS_ORIGINS`. |
| 403 | `USERS_API_DISABLED` | Users API ditutup (default). |
| 404 | `ORDER_NOT_FOUND` | Order tidak ada **atau** milik user lain. |
| 404 | `ORDER_SERVICE_NOT_FOUND` | Service tidak ada pada order tersebut. |
| 404 | `USER_NOT_FOUND` | User tidak ada (Users API terbuka). |
| 409 | `USER_EMAIL_EXISTS` | Email sudah terdaftar. |
| 429 | `RATE_LIMITED` | Melebihi rate limit. |

Untuk response error, script memastikan `success = false`, `error.code` sesuai, `error.message` string tidak kosong, dan `error.details` berupa array.

## 8. Rate Limit

Limiter memakai memory store per IP, jadi counter **reset saat server di-restart**. Limiter dilewati saat `NODE_ENV=test`.

| Scope | Batas | Dampak ke collection |
|---|---|---|
| `POST /auth/signup` | 5 / jam | Satu run penuh memakai 4 signup (Sign Up, Duplicate, Invalid Body, Disposable) + 1 sekali untuk owner. Run kedua dalam satu jam akan kena `429`; restart `pnpm dev` untuk reset. |
| `POST /auth/signin` dan `/auth/login` | 10 gagal / 15 menit (login sukses tidak dihitung) | Run memakai 3 kegagalan. |
| Seluruh `/api/v1` (kecuali `/health*`) | 300 / 15 menit | Probe `pm.sendRequest` ikut dihitung; satu run Orders memakai puluhan request. |

Request yang kena `429` ditandai test khusus di level collection supaya tidak tertukar dengan bug fungsional.

## 9. Alur Data dan Cleanup

```text
Auth
  Sign Up (akun acak) → Sign In → Me
Orders
  Setup - Owner Sign Up (sekali) → Setup - Owner Sign In (set ownerUserId, cookie owner)
  Order List → set orderId
  Service List → set serviceId (service lama, hanya untuk dibaca)
  Service Create → set serviceId baru + snapshot
        ├── POST boundary minimum → DELETE sementara
        └── POST boundary maksimum → DELETE sementara
  Service Get By ID → Service Update (partial + stateful) → Service Delete
Users
  (sesuai usersApiOpen)
Session Teardown
  Logout → cek endpoint terlindungi menolak tanpa sesi
```

- Service utama dibuat `Service Create` dan dihapus `Service Delete`. Jika `Service Create` gagal, `serviceId` di-unset supaya Update/Delete tidak menyentuh service lama.
- Dua record boundary dihapus otomatis. Jika Runner berhenti di tengah, cari record dengan notes `__postman_bva_temporary__` dan hapus manual.
- Akun `postman.owner@example.com` dan akun `qa.auth.*` tetap ada di database test (tidak ada endpoint hapus akun). Bersihkan lewat SQL bila perlu.

## 10. Batasan Cakupan

- Hanya folder `Express`. `FastAPI` kosong.
- Hanya satu akun yang punya order, jadi skenario "order milik user lain" dibuktikan lewat ID yang tidak ada (respons identik `404 ORDER_NOT_FOUND`). Test dua-akun menunggu endpoint pembuatan order.
- Belum ada request di collection untuk `POST /orders` dan `GET /orders/:orderId` (sudah terpasang di backend), maupun untuk `PATCH /orders/:orderId`, `DELETE /orders/:orderId`, `GET /orders/recap`, dan `POST /orders/parse-chat` (route belum dipasang di backend).
- Bearer token tidak diuji karena JWT tidak pernah dikembalikan di body; sesi hanya didapat lewat cookie.
- Ambang response time adalah batas assertion collection, bukan SLA.
- Hasil test hanya membuktikan perilaku pada environment dan data saat Runner dijalankan.

---

**Collection source:** `Asah Capstone.postman_collection.json` — Postman Collection v2.1, folder `Express`.