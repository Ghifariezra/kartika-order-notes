"""Shared pytest setup.

Tests import ``app.main`` without TensorFlow or network access: TensorFlow is only
imported inside the FastAPI lifespan (never started here) and every OpenRouter call
is replaced by a fake client.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

FASTAPI_DIR = Path(__file__).resolve().parents[1]
if str(FASTAPI_DIR) not in sys.path:
    sys.path.insert(0, str(FASTAPI_DIR))

# Dummy chat (no real customer data) used across the parser tests.
SAMPLE_CHAT = """Assalamualaikum, mau pesan katering untuk acara Rapat Komite Sekolah ya.

Tanggal: Senin, 11 Januari 2027
Waktu: makan siang, siap jam 11.30
Jumlah: 80 porsi
Penyajian: nasi kotak
Paket: Paket B, harga Rp35.000 per porsi

Menu per kotak:
- Nasi putih 80 porsi
- Ayam bakar madu 80 potong
- Tumis buncis wortel 80 porsi
- Perkedel kentang 80 buah
- Sambal terasi 80 cup
- Pisang 80 buah
- Air mineral gelas 80 gelas

Antar ke: Aula SMP Contoh 4, Jl. Melati No. 12, Coblong, Bandung

Total: Rp2.800.000

Catatan pesanan: tolong kotak diberi label "Komite", sambal dipisah dari lauk.
Catatan dapur: 10 porsi tidak pedas untuk tamu lansia.

Terima kasih."""

SAMPLE_REFERENCE_DATE = "2026-12-18"


@pytest.fixture
def sample_chat() -> str:
    return SAMPLE_CHAT
