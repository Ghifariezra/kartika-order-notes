# Kartika Order Notes AI — Deploy ke Render (Free Tier, Pure FastAPI + Swagger `/docs#/`)

Folder ini berisi **FastAPI murni** (tanpa Gradio) sehingga saat dibuka langsung menampilkan **Swagger UI (`/docs#/`)** dan melayani endpoint sesuai kontrak Express & Data Science.

## Isi Folder yang Di-push ke Repo GitHub (Root atau Subdirectory)
1. `main.py`
2. `requirements.txt`
3. `kartika_tf_meal_model.keras` *(unduh dari Cell 11 Google Colab dan taruh sejajar dengan `main.py`)*

## Pengaturan di Render (New → Web Service → Free)
- **Environment:** `Python 3`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Environment Variables:**
  - `OPENROUTER_API_KEY` = API key OpenRouter kamu
  - `OPENROUTER_MODEL` = `nvidia/nemotron-3.5-super-vl:free`
  - `INTERNAL_KEY` = *(opsional)* samakan dengan `AI_INTERNAL_KEY` di Express
  - `ALLOW_RULE_FALLBACK` = `false`
  - `TF_CPP_MIN_LOG_LEVEL` = `2`

## Setelah Deploy
- Buka `https://<nama-app>.onrender.com/docs#/` untuk melihat & mencoba Swagger UI.
- Gunakan `https://<nama-app>.onrender.com` sebagai `AI_SERVICE_URL` di Express.
- *(Opsional agar tidak sleep 15 menit)*: Pasang UptimeRobot / cron-job.org untuk `GET https://<nama-app>.onrender.com/health` tiap 10–14 menit.
