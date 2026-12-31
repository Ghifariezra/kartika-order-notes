# Kartika Order Notes — Layanan AI Pembaca Chat Pesanan (`fastapi/`)

Layanan REST API berbasis **FastAPI** untuk tim **Gen AI (`A26-CS163`)** pada proyek **Masakan Kartika** (Asah 2026 — [Issue #8](https://github.com/Ghifariezra/kartika-order-notes/issues/8)).

---

## 1. Permasalahan yang Diselesaikan Model

Masakan Kartika menerima pesanan katering lewat chat WhatsApp dan TikTok dalam format teks bebas (singkatan, revisi jumlah di tengah obrolan, tanggal relatif seperti *"besok"*, serta satu chat bisa berisi beberapa jadwal makan `pagi`/`siang`/`malam`). Pencatatan manual ke buku dapur rawan hilang, rekap sulit dibuat, dan menu antar jadwal berisiko tertukar.

Layanan AI ini membaca teks chat pesanan menjadi **draft JSON terstruktur** (`event_label`, `delivery_address`, `total_amount`, `services[]`, `menu_items[]`) agar pemilik (Pak Gerry) cukup memeriksa dan mengoreksi di formulir sebelum disimpan ke PostgreSQL oleh backend Express. Model **tidak mengarang data** yang tidak tertulis di chat: field yang kosong atau ambigu ditandai di `uncertain_fields` dan `warnings`.

---

## 2. Kesesuaian dengan Data Tim Data Science

Desain pipeline dan kontrak output disesuaikan dengan `dataset_asah.csv` (518 baris sesi dari 324 chat dummy, split `dev` dan `val` tanpa kebocoran data) dan aturan pelabelan tim Data Science:

1. **Multi-sesi & anti-tertukar**: Satu chat dapat menghasilkan banyak jadwal makan di `services[]`, selalu diurutkan `service_date ASC`, `pagi < siang < malam`.
2. **Revisi di tengah chat**: Nilai revisi terbaru (mis. `"40 jadi 45"`) diambil sebagai nilai akhir.
3. **Nilai perkiraan & waktu ambigu**: Perkiraan (`"sekitar 100an"`) atau jam ambigu (`"jam 3 sore"` / `15:00`) tetap ditandai di `uncertain_fields` (`meal_period: null`) agar pemilik memilih sendiri di form koreksi.
4. **Tanpa perhitungan otomatis yang tidak didukung chat**: Jika `total_amount` tidak tertulis eksplisit di chat, nilainya `null` dan ditandai di `uncertain_fields`. `service_amount` hanya diisi `portion_count × unit_price` bila hasilnya cocok dengan total yang tertulis di chat (mis. 80 porsi × Rp35.000 = Total Rp2.800.000); selain itu tetap `null`.

---

## 3. Tahapan Preprocessing (Sebelum Model AI)

Sebelum teks dikirim ke model TensorFlow maupun ke OpenRouter API eksternal, fungsi `preprocess_chat()` di `app/main.py` menjalankan preprocessing deterministik:

1. **Penyamaran PII (Privasi)**:
   - Nomor telepon Indonesia (`08xx`, `+62xx`, `628xx`, `(021)...`) → `[NOMOR_DISAMARKAN]`.
   - Nama pelanggan/kontak (`Bu Siti:`, `a.n. ...`, `CP: ...`, `nama saya ...`, dan perkenalan diri seperti `saya Budi Santoso`) → `[NAMA_DISAMARKAN]`, sementara label peran `Pak Gerry:` dan `Pelanggan:` dipertahankan.
2. **Normalisasi Tanggal & Jam**:
   - Tanggal relatif (`hari ini`, `besok`, `lusa`) dan format Indonesia (`5 Des`, `14/12`, `tgl 29`) dinormalisasi terhadap `reference_date` (zona `Asia/Jakarta`) menjadi tag ISO `[YYYY-MM-DD]`.
   - Ekspresi jam (`jam 11an`, `18.30`, `jam 7 pagi`, `jam 3 sore`) dinormalisasi menjadi `[HH:MM]`.

---

## 4. Sumber Data, Library, dan API

| Komponen | Nama / Sumber | Kegunaan |
|---|---|---|
| Dataset pengembangan & validasi | `dataset_asah.csv` (`SET_DEV` 270 chat, `SET_VAL` 54 chat / 80 baris sesi) dari tim Data Science A26-CS163 | Training model TensorFlow (`dev`) dan evaluasi (`val`) |
| Set uji akhir | 8 chat pesanan asli dari Pak Gerry (teranonimisasi, lokal tim) | Uji akhir sekali setelah model dikunci |
| Framework ML/DL | `tensorflow-cpu` (`tf.keras`) | Klasifikasi `jadwal_makan` (`kartika_tf_meal_model.keras`) |
| Framework REST API | `fastapi`, `uvicorn[standard]`, `pydantic` | Serving endpoint JSON, validasi skema, & Swagger UI `/docs` |
| API Model Generatif AI | **OpenRouter API** (`openai` client, default `nvidia/nemotron-3.5-super-vl:free`) | Ekstraksi JSON terstruktur dari chat pesanan |
| Pengujian | `pytest`, `httpx` | Unit test preprocessing, sanitasi output, auth, & error handling |

---

## 5. Model & Perbandingan Pendekatan

Tiga pendekatan dibangun dan dibandingkan dengan metrik evaluasi tim Data Science (`evaluasi` & `ringkas` pada `kunci_val`):

1. **Model 1 — Rule-Based Baseline (`rule_based`)**: Ekstraktor regex/heuristik deterministik tanpa kuota API eksternal.
2. **Model 2 — TensorFlow Hybrid (`tf_hybrid`)**: Model `tf.keras.Sequential` (`TextVectorization` TF-IDF bigram → `Dense(64, relu)` → `Dropout(0.25)` → `Dense(32, relu)` → `Dense(4, softmax)`) dilatih di Google Colab (`50 epochs` + `EarlyStopping`, `ModelCheckpoint`, `ReduceLROnPlateau`) pada `SET_DEV` dan dievaluasi pada `SET_VAL` (`n=80` sesi) dengan hasil **`val_accuracy = 95.00%`** (`val_loss = 0.1582`), digabungkan dengan ekstraktor struktural.
3. **Model 3 — OpenRouter LLM (`llm`)**: Menggunakan model generatif AI melalui OpenRouter (`nvidia/nemotron-3.5-super-vl:free`) dengan *system prompt* anti-halusinasi dan sanitasi output ketat.

| Aspek / Pendekatan | Model 1: Rule-Based | Model 2: TensorFlow Hybrid | Model 3: OpenRouter LLM |
|---|---|---|---|
| Kebutuhan API eksternal | Tidak ada | Tidak ada (model lokal `.keras`) | Memerlukan `OPENROUTER_API_KEY` |
| Klasifikasi `jadwal_makan` (set `val`) | Berbasis kata kunci | **`95.00%`** (`val_loss=0.1582`, `n=80`) | Kontekstual via LLM |
| Ekstraksi chat bebas & revisi kompleks | Terbatas pola regex | Terbatas pola regex + klasifikasi TF | Kuat pada obrolan tidak terstruktur |
| Peran dalam sistem | Baseline | Model DL lokal terlatih | **Model utama** ekstraksi JSON |

**Alasan Pemilihan Model Terbaik:**
- **OpenRouter LLM (`nvidia/nemotron-3.5-super-vl:free`)** dipilih sebagai model utama karena paling fleksibel menangani variasi bahasa percakapan WhatsApp/TikTok, revisi di tengah chat, dan pemisahan menu multi-sesi tanpa tertukar.
- **TensorFlow Hybrid** dan **Rule-Based** menjadi *baseline* pembanding sekaligus bukti pendekatan ML lokal, dan menjadi cadangan otomatis saat OpenRouter gagal jika `ALLOW_RULE_FALLBACK=true` (lihat **Bagian 6a**).

---

## 6a. Saat OpenRouter Gagal: `ALLOW_RULE_FALLBACK`

Setiap kegagalan OpenRouter digolongkan berdasarkan **tipe exception / kode HTTP** dari OpenAI SDK (bukan dari isi teks pesan error):

| Kondisi OpenRouter | `ALLOW_RULE_FALLBACK=true` (dipakai di Railway produksi) | `ALLOW_RULE_FALLBACK=false` |
|---|---|---|
| HTTP `429` (`RateLimitError`) — batas harian model gratis, batas per menit, atau provider gratis sedang penuh | `200`, draft dari TensorFlow Hybrid + warning **"Batas pemakaian OpenRouter tercapai; memakai model TensorFlow Hybrid."** | `429 AI_QUOTA_EXCEEDED` |
| HTTP `402` — kredit akun OpenRouter tidak mencukupi | `200` + warning **"Kredit OpenRouter tidak mencukupi; memakai model TensorFlow Hybrid."** | `503 AI_SERVICE_UNAVAILABLE` |
| Lainnya: `401/403` (API key salah), jaringan/timeout, `5xx`, respons kosong, output bukan JSON/skema, `OPENROUTER_API_KEY` kosong | `200` + warning **"Layanan OpenRouter tidak tersedia; memakai model TensorFlow Hybrid."** | `503 AI_SERVICE_UNAVAILABLE` |

- Dengan `true`, pengguna tetap mendapat draft untuk dikoreksi; warning di atas menandakan draft **bukan** dari LLM. Jika model `.keras` tidak termuat (`/health` → `tf_model_loaded: false`), draft murni dari aturan regex (Rule-Based).
- **Reasoning dimatikan** (`reasoning.enabled=false`): untuk satu chat dua jadwal yang sama, waktu baca turun dari 33–58 detik menjadi 4–14 detik (8 kali uji, 31 Desember 2026). Tanggal, jadwal, porsi, harga, menu, dan alamat selalu benar; `event_label` kadang `null` dan ditandai di `uncertain_fields`.
- **Batas waktu**: panggilan ke OpenRouter dibatasi total 75 detik (`OPENROUTER_DEADLINE_S`), termasuk satu kali pengulangan untuk gangguan koneksi atau `5xx`. `429` tidak diulang agar cadangan langsung dipakai. Batas ini harus tetap di bawah batas waktu Express (85 detik), yang harus di bawah batas waktu frontend (95 detik).
- Dengan `false` (sesuai **Issue #15**), Express meneruskan `429`/`503` sehingga frontend menampilkan tombol **Isi Formulir Secara Manual**.
- **Diagnosis di log Railway**: setiap kegagalan menulis satu baris `WARNING ... OpenRouter failure: {...}` berisi `error_class`, `status` HTTP, `error_message`/`error_code` dari OpenRouter, `provider` dan `upstream_error` (dari `error.metadata`), `model` (`OPENROUTER_MODEL`), serta header `retry-after` / `x-ratelimit-*` bila ada. Contoh: `error_message` berisi `free-models-per-day` berarti batas harian model gratis; `x-ratelimit-remaining: 0` dengan `retry-after` singkat berarti batas per menit; `provider` + `upstream_error` berarti provider gratis sedang penuh. Log **tidak pernah** memuat API key, `INTERNAL_KEY`, maupun teks chat (asli atau yang sudah disamarkan).

---

## 6. Kontrak Endpoint & Keamanan

- **`GET /health`** → `{"status": "ok", "tf_model_loaded": true, "genai_ready": true}`
- **`GET /docs`** → Swagger UI interaktif FastAPI
- **`POST /api/v1/parse-order-chat`** *(untuk Backend Express, wajib header `X-Internal-Key` jika `INTERNAL_KEY` diset)*
  - Request: `{ "raw_chat": "...", "reference_date": "2026-12-17", "source_channel_hint": "whatsapp" }`
  - Response `outcome`: `"parsed"` | `"empty_input"` | `"needs_clarification"` (saat `"empty_input"` atau `"needs_clarification"`, `draft` bernilai `null` dan `uncertain_fields` bernilai `[]`).
  - Error: `401 INVALID_INTERNAL_KEY`, `422` (validasi request/tanggal), dan hanya bila `ALLOW_RULE_FALLBACK=false`: `429 AI_QUOTA_EXCEEDED`, `503 AI_SERVICE_UNAVAILABLE` (lihat Bagian 6a).
- **`POST /parse`** *(adapter evaluasi notebook Data Science)*
  - Request: `{ "text": "...", "reference_date": "2026-11-12" }`
  - Response: `{ "orders": [{ "tanggal", "jadwal_makan", "menu", "jumlah_porsi", "alamat", "nominal" }] }`.

---

## 7. Menjalankan Lokal & Deploy di Railway

### Menjalankan Secara Lokal

```bash
cd fastapi
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Menjalankan Test

Test (`tests/`) tidak memerlukan TensorFlow maupun koneksi internet (OpenRouter di-*mock*):

```bash
cd fastapi
pip install -r requirements-dev.txt
python -m pytest
```

### Deploy di Railway

- **Root Directory:** `fastapi`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT` *(juga tercantum di `Procfile`)*
- **Environment Variables:**
  - `OPENROUTER_API_KEY`: API key OpenRouter
  - `OPENROUTER_MODEL`: `nvidia/nemotron-3.5-super-vl:free`
  - `INTERNAL_KEY`: samakan dengan `AI_INTERNAL_KEY` di backend Express
  - `ALLOW_RULE_FALLBACK`: `true` (produksi saat ini: draft TensorFlow Hybrid saat OpenRouter gagal) atau `false` (kembalikan `429`/`503` agar pengguna mengisi formulir manual) — lihat Bagian 6a
  - `TF_CPP_MIN_LOG_LEVEL`: `2`
- **Deploy**: Railway men-*deploy* dari dashboard (tidak ada GitHub Actions untuk `fastapi/`); perubahan baru aktif setelah di-*merge* ke branch yang dipantau Railway.
