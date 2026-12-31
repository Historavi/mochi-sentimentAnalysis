import base64
import io
import os
import re
from pathlib import Path
from zipfile import ZipFile

import pandas as pd
import streamlit as st
import streamlit.components.v1 as components
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

ROOT = Path(__file__).resolve().parent
MODEL_SOURCE = os.getenv("MODEL_SOURCE", "falpale/xlmr-iqiyi-sentiment")
MAX_LENGTH = 128
MAX_ROWS = 500
MAX_TEXT = 1000
MAX_FILE = 2 * 1024 * 1024
BATCH_SIZE = 16

st.set_page_config(page_title="SentiLoop — Mochi AI Analyzer", page_icon="🐱", layout="wide")

# Komponen dibuat memenuhi seluruh layar.
st.markdown("""<style>
[data-testid="stHeader"], [data-testid="stToolbar"] { display:none; }
[data-testid="stMainBlockContainer"] { max-width:100%; padding:0; }
[data-testid="stVerticalBlock"] { gap:0; }
.stApp { background:#ececec; }
iframe { width:100% !important; height:100vh !important; border:0; display:block; }
</style>""", unsafe_allow_html=True)

mochi = components.declare_component("mochi", path=str(ROOT / "frontend"))


def get_hf_token():
    token = os.getenv("HF_TOKEN")
    try:
        token = st.secrets.get("HF_TOKEN", token)
    except Exception:
        pass
    return token or None


@st.cache_resource(show_spinner=False)
def load_model():
    token = get_hf_token()
    tokenizer = AutoTokenizer.from_pretrained(MODEL_SOURCE, token=token)
    model = AutoModelForSequenceClassification.from_pretrained(MODEL_SOURCE, token=token)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model.to(device)
    model.eval()
    return tokenizer, model, device


def clean_text(text):
    text = re.sub(r"https?://\S+|www\.\S+", "", str(text))
    return re.sub(r"\s+", " ", text).strip()


CONTRAST_RE = re.compile(
    r"\b(?:tetapi|tapi|namun|walaupun|meskipun|walau|sedangkan|padahal|hanya saja|cuma)\b",
    re.IGNORECASE,
)


def split_contrast_clauses(text):
    parts = [p.strip(" ,.;:!?-\"'()[]") for p in CONTRAST_RE.split(text)]
    clauses = [p for p in parts if p and any(ch.isalnum() for ch in p)]
    return clauses if len(clauses) >= 2 else [text]


def predict_texts(texts, tokenizer, model, device):
    cleaned = [clean_text(t) or str(t).strip() for t in texts]
    all_parts, slices = [], []
    for text in cleaned:
        parts = split_contrast_clauses(text)
        start = len(all_parts)
        all_parts.extend(parts)
        slices.append((start, len(all_parts)))

    part_probs = []
    for start in range(0, len(all_parts), BATCH_SIZE):
        batch = all_parts[start:start + BATCH_SIZE]
        inputs = tokenizer(
            batch, padding=True, truncation=True, max_length=MAX_LENGTH,
            return_tensors="pt"
        ).to(device)
        with torch.no_grad():
            logits = model(**inputs).logits
            probs = torch.softmax(logits, dim=-1).cpu().numpy()
        part_probs.extend(probs)

    results = []
    for start, end in slices:
        avg = sum(part_probs[start:end]) / (end - start)
        negative, positive = float(avg[0]), float(avg[1])
        sentiment = "Positive" if positive >= negative else "Negative"
        confidence = max(positive, negative)
        results.append({
            "sentiment": sentiment,
            "confidence": confidence,
            "negative": negative,
            "positive": positive,
        })
    return results


try:
    with st.spinner("Mochi sedang menyiapkan model..."):
        tokenizer, model, device = load_model()
except Exception as exc:
    st.error("Model belum berhasil dimuat. Pastikan HF_TOKEN memiliki akses Read ke repository model.")
    st.exception(exc)
    st.stop()


def analyze(texts):
    return [{
        "sentiment": r["sentiment"].lower(),
        "confidence": r["confidence"],
        "probabilities": {"positive": r["positive"], "negative": r["negative"]},
    } for r in predict_texts(texts, tokenizer, model, device)]


def read_excel(body):
    suffix = Path(body["name"]).suffix.lower()
    raw = base64.b64decode(body["content"])
    if suffix not in {".xls", ".xlsx"} or not 0 < len(raw) <= MAX_FILE:
        raise ValueError("Pilih file Excel .xls atau .xlsx berukuran maksimal 2 MB.")
    if suffix == ".xlsx":
        with ZipFile(io.BytesIO(raw)) as archive:
            if sum(m.file_size for m in archive.infolist()) > 24 * 1024 * 1024:
                raise ValueError("Isi file Excel terlalu besar untuk dibaca.")
    data = pd.read_excel(io.BytesIO(raw), engine="openpyxl" if suffix == ".xlsx" else "xlrd",
                         header=None, dtype=str, keep_default_na=False)
    return {"rows": [row for row in data.values.tolist() if any(v.strip() for v in row)]}


def handle(url, body):
    if url == "/read-excel":
        return read_excel(body)
    single = url == "/predict"
    texts = [body.get("text")] if single else body.get("texts")
    if not isinstance(texts, list) or not 1 <= len(texts) <= MAX_ROWS or any(
        not isinstance(t, str) or not t.strip() or len(t.strip()) > MAX_TEXT for t in texts
    ):
        raise ValueError(f"Isi 1–{MAX_ROWS} ulasan, masing-masing maksimal {MAX_TEXT} karakter.")
    results = analyze([t.strip() for t in texts])
    return results[0] if single else {"results": results}


request = mochi(response=st.session_state.get("response"), key="mochi", default=None)

if request and request["id"] != st.session_state.get("last_id"):
    try:
        status, data = 200, handle(request["url"], request["body"])
    except ValueError as exc:
        status, data = 400, {"error": str(exc)}
    except Exception:
        status, data = 500, {"error": "Analisis gagal. Lihat terminal untuk detailnya."}
        import traceback
        traceback.print_exc()
    st.session_state["last_id"] = request["id"]
    st.session_state["response"] = {"id": request["id"], "status": status, "data": data}
    st.rerun()
