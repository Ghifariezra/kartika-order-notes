# Asah Capstone — Express Postman Test Documentation

Dokumentasi ini menjelaskan **folder `Express` saja** dari Postman collection `Asah Capstone`. Folder `FastAPI` tidak termasuk dalam cakupan dokumen ini.

Collection menggunakan Postman Collection v2.1 dan menguji endpoint Express untuk `order_services` beserta dua health endpoint.

## 1. Cakupan Collection

Struktur request pada folder Express:

```text
Express
├── Orders
│   ├── Order Get By ID     GET    /api/v1/orders/:orderId/services
│   ├── Add Order           POST   /api/v1/orders/:orderId/services
│   ├── Update Order        PATCH  /api/v1/orders/:orderId/services/:serviceId
│   └── Delete Order        DELETE /api/v1/orders/:orderId/services/:serviceId
├── HealthDB                GET    /api/v1/health/db
└── Health                  GET    /api/v1/health
```

> Nama request `Order Get By ID`, `Add Order`, `Update Order`, dan `Delete Order` dipertahankan sesuai collection. Endpoint CRUD yang diuji adalah order service/jadwal makan di dalam sebuah catering order.

## 2. Prasyarat

Sebelum menjalankan Collection Runner:

1. Server Express harus aktif.
2. Database yang digunakan harus merupakan database development/testing, bukan production.
3. `orderId` pada URL default (`1`) harus menunjuk ke baris `catering_orders` yang benar-benar ada.
4. ID sentinel `9223372036854775807` harus tidak digunakan sebagai `catering_orders.id` maupun `order_services.id` pada parent yang diuji. Collection memakai ID tersebut untuk membedakan ID berformat valid tetapi resource tidak ditemukan.
5. Request dijalankan berurutan melalui Collection Runner. Jangan menjalankan PATCH atau DELETE workflow secara terpisah apabila ingin menggunakan service sementara yang dibuat oleh POST.

Untuk menjalankan server pada setup project saat ini:

```bash
pnpm run dev
```

## 3. Collection Variables

| Variable | Nilai / sumber | Keterangan |
|---|---|---|
| `ExpressBaseURL` | `http://localhost:4000` | Base URL seluruh request Express. Didefinisikan sebagai collection variable. |
| `serviceId` | Dibuat saat runtime | Diisi dari hasil GET collection atau ditimpa dengan ID service yang dibuat oleh POST. Digunakan oleh PATCH dan DELETE. |
| `createdServiceSnapshot` | Dibuat saat runtime | Snapshot response POST. Digunakan PATCH untuk memeriksa bahwa field yang tidak dikirim tetap dipertahankan. |

`serviceId` dan `createdServiceSnapshot` dibuat oleh test script; keduanya tidak perlu diisi manual sebelum menjalankan workflow lengkap.

### Mengganti target parent order

Request Orders memakai `orderId` literal `1` pada URL. Jika ID parent di database lu berbeda, ubah angka `1` pada URL ke ID parent testing yang tersedia pada empat request Orders. Jangan mengganti ID sentinel yang dibuat oleh script untuk skenario not-found.

## 4. Cara Menjalankan

1. Import file collection `Asah Capstone` ke Postman.
2. Pastikan collection variable `ExpressBaseURL` mengarah ke server yang sedang aktif.
3. Pastikan parent order pada URL Orders tersedia di database testing.
4. Buka **Runner**, pilih folder `Express` atau jalankan seluruh item di dalam folder tersebut.
5. Gunakan satu iteration terlebih dahulu.
6. Pastikan request berjalan sesuai urutan collection: GET → POST → PATCH → DELETE → HealthDB → Health.
7. Periksa tab **Test Results** dan **Console** bila ada kegagalan.

Collection memanfaatkan `pm.sendRequest()` untuk menjalankan probe tambahan setelah request utama. Karena itu, satu item request dapat menghasilkan beberapa assertion dan request HTTP tambahan.

## 5. Ringkasan Test per Endpoint

### 5.1 GET — Order Get By ID

**Endpoint**

```http
GET {{ExpressBaseURL}}/api/v1/orders/1/services
```

**Tujuan**

Memastikan daftar service milik parent order dapat dibaca, response sesuai kontrak, dan urutan hasil konsisten.

**Assertion request utama**

- HTTP status `200`.
- `success` bernilai `true` dan `data` berupa array.
- `Content-Type` mengandung `application/json`.
- Response time di bawah 5.000 ms.
- Setiap service memenuhi kontrak field dan batas nilai.
- Setiap `service.order_id` sama dengan `orderId` pada URL.
- Service terurut berdasarkan tanggal, meal period (`pagi`, `siang`, `malam`), lalu ID.
- Menu item terhubung ke `service_id` yang benar dan urut berdasarkan `sort_order`.

**Pemeriksaan struktur dan BVA pada response**

| Field | Aturan yang diperiksa |
|---|---|
| `id`, `order_id`, `menu_items[].id` | String BIGINT positif, tanpa leading zero, maksimum `9223372036854775807`. |
| `service_date` | Tanggal kalender valid dengan format `YYYY-MM-DD`. |
| `meal_period` | Salah satu dari `pagi`, `siang`, `malam`. |
| `ready_time` | `null` atau format `HH:MM` pada rentang `00:00–23:59`. |
| `portion_count` | Integer dari `1` sampai `2147483647`. |
| `serving_style` | `null`, `prasmanan`, `nasi_kotak`, atau `lainnya`. |
| `unit_price`, `service_amount` | `null` atau string digit non-negatif. |
| `created_at`, `updated_at` | Timestamp yang dapat diparse. |
| `menu_items[].item_name` | String tidak kosong setelah trim, maksimum 180 karakter. |
| `menu_items[].quantity` | `null` atau string angka positif, maksimal dua angka desimal dan tidak melebihi `99,999,999.99`. |
| `menu_items[].sort_order` | Integer dari `1` sampai `32767`. |

**EP / BVA / Decision Table probes**

| Teknik | Kondisi input | Expected result |
|---|---|---|
| EP | `orderId = 0` | HTTP `400`, `VALIDATION_ERROR`. |
| BVA | `orderId = 9223372036854775808` | HTTP `400`, `VALIDATION_ERROR`. |
| Decision Table | ID parent valid secara format tetapi parent tidak ditemukan | HTTP `404`, `ORDER_NOT_FOUND`. |

Apabila response list berisi data, script menyimpan ID service pertama ke collection variable `serviceId`. Apabila list kosong, variable tersebut dihapus. POST pada workflow berikutnya akan mengisi `serviceId` dengan service baru.

### 5.2 POST — Add Order

**Endpoint**

```http
POST {{ExpressBaseURL}}/api/v1/orders/1/services
Content-Type: application/json
```

**Payload utama pada collection**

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
    {
      "item_name": "Nasi putih",
      "quantity": 50,
      "quantity_unit": "porsi"
    },
    {
      "item_name": "Ayam bakar",
      "quantity": 50,
      "quantity_unit": "potong"
    }
  ]
}
```

**Assertion request utama**

- HTTP status `201`.
- `success = true` dan `data` berupa object.
- ID service valid dan `order_id` sama dengan parent pada URL.
- Enum, timestamp, serta batas `portion_count` sesuai.
- Nilai scalar yang disimpan sama dengan payload yang dikirim.
- Jumlah dan urutan `menu_items` sesuai payload.
- `sort_order` default mengikuti urutan array jika tidak dikirim.
- Quantity menu positif dan sesuai format numeric yang didukung.
- Response time di bawah 5.000 ms dan content type JSON.

**EP — Equivalence Partitioning**

| Skenario | Contoh | Expected result |
|---|---|---|
| Required field tidak dikirim | `service_date` dihilangkan | HTTP `400`, `VALIDATION_ERROR`. |
| Tanggal tidak valid | `2026-02-31` | HTTP `400`, `VALIDATION_ERROR`. |
| Enum tidak dikenal | `meal_period = "brunch"` | HTTP `400`, `VALIDATION_ERROR`. |

**BVA — Boundary Value Analysis**

| Field | Nilai uji | Expected result |
|---|---:|---|
| `portion_count` | `0` | Ditolak, HTTP `400`. |
| `portion_count` | `2147483648` | Ditolak, HTTP `400`. |
| `portion_count` | `1` | Diterima pada boundary minimum. |
| `portion_count` | `2147483647` | Diterima pada boundary maksimum. |
| `menu_items[].quantity` | `0` | Ditolak, HTTP `400`. |
| `menu_items[].quantity` | `100000000` | Ditolak, melewati maksimum NUMERIC(10,2). |
| `menu_items[].quantity` | `1.001` | Ditolak, presisi melebihi dua angka desimal. |
| `menu_items[].quantity` | `0.01` | Diterima pada boundary minimum. |
| `menu_items[].quantity` | `99999999.99` | Diterima pada boundary maksimum. |
| `ready_time` | `24:00` | Ditolak, HTTP `400`. |

**Decision Table / validasi parent**

| Parent order | Payload | Expected result |
|---|---|---|
| Tidak ditemukan | Payload create valid | HTTP `404`, `ORDER_NOT_FOUND`. |
| Ditemukan | Payload create valid | HTTP `201`, service tersimpan. |

**Data sementara**

Jika POST utama berhasil, script menyimpan:

- `serviceId`: ID service yang baru dibuat.
- `createdServiceSnapshot`: snapshot response service saat dibuat.

Script juga membuat dua record sementara untuk boundary minimum dan maksimum. Setiap record boundary langsung dihapus setelah berhasil dibuat. Jika proses runner dihentikan sebelum callback cleanup selesai, periksa dan bersihkan record bertanda `BVA` atau notes `__postman_bva_temporary__` secara manual pada database testing.

### 5.3 PATCH — Update Order

**Endpoint**

```http
PATCH {{ExpressBaseURL}}/api/v1/orders/1/services/{{serviceId}}
Content-Type: application/json
```

**Payload utama pada collection**

```json
{
  "portion_count": 90,
  "service_amount": 2800000,
  "notes": "Jumlah porsi ditambah"
}
```

**Assertion request utama**

- HTTP status `200`.
- `success = true`.
- ID response sama dengan `serviceId` dan `order_id` sama dengan parent URL.
- Hanya field yang dikirim yang diperbarui.
- Field yang tidak dikirim tetap sama dengan snapshot hasil POST.
- Response envelope, content type, dan response time valid.

**EP / BVA probes**

| Teknik | Skenario | Expected result |
|---|---|---|
| EP | PATCH body `{}` | HTTP `400`, `VALIDATION_ERROR`. |
| BVA | `portion_count = 0` | HTTP `400`, `VALIDATION_ERROR`. |
| BVA | `portion_count = 2147483648` | HTTP `400`, `VALIDATION_ERROR`. |
| EP | `serviceId = 0` | HTTP `400`, `VALIDATION_ERROR`. |

**Decision Table**

| Parent order | Child service | Expected result |
|---|---|---|
| Tidak ditemukan | Apa pun | HTTP `404`, `ORDER_NOT_FOUND` sebelum lookup child. |
| Ditemukan | Tidak ditemukan | HTTP `404`, `ORDER_SERVICE_NOT_FOUND`. |
| Ditemukan | Ditemukan | HTTP `200`, data diperbarui. |

**PATCH accepted-boundary dan nullable semantics**

Untuk service sementara yang dibuat oleh POST, script menjalankan tahapan berikut secara berurutan:

1. Set `portion_count = 1` — boundary minimum diterima.
2. Set `portion_count = 2147483647` — boundary maksimum diterima.
3. Set `menu_items = []` — seluruh menu diganti dengan array kosong.
4. Set `ready_time = null` — nullable field dikosongkan secara eksplisit.

Tahapan stateful ini hanya dijalankan jika `createdServiceSnapshot` cocok dengan `serviceId` saat ini. Karena itu, gunakan workflow GET → POST → PATCH → DELETE untuk menjalankan seluruh skenario dengan aman dan konsisten.

### 5.4 DELETE — Delete Order

**Endpoint**

```http
DELETE {{ExpressBaseURL}}/api/v1/orders/1/services/{{serviceId}}
```

**Assertion request utama**

- HTTP status `200`.
- `success = true`.
- `data` berisi ID service yang dihapus dan `deleted = true`.
- Content-Type JSON.
- Response time di bawah 5.000 ms.
- Service tidak lagi muncul pada GET collection parent order.

**EP / BVA / Decision Table probes**

| Teknik | Skenario | Expected result |
|---|---|---|
| Decision Table | Child yang sama dihapus untuk kedua kalinya | HTTP `404`, `ORDER_SERVICE_NOT_FOUND`. |
| Decision Table | Parent tidak ditemukan | HTTP `404`, `ORDER_NOT_FOUND`. |
| EP | `orderId = 0` | HTTP `400`, `VALIDATION_ERROR`. |
| EP | `serviceId = 0` | HTTP `400`, `VALIDATION_ERROR`. |
| Post-condition | GET collection setelah delete | ID service yang dihapus tidak ditemukan di `data`. |

Setelah workflow DELETE, script menghapus collection variables `serviceId` dan `createdServiceSnapshot` agar ID yang telah dihapus tidak digunakan kembali pada iteration berikutnya.

## 6. Health Endpoints

### 6.1 Health

**Endpoint**

```http
GET {{ExpressBaseURL}}/api/v1/health
```

Script melakukan enam pemeriksaan:

1. HTTP status `200`.
2. Content-Type JSON.
3. Response time di bawah 3.000 ms.
4. Response body berupa object JSON.
5. Response mempunyai key `success` dan `data`, dengan `success = true`.
6. `data.status = "ok"`.

Endpoint ini menguji bahwa aplikasi Express hidup dan memberikan respons tanpa memerlukan query database.

### 6.2 HealthDB

**Endpoint**

```http
GET {{ExpressBaseURL}}/api/v1/health/db
```

Script melakukan enam pemeriksaan:

1. HTTP status `200`.
2. Content-Type JSON.
3. Response time di bawah 3.000 ms.
4. Response body berupa object JSON.
5. Response mempunyai key `success` dan `data`, dengan `success = true`.
6. `data.database = "ok"`.

Endpoint ini menguji bahwa aplikasi dapat menjalankan pemeriksaan koneksi database.

## 7. Response Error yang Diharapkan

Probe negatif pada request CRUD memeriksa pola error berikut:

| HTTP status | Error code | Kondisi umum pada collection |
|---:|---|---|
| `400` | `VALIDATION_ERROR` | Format ID, required field, enum, nilai, atau batas payload tidak valid. |
| `404` | `ORDER_NOT_FOUND` | Parent catering order tidak ditemukan. |
| `404` | `ORDER_SERVICE_NOT_FOUND` | Child order service tidak ditemukan pada parent tersebut. |

Untuk response error, script juga memastikan:

- `success = false`.
- `error.code` sesuai skenario.
- `error.message` berupa string tidak kosong.

## 8. Alur Data dan Cleanup

Urutan utama Collection Runner:

```text
GET collection
   │
   ├── memeriksa daftar service
   └── menyimpan serviceId pertama bila tersedia
        │
        ▼
POST create service
   │
   ├── memvalidasi response dan persistence
   ├── menyimpan serviceId baru + snapshot
   ├── POST BVA minimum → DELETE record sementara
   └── POST BVA maksimum → DELETE record sementara
        │
        ▼
PATCH service yang baru dibuat
   │
   ├── memvalidasi partial update
   ├── memeriksa EP/BVA dan decision table
   ├── portion_count minimum dan maksimum
   ├── mengosongkan menu_items
   └── mengosongkan ready_time
        │
        ▼
DELETE service utama
   │
   ├── memeriksa delete berhasil
   ├── memeriksa delete ulang menghasilkan 404
   ├── GET ulang untuk verifikasi data hilang
   └── menghapus collection variables
        │
        ▼
HealthDB → Health
```

### Catatan cleanup dan pengulangan

- POST utama sengaja menyimpan service sementara agar dapat digunakan pada PATCH dan DELETE.
- Dua record BVA POST dihapus otomatis setelah berhasil dibuat.
- Service utama dihapus oleh request DELETE.
- Bila Runner berhenti di tengah workflow, cleanup berikutnya mungkin tidak berjalan. Periksa data sementara sebelum melakukan rerun.
- Jangan menggunakan data production untuk menjalankan collection karena request POST, PATCH, dan DELETE benar-benar mengubah data.

## 9. Interpretasi Hasil

- **Passed**: assertion sesuai dengan response yang diterima.
- **Failed**: assertion tidak terpenuhi; periksa status, response body, dan log Express.
- **Error**: request tambahan melalui `pm.sendRequest()` gagal dijalankan atau tidak memperoleh response yang diharapkan.
- **No tests found**: item belum mempunyai Post-response test script atau script tidak menghasilkan `pm.test()`.

Perhatikan bahwa request utama dan probe tambahan dihitung sebagai test assertions secara terpisah oleh Postman. Jumlah test yang terlihat pada Runner dapat berubah ketika script atau jumlah tahapan stateful diubah.

## 10. Batasan Cakupan

- Dokumentasi ini hanya mencakup request yang ada di folder `Express` pada collection yang menjadi sumber.
- Folder `FastAPI` tidak dibahas.
- Collection ini menguji `order_services` di bawah parent `catering_orders`; tidak mencakup CRUD parent catering order.
- Skenario error memakai ID sentinel BIGINT maksimum sebagai resource yang diasumsikan tidak ada. Pastikan sentinel tersebut memang belum dipakai di database testing.
- Ambang response time pada script merupakan batas assertion collection, bukan SLA atau benchmark performa.
- Hasil test hanya membuktikan perilaku pada environment dan data yang digunakan saat Collection Runner dijalankan.

---

**Collection source:** `Asah Capstone.postman_collection.json` — Postman Collection v2.1, folder `Express`.
