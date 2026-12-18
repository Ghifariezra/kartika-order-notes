"""HTTP-level check of POST /api/v1/parse-order-chat with the rule-based parser (no network, no TF)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app import main
from conftest import SAMPLE_REFERENCE_DATE


def test_parse_order_chat_endpoint_rule_based(monkeypatch, sample_chat: str) -> None:
    monkeypatch.setattr(main, "INTERNAL_KEY", "test-internal-key")
    client = TestClient(main.app)  # lifespan (TensorFlow loading) is not started without a `with` block

    resp = client.post(
        "/api/v1/parse-order-chat",
        headers={"X-Internal-Key": "test-internal-key"},
        json={
            "raw_chat": sample_chat,
            "reference_date": SAMPLE_REFERENCE_DATE,
            "source_channel_hint": "whatsapp",
            "parser_mode": "rule_based",
        },
    )

    assert resp.status_code == 200
    body = resp.json()
    assert body["outcome"] == "parsed"
    assert body["uncertain_fields"] == []
    draft = body["draft"]
    assert draft["total_amount"] == 2_800_000
    assert draft["delivery_address"] == "Aula SMP Contoh 4, Jl. Melati No. 12, Coblong, Bandung"
    svc = draft["services"][0]
    assert (svc["service_date"], svc["meal_period"], svc["ready_time"], svc["portion_count"]) == (
        "2027-01-11", "siang", "11:30", 80,
    )
    assert len(svc["menu_items"]) == 7


def test_parse_order_chat_endpoint_requires_internal_key(monkeypatch) -> None:
    monkeypatch.setattr(main, "INTERNAL_KEY", "test-internal-key")
    resp = TestClient(main.app).post("/api/v1/parse-order-chat", json={"raw_chat": "halo"})
    assert resp.status_code == 401
