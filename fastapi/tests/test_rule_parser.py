"""Regression tests for the rule-based / TF Hybrid fallback parser.

One block per root cause found on the "Rapat Komite Sekolah" sample chat
(see ``conftest.SAMPLE_CHAT``), plus an end-to-end check of the whole draft.
"""

from __future__ import annotations

import pytest

from app import main
from app.main import (
    DraftOrder,
    DraftOrderService,
    finalize_parse_response,
    mask_pii,
    normalize_dates_and_times,
    parse_with_rules,
    parse_with_tf_hybrid,
    preprocess_chat,
    resolve_reference_date,
)
from conftest import SAMPLE_REFERENCE_DATE

REF = resolve_reference_date(SAMPLE_REFERENCE_DATE)


def _parse(text: str, ref: str = SAMPLE_REFERENCE_DATE):
    return parse_with_rules(preprocess_chat(text, reference_date=ref))


# --- Cause 1: PII masking must not eat ordinary words starting with "an" ---------------


@pytest.mark.parametrize(
    "text",
    [
        "Antar ke: Aula SMP Contoh 4",
        "Anak-anak 30 porsi",
        "Antara jam 11 dan jam 12",
        "Antar ke Gedung Serbaguna",
    ],
)
def test_mask_pii_leaves_words_starting_with_an_untouched(text: str) -> None:
    masked, _, name_count = mask_pii(text)
    assert masked == text
    assert name_count == 0


@pytest.mark.parametrize("text", ["a.n. Budi Santoso", "a/n Budi", "A.N Budi", "atas nama Budi"])
def test_mask_pii_still_masks_real_atas_nama_tokens(text: str) -> None:
    masked, _, name_count = mask_pii(text)
    assert "Budi" not in masked
    assert "[NAMA_DISAMARKAN]" in masked
    assert name_count == 1


# --- Cause 2: dates/times must not be re-tagged inside existing [...] tags -------------


def test_d_month_yyyy_date_is_not_corrupted_by_numeric_date_pass() -> None:
    out, dates, _ = normalize_dates_and_times("Tanggal: Senin, 11 Januari 2027", REF)
    assert out == "Tanggal: Senin, 11 Januari 2027 [2027-01-11]"
    assert dates == ["2027-01-11"]


@pytest.mark.parametrize(
    ("text", "iso"),
    [("5 Desember 2026", "2026-12-05"), ("28 Februari 2027", "2027-02-28"), ("3 Mar 2027", "2027-03-03")],
)
def test_every_d_month_yyyy_date_keeps_a_single_tag(text: str, iso: str) -> None:
    out, dates, _ = normalize_dates_and_times(text, REF)
    assert out == f"{text} [{iso}]"
    assert dates == [iso]


def test_numeric_dates_are_still_normalized() -> None:
    out, dates, _ = normalize_dates_and_times("kirim 14/12 ya", REF)
    assert out == "kirim 14/12 [2026-12-14] ya"
    assert dates == ["2026-12-14"]


def test_explicit_time_with_dot_is_tagged_once() -> None:
    out, _, times = normalize_dates_and_times("siap jam 11.30", REF)
    assert out == "siap jam 11.30 [11:30]"
    assert times == ["11:30"]


def test_bare_dot_time_is_still_tagged() -> None:
    out, _, times = normalize_dates_and_times("ready 18.30 wib", REF)
    assert out == "ready 18.30 wib [18:30]"
    assert times == ["18:30"]


def test_sample_chat_service_date() -> None:
    res = _parse(
        "Pesan 50 porsi nasi kotak\nTanggal: Senin, 11 Januari 2027\nWaktu: makan siang",
    )
    assert res.draft is not None
    assert res.draft.services[0].service_date == "2027-01-11"


# --- Cause 3: "Total:" with a colon -----------------------------------------------------


@pytest.mark.parametrize(
    "line", ["Total: Rp2.800.000", "Total : Rp 2.800.000", "Total Rp2.800.000", "total: 2,8jt"]
)
def test_total_amount_allows_optional_colon(line: str) -> None:
    res = _parse(f"Pesan 80 porsi nasi kotak besok siang\n{line}")
    assert res.draft is not None
    assert res.draft.total_amount == 2_800_000


# --- Cause 4: portion count must not come from notes or menu lines --------------------


def test_labelled_portion_beats_portion_in_kitchen_note() -> None:
    res = _parse(
        "Tanggal: 11 Januari 2027\nWaktu: makan siang\nJumlah: 80 porsi\n"
        "Catatan dapur: 10 porsi tidak pedas untuk tamu lansia."
    )
    assert res.draft is not None
    assert res.draft.services[0].portion_count == 80
    assert "services[0].portion_count" not in res.uncertain_fields


def test_labelled_portion_beats_portion_in_extra_items() -> None:
    res = _parse(
        "Kamis, 12 November 2026 siang\nMenu Prasmanan\n1. Nasi Putih\n2. Rendang\nJumlah 60 Pax\n\n"
        "Tambahan\n1. Es Buah 60 Pax\n2. Puding 30 Pax"
    )
    assert res.draft is not None
    assert res.draft.services[0].portion_count == 60


def test_conflicting_unlabelled_portions_are_marked_uncertain() -> None:
    res = _parse("Pesan 30 porsi besok siang ya\nPak Gerry: siap 45 porsi")
    assert res.draft is not None
    assert "services[0].portion_count" in res.uncertain_fields
    assert any("lebih dari satu nilai" in w for w in res.warnings)


# --- Cause 5: addresses with abbreviations ----------------------------------------------


def test_jl_address_keeps_abbreviations() -> None:
    res = _parse("Pesan 50 porsi nasi kotak besok siang di Aula SMP Contoh 4, Jl. Melati No. 12, Coblong, Bandung")
    assert res.draft is not None
    assert res.draft.delivery_address == "Aula SMP Contoh 4, Jl. Melati No. 12, Coblong, Bandung"


def test_antar_ke_address_is_read_whole() -> None:
    res = _parse("Pesan 50 porsi besok siang\nAntar ke: Aula SMP Contoh 4, Jl. Melati No. 12, Coblong, Bandung")
    assert res.draft is not None
    assert res.draft.delivery_address == "Aula SMP Contoh 4, Jl. Melati No. 12, Coblong, Bandung"


# --- Cause 6: menu header followed by a bullet list ------------------------------------


def test_menu_header_with_bullet_list_and_quantities(sample_chat: str) -> None:
    res = _parse(sample_chat)
    assert res.draft is not None
    items = [(m.item_name, m.quantity, m.quantity_unit) for m in res.draft.services[0].menu_items]
    assert items == [
        ("Nasi putih", 80, "porsi"),
        ("Ayam bakar madu", 80, "potong"),
        ("Tumis buncis wortel", 80, "porsi"),
        ("Perkedel kentang", 80, "buah"),
        ("Sambal terasi", 80, "cup"),
        ("Pisang", 80, "buah"),
        ("Air mineral gelas", 80, "gelas"),
    ]
    assert [m.sort_order for m in res.draft.services[0].menu_items] == list(range(1, 8))


def test_numbered_menu_list_without_quantities() -> None:
    res = _parse("Kamis, 12 November 2026 siang\nMenu Prasmanan\n1. Nasi Putih\n2. Rendang\n3. Sambal\nJumlah 60 Pax")
    assert res.draft is not None
    assert [m.item_name for m in res.draft.services[0].menu_items] == ["Nasi Putih", "Rendang", "Sambal"]


def test_inline_menu_line_still_supported() -> None:
    res = _parse("Pesan 50 porsi besok siang. Menu: nasi, ayam bakar, sambal")
    assert res.draft is not None
    assert [m.item_name for m in res.draft.services[0].menu_items] == ["Nasi putih", "Ayam bakar", "Sambal"]


def test_lauk_mid_sentence_is_not_a_menu_header() -> None:
    res = _parse("Pesan 50 porsi besok siang\nCatatan: sambal dipisah dari lauk. Terima kasih")
    assert res.draft is not None
    assert res.draft.services[0].menu_items == []


# --- Cause 7: notes, event label particles, total/service amount bookkeeping -------------


def test_order_and_kitchen_notes_are_extracted(sample_chat: str) -> None:
    res = _parse(sample_chat)
    assert res.draft is not None
    assert res.draft.notes == 'tolong kotak diberi label "Komite", sambal dipisah dari lauk'
    assert res.draft.services[0].notes == "10 porsi tidak pedas untuk tamu lansia"


def test_plain_catatan_goes_to_order_notes() -> None:
    res = _parse("Pesan 50 porsi besok siang\nCatatan: tanpa MSG")
    assert res.draft is not None
    assert res.draft.notes == "tanpa MSG"
    assert res.draft.services[0].notes is None


@pytest.mark.parametrize("particle", ["ya", "kak", "nih", "dong", "ya kak"])
def test_event_label_trailing_particles_are_stripped(particle: str) -> None:
    res = _parse(f"Mau pesan untuk acara Rapat Komite Sekolah {particle}.\nPesan 50 porsi besok siang")
    assert res.draft is not None
    assert res.draft.event_label == "Rapat Komite Sekolah"


def test_finalize_marks_missing_total_amount_uncertain() -> None:
    draft = DraftOrder(
        delivery_address="Gedung Serbaguna",
        services=[DraftOrderService(service_date="2027-01-11", meal_period="siang", portion_count=50)],
    )
    res = finalize_parse_response(draft)
    assert "total_amount" in res.uncertain_fields


def test_finalize_computes_service_amount_matching_written_total() -> None:
    draft = DraftOrder(
        delivery_address="Gedung Serbaguna",
        total_amount=2_800_000,
        services=[
            DraftOrderService(service_date="2027-01-11", meal_period="siang", portion_count=80, unit_price=35_000)
        ],
    )
    res = finalize_parse_response(draft)
    assert res.draft is not None
    assert res.draft.services[0].service_amount == 2_800_000
    assert "services[0].service_amount" not in res.uncertain_fields


@pytest.mark.parametrize("total_amount", [None, 1_250_000])
def test_finalize_does_not_invent_service_amount_without_matching_total(total_amount: int | None) -> None:
    # Dataset convention (README "Tanpa perhitungan otomatis"): nominal not backed by the chat stays null.
    draft = DraftOrder(
        delivery_address="Gedung Serbaguna",
        total_amount=total_amount,
        services=[
            DraftOrderService(service_date="2027-01-11", meal_period="siang", portion_count=50, unit_price=20_000)
        ],
    )
    res = finalize_parse_response(draft)
    assert res.draft is not None
    assert res.draft.services[0].service_amount is None


def test_finalize_computes_service_amounts_across_services_matching_total() -> None:
    draft = DraftOrder(
        delivery_address="Gedung Serbaguna",
        total_amount=1_600_000,
        services=[
            DraftOrderService(service_date="2027-01-11", meal_period="siang", portion_count=40, unit_price=25_000),
            DraftOrderService(service_date="2027-01-12", meal_period="siang", portion_count=40, unit_price=15_000),
        ],
    )
    res = finalize_parse_response(draft)
    assert res.draft is not None
    assert [s.service_amount for s in res.draft.services] == [1_000_000, 600_000]


def test_total_followed_by_portion_unit_is_not_an_amount() -> None:
    res = _parse("Pesan prasmanan besok siang, total 55 orang, 35rb/porsi")
    assert res.draft is not None
    assert res.draft.total_amount is None
    assert res.draft.services[0].portion_count == 55


def test_finalize_keeps_written_service_amount() -> None:
    draft = DraftOrder(
        delivery_address="Gedung Serbaguna",
        total_amount=900_000,
        services=[
            DraftOrderService(
                service_date="2027-01-11", meal_period="siang", portion_count=50, unit_price=20_000,
                service_amount=900_000,
            )
        ],
    )
    res = finalize_parse_response(draft)
    assert res.draft is not None
    assert res.draft.services[0].service_amount == 900_000


# --- End to end: the full sample chat ----------------------------------------------------


@pytest.mark.parametrize("parser", [parse_with_rules, parse_with_tf_hybrid])
def test_sample_chat_full_draft(sample_chat: str, parser) -> None:
    assert main.state.get("tf_model") is None  # TensorFlow is never loaded in tests
    res = parser(preprocess_chat(sample_chat, reference_date=SAMPLE_REFERENCE_DATE))

    assert res.outcome == "parsed"
    draft = res.draft
    assert draft is not None
    assert draft.event_label == "Rapat Komite Sekolah"
    assert draft.delivery_address == "Aula SMP Contoh 4, Jl. Melati No. 12, Coblong, Bandung"
    assert draft.total_amount == 2_800_000
    assert draft.notes == 'tolong kotak diberi label "Komite", sambal dipisah dari lauk'

    assert len(draft.services) == 1
    svc = draft.services[0]
    assert svc.service_date == "2027-01-11"
    assert svc.meal_period == "siang"
    assert svc.ready_time == "11:30"
    assert svc.portion_count == 80
    assert svc.serving_style == "nasi_kotak"
    assert svc.package_name == "Paket B"
    assert svc.unit_price == 35_000
    assert svc.service_amount == 2_800_000
    assert svc.notes == "10 porsi tidak pedas untuk tamu lansia"
    assert len(svc.menu_items) == 7
    assert ("Ayam bakar madu", 80, "potong") in [(m.item_name, m.quantity, m.quantity_unit) for m in svc.menu_items]

    assert res.uncertain_fields == []
    assert all(main.UNCERTAIN_FIELD_PATTERN.match(f) for f in res.uncertain_fields)
