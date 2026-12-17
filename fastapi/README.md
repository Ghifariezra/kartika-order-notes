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
4. **Tanpa perhitungan otomatis**: Jika `service_amount` atau `total_amount` tidak tertulis eksplisit di chat, AI mengembalikan `null` (tidak mengalikan `portion_count * unit_price` sendiri).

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
- **TensorFlow Hybrid** dan **Rule-Based** menjadi *baseline* pembanding sekaligus bukti pendekatan ML lokal. Sesuai **Issue #15**, jika `OPENROUTER_API_KEY` kosong/tidak tersedia atau kuota habis (`ALLOW_RULE_FALLBACK=false`), endpoint mengembalikan `503 AI_SERVICE_UNAVAILABLE` atau `429 AI_QUOTA_EXCEEDED` agar frontend menampilkan tombol **Isi Formulir Secara Manual**.

---

## 6. Kontrak Endpoint & Keamanan

- **`GET /health`** → `{"status": "ok", "tf_model_loaded": true, "genai_ready": true}`
- **`GET /docs`** → Swagger UI interaktif FastAPI
- **`POST /api/v1/parse-order-chat`** *(untuk Backend Express, wajib header `X-Internal-Key` jika `INTERNAL_KEY` diset)*
  - Request: `{ "raw_chat": "...", "reference_date": "2026-12-17", "source_channel_hint": "whatsapp" }`
  - Response `outcome`: `"parsed"` | `"empty_input"` | `"needs_clarification"` (saat `"empty_input"` atau `"needs_clarification"`, `draft` bernilai `null` dan `uncertain_fields` bernilai `[]`).
  - Error: `401 INVALID_INTERNAL_KEY`, `422` (validasi request/tanggal), `429 AI_QUOTA_EXCEEDED`, `503 AI_SERVICE_UNAVAILABLE`.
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

### Deploy di Railway

- **Root Directory:** `fastapi`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT` *(juga tercantum di `Procfile`)*
- **Environment Variables:**
  - `OPENROUTER_API_KEY`: API key OpenRouter
  - `OPENROUTER_MODEL`: `nvidia/nemotron-3.5-super-vl:free`
  - `INTERNAL_KEY`: samakan dengan `AI_INTERNAL_KEY` di backend Express
  - `ALLOW_RULE_FALLBACK`: `false`
  - `TF_CPP_MIN_LOG_LEVEL`: `2`
