"""Coleta do conteúdo do perfil: URL pública, PDF exportado do LinkedIn ou texto colado."""

import io
import json
import re
from dataclasses import dataclass

import httpx
from bs4 import BeautifulSoup
from pypdf import PdfReader

from app.config import MAX_PROFILE_CHARS

_PROFILE_RE = re.compile(
    r"^(?:https?://)?(?:[a-z]{2,3}\.)?(?:www\.)?linkedin\.com/in/([A-Za-z0-9\-_%]+)/?", re.I
)
_BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/130.0 Safari/537.36"
    ),
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
    "Accept": "text/html,application/xhtml+xml",
}


class InvalidProfileUrl(ValueError):
    pass


@dataclass
class ProfileContent:
    text: str
    source: str  # "pdf", "texto" ou "pagina_publica"


def normalize_profile_url(raw: str) -> str:
    match = _PROFILE_RE.match(raw.strip())
    if not match:
        raise InvalidProfileUrl(
            "Use o endereço do seu perfil, no formato linkedin.com/in/seu-nome."
        )
    return f"https://www.linkedin.com/in/{match.group(1)}/"


async def fetch_public_profile(url: str) -> str | None:
    """Tenta ler a versão pública do perfil.

    O LinkedIn costuma bloquear acessos automatizados (status 999 ou authwall),
    então isso é melhor esforço: retorna None quando não há dados úteis.
    """
    try:
        async with httpx.AsyncClient(
            headers=_BROWSER_HEADERS, follow_redirects=True, timeout=10
        ) as client:
            response = await client.get(url)
    except httpx.HTTPError:
        return None
    if response.status_code != 200 or "authwall" in str(response.url):
        return None

    soup = BeautifulSoup(response.text, "html.parser")
    parts: list[str] = []

    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or "")
        except json.JSONDecodeError:
            continue
        graph = data.get("@graph", [data]) if isinstance(data, dict) else data
        for item in graph:
            if isinstance(item, dict) and item.get("@type") == "Person":
                parts.append(json.dumps(item, ensure_ascii=False))

    for prop in ("og:title", "og:description"):
        tag = soup.find("meta", property=prop)
        if tag and tag.get("content"):
            parts.append(tag["content"])
    description = soup.find("meta", attrs={"name": "description"})
    if description and description.get("content"):
        parts.append(description["content"])

    main = soup.find("main")
    if main:
        parts.append(main.get_text(" ", strip=True))

    text = "\n".join(dict.fromkeys(p for p in parts if p))
    return text[:MAX_PROFILE_CHARS] if len(text) >= 200 else None


def extract_pdf_text(data: bytes) -> str:
    reader = PdfReader(io.BytesIO(data))
    pages = [page.extract_text() or "" for page in reader.pages[:20]]
    return "\n".join(pages).strip()[:MAX_PROFILE_CHARS]


async def collect_profile(url: str, pdf: bytes | None, pasted_text: str | None) -> ProfileContent | None:
    if pdf:
        text = extract_pdf_text(pdf)
        if text:
            return ProfileContent(text, "pdf")
    if pasted_text and len(pasted_text.strip()) >= 100:
        return ProfileContent(pasted_text.strip()[:MAX_PROFILE_CHARS], "texto")
    public = await fetch_public_profile(url)
    if public:
        return ProfileContent(public, "pagina_publica")
    return None
