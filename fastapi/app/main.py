from fastapi import FastAPI

app = FastAPI(title="Masakan Kartika - AI Service", version="1.0")

@app.get("/health")
def health():
    return {"status": "ok"}