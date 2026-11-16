# Kartika Order Notes

Aplikasi web pencatatan pesanan catering terpusat untuk Masakan Kartika (Asah 2026, A26-CS163).

## Struktur

| Folder | Fungsi | Teknologi | Package manager |
|---|---|---|---|
| `vite/` | Frontend (tempel chat, formulir koreksi, daftar, rekap) | React, TypeScript, Vite | pnpm |
| `express/` | Backend API (validasi, database, rekap) | Node.js, TypeScript, Express, PostgreSQL | pnpm |
| `fastapi/` | Layanan AI pembaca chat (REST API) | Python, FastAPI | pip + venv |

## Alur

```mermaid
flowchart LR
    A[vite<br/>Frontend] -->|HTTP| B[express<br/>Backend API]
    B -->|REST| C[fastapi<br/>Layanan AI]
    B --> D[(PostgreSQL<br/>Neon)]
```

Frontend tidak memanggil layanan AI langsung.

## Memulai Cepat

Prasyarat: Node.js (LTS), pnpm, Python 3.10+, dan akses ke database PostgreSQL.

Setiap layanan punya dependensi dan `.env` sendiri, jadi jalankan perintah dari dalam foldernya masing-masing.

```powershell
# Environment
Copy-Item express\.env.example express\.env
Copy-Item fastapi\.env.example fastapi\.env

# Express (http://localhost:4000)
cd express
pnpm install
pnpm db:migrate
pnpm dev

# Vite (http://localhost:5173)
cd vite
pnpm install
pnpm dev

# FastAPI
cd fastapi
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Jika `pnpm install` menampilkan `ERR_PNPM_IGNORED_BUILDS`, jalankan `pnpm approve-builds` di folder tersebut.

## Perintah Penting (Express)

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Server dengan auto-reload |
| `pnpm test` | Jalankan test |
| `pnpm test:report` | Test dengan laporan HTML (`reports/mocha/index.html`) |
| `pnpm test:coverage` | Test dengan coverage |
| `pnpm verify` | Lint fix, typecheck, migrasi, lalu test |

## Dokumentasi Lengkap

Panduan penggunaan per layanan, alur migrasi database, testing, alur Git, dan troubleshooting ada di [PANDUAN_PENGGUNAAN.md](PANDUAN_PENGGUNAAN.md).

## Kontribusi

- Pesan commit ditulis dalam bahasa Inggris dengan format Conventional Commits, misalnya `feat(express): add order endpoint`.
- Jalankan `pnpm verify` di `express/` sebelum commit jika menyentuh backend.
- Jangan commit file `.env`.