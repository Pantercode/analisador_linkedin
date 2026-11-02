import logging
import time
from collections import defaultdict, deque
from pathlib import Path

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.analyzer import analyze_profile, lookup_public_profile
from app.config import (
    GEMINI_MODEL,
    GOOGLE_API_KEY,
    MAX_PDF_BYTES,
    RATE_LIMIT_PER_WINDOW,
    RATE_LIMIT_WINDOW_SECONDS,
)
from app.extractor import InvalidProfileUrl, ProfileContent, collect_profile, normalize_profile_url

logger = logging.getLogger("analisador")
STATIC_DIR = Path(__file__).resolve().parent.parent / "static"

app = FastAPI(title="Analisador de LinkedIn", docs_url="/api/docs", openapi_url="/api/openapi.json")

_requests_by_ip: dict[str, deque[float]] = defaultdict(deque)


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"code": code, "message": message})


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "desconhecido"


def _rate_limited(ip: str) -> bool:
    now = time.monotonic()
    history = _requests_by_ip[ip]
    while history and now - history[0] > RATE_LIMIT_WINDOW_SECONDS:
        history.popleft()
    if len(history) >= RATE_LIMIT_PER_WINDOW:
        return True
    history.append(now)
    return False


def _refund(ip: str) -> None:
    """Devolve a tentativa quando a falha foi da IA, para a pessoa poder tentar de novo."""
    history = _requests_by_ip[ip]
    if history:
        history.pop()


@app.get("/api/health")
async def health():
    return {"status": "ok", "model": GEMINI_MODEL, "ai_configured": bool(GOOGLE_API_KEY)}


@app.post("/api/analyze")
async def analyze(
    request: Request,
    url: str = Form(...),
    cargo_alvo: str | None = Form(None),
    texto: str | None = Form(None),
    pdf: UploadFile | None = File(None),
):
    try:
        profile_url = normalize_profile_url(url)
    except InvalidProfileUrl as exc:
        return _error(422, "invalid_url", str(exc))

    pdf_bytes = None
    if pdf and pdf.filename:
        pdf_bytes = await pdf.read(MAX_PDF_BYTES + 1)
        if len(pdf_bytes) > MAX_PDF_BYTES:
            return _error(413, "pdf_too_large", "O PDF passa de 5 MB. Exporte o perfil de novo pelo LinkedIn.")
        if not pdf_bytes.startswith(b"%PDF"):
            return _error(422, "invalid_pdf", "O arquivo enviado não é um PDF.")

    try:
        profile = await collect_profile(profile_url, pdf_bytes, texto)
    except Exception:
        logger.exception("Falha ao ler o perfil")
        return _error(422, "invalid_pdf", "Não foi possível ler o PDF. Exporte o perfil de novo pelo LinkedIn.")

    if not GOOGLE_API_KEY:
        return _error(503, "ai_not_configured", "A chave do Gemini não está configurada no servidor.")

    ip = _client_ip(request)
    if _rate_limited(ip):
        return _error(429, "rate_limited", "Você fez muitas análises seguidas. Tente de novo em alguns minutos.")

    if profile is None:
        # Plano B: o LinkedIn bloqueou a leitura e não veio PDF nem texto, então buscamos o que é público
        public_text = await lookup_public_profile(profile_url)
        if public_text:
            profile = ProfileContent(public_text, "busca_publica")

    if profile is None:
        _refund(ip)
        return _error(
            422,
            "profile_unreachable",
            "O LinkedIn bloqueou a leitura desse perfil e não encontramos informações públicas suficientes sobre ele. "
            "Envie o PDF do perfil (leva 30 segundos) ou cole o texto para fazer a análise.",
        )

    try:
        result, research = await analyze_profile(profile_url, profile, cargo_alvo)
    except Exception:
        logger.exception("Falha na análise com IA")
        _refund(ip)
        return _error(502, "ai_failed", "A IA não conseguiu concluir a análise desta vez. Seus dados continuam aqui: tente de novo.")

    return {
        "url": profile_url,
        "fonte": profile.source,
        "analise": result.model_dump(),
        "fontes_pesquisa": research.sources,
    }


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
