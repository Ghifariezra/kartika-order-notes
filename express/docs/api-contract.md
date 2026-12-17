# Skema Data Pesanan & Kontrak API — Kartika Order Notes

Kontrak bersama Frontend (`vite/`), Backend (`express/`), dan Layanan AI (`fastapi/`). Issue #1, Tim Polaris A26-CS163.
Sumber kebenaran kode: skema Zod di `express/src/schemas/` dan migrasi `express/db/migrations/create/004–006`. Dokumen ini wajib sama dengan kode; jika berbeda, kode yang dikoreksi atau dokumen ini yang direvisi lewat PR.

Penanda: **[EXISTING]** sudah berjalan · **[SCHEMA ONLY]** skema Zod/fixture ada, route/service/repository belum · **[PROPOSED]** disepakati di dokumen ini, belum diimplementasi.

---

## 1. Konvensi Global

1. Base path: `/api/v1` **[EXISTING]**
2. Envelope **[EXISTING]**
   - Sukses: `{ "success": true, "data": ... }`
   - Paginasi: `data: { "items": [...], "pagination": { "page", "limit", "total", "total_pages" } }`
   - Error: `{ "success": false, "error": { "code", "message", "details": [{ "field", "message" }] } }`
3. Tipe & serialisasi **[EXISTING]**
   - Semua ID dan semua kolom `BIGINT` (nominal rupiah) dikembalikan sebagai **string** (`"1750000"`).
   - Request body: nominal dikirim sebagai **integer >= 0** atau `null`. `quantity` menu boleh desimal (0.01 – 99999999.99).
   - `service_date`: `YYYY-MM-DD` valid. `ready_time`: `HH:MM` (00:00–23:59) atau `null`.
   - `NUMERIC` (`quantity` menu) dikembalikan sebagai string oleh driver pg; frontend wajib `Number()` sebelum menghitung.
4. Privasi
   - Teks chat asli TIDAK disimpan ke database.
   - `event_label` dan `delivery_address` pada data demo/uji tidak memuat nama pribadi atau nomor telepon asli.
   - FastAPI wajib menyamarkan nama dan nomor telepon sebelum teks dikirim ke LLM eksternal.
5. Autentikasi & kepemilikan **[EXISTING]**
   - Cookie `HttpOnly` bertanda tangan `kartika_session` (JWT HS256, 7 hari) + cek header `Origin` untuk `POST/PATCH/DELETE`.
   - `/orders*` wajib `requireAuth`. `/orders/:orderId*` wajib juga `requireOrderOwner`.
   - Order tidak ada, milik user lain, atau legacy (`user_id IS NULL`) → sama-sama `404 ORDER_NOT_FOUND`.

---

## 2. Skema Database

Tidak ada migrasi baru untuk MVP. Seluruh fitur (tempel chat → koreksi → simpan → daftar → rekap) didukung `004`–`006`.

### `catering_orders` **[EXISTING]** (004 + 005)
| Kolom | Tipe | Constraint |
|---|---|---|
| id | BIGINT identity PK | — |
| user_id | BIGINT NULL FK users(id) ON DELETE RESTRICT | wajib diisi pada semua write terautentikasi |
| event_label | VARCHAR(160) NULL | tanpa PII |
| source_channel | VARCHAR(20) NULL | `whatsapp` \| `tiktok` \| `langsung` \| `lainnya` |
| delivery_address | TEXT NOT NULL | `length(btrim) > 0` |
| total_amount | BIGINT NULL | `>= 0` |
| notes | TEXT NULL | — |
| created_at / updated_at | TIMESTAMPTZ NOT NULL | default `CURRENT_TIMESTAMP` |

### `order_services` **[EXISTING]** (004) — satu baris per tanggal + jadwal makan
| Kolom | Tipe | Constraint |
|---|---|---|
| id | BIGINT identity PK | — |
| order_id | BIGINT NOT NULL FK ON DELETE CASCADE | — |
| service_date | DATE NOT NULL | — |
| meal_period | VARCHAR(10) NOT NULL | `pagi` \| `siang` \| `malam` |
| ready_time | TIME NULL | — |
| portion_count | INTEGER NOT NULL | `> 0` |
| serving_style | VARCHAR(20) NULL | `prasmanan` \| `nasi_kotak` \| `lainnya` |
| package_name | VARCHAR(120) NULL | — |
| unit_price, service_amount | BIGINT NULL | `>= 0`, hanya jika tertulis eksplisit |
| notes | TEXT NULL | — |
| created_at / updated_at | TIMESTAMPTZ NOT NULL | — |

### `order_menu_items` **[EXISTING]** (004)
| Kolom | Tipe | Constraint |
|---|---|---|
| id | BIGINT identity PK | — |
| service_id | BIGINT NOT NULL FK ON DELETE CASCADE | — |
| item_name | VARCHAR(180) NOT NULL | `length(btrim) > 0` |
| quantity | NUMERIC(10,2) NULL | `> 0`, hanya jika jumlah item disebut tersendiri |
| quantity_unit | VARCHAR(24) NULL | — |
| sort_order | SMALLINT NOT NULL | `> 0`, default 1 |
| notes | TEXT NULL | — |
| created_at | TIMESTAMPTZ NOT NULL | — |

`users` dan `auth_sessions`: lihat migrasi 005 dan 006.

Aturan implementasi **[PROPOSED]**: setiap `UPDATE catering_orders` wajib menyertakan `updated_at = CURRENT_TIMESTAMP`.

---

## 3. Endpoint Backend Express

### 3.1 Ringkasan
| Method & Path | Status | Guard |
|---|---|---|
| `GET /health`, `GET /health/db` | [EXISTING] | publik |
| `POST /auth/signup`, `/auth/signin`, `/auth/login` | [EXISTING] | publik + rate limit |
| `GET /auth/me`, `POST /auth/logout` | [EXISTING] | `requireAuth` |
| `GET /orders` | [EXISTING] | `requireAuth` |
| `POST /orders` | [EXISTING] | `requireAuth` |
| `GET /orders/:orderId` | [EXISTING] | `requireAuth` + `requireOrderOwner` |
| `GET/POST /orders/:orderId/services` | [EXISTING] | `requireAuth` + `requireOrderOwner` |
| `GET/PATCH/DELETE /orders/:orderId/services/:serviceId` | [EXISTING] | `requireAuth` + `requireOrderOwner` |
| `GET /orders/recap` | [SCHEMA ONLY] `recapQuerySchema` | `requireAuth` |
| `POST /orders/parse-chat` | [SCHEMA ONLY] `parseChatRequestSchema` | `requireAuth` + rate limit |
| `PATCH /orders/:orderId` | [SCHEMA ONLY] `updateCateringOrderSchema` | `requireAuth` + `requireOrderOwner` |
| `DELETE /orders/:orderId` | [PROPOSED] | `requireAuth` + `requireOrderOwner` |

### 3.2 Aturan routing (wajib)
- Di `catering-orders.route.ts`, urutan route: `GET /recap` dan `POST /parse-chat` **sebelum** `/:orderId`. Jika terbalik, `"recap"` terbaca sebagai `orderId` dan gagal `VALIDATION_ERROR`.
- Pada `app.factory.ts`, `/api/v1/orders` hanya melewati `requireAuth`; `requireOrderOwner` dipasang di level app untuk `/orders/:orderId/services` dan langsung di `catering-orders.route.ts` untuk `GET /:orderId` (via `createCateringOrdersRouter(controller, requireOrderOwner)`). Maka `PATCH/DELETE /:orderId` (saat ditambahkan nanti) wajib memasang `requireOrderOwner` langsung di `catering-orders.route.ts`.
- Semua query data milik user wajib di-scope `user_id = response.locals.auth.user.id`.

### 3.3 `POST /api/v1/orders` **[EXISTING]** — simpan pesanan lengkap
Body = `createCateringOrderSchema`. `user_id` TIDAK dikirim client; controller mengisinya dari sesi. Header + semua `services` + semua `menu_items` disimpan dalam **satu transaksi** (gagal sebagian = rollback seluruhnya). `sort_order` kosong diisi urutan array (index + 1).

Request:
```json
{
  "event_label": "Seminar Sehari",
  "source_channel": "tiktok",
  "delivery_address": "Gedung Serbaguna Contoh, Jl. Seminar No. 3, Jakarta Pusat",
  "total_amount": 1500000,
  "notes": null,
  "services": [
    {
      "service_date": "2026-12-15",
      "meal_period": "pagi",
      "ready_time": "07:00",
      "portion_count": 30,
      "serving_style": "nasi_kotak",
      "package_name": "Paket Sarapan",
      "unit_price": 15000,
      "service_amount": 450000,
      "notes": null,
      "menu_items": [
        { "item_name": "Nasi Uduk", "quantity": null, "quantity_unit": null, "sort_order": 1, "notes": null },
        { "item_name": "Telur Balado", "quantity": null, "quantity_unit": null, "sort_order": 2, "notes": null }
      ]
    },
    {
      "service_date": "2026-12-15",
      "meal_period": "siang",
      "ready_time": "12:00",
      "portion_count": 30,
      "serving_style": "prasmanan",
      "package_name": "Paket E",
      "unit_price": 35000,
      "service_amount": 1050000,
      "notes": null,
      "menu_items": [
        { "item_name": "Nasi Putih", "quantity": null, "quantity_unit": null, "sort_order": 1, "notes": null },
        { "item_name": "Gurame Goreng", "quantity": 5, "quantity_unit": "ekor", "sort_order": 2, "notes": null }
      ]
    }
  ]
}
```

Response `201`: objek `CateringOrderRecord` (sama dengan satu item `GET /orders`): kolom `catering_orders` + `services[]` (masing-masing dengan `menu_items[]`). ID dan nominal sebagai string, `service_date` `YYYY-MM-DD`, `ready_time` `HH:MM`. Urutan `services[]`: `service_date ASC`, `pagi < siang < malam`, `id ASC`; urutan `menu_items[]`: `sort_order ASC`, `id ASC`.

Backend TIDAK memvalidasi `total_amount` terhadap jumlah `service_amount` (lihat keputusan 4).

### 3.4 `GET / PATCH / DELETE /api/v1/orders/:orderId`
- `GET` **[EXISTING]**: satu `CateringOrderRecord` lengkap dengan `services[]` dan `menu_items[]`.
- `PATCH` **[SCHEMA ONLY]**: `updateCateringOrderSchema` (`event_label`, `source_channel`, `delivery_address`, `total_amount`, `notes`; minimal satu field, `{}` → `400 VALIDATION_ERROR`). Hanya header; jadwal dan menu diubah lewat endpoint `/services`. Response `200` = `CateringOrderRecord` terbaru.
- `DELETE` **[PROPOSED]**: `200 { "success": true, "data": { "id": "101", "deleted": true } }`. Cascade ke `order_services` dan `order_menu_items`.

### 3.5 `GET /api/v1/orders/recap`
Query: `?from=2026-10&to=2026-12`, keduanya wajib `YYYY-MM`, `from <= to` (`recapQuerySchema`).

Aturan hitung (deterministik dari PostgreSQL, bukan AI):
1. Hanya pesanan milik user yang login.
2. Satu pesanan dihitung di **satu bulan saja**: bulan dari `MIN(service_date)` miliknya. Pesanan multi-hari tidak terhitung ganda.
3. `orders` = jumlah pesanan di bulan itu. `portions` = jumlah `portion_count` **seluruh** `order_services` milik pesanan-pesanan tersebut (termasuk jadwal yang jatuh di bulan berikutnya).
4. `nominal` = `COALESCE(SUM(catering_orders.total_amount), 0)`; `total_amount IS NULL` dihitung 0. Sumber nominal selalu `total_amount`, bukan jumlah `service_amount`.
5. Setiap bulan pada rentang `[from..to]` selalu ada di `items`; bulan kosong bernilai 0.
6. `by_meal_period` dan `by_serving_style` menjumlahkan **porsi** (bukan jumlah jadwal). `serving_style IS NULL` masuk `tidak_disebutkan`, sehingga jumlah `by_serving_style` selalu = `portions`, begitu juga `by_meal_period`.
7. `summary` = jumlah seluruh `items`. `nominal` dikembalikan sebagai string.

Response `200` (dihitung dari `tests/fixtures/orders/recap.json`):
```json
{
  "success": true,
  "data": {
    "from": "2026-10",
    "to": "2026-12",
    "items": [
      {
        "month": "2026-10", "orders": 2, "portions": 180, "nominal": "5180000",
        "by_meal_period": { "pagi": 40, "siang": 140, "malam": 0 },
        "by_serving_style": { "prasmanan": 0, "nasi_kotak": 0, "lainnya": 0, "tidak_disebutkan": 180 }
      },
      {
        "month": "2026-11", "orders": 2, "portions": 95, "nominal": "2275000",
        "by_meal_period": { "pagi": 0, "siang": 30, "malam": 65 },
        "by_serving_style": { "prasmanan": 0, "nasi_kotak": 0, "lainnya": 0, "tidak_disebutkan": 95 }
      },
      {
        "month": "2026-12", "orders": 0, "portions": 0, "nominal": "0",
        "by_meal_period": { "pagi": 0, "siang": 0, "malam": 0 },
        "by_serving_style": { "prasmanan": 0, "nasi_kotak": 0, "lainnya": 0, "tidak_disebutkan": 0 }
      }
    ],
    "summary": { "orders": 4, "portions": 275, "nominal": "7455000" }
  }
}
```

### 3.6 `POST /api/v1/orders/parse-chat`
Jembatan ke FastAPI. Frontend hanya memanggil endpoint ini, tidak pernah FastAPI langsung. Skema: `express/src/schemas/services/chat/parse-chat.schema.ts`.

Request:
```json
{
  "raw_chat": "Menu Kamis 17 Desember 2026, 90 porsi tiap waktu makan, prasmanan...",
  "reference_date": "2026-12-06",
  "source_channel_hint": "whatsapp"
}
```
- `raw_chat`: wajib, di-trim, 1–8000 karakter. Kosong/spasi → `400 VALIDATION_ERROR` di Express (tidak diteruskan ke FastAPI).
- `reference_date`: opsional `YYYY-MM-DD`; default hari ini zona `Asia/Jakarta`. Express selalu meneruskannya ke FastAPI.
- `source_channel_hint`: opsional, salah satu `SOURCE_CHANNELS`. Dipakai FastAPI sebagai `draft.source_channel` bila chat tidak menyebut kanal.

Response `200` (`data` = `ParseChatResult`):
```json
{
  "success": true,
  "data": {
    "outcome": "parsed",
    "uncertain_fields": ["delivery_address", "services[0].meal_period"],
    "warnings": ["Alamat pengiriman belum disebutkan di chat, mohon isi manual sebelum menyimpan."],
    "draft": {
      "event_label": null,
      "source_channel": "whatsapp",
      "delivery_address": null,
      "total_amount": null,
      "notes": null,
      "services": [
        {
          "service_date": "2026-12-21",
          "meal_period": null,
          "ready_time": "15:00",
          "portion_count": 25,
          "serving_style": "nasi_kotak",
          "package_name": null,
          "unit_price": null,
          "service_amount": null,
          "notes": null,
          "menu_items": [
            { "item_name": "Nasi putih", "quantity": null, "quantity_unit": null, "sort_order": 1, "notes": null },
            { "item_name": "Ayam goreng", "quantity": null, "quantity_unit": null, "sort_order": 2, "notes": null }
          ]
        }
      ]
    }
  }
}
```

`outcome`:
| outcome | HTTP | draft | Perilaku frontend |
|---|---|---|---|
| `parsed` | 200 | objek | Isi form koreksi dari `draft`; tandai field di `uncertain_fields`; tampilkan `warnings` |
| `needs_clarification` | 200 | `null` | Tampilkan `warnings`, minta pemilik melengkapi chat atau isi form manual |
| `empty_input` | tidak muncul di Express | `null` | Hanya dari FastAPI langsung; Express sudah menolak 400 |

Aturan draf:
- Draf = `createCateringOrderSchema` versi longgar: `delivery_address`, `services[].service_date`, `services[].meal_period`, `services[].portion_count` boleh `null` (AI dilarang menebak).
- Draf **siap simpan** jika dan hanya jika lolos `createCateringOrderSchema` (fungsi `isDraftReadyToSave`). Tombol Simpan dinonaktifkan sampai itu terpenuhi; frontend memanggil `POST /orders` dengan body hasil koreksi.
- Format path `uncertain_fields` dikunci (`delivery_address`, `services[0].meal_period`, `services[1].menu_items[2].item_name`) agar frontend memetakan langsung ke input form.
- Field `null` yang tidak ada di `uncertain_fields` berarti memang tidak disebut di chat.

Error `/orders/parse-chat`:
| HTTP | code | Kondisi | Perilaku frontend |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | `raw_chat` kosong / > 8000 / field lain tidak valid | Error di bawah textarea |
| 429 | `RATE_LIMITED` | Lebih dari 10 request per menit per user | Pesan tunggu sebentar |
| 429 | `AI_QUOTA_EXCEEDED` | Kuota API model habis | Pesan jelas + tombol **Isi Formulir Manual** |
| 503 | `AI_SERVICE_UNAVAILABLE` | FastAPI mati / timeout (30 detik) / balasan tidak lolos `parseChatResultSchema` | Pesan jelas + tombol **Isi Formulir Manual** |

Express wajib memvalidasi balasan FastAPI dengan `parseChatResultSchema`; balasan tidak valid diperlakukan sebagai `503 AI_SERVICE_UNAVAILABLE` (jangan pernah meneruskan JSON mentah ke frontend).

---

## 4. Kontrak Internal Express ↔ FastAPI **[PROPOSED]**
- Base URL: `AI_SERVICE_URL` (default `http://localhost:8000`) **[EXISTING di env.schema.ts]**.
- Auth internal: header `X-Internal-Key: <AI_INTERNAL_KEY>` (harus sama dengan `INTERNAL_KEY` di `fastapi/.env`; tidak cocok → `401/403`). `AI_INTERNAL_KEY` wajib non-kosong di production.
- `GET /health` → `{ "status": "ok" }` **[EXISTING]**
- `POST /api/v1/parse-order-chat`: request `internalParseChatRequestSchema`, response `ParseChatResult` (tanpa envelope `success/data`).
- Pipeline FastAPI:
  1. `raw_chat` kosong/spasi → `outcome: "empty_input"`, `draft: null`.
  2. Preprocessing deterministik sebelum LLM: masking nomor telepon (`08xx`, `+62xx` → `[NOMOR_DISAMARKAN]`), masking nama kontak/pengirim (`Bu ...:`, `Pak ...:`, `a.n. ...` → `[NAMA_DISAMARKAN]`), normalisasi tanggal (`5 Des`, `14/12`, `besok` terhadap `reference_date`) dan jam (`jam 11an`, `18.30`, `jam 7 pagi`). Kasus uji: `tests/fixtures/chats/preprocessing.json`.
  3. Parsing menghasilkan `{ outcome, uncertain_fields, warnings, draft }` yang lolos `parseChatResultSchema`.
  4. Dilarang mengarang: field yang tidak ada di chat bernilai `null`, dan field wajib yang tidak jelas (`delivery_address`, `service_date`, `meal_period`, `portion_count`) masuk `uncertain_fields`. Tidak ada pesanan yang bisa dibentuk → `needs_clarification`.
  5. Pesan terbaru menimpa pesan lama (kasus `d08`); tiap menu tetap di jadwal makannya, urutan jadwal mengikuti urutan di chat (kasus `d10`).
- Acuan uji bersama: `tests/fixtures/chats/dummy.json` (13 kasus, `d01`–`d13`), divalidasi otomatis oleh `tests/units/chat/parse-chat.schema.test.ts`.

---

## 5. Batas Validasi Input **[EXISTING]**
| Field | Aturan |
|---|---|
| ID path/FK | string `^[1-9]\d*$`, maks BIGINT (9223372036854775807) |
| `event_label` | 1–160 (trim), nullable |
| `delivery_address` | 1–500 (trim), wajib |
| `total_amount`, `unit_price`, `service_amount` | integer >= 0, nullable |
| `service_date` | tanggal valid (`2026-02-31` ditolak) |
| `meal_period` | `pagi` \| `siang` \| `malam`, wajib |
| `ready_time` | `HH:MM` 00:00–23:59 (`24:00` ditolak), nullable |
| `portion_count` | integer 1–2147483647 |
| `serving_style` | `prasmanan` \| `nasi_kotak` \| `lainnya`, nullable |
| `package_name` | 1–120 (trim), nullable |
| `notes` (order/service/menu) | maks 2000 (trim) |
| `menu_items[].item_name` | 1–180 (trim), wajib |
| `menu_items[].quantity` | 0.01–99999999.99, maks 2 desimal, nullable |
| `menu_items[].quantity_unit` | 1–24 (trim), nullable |
| `menu_items[].sort_order` | integer 1–32767, default urutan array |
| `GET /orders` query | `q` 1–100, `page >= 1`, `limit` 1–100 (default 20), `date_from <= date_to` |
| Body `PATCH` | minimal satu field |
| `raw_chat` (parse-chat) | 1–8000 (trim) |

## 6. Kode Error
| HTTP | code | Status |
|---|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_JSON` | [EXISTING] |
| 400/409 | `DATABASE_CONSTRAINT_ERROR` | [EXISTING] |
| 401 | `INVALID_CREDENTIALS`, `AUTHENTICATION_REQUIRED` | [EXISTING] |
| 403 | `UNTRUSTED_ORIGIN`, `USERS_API_DISABLED` | [EXISTING] |
| 404 | `ORDER_NOT_FOUND`, `ORDER_SERVICE_NOT_FOUND`, `USER_NOT_FOUND` | [EXISTING] |
| 409 | `USER_EMAIL_EXISTS` | [EXISTING] |
| 429 | `RATE_LIMITED` | [EXISTING] |
| 429 | `AI_QUOTA_EXCEEDED` | [PROPOSED] |
| 503 | `AI_SERVICE_UNAVAILABLE` | [PROPOSED] |

---

## 7. Keputusan Tim (menutup checklist Issue #1)
1. **Jam ambigu** (mis. "jam 3 sore" = 15:00): `meal_period = null`, `ready_time` tetap diisi (`"15:00"`), dan `services[n].meal_period` masuk `uncertain_fields`. Pemilik memilih sendiri di form koreksi. Sesuai kasus `d03`.
2. **Hitung otomatis**: AI TIDAK menghitung `service_amount`/`total_amount` yang tidak tertulis eksplisit (kasus `d05`). Form koreksi BOLEH menyediakan tombol opsional "Hitung otomatis (porsi × harga)" yang dihitung di frontend, hanya mengisi field kosong, dan tidak pernah menimpa nilai yang sudah ada.
3. **Sumber nominal rekap**: `catering_orders.total_amount`, `NULL` dihitung 0 (sesuai `recap.json`).
4. **Konsistensi total**: backend tidak menolak `total_amount` yang berbeda dari jumlah `service_amount` (harga custom/diskon sah). Frontend boleh menampilkan peringatan non-blokir.
5. **Teks kosong**: ditolak `400 VALIDATION_ERROR` di Express; `empty_input` hanya ada di kontrak FastAPI.
6. **Rekap `by_serving_style`**: ada kunci `tidak_disebutkan` untuk `serving_style NULL`, agar jumlahnya selalu sama dengan `portions`.
7. **Legacy**: pesanan dengan `user_id IS NULL` tidak dapat diakses lewat API terautentikasi (`404`).