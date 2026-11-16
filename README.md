# Kartika Order Notes

Aplikasi web pencatatan pesanan catering terpusat untuk Masakan Kartika (Asah 2026, A26-CS163).

## Struktur

| Folder | Fungsi |
|---|---|
| `vite/` | Frontend (tempel chat, formulir koreksi, daftar, rekap) |
| `express/` | Backend API (validasi, database, rekap) |
| `fastapi/` | Layanan AI pembaca chat (REST API) |

## Alur

vite -> express -> fastapi. Frontend tidak memanggil layanan AI langsung.
