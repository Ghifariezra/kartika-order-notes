"""Pure FastAPI service for Render deployment (Swagger UI at /docs#/)."""

from __future__ import annotations

import hmac
import json
import logging
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FuturesTimeoutError
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
import openai
from openai import OpenAI
from pydantic import BaseModel, Field, field_validator

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("kartika-render-api")

# --- Environment / Config ---
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "").strip()
OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "nvidia/nemotron-3.5-super-vl:free").strip()
OPENROUTER_BASE_URL = os.environ.get("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").strip()
# Total time for the OpenRouter call including retries. Express aborts after 85 s, so this must stay
# lower; otherwise neither the LLM draft nor the TensorFlow Hybrid fallback reaches the user.
OPENROUTER_DEADLINE_S = 75.0
OPENROUTER_MAX_ATTEMPTS = 2
INTERNAL_KEY = os.environ.get("INTERNAL_KEY", "").strip()
ALLOW_RULE_FALLBACK = os.environ.get("ALLOW_RULE_FALLBACK", "false").lower() == "true"
TF_MODEL_PATH = Path(os.environ.get("TF_MODEL_PATH", "kartika_tf_meal_model.keras"))

MEAL_LABELS = ["tidak_disebut", "pagi", "siang", "malam"]
state: dict = {"tf": None, "tf_model": None}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Load TensorFlow model on startup if present."""
    if TF_MODEL_PATH.exists():
        try:
            import tensorflow as tf  # type: ignore

            _orig_dense_init = tf.keras.layers.Dense.__init__

            def _compat_dense_init(self, *args, **kwargs):
                kwargs.pop("quantization_config", None)
                return _orig_dense_init(self, *args, **kwargs)

            tf.keras.layers.Dense.__init__ = _compat_dense_init
            state["tf"] = tf
            state["tf_model"] = tf.keras.models.load_model(str(TF_MODEL_PATH))
            logger.info("Loaded TensorFlow model from %s", TF_MODEL_PATH)
        except Exception as exc:
            logger.warning("Failed to load TensorFlow model (%s): %s", TF_MODEL_PATH, exc)
    else:
        logger.info("TensorFlow model %s not found; tf_hybrid will fall back to rule_based.", TF_MODEL_PATH)
    yield
    state.clear()


# --- Preprocessing (PII Masking + Date/Time Normalization) ---
MONTH_MAP = {
    "jan": 1, "januari": 1, "feb": 2, "februari": 2, "peb": 2, "pebruari": 2,
    "mar": 3, "maret": 3, "apr": 4, "april": 4, "mei": 5, "jun": 6, "juni": 6,
    "jul": 7, "juli": 7, "agu": 8, "agst": 8, "agt": 8, "agustus": 8,
    "sep": 9, "sept": 9, "september": 9, "okt": 10, "oktober": 10,
    "nov": 11, "nop": 11, "november": 11, "nopember": 11, "des": 12, "desember": 12,
}
_PROTECTED_NAMES = {"gerry", "kartika", "pelanggan", "admin", "cs", "owner", "pemilik"}

_PHONE_MOBILE_RE = re.compile(r"(?<!\d)(?:\+62|62|0)[\s.\-]?8\d{1,3}(?:[\s.\-]?\d{2,4}){2,4}(?!\d)")
_PHONE_LANDLINE_RE = re.compile(r"(?<!\d)(?:\(0\d{2,3}\)|0\d{2,3})[\s.\-]\d{3,4}[\s.\-]?\d{3,4}(?!\d)")
_SPEAKER_HONORIFIC_RE = re.compile(
    r"(?m)^(\s*(?:Bu|Ibu|Pak|Bpk|Bapak|Kak|Mas|Mba|Mbak)\s+)([A-Za-z][A-Za-z'.-]*(?:\s+[A-Za-z][A-Za-z'.-]*)?)(\s*:)"
)
# "a.n."/"a/n" must contain a real "." or "/" between the letters; a bare "an" would match
# the start of ordinary words such as "Antar", "Anak" or "Antara".
_INLINE_CONTACT_RE = re.compile(
    r"(?i)(\ba\s*[./]\s*n\b\.?|\b(?:atas\s+nama|hubungi|kontak|cp|pic|nama\s+saya)\b)(\s*:?\s*)([A-Za-z][A-Za-z'.-]*(?:[ \t]+(?!yang|di|ke|utk|untuk|jam|tgl|tanggal|porsi|pax|orang|ya|pak|bu|kak|mau|pesan)[A-Za-z][A-Za-z'.-]*){0,2})"
)
# Self-introduction: "saya Budi Santoso" (capitalized name, avoiding verbs like "saya mau pesan")
_SELF_INTRO_RE = re.compile(
    r"\b([Ss]aya|[Aa]ku)\s+(?!(?:Mau|Ingin|Pesan|Butuh|Perlu|Tanya|Dari|Untuk|Utk|Pak|Bu|Kak)\b)([A-Z][a-zA-Z'.-]+(?:[ \t]+[A-Z][a-zA-Z'.-]+){0,2})\b"
)
_TIME_EXPLICIT_RE = re.compile(
    r"(?i)\b(?:jam|pukul|pkl)\s*(\d{1,2})(?:[.:](\d{2}))?(?:\s*an)?(?:\s*(pagi|siang|sore|malam|malem|wib))?\b"
)
_TIME_DOT_RE = re.compile(r"(?<!\d)(\d{1,2})\.(\d{2})(?:\s*wib)?\b", re.IGNORECASE)
_DATE_DMY_NUM_RE = re.compile(r"(?<!\d)(\d{1,2})[/\-](\d{1,2})(?:[/\-](\d{2,4}))?(?!\d)")
_DATE_D_MONTH_RE = re.compile(
    r"(?i)(?<!\d)(\d{1,2})\s+(" + "|".join(sorted(MONTH_MAP.keys(), key=len, reverse=True)) + r")(?:\s+(\d{4}))?\b"
)
_DATE_TGL_ONLY_RE = re.compile(r"(?i)\b(?:tgl|tanggal)\s*(\d{1,2})\b")
_RELATIVE_DATE_RE = re.compile(r"(?i)\b(hari\s+ini|besok|lusa)\b")


@dataclass
class PreprocessResult:
    sanitized_text: str
    normalized_text: str
    reference_date: str
    phone_masked_count: int = 0
    name_masked_count: int = 0
    normalized_dates: list[str] = field(default_factory=list)
    normalized_times: list[str] = field(default_factory=list)


def resolve_reference_date(ref_date: str | None, tz_name: str = "Asia/Jakarta") -> date:
    if ref_date:
        return date.fromisoformat(ref_date)
    try:
        return datetime.now(ZoneInfo(tz_name)).date()
    except ZoneInfoNotFoundError:
        return datetime.now(timezone(timedelta(hours=7))).date()


def mask_pii(text: str) -> tuple[str, int, int]:
    phone_count, name_count = 0, 0

    def _sub_phone(m: re.Match[str]) -> str:
        nonlocal phone_count
        if len(re.sub(r"\D", "", m.group(0))) < 9:
            return m.group(0)
        phone_count += 1
        return "[NOMOR_DISAMARKAN]"

    masked = _PHONE_MOBILE_RE.sub(_sub_phone, text)
    masked = _PHONE_LANDLINE_RE.sub(_sub_phone, masked)

    def _sub_speaker(m: re.Match[str]) -> str:
        nonlocal name_count
        if m.group(2).strip().lower().split()[0] in _PROTECTED_NAMES:
            return m.group(0)
        name_count += 1
        return f"{m.group(1)}[NAMA_DISAMARKAN]{m.group(3)}"

    masked = _SPEAKER_HONORIFIC_RE.sub(_sub_speaker, masked)

    def _sub_inline(m: re.Match[str]) -> str:
        nonlocal name_count
        first = m.group(3).strip().lower().split()[0]
        if first in _PROTECTED_NAMES or first in {"[nama_disamarkan]", "[nomor_disamarkan]"}:
            return m.group(0)
        name_count += 1
        return f"{m.group(1)}{m.group(2)}[NAMA_DISAMARKAN]"

    masked = _INLINE_CONTACT_RE.sub(_sub_inline, masked)

    def _sub_self_intro(m: re.Match[str]) -> str:
        nonlocal name_count
        first = m.group(2).strip().lower().split()[0]
        if first in _PROTECTED_NAMES:
            return m.group(0)
        name_count += 1
        return f"{m.group(1)} [NAMA_DISAMARKAN]"

    masked = _SELF_INTRO_RE.sub(_sub_self_intro, masked)
    return masked, phone_count, name_count


def _safe_date(y: int, m: int, d: int) -> date | None:
    try:
        return date(y, m, d)
    except ValueError:
        return None


_TAG_AHEAD_RE = re.compile(r"\s*\[(?:\d{4}-\d{2}-\d{2}|\d{2}:\d{2})\]")


def _already_tagged(m: re.Match[str]) -> bool:
    """True when a match sits inside an inserted ``[...]`` tag or is already followed by one.

    Later passes run on the output of earlier ones, so without this guard ``11 Januari 2027
    [2027-01-11]`` gets ``01-11`` re-tagged as a numeric date and ``jam 11.30 [11:30]`` gets a
    second ``[11:30]``.
    """
    s, start = m.string, m.start()
    if s.rfind("[", 0, start) > s.rfind("]", 0, start):
        return True
    return _TAG_AHEAD_RE.match(s, m.end()) is not None


def normalize_dates_and_times(text: str, ref: date) -> tuple[str, list[str], list[str]]:
    found_dates: list[str] = []
    found_times: list[str] = []

    def _sub_d_month(m: re.Match[str]) -> str:
        day, month = int(m.group(1)), MONTH_MAP[m.group(2).lower()]
        year = int(m.group(3)) if m.group(3) else ref.year
        if not m.group(3) and month < ref.month and (ref.month - month) >= 6:
            year += 1
        d = _safe_date(year, month, day)
        if not d:
            return m.group(0)
        iso = d.isoformat()
        if iso not in found_dates:
            found_dates.append(iso)
        return f"{m.group(0)} [{iso}]"

    out = _DATE_D_MONTH_RE.sub(_sub_d_month, text)

    def _sub_dmy_num(m: re.Match[str]) -> str:
        if _already_tagged(m):
            return m.group(0)
        day, month = int(m.group(1)), int(m.group(2))
        if m.group(3):
            yr = int(m.group(3))
            year = 2000 + yr if yr < 100 else yr
        else:
            year = ref.year + (1 if month < ref.month and (ref.month - month) >= 6 else 0)
        d = _safe_date(year, month, day)
        if not d:
            return m.group(0)
        iso = d.isoformat()
        if iso not in found_dates:
            found_dates.append(iso)
        return f"{m.group(0)} [{iso}]"

    out = _DATE_DMY_NUM_RE.sub(_sub_dmy_num, out)

    def _sub_tgl_only(m: re.Match[str]) -> str:
        tail = out[m.end():m.end() + 15].lstrip()
        if tail.startswith("[") or any(tail.lower().startswith(k) for k in MONTH_MAP):
            return m.group(0)
        day = int(m.group(1))
        if day < ref.day:
            year, month = (ref.year + (1 if ref.month == 12 else 0), 1 if ref.month == 12 else ref.month + 1)
        else:
            year, month = ref.year, ref.month
        d = _safe_date(year, month, day)
        if not d:
            return m.group(0)
        iso = d.isoformat()
        if iso not in found_dates:
            found_dates.append(iso)
        return f"{m.group(0)} [{iso}]"

    out = _DATE_TGL_ONLY_RE.sub(_sub_tgl_only, out)

    def _sub_rel(m: re.Match[str]) -> str:
        w = m.group(1).lower().replace("  ", " ")
        delta = 0 if "hari" in w else (1 if w == "besok" else 2)
        iso = (ref + timedelta(days=delta)).isoformat()
        if iso not in found_dates:
            found_dates.append(iso)
        return f"{m.group(0)} [{iso}]"

    out = _RELATIVE_DATE_RE.sub(_sub_rel, out)

    def _sub_time_explicit(m: re.Match[str]) -> str:
        h = int(m.group(1))
        mn = int(m.group(2)) if m.group(2) else 0
        p = (m.group(3) or "").lower()
        if p in ("sore", "malam", "malem") and 1 <= h <= 11:
            h += 12
        elif p == "siang" and 1 <= h <= 5:
            h += 12
        elif p == "pagi" and h == 12:
            h = 0
        if not (0 <= h <= 23 and 0 <= mn <= 59):
            return m.group(0)
        hhmm = f"{h:02d}:{mn:02d}"
        if hhmm not in found_times:
            found_times.append(hhmm)
        return f"{m.group(0)} [{hhmm}]"

    out = _TIME_EXPLICIT_RE.sub(_sub_time_explicit, out)

    def _sub_time_dot(m: re.Match[str]) -> str:
        if _already_tagged(m):
            return m.group(0)
        h, mn = int(m.group(1)), int(m.group(2))
        if h > 23 or mn > 59:
            return m.group(0)
        hhmm = f"{h:02d}:{mn:02d}"
        if hhmm not in found_times:
            found_times.append(hhmm)
        return f"{m.group(0)} [{hhmm}]"

    out = _TIME_DOT_RE.sub(_sub_time_dot, out)
    return out, found_dates, found_times


def preprocess_chat(raw_chat: str, reference_date: str | None = None) -> PreprocessResult:
    ref = resolve_reference_date(reference_date)
    sanitized, p_cnt, n_cnt = mask_pii(raw_chat.strip())
    normalized, dates, times = normalize_dates_and_times(sanitized, ref)
    return PreprocessResult(sanitized, normalized, ref.isoformat(), p_cnt, n_cnt, dates, times)


# --- Pydantic Schemas ---
SourceChannel = Literal["whatsapp", "tiktok", "langsung", "lainnya"]
MealPeriod = Literal["pagi", "siang", "malam"]
ServingStyle = Literal["prasmanan", "nasi_kotak", "lainnya"]


class ParseOrderChatRequest(BaseModel):
    raw_chat: str = Field(..., max_length=8000, examples=["Halo Pak Gerry, pesan 50 nasi kotak buat besok siang jam 12.00 di Gedung Serbaguna. Menu: nasi putih, ayam bakar, sambal."])
    reference_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$", examples=["2026-12-17"])
    source_channel_hint: SourceChannel | None = None
    parser_mode: Literal["auto", "rule_based", "tf_hybrid", "llm"] | None = None

    @field_validator("reference_date")
    @classmethod
    def validate_reference_date(cls, v: str | None) -> str | None:
        if v is not None:
            try:
                date.fromisoformat(v)
            except ValueError as exc:
                raise ValueError("reference_date harus tanggal kalender valid YYYY-MM-DD") from exc
        return v


class DraftMenuItem(BaseModel):
    item_name: str = Field(..., min_length=1, max_length=180)
    quantity: float | None = Field(default=None, ge=0.01, le=99999999.99)
    quantity_unit: str | None = Field(default=None, max_length=24)
    sort_order: int = Field(default=1, ge=1, le=32767)
    notes: str | None = Field(default=None, max_length=2000)


class DraftOrderService(BaseModel):
    service_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    meal_period: MealPeriod | None = None
    ready_time: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    portion_count: int | None = Field(default=None, ge=1, le=2147483647)
    serving_style: ServingStyle | None = None
    package_name: str | None = Field(default=None, max_length=120)
    unit_price: int | None = Field(default=None, ge=0)
    service_amount: int | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=2000)
    menu_items: list[DraftMenuItem] = Field(default_factory=list)


class DraftOrder(BaseModel):
    event_label: str | None = Field(default=None, max_length=160)
    source_channel: SourceChannel | None = None
    delivery_address: str | None = Field(default=None, max_length=500)
    total_amount: int | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=2000)
    services: list[DraftOrderService] = Field(default_factory=list)


class ParseOrderChatResponse(BaseModel):
    outcome: Literal["parsed", "empty_input", "needs_clarification"]
    uncertain_fields: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    draft: DraftOrder | None = None


class DsParseRequest(BaseModel):
    text: str = Field(..., max_length=8000, examples=["Pesan 50 porsi nasi kotak besok siang"])
    reference_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$", examples=["2026-12-17"])
    parser_mode: Literal["auto", "rule_based", "tf_hybrid", "llm"] | None = None

    @field_validator("reference_date")
    @classmethod
    def validate_reference_date(cls, v: str | None) -> str | None:
        if v is not None:
            try:
                date.fromisoformat(v)
            except ValueError as exc:
                raise ValueError("reference_date harus tanggal kalender valid YYYY-MM-DD") from exc
        return v


class DsOrderItem(BaseModel):
    tanggal: str | None = None
    jadwal_makan: MealPeriod | None = None
    menu: list[str] | None = None
    jumlah_porsi: int | None = None
    alamat: str | None = None
    nominal: int | None = None


class DsParseResponse(BaseModel):
    orders: list[DsOrderItem] = Field(default_factory=list)


MEAL_PERIOD_ORDER = {"pagi": 0, "siang": 1, "malam": 2, None: 3}

UNCERTAIN_FIELD_PATTERN = re.compile(
    r"^(?:event_label|source_channel|delivery_address|total_amount|notes"
    r"|services\[\d+\]\.(?:service_date|meal_period|ready_time|portion_count|serving_style"
    r"|package_name|unit_price|service_amount|notes"
    r"|menu_items\[\d+\]\.(?:item_name|quantity|quantity_unit|notes)))$"
)
_SERVICE_IDX_PREFIX_RE = re.compile(r"^services\[(\d+)\](.*)$")


def normalize_meal_period(value: str | None) -> str | None:
    if not value:
        return None
    v = value.strip().lower()
    if v in ("pagi", "sarapan", "subuh"):
        return "pagi"
    if v in ("siang", "makan siang", "lunch"):
        return "siang"
    if v in ("malam", "malem", "makan malam", "dinner"):
        return "malam"
    return None


def finalize_parse_response(
    draft: DraftOrder | None,
    *,
    source_channel_hint: SourceChannel | None = None,
    extra_uncertain: list[str] | None = None,
    extra_warnings: list[str] | None = None,
) -> ParseOrderChatResponse:
    if draft is None or not draft.services:
        return ParseOrderChatResponse(
            outcome="needs_clarification",
            uncertain_fields=[],
            warnings=extra_warnings or ["Chat tidak memuat detail pesanan yang dapat dikenali."],
            draft=None,
        )
    if source_channel_hint and draft.source_channel is None:
        draft.source_channel = source_channel_hint

    # Sort services deterministically while tracking index mapping for uncertain_fields
    indexed = sorted(
        enumerate(draft.services),
        key=lambda pair: (pair[1].service_date or "9999-99-99", MEAL_PERIOD_ORDER.get(pair[1].meal_period, 3)),
    )
    old_to_new = {old_idx: new_idx for new_idx, (old_idx, _) in enumerate(indexed)}
    draft.services = [svc for _, svc in indexed]
    for svc in draft.services:
        for idx, item in enumerate(svc.menu_items, start=1):
            item.sort_order = idx

    uncertain: list[str] = []
    for raw_f in extra_uncertain or []:
        if not isinstance(raw_f, str):
            continue
        f = raw_f.strip()
        m = _SERVICE_IDX_PREFIX_RE.match(f)
        if m:
            old_idx = int(m.group(1))
            if old_idx not in old_to_new:
                continue
            f = f"services[{old_to_new[old_idx]}]{m.group(2)}"
        if UNCERTAIN_FIELD_PATTERN.match(f) and f not in uncertain:
            uncertain.append(f)

    warnings = list(extra_warnings or [])

    def _mark(f: str, w: str) -> None:
        if UNCERTAIN_FIELD_PATTERN.match(f) and f not in uncertain:
            uncertain.append(f)
        if w not in warnings:
            warnings.append(w)

    if not draft.delivery_address:
        _mark("delivery_address", "Alamat pengiriman belum disebutkan di chat, mohon isi manual.")
    for i, svc in enumerate(draft.services):
        if not svc.service_date:
            _mark(f"services[{i}].service_date", f"Tanggal layanan jadwal ke-{i + 1} belum jelas.")
        if not svc.meal_period:
            _mark(f"services[{i}].meal_period", f"Jadwal makan jadwal ke-{i + 1} belum jelas atau ambigu.")
        if not svc.portion_count:
            _mark(f"services[{i}].portion_count", f"Jumlah porsi jadwal ke-{i + 1} belum jelas.")

    # service_amount = portion_count × unit_price, but only when the result is backed by the chat:
    # every service amount is then known and they add up to the total written in the chat. Otherwise
    # it stays null (the AI never invents nominal values that were not written).
    if draft.total_amount is not None:
        amounts = [
            svc.service_amount if svc.service_amount is not None
            else (svc.portion_count * svc.unit_price if svc.portion_count and svc.unit_price is not None else None)
            for svc in draft.services
        ]
        if all(a is not None for a in amounts) and sum(a for a in amounts if a is not None) == draft.total_amount:
            for svc, amount in zip(draft.services, amounts):
                svc.service_amount = amount
    if draft.total_amount is None:
        _mark("total_amount", "Total nominal belum disebutkan di chat, mohon isi manual.")

    return ParseOrderChatResponse(outcome="parsed", uncertain_fields=uncertain, warnings=warnings, draft=draft)


def to_ds_orders(resp: ParseOrderChatResponse) -> list[DsOrderItem]:
    if resp.draft is None:
        return []
    return [
        DsOrderItem(
            tanggal=svc.service_date,
            jadwal_makan=svc.meal_period,
            menu=[m.item_name for m in svc.menu_items] if svc.menu_items else None,
            jumlah_porsi=svc.portion_count,
            alamat=resp.draft.delivery_address,
            nominal=svc.service_amount if svc.service_amount is not None else resp.draft.total_amount,
        )
        for svc in resp.draft.services
    ]


# --- Parsers: Rule-Based, TensorFlow Hybrid, OpenRouter ---
_ISO_DATE_TAG_RE = re.compile(r"\[(\d{4}-\d{2}-\d{2})\]")
_HHMM_TAG_RE = re.compile(r"\[([01]\d|2[0-3]):([0-5]\d)\]")
_MEAL_PERIOD_RE = re.compile(r"(?i)\b(sarapan|pagi|makan\s+siang|siang|makan\s+malam|malam|malem)\b")
_SORE_RE = re.compile(r"(?i)\b(?:sore|1[5-7]:\d{2})\b")
_PORTION_RE = re.compile(
    r"(?i)(?:(sekitar|kira-kira|kurang\s+lebih|±|~)\s*)?(\d{1,6})(?:an)?\s*(?:porsi|pax|orang|org|kotak|box|dus|bungkus|bks)\b"
)
_APPROX_PORTION_RE = re.compile(
    r"(?i)(?:sekitar|kira-kira|±|~)\s*(\d{1,6})an\b|\b(\d{1,6})an\s*(?:porsi|pax|orang|org)\b"
)
_SERVING_STYLE_RE = re.compile(r"(?i)\b(prasmanan|buffet|nasi[\s_]?kotak|nasi\s+box|kotak|box|dus)\b")
_PACKAGE_RE = re.compile(r"(?i)\b(paket\s+[A-Za-z0-9]+(?:\s+[A-Za-z]+)?)\b")
_UNIT_PRICE_RE = re.compile(
    r"(?i)(?:rp\.?\s*)?(\d+(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)?\s*(?:/|\s*per\s*)(?:porsi|pax|kotak|box|org|orang)\b"
)
_TOTAL_AMOUNT_RE = re.compile(
    r"(?i)\b(?:total(?:\s+harga|\s+nominal|\s+bayar)?|semua(?:nya)?|jadi(?:nya)?)\s*:?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)?\b"
    r"(?!\s*(?:porsi|pax|orang|org|kotak|box|dus|bungkus|bks|peserta|tamu)\b)"
)
_ADDRESS_RE = re.compile(r"(?im)(?:alamat(?:\s+pengiriman)?|lokasi|kirim\s+ke|antar\s+ke|diantar\s+ke)\s*:?\s*([^\n]+)")
# Abbreviations whose "." is part of the address, not the end of the sentence.
_ADDRESS_ABBR = r"\b(?:jl|jln|no|gg|kav|blk|kec|kel|kab|kota|rt|rw)\."
_JL_ADDRESS_RE = re.compile(
    r"(?im)\b((?:Gedung|Aula|Masjid|Sekolah|Kantor|Hotel|Jl\.|Jln\.|Jalan)\s+(?:" + _ADDRESS_ABBR + r"|[^\n.;]){3,300})"
)
_EVENT_RE = re.compile(r"(?im)\b(?:acara|event|untuk\s+acara|buat\s+acara)\s*:?\s*([A-Za-z0-9 \t/-]{3,60})")
_EVENT_TRAILING_PARTICLES_RE = re.compile(r"(?i)(?:\s+(?:ya|yaa|yah|kak|ka|nih|dong|deh|sih|pak|bu|mas|mbak|ok|oke))+\s*$")
# Inline menu mention ("menu: nasi, ayam", "menunya nasi kuning"). "isinya"/"lauk" only count
# as a header when followed by a colon, so "sambal dipisah dari lauk." is not a menu.
_MENU_LINE_RE = re.compile(
    r"(?im)(?:(?:menu(?:\s*nya)?|daftar\s+menu)\s*:?\s*|(?:isinya|lauk(?:\s*nya)?)\s*:\s*)([^\n]+)"
)
# Menu header at the start of a line, e.g. "Menu per kotak:", "1. Menu Sabtu Siang paket 30rb",
# "Pelanggan: Menu Prasmanan". The list items follow on bullet/numbered lines.
_MENU_HEADER_RE = re.compile(
    r"(?i)^(?:[A-Za-z][A-Za-z .'\[\]_-]{0,30}:\s*)?(?:\d{1,2}[.)]\s*)?(?:daftar\s+)?(?:menu(?:\s*nya)?|isi(?:\s*nya)?|lauk(?:\s*nya)?)\b(?P<rest>.*)$"
)
_BULLET_RE = re.compile(r"^\s*(?:[-•*·]|\d{1,2}[.)])\s+(?P<item>\S.*)$")
_QTY_UNITS = (
    r"porsi|pax|ekor|kg|gr|gram|buah|bh|pcs|potong|ptg|cup|gelas|botol|btl|kotak|box|dus|bungkus|bks"
    r"|loyang|nampan|liter|ltr|lembar|biji|tusuk|mangkok|piring|pack|paket"
)
_ITEM_QTY_RE = re.compile(r"(?i)^(\d+(?:[.,]\d{1,2})?)\s*(" + _QTY_UNITS + r")\s+(.+)$")
_ITEM_TRAILING_QTY_RE = re.compile(r"(?i)^(.+?)\s+(\d+(?:[.,]\d{1,2})?)\s*(" + _QTY_UNITS + r")\.?$")
_MENU_SEPARATORS = re.compile(r"\s*(?:\||,|\+|\bdan\b)\s*")
_NOTE_LINE_RE = re.compile(r"(?im)^[ \t]*catatan(?:[ \t]+(?P<kind>[A-Za-z]+))?[ \t]*:[ \t]*(?P<text>\S[^\n]*)$")
_KITCHEN_NOTE_KINDS = {"dapur", "kitchen", "masak", "koki"}
_CATATAN_LINE_RE = re.compile(r"(?i)^\s*catatan\b")
_LABELLED_PORTION_RE = re.compile(
    r"(?i)\b(?:jumlah|jml|total)(?:\s+(?P<label_unit>porsi|pax|orang|org|peserta|tamu|kotak|box))?\s*:?\s*"
    r"(?P<n>\d{1,6})(?:an)?(?:\s*(?P<unit>porsi|pax|orang|org|kotak|box|dus|bungkus|bks)\b)?"
)


def _parse_rupiah(num_str: str, unit: str | None) -> int | None:
    cleaned, u = num_str.strip(), (unit or "").lower()
    if u in ("rb", "ribu", "k"):
        return int(round(float(cleaned.replace(",", ".")) * 1_000))
    if u in ("jt", "juta"):
        return int(round(float(cleaned.replace(",", ".")) * 1_000_000))
    digits = re.sub(r"[.,](?=\d{3}\b)", "", cleaned)
    try:
        v = int(float(digits.replace(",", ".")))
        return v if v >= 0 else None
    except ValueError:
        return None


_NORMALIZED_TAG_RE = re.compile(r"\s*\[(?:\d{4}-\d{2}-\d{2}|\d{2}:\d{2})\]")


def _strip_tags(text: str) -> str:
    return _NORMALIZED_TAG_RE.sub("", text)


def _menu_header_lists(text: str) -> list[str]:
    """Item lists under a "Menu…" header: the inline part after its colon plus following bullets."""
    lists: list[str] = []
    lines = text.splitlines()
    for i, line in enumerate(lines):
        hm = _MENU_HEADER_RE.match(line.strip())
        if not hm:
            continue
        found: list[str] = []
        inline = re.match(r"^[^:\[]*:\s*(.*)$", hm.group("rest"))
        if inline and inline.group(1).strip():
            found.append(inline.group(1).strip())
        for nxt in lines[i + 1:]:
            bm = _BULLET_RE.match(nxt)
            if not bm:
                break
            found.append(bm.group("item").strip())
        lists.extend(found)
    return lists


def _parse_menu_part(part: str) -> tuple[str, float | None, str | None]:
    qm = _ITEM_QTY_RE.match(part)
    if qm:
        return qm.group(3).strip(), round(float(qm.group(1).replace(",", ".")), 2), qm.group(2).lower()
    tm = _ITEM_TRAILING_QTY_RE.match(part)
    if tm:
        return tm.group(1).strip(), round(float(tm.group(2).replace(",", ".")), 2), tm.group(3).lower()
    return part, None, None


def _extract_menu_items(text: str) -> list[DraftMenuItem]:
    text = "\n".join(ln for ln in text.splitlines() if not _CATATAN_LINE_RE.match(ln))
    candidates = _menu_header_lists(text)
    if not candidates:
        candidates = [m.group(1).strip() for m in _MENU_LINE_RE.finditer(text)]
    if not candidates:
        candidates = [ln.strip() for ln in text.splitlines() if "|" in ln and len(ln.split("|")) >= 2]
    items: list[DraftMenuItem] = []
    seen: set[str] = set()
    for raw_list in candidates:
        raw_list = _strip_tags(raw_list)
        raw_list = re.split(r"(?i)\b(?:jam|pukul|tgl|tanggal|rp\.?|total|alamat)\b", raw_list)[0].strip()
        for part in [p.strip(" .;-") for p in _MENU_SEPARATORS.split(raw_list) if p.strip(" .;-")]:
            if len(part) < 2 or len(part) > 180:
                continue
            name, qty, qty_unit = _parse_menu_part(part)
            if not name:
                continue
            name = "Nasi putih" if name.lower() == "nasi" else name[0].upper() + name[1:]
            if name.lower() not in seen:
                seen.add(name.lower())
                items.append(DraftMenuItem(item_name=name[:180], quantity=qty, quantity_unit=qty_unit, sort_order=len(items) + 1))
    return items


def _extract_portion(text: str) -> tuple[int | None, bool, list[int]]:
    """Return (portion_count, is_approximate, distinct candidate values).

    Preference: a labelled count ("Jumlah: 80 porsi", "Jumlah Pax 40", "Total porsi 80"), then counts on
    ordinary lines, then counts on bullet/numbered lines (usually per-item quantities). "Catatan …"
    lines never count, so "Catatan dapur: 10 porsi tidak pedas" cannot override the order size.
    """
    lines = [ln for ln in text.splitlines() if not _CATATAN_LINE_RE.match(ln)]
    labelled: list[tuple[int, bool]] = []
    plain: list[tuple[int, bool]] = []
    bullet: list[tuple[int, bool]] = []
    for ln in lines:
        for lm in _LABELLED_PORTION_RE.finditer(ln):
            if lm.group("label_unit") or lm.group("unit"):
                labelled.append((int(lm.group("n")), re.search(r"(?i)\d+an\b", lm.group(0)) is not None))
        bucket = bullet if _BULLET_RE.match(ln) else plain
        for pm in _PORTION_RE.finditer(ln):
            bucket.append((int(pm.group(2)), bool(pm.group(1)) or "an " in pm.group(0).lower()))
    tier = [c for c in (labelled or plain or bullet) if 1 <= c[0] <= 2147483647]
    if not tier:
        return None, False, []
    value, approx = tier[-1]
    distinct = sorted({v for v, _ in tier})
    return value, approx, distinct


def _split_sessions(normalized_text: str) -> list[str]:
    lines = [ln.strip() for ln in re.split(r"\n|\s*\|\s*(?=Paket\s+[A-Z])", normalized_text) if ln.strip()]
    blocks, current, cur_date, cur_meal = [], [], None, None
    for ln in lines:
        dm, mm = _ISO_DATE_TAG_RE.search(ln), _MEAL_PERIOD_RE.search(ln)
        ld = dm.group(1) if dm else None
        lm = normalize_meal_period(mm.group(1)) if mm else None
        if current and ((ld and cur_date and ld != cur_date) or (lm and cur_meal and lm != cur_meal)):
            blocks.append(current)
            current, cur_date, cur_meal = [ln], ld or cur_date, lm
        else:
            current.append(ln)
            cur_date = cur_date or ld
            cur_meal = cur_meal or lm
    if current:
        blocks.append(current)
    return ["\n".join(b) for b in blocks]


def parse_with_rules(prep: PreprocessResult, *, source_channel_hint: SourceChannel | None = None) -> ParseOrderChatResponse:
    if not prep.normalized_text.strip():
        return ParseOrderChatResponse(outcome="empty_input", warnings=["Teks chat kosong."], draft=None)

    extra_uncertain, extra_warnings = [], []
    addr_m = _ADDRESS_RE.search(prep.sanitized_text) or _JL_ADDRESS_RE.search(prep.sanitized_text)
    delivery_address = (addr_m.group(1).strip(" .")[:500] or None) if addr_m else None
    ev_m = _EVENT_RE.search(prep.sanitized_text)
    event_label = None
    if ev_m:
        event_label = _EVENT_TRAILING_PARTICLES_RE.sub("", ev_m.group(1).strip(" .,\n")).strip(" .,")[:160] or None
    tot_m = _TOTAL_AMOUNT_RE.search(prep.sanitized_text)
    total_amount = _parse_rupiah(tot_m.group(1), tot_m.group(2)) if tot_m else None
    order_notes = [
        nm.group("text").strip().rstrip(" .")
        for nm in _NOTE_LINE_RE.finditer(prep.sanitized_text)
        if (nm.group("kind") or "").lower() not in _KITCHEN_NOTE_KINDS
    ]
    notes = "; ".join(n for n in order_notes if n)[:2000] or None

    blocks = _split_sessions(prep.normalized_text) or [prep.normalized_text]
    default_date = prep.normalized_dates[0] if len(prep.normalized_dates) == 1 else None
    services = []

    for idx, full_block in enumerate(blocks):
        kitchen_notes = [
            _strip_tags(nm.group("text")).strip().rstrip(" .")
            for nm in _NOTE_LINE_RE.finditer(full_block)
            if (nm.group("kind") or "").lower() in _KITCHEN_NOTE_KINDS
        ]
        service_notes = "; ".join(n for n in kitchen_notes if n)[:2000] or None
        # Notes are free text for the kitchen/owner: never read order fields out of them.
        block = "\n".join(ln for ln in full_block.splitlines() if not _CATATAN_LINE_RE.match(ln))
        dm = _ISO_DATE_TAG_RE.search(block)
        svc_date = dm.group(1) if dm else default_date
        tm = _HHMM_TAG_RE.search(block)
        ready_time = f"{tm.group(1)}:{tm.group(2)}" if tm else None
        mm = _MEAL_PERIOD_RE.search(block)
        meal_period = normalize_meal_period(mm.group(1)) if mm else None
        if meal_period is None and _SORE_RE.search(block):
            extra_warnings.append(f"Waktu sore pada jadwal ke-{idx + 1} ambigu (siang/malam).")

        portion_count, is_approx, portion_values = _extract_portion(block)
        if len(portion_values) > 1:
            extra_uncertain.append(f"services[{idx}].portion_count")
            extra_warnings.append(
                f"Jumlah porsi jadwal ke-{idx + 1} disebut lebih dari satu nilai "
                f"({', '.join(str(v) for v in portion_values)}); mohon verifikasi."
            )
        if portion_count is None:
            am = _APPROX_PORTION_RE.search(block)
            if am:
                portion_count, is_approx = int(am.group(1) or am.group(2)), True
        if is_approx and portion_count is not None:
            extra_uncertain.append(f"services[{idx}].portion_count")
            extra_warnings.append(f"Jumlah porsi jadwal ke-{idx + 1} ({portion_count}) perkiraan.")

        ss_m = _SERVING_STYLE_RE.search(block)
        serving_style = ("prasmanan" if ("prasmanan" in ss_m.group(1).lower() or "buffet" in ss_m.group(1).lower()) else "nasi_kotak") if ss_m else None
        pkg_m = _PACKAGE_RE.search(block)
        package_name = (pkg_m.group(1).strip()[:120] or None) if pkg_m else None
        up_m = list(_UNIT_PRICE_RE.finditer(block))
        unit_price = _parse_rupiah(up_m[-1].group(1), up_m[-1].group(2)) if up_m else None
        menu_items = _extract_menu_items(block)

        if any([svc_date, meal_period, portion_count, serving_style, package_name, menu_items, unit_price]):
            services.append(DraftOrderService(
                service_date=svc_date, meal_period=meal_period, ready_time=ready_time,  # type: ignore[arg-type]
                portion_count=portion_count, serving_style=serving_style,  # type: ignore[arg-type]
                package_name=package_name, unit_price=unit_price, notes=service_notes, menu_items=menu_items,
            ))

    draft = DraftOrder(
        event_label=event_label, source_channel=source_channel_hint, delivery_address=delivery_address,
        total_amount=total_amount, notes=notes, services=services,
    )
    return finalize_parse_response(draft, source_channel_hint=source_channel_hint, extra_uncertain=extra_uncertain, extra_warnings=extra_warnings)


def predict_meal_with_tf(text: str, conf_threshold: float = 0.55) -> str | None:
    tf_mod = state.get("tf")
    tf_model = state.get("tf_model")
    if tf_model is None or tf_mod is None:
        return None
    probs = tf_model.predict(tf_mod.constant([text], dtype=tf_mod.string), verbose=0)[0]
    best_idx = int(np.argmax(probs))
    label = MEAL_LABELS[best_idx]
    if label == "tidak_disebut" or float(probs[best_idx]) < conf_threshold:
        return None
    return label


def parse_with_tf_hybrid(prep: PreprocessResult, *, source_channel_hint: SourceChannel | None = None) -> ParseOrderChatResponse:
    res = parse_with_rules(prep, source_channel_hint=source_channel_hint)
    blocks = _split_sessions(prep.normalized_text)
    if state.get("tf_model") is not None and res.draft and res.draft.services:
        changed = False
        for i, svc in enumerate(res.draft.services):
            if svc.meal_period is None:
                sesi_txt = f"sesi_{i + 1} " + (blocks[i] if i < len(blocks) else prep.normalized_text)
                pred_meal = predict_meal_with_tf(sesi_txt)
                if pred_meal is not None:
                    svc.meal_period = pred_meal  # type: ignore[assignment]
                    changed = True
                    res.warnings.append(f"Jadwal makan ke-{i + 1} diprediksi model TensorFlow ({pred_meal}), mohon verifikasi.")
        if changed:
            res = finalize_parse_response(
                res.draft,
                source_channel_hint=source_channel_hint,
                extra_uncertain=res.uncertain_fields,
                extra_warnings=res.warnings,
            )
    return res


class AiQuotaExceededError(Exception):
    """OpenRouter answered HTTP 429 (daily free-tier limit, per-minute limit or provider congestion)."""


class AiServiceUnavailableError(Exception):
    """Any other OpenRouter failure (auth, network, 5xx, empty or invalid output, missing API key)."""


class AiCreditsExhaustedError(AiServiceUnavailableError):
    """OpenRouter answered HTTP 402: the account has insufficient credits."""


_RATE_LIMIT_HEADERS = ("retry-after", "x-ratelimit-limit", "x-ratelimit-remaining", "x-ratelimit-reset")
_LOG_TEXT_LIMIT = 300


def _log_safe(value: object) -> str | None:
    """Short, secret-free string for logs. Never pass chat text (raw or masked) here."""
    if value is None:
        return None
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, default=str)
    for secret in (OPENROUTER_API_KEY, INTERNAL_KEY):
        if secret:
            text = text.replace(secret, "***")
    return text[:_LOG_TEXT_LIMIT]


def _openrouter_error_body(body: object) -> dict:
    """Pull OpenRouter's ``error.message`` / ``error.code`` / ``error.metadata`` out of a response body."""
    if not isinstance(body, dict):
        return {}
    err = body.get("error", body)
    if not isinstance(err, dict):
        return {}
    details: dict = {"error_message": _log_safe(err.get("message")), "error_code": err.get("code")}
    metadata = err.get("metadata")
    if isinstance(metadata, dict):
        details["provider"] = _log_safe(metadata.get("provider_name"))
        details["upstream_error"] = _log_safe(metadata.get("raw"))
    return details


def _log_openrouter_failure(reason: str, *, exc: BaseException | None = None, body: object = None) -> None:
    """One WARNING line per OpenRouter failure so Railway logs show *why* the fallback ran.

    Logs exception class, HTTP status, OpenRouter's error message / provider / upstream error,
    the configured model and rate-limit headers. Never logs the API key, the internal key or chat text.
    """
    details: dict = {"reason": reason, "model": OPENROUTER_MODEL}
    if exc is not None:
        details["error_class"] = type(exc).__name__
        details["status"] = getattr(exc, "status_code", None)
        if isinstance(exc, openai.APIStatusError):
            details.update(_openrouter_error_body(exc.body))
            if isinstance(exc.body, str):  # non-JSON error page
                details["error_message"] = _log_safe(exc.body)
            headers = exc.response.headers
            rate = {h: headers.get(h) for h in _RATE_LIMIT_HEADERS if headers.get(h) is not None}
            if rate:
                details["rate_limit_headers"] = rate
        else:
            details["error_message"] = _log_safe(str(exc))
    if body is not None:
        details.update(_openrouter_error_body(body))
    logger.warning("OpenRouter failure: %s", json.dumps({k: v for k, v in details.items() if v is not None}, ensure_ascii=False))


def _classify_openrouter_exception(exc: Exception) -> Exception:
    """Map an OpenAI SDK exception to the service's error types by type/HTTP status, never by message text."""
    status_code = exc.status_code if isinstance(exc, openai.APIStatusError) else None
    if isinstance(exc, openai.RateLimitError) or status_code == 429:
        return AiQuotaExceededError("Batas pemakaian OpenRouter tercapai (HTTP 429).")
    if status_code == 402:
        return AiCreditsExhaustedError("Kredit OpenRouter tidak mencukupi (HTTP 402).")
    if status_code in (401, 403):
        return AiServiceUnavailableError(f"OpenRouter menolak kredensial (HTTP {status_code}).")
    suffix = f" (HTTP {status_code})" if status_code else ""
    return AiServiceUnavailableError(f"OpenRouter tidak dapat dihubungi: {type(exc).__name__}{suffix}.")


_SYSTEM_PROMPT = """Kamu adalah asisten ekstraksi data pesanan katering untuk UMKM "Masakan Kartika".
Tugasmu membaca teks chat WhatsApp/TikTok yang SUDAH disamarkan (PII masked) dan dinormalisasi tanggal/jamnya (tag seperti [2026-12-15] atau [11:00]), lalu mengembalikan HANYA objek JSON valid tanpa markdown/penjelasan tambahan.

SKEMA JSON WAJIB:
{
  "event_label": string | null,
  "delivery_address": string | null,
  "total_amount": integer | null,
  "notes": string | null,
  "services": [
    {
      "service_date": "YYYY-MM-DD" | null,
      "meal_period": "pagi" | "siang" | "malam" | null,
      "ready_time": "HH:MM" | null,
      "portion_count": integer | null,
      "serving_style": "prasmanan" | "nasi_kotak" | "lainnya" | null,
      "package_name": string | null,
      "unit_price": integer | null,
      "service_amount": integer | null,
      "notes": string | null,
      "menu_items": [
        { "item_name": string, "quantity": number | null, "quantity_unit": string | null, "notes": string | null }
      ]
    }
  ],
  "uncertain_fields": [string],
  "warnings": [string]
}

ATURAN KETAT:
1. DILARANG MENGARANG DATA: Jika field tidak ada di chat, isi null (atau [] untuk menu_items) dan masukkan nama field ke uncertain_fields.
2. MULTI-JADWAL: Pisahkan setiap tanggal dan jadwal makan (pagi/siang/malam) ke elemen services[] masing-masing. JANGAN menukar menu antar jadwal.
3. PEMETAAN meal_period: "sarapan"->"pagi", "makan siang"->"siang", "makan malam"->"malam". Jika hanya waktu sore ambigu ("jam 3 sore"/"15:00"), isi ready_time="15:00", meal_period=null, lalu catat di uncertain_fields & warnings.
4. REVISI: Jika ada revisi di chat (mis. "40 jadi 45"), ambil nilai TERAKHIR.
5. NOMINAL: Ubah "25k"/"28rb"/"2,4jt" ke integer rupiah. JANGAN mengalikan portion_count * unit_price sendiri jika total tidak tertulis eksplisit.
6. MENU: "nasi" berdiri sendiri -> "Nasi putih". quantity & quantity_unit item HANYA diisi jika berbeda dari portion_count sesi (mis. "5 ekor gurame").
7. PRIVASI: Jangan pernah menyalin [NAMA_DISAMARKAN] atau [NOMOR_DISAMARKAN] ke event_label atau delivery_address.
8. FORMAT `uncertain_fields`: HANYA gunakan path persis seperti `delivery_address`, `total_amount`, `event_label`, `services[0].service_date`, `services[0].meal_period`, `services[0].ready_time`, `services[0].portion_count`, `services[0].serving_style`, `services[0].unit_price`, atau `services[0].menu_items[0].quantity`.
"""


_READY_TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def _clean_str(val: object, max_len: int) -> str | None:
    if val is None:
        return None
    s = str(val).strip()
    return s[:max_len] if s else None


def _valid_iso_date(val: object) -> str | None:
    if not isinstance(val, str):
        return None
    s = val.strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", s):
        return None
    try:
        date.fromisoformat(s)
        return s
    except ValueError:
        return None


def _valid_ready_time(val: object) -> str | None:
    if not isinstance(val, str):
        return None
    s = val.strip()
    return s if _READY_TIME_RE.match(s) else None


def _valid_int(val: object, *, min_val: int = 0, max_val: int | None = None) -> int | None:
    if isinstance(val, bool) or not isinstance(val, (int, float)):
        return None
    iv = int(val)
    if iv < min_val:
        return None
    if max_val is not None and iv > max_val:
        return None
    return iv


def _extract_json_object(raw_text: str) -> dict:
    txt = raw_text.strip()
    if txt.startswith("```"):
        txt = re.sub(r"^```(?:json)?\s*", "", txt)
        txt = re.sub(r"\s*```$", "", txt)
    start, end = txt.find("{"), txt.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("JSON object tidak ditemukan di output model.")
    return json.loads(txt[start:end + 1])


def _create_completion(client: OpenAI, messages: list[dict]) -> openai.types.chat.ChatCompletion:
    """Call OpenRouter within OPENROUTER_DEADLINE_S, retrying connection errors and 5xx once.

    The call runs in a worker thread because httpx timeouts restart with every received byte and so
    do not limit the total time. HTTP 429 is never retried: the SDK would sleep for Retry-After
    (up to 60 s) before the fallback could run.
    """
    deadline = time.monotonic() + OPENROUTER_DEADLINE_S
    executor = ThreadPoolExecutor(max_workers=1)
    try:
        for attempt in range(1, OPENROUTER_MAX_ATTEMPTS + 1):
            remaining = max(deadline - time.monotonic(), 0.0)
            future = executor.submit(
                client.chat.completions.create,
                model=OPENROUTER_MODEL,
                temperature=0.0,
                messages=messages,
                extra_body={"reasoning": {"enabled": False}},  # 33-58 s with reasoning, 4-14 s without
                timeout=remaining,
            )
            try:
                return future.result(timeout=remaining)
            except openai.APITimeoutError:
                raise
            except (openai.APIConnectionError, openai.InternalServerError) as exc:
                if attempt == OPENROUTER_MAX_ATTEMPTS:
                    raise
                logger.info("OpenRouter attempt %d failed (%s); retrying", attempt, type(exc).__name__)
            except FuturesTimeoutError:
                raise TimeoutError(f"no complete response within {OPENROUTER_DEADLINE_S:g} s") from None
        raise AssertionError("unreachable")
    finally:
        executor.shutdown(wait=False)


def parse_with_openrouter(prep: PreprocessResult, *, source_channel_hint: SourceChannel | None = None) -> ParseOrderChatResponse:
    if not prep.normalized_text.strip():
        return ParseOrderChatResponse(outcome="empty_input", warnings=["Teks chat kosong."], draft=None)
    if not OPENROUTER_API_KEY:
        _log_openrouter_failure("OPENROUTER_API_KEY is not configured")
        raise AiServiceUnavailableError("OPENROUTER_API_KEY belum dikonfigurasi.")

    client = OpenAI(
        base_url=OPENROUTER_BASE_URL,
        api_key=OPENROUTER_API_KEY,
        default_headers={
            "HTTP-Referer": "https://github.com/Ghifariezra/kartika-order-notes",
            "X-Title": "Kartika Order Notes AI",
        },
        max_retries=0,  # retries are handled by _create_completion
    )
    user_prompt = f"reference_date: {prep.reference_date}\nTeks chat (sudah disamarkan & dinormalisasi):\n---\n{prep.normalized_text}\n---"

    try:
        resp = _create_completion(
            client,
            [{"role": "system", "content": _SYSTEM_PROMPT}, {"role": "user", "content": user_prompt}],
        )
    except Exception as exc:
        _log_openrouter_failure("chat.completions.create raised", exc=exc)
        raise _classify_openrouter_exception(exc) from exc

    content = resp.choices[0].message.content if resp.choices else None
    if not content:
        # OpenRouter can answer HTTP 200 with {"error": {...}} instead of choices (e.g. upstream 429).
        error_body = {"error": (getattr(resp, "model_extra", None) or {}).get("error")}
        _log_openrouter_failure("empty completion", body=error_body)
        code = error_body["error"].get("code") if isinstance(error_body["error"], dict) else None
        if code == 429:
            raise AiQuotaExceededError("Batas pemakaian OpenRouter tercapai (HTTP 429).")
        if code == 402:
            raise AiCreditsExhaustedError("Kredit OpenRouter tidak mencukupi (HTTP 402).")
        raise AiServiceUnavailableError("Respons kosong dari OpenRouter.")

    try:
        data = _extract_json_object(content)
    except Exception as exc:
        # Log only the exception class: its message or the model output may quote chat text.
        _log_openrouter_failure(f"completion is not valid JSON ({type(exc).__name__})")
        raise AiServiceUnavailableError(f"Output OpenRouter bukan JSON valid ({type(exc).__name__}).") from exc

    try:
        services = []
        for svc in data.get("services") or []:
            if not isinstance(svc, dict):
                continue
            menu_items = []
            for idx, m in enumerate(svc.get("menu_items") or [], start=1):
                if not isinstance(m, dict):
                    continue
                name = _clean_str(m.get("item_name"), 180)
                if not name:
                    continue
                qty = m.get("quantity")
                qty_val = (
                    round(float(qty), 2)
                    if not isinstance(qty, bool) and isinstance(qty, (int, float)) and 0.01 <= float(qty) <= 99999999.99
                    else None
                )
                menu_items.append(DraftMenuItem(
                    item_name=name,
                    quantity=qty_val,
                    quantity_unit=_clean_str(m.get("quantity_unit"), 24),
                    sort_order=min(idx, 32767),
                    notes=_clean_str(m.get("notes"), 2000),
                ))
            services.append(DraftOrderService(
                service_date=_valid_iso_date(svc.get("service_date")),
                meal_period=normalize_meal_period(_clean_str(svc.get("meal_period"), 20)),  # type: ignore[arg-type]
                ready_time=_valid_ready_time(svc.get("ready_time")),
                portion_count=_valid_int(svc.get("portion_count"), min_val=1, max_val=2147483647),
                serving_style=svc.get("serving_style") if svc.get("serving_style") in ("prasmanan", "nasi_kotak", "lainnya") else None,
                package_name=_clean_str(svc.get("package_name"), 120),
                unit_price=_valid_int(svc.get("unit_price"), min_val=0),
                service_amount=_valid_int(svc.get("service_amount"), min_val=0),
                notes=_clean_str(svc.get("notes"), 2000),
                menu_items=menu_items,
            ))

        draft = DraftOrder(
            event_label=_clean_str(data.get("event_label"), 160),
            source_channel=source_channel_hint,
            delivery_address=_clean_str(data.get("delivery_address"), 500),
            total_amount=_valid_int(data.get("total_amount"), min_val=0),
            notes=_clean_str(data.get("notes"), 2000),
            services=services,
        )
    except Exception as exc:
        # Validation messages echo the offending (chat-derived) values: keep them out of logs/responses.
        _log_openrouter_failure(f"completion does not match the draft schema ({type(exc).__name__})")
        raise AiServiceUnavailableError(f"Output model AI tidak memenuhi skema ({type(exc).__name__}).") from exc

    raw_uncertain = data.get("uncertain_fields")
    raw_warnings = data.get("warnings")
    extra_uncertain = list(raw_uncertain) if isinstance(raw_uncertain, list) else []
    extra_warnings = (
        [str(w).strip() for w in raw_warnings if str(w).strip()]
        if isinstance(raw_warnings, list)
        else ([raw_warnings.strip()] if isinstance(raw_warnings, str) and raw_warnings.strip() else [])
    )
    return finalize_parse_response(
        draft,
        source_channel_hint=source_channel_hint,
        extra_uncertain=extra_uncertain,
        extra_warnings=extra_warnings,
    )


# --- FastAPI Application ---
app = FastAPI(
    title="Kartika Order Notes AI API",
    description="REST API untuk ekstraksi pesanan katering Masakan Kartika (TensorFlow + OpenRouter).",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def verify_internal_key(x_internal_key: str | None = Header(default=None, alias="X-Internal-Key")) -> None:
    if not INTERNAL_KEY:
        return
    if not x_internal_key or not hmac.compare_digest(x_internal_key, INTERNAL_KEY):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_INTERNAL_KEY", "message": "Invalid or missing X-Internal-Key header."},
        )


def _run_pipeline(
    raw_chat: str,
    reference_date: str | None,
    source_channel_hint: SourceChannel | None,
    mode_override: str | None,
) -> ParseOrderChatResponse:
    prep = preprocess_chat(raw_chat, reference_date=reference_date)
    if not prep.sanitized_text:
        return ParseOrderChatResponse(
            outcome="empty_input",
            uncertain_fields=[],
            warnings=["Teks chat kosong."],
            draft=None,
        )

    mode = mode_override or "llm"
    if mode == "rule_based":
        return parse_with_rules(prep, source_channel_hint=source_channel_hint)
    if mode == "tf_hybrid":
        return parse_with_tf_hybrid(prep, source_channel_hint=source_channel_hint)

    # Each OpenRouter failure was already logged (class, HTTP status, provider error, model,
    # rate-limit headers) inside parse_with_openrouter before we fall back here.
    try:
        return parse_with_openrouter(prep, source_channel_hint=source_channel_hint)
    except AiQuotaExceededError as exc:
        if ALLOW_RULE_FALLBACK:
            res = parse_with_tf_hybrid(prep, source_channel_hint=source_channel_hint)
            res.warnings.append("Batas pemakaian OpenRouter tercapai; memakai model TensorFlow Hybrid.")
            return res
        raise HTTPException(status_code=429, detail={"code": "AI_QUOTA_EXCEEDED", "message": str(exc)}) from exc
    except AiCreditsExhaustedError as exc:
        if ALLOW_RULE_FALLBACK:
            res = parse_with_tf_hybrid(prep, source_channel_hint=source_channel_hint)
            res.warnings.append("Kredit OpenRouter tidak mencukupi; memakai model TensorFlow Hybrid.")
            return res
        # Express only knows 429/503: insufficient credits is "service unavailable" for the app.
        raise HTTPException(status_code=503, detail={"code": "AI_SERVICE_UNAVAILABLE", "message": str(exc)}) from exc
    except AiServiceUnavailableError as exc:
        if ALLOW_RULE_FALLBACK:
            res = parse_with_tf_hybrid(prep, source_channel_hint=source_channel_hint)
            res.warnings.append("Layanan OpenRouter tidak tersedia; memakai model TensorFlow Hybrid.")
            return res
        raise HTTPException(status_code=503, detail={"code": "AI_SERVICE_UNAVAILABLE", "message": str(exc)}) from exc


@app.get("/", include_in_schema=False)
def root() -> RedirectResponse:
    return RedirectResponse(url="/docs")


@app.get("/health", tags=["Info"])
def health() -> dict:
    return {
        "status": "ok",
        "tf_model_loaded": state.get("tf_model") is not None,
        "genai_ready": bool(OPENROUTER_API_KEY),
    }


@app.post(
    "/api/v1/parse-order-chat",
    response_model=ParseOrderChatResponse,
    dependencies=[Depends(verify_internal_key)],
    tags=["Express Integration"],
)
def parse_order_chat(payload: ParseOrderChatRequest) -> ParseOrderChatResponse:
    """Endpoint utama untuk backend Express (kontrak API Kartika Order Notes)."""
    return _run_pipeline(payload.raw_chat, payload.reference_date, payload.source_channel_hint, payload.parser_mode)


@app.post(
    "/parse",
    response_model=DsParseResponse,
    dependencies=[Depends(verify_internal_key)],
    tags=["Data Science Evaluation"],
)
def parse_ds(payload: DsParseRequest) -> DsParseResponse:
    """Adapter evaluasi untuk notebook tim Data Science."""
    res = _run_pipeline(payload.text, payload.reference_date, None, payload.parser_mode)
    return DsParseResponse(orders=to_ds_orders(res))
