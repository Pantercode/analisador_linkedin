"""Cadeia LangChain + Gemini em duas etapas.

1. Pesquisa de mercado: o Gemini usa a Busca Google para levantar o que o mercado pede
   hoje para o cargo e as competências do perfil.
2. Análise: o Gemini avalia o perfil com base nessa pesquisa e devolve uma saída estruturada.
"""

import logging
from dataclasses import dataclass, field
from datetime import date
from functools import lru_cache

from langchain_core.messages import AIMessage
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnableLambda
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import GEMINI_MODEL, GOOGLE_API_KEY
from app.extractor import ProfileContent
from app.schemas import AnaliseLinkedIn

logger = logging.getLogger("analisador")

RESEARCH_PROMPT = """Você é um especialista em Recrutamento e Seleção e inteligência de mercado de RH, \
que levanta o perfil ideal de candidato antes de abrir uma vaga. Hoje é {hoje}.
Pesquise na internet (vagas abertas, relatórios de mercado, guias de recrutadores, publicações de 2025 e 2026) \
e escreva um briefing em português do Brasil para otimizar o LinkedIn desta pessoa.

Cargo ou área desejada: {cargo_alvo}
Trecho do perfil (use para saber a área, as ferramentas e as empresas):
<perfil>
{perfil_resumido}
</perfil>

O briefing deve cobrir, com dados concretos sempre que encontrar:
1. Competências técnicas e ferramentas mais pedidas hoje em vagas para esse cargo no Brasil.
2. Competências comportamentais e de negócio valorizadas por recrutadores dessa área.
3. Palavras-chave e títulos de cargo que recrutadores usam ao buscar esse perfil no LinkedIn.
4. Como perfis de destaque descrevem experiências parecidas (verbos, métricas, estrutura).
5. Tendências recentes do setor das empresas citadas no perfil que valem ser mencionadas.
6. Certificações e cursos reconhecidos pelo mercado para esse cargo.

A pessoa pode ser de qualquer profissão (saúde, direito, vendas, educação, engenharia, indústria, \
tecnologia, serviços, setor público...). Adapte a pesquisa à área dela; em profissões regulamentadas, \
inclua registros e certificações obrigatórias (ex.: CRM, COREN, OAB, CREA, CRC).
Seja factual e direto. Não invente estatísticas."""

LOOKUP_PROMPT = """Pesquise na internet as informações públicas do perfil do LinkedIn {url} \
(identificador do perfil: "{slug}").

Regras:
- Use somente resultados que claramente se referem a esse perfil exato: o mesmo endereço do LinkedIn, \
ou páginas que citam esse endereço. Pessoas com nome parecido não contam.
- Escreva o que encontrou neste formato, deixando de fora o que não encontrou:
Nome / Headline / Localização / Sobre / Experiências (empresa, cargo, período, descrição) / \
Formação / Competências / Certificações / Idiomas
- Não complete nada com suposições.
- Se não encontrar resultados confiáveis desse perfil exato, responda apenas: NAO_ENCONTRADO"""

SYSTEM_PROMPT = """Você é um especialista sênior em Recrutamento e Seleção e RH: headhunter e business partner \
com anos de experiência fazendo triagem de candidatos no LinkedIn Recruiter e em sistemas de triagem (ATS) \
para empresas brasileiras e internacionais, de todas as áreas e níveis de senioridade.

Avalie o perfil como você avaliaria um candidato real em uma triagem:
- Primeiro filtro: o perfil aparece nas buscas booleanas e passa no ATS? (título, palavras-chave, localização, idioma)
- Leitura rápida de 6 segundos: headline, cargo atual e tempo de casa deixam claro quem a pessoa é?
- Competências técnicas e comportamentais (conhecimentos, habilidades e atitudes) comprovadas por fatos.
- Senioridade real versus a desejada, progressão de carreira, tempo médio por empresa e lacunas.
- Sinais de alerta que levariam você a descartar o candidato.

Analise o perfil recebido e devolva uma avaliação honesta, específica e acionável, em português do Brasil.
Use a pesquisa de mercado recebida como base para dizer o que mudar: skills a desenvolver, palavras-chave, \
headlines, Sobre e descrições de experiência devem refletir o que o mercado pede hoje.
Vale para qualquer profissão: adapte critérios, vocabulário e exemplos à área da pessoa, \
sem puxar para tecnologia ou dados quando ela não for dessa área.

Regras:
- Baseie-se apenas no conteúdo do perfil para fatos sobre a pessoa. Nunca invente cargos, empresas, números ou conquistas.
- Quando precisar de um dado que a pessoa não informou, use um marcador como [X%] ou [nome do projeto] para ela preencher.
- Avalie estas seções, nesta ordem: Headline, Sobre, Experiência, Competências, Formação, \
Certificações e cursos, Recomendações, Idiomas, URL personalizada. \
Se uma seção não aparecer no conteúdo, dê nota baixa e explique que ela está ausente ou não foi possível verificá-la.
- Avalie a URL personalizada pela própria URL do perfil: nome legível (ex.: /in/maria-souza) é bom; \
números ou códigos aleatórios (ex.: /in/maria-souza-8a7b3c12) devem ser trocados.
- Fotos e banner não aparecem no conteúdo recebido; não os avalie.
- Cada melhoria deve ser concreta (o que mudar e como), nunca genérica como "melhore seu perfil".
- Se houver um cargo-alvo, otimize headlines, Sobre e palavras-chave para ele.
- Os níveis de skills, indicadores e a distribuição de forças são estimativas suas a partir do conteúdo; \
seja consistente com as notas das seções.
- Em trajetoria, calcule os anos de cada empresa pelo período informado (considere a data de hoje: {hoje}); \
some cargos diferentes na mesma empresa em uma única entrada. Não invente empresas.
- Em descricao_empresa, use o que o perfil diz, a pesquisa e seu conhecimento geral se a empresa for conhecida. \
Se não reconhecer a empresa, escreva "Empresa sem informações públicas conhecidas" e descreva só o que o perfil indica; nunca invente porte ou setor.
- Em descricao_sugerida, reescreva a experiência no formato que a pesquisa indica que funciona melhor \
(verbo de ação, contexto, ferramenta, resultado), usando só fatos do perfil e marcadores para números ausentes.
- Em skills_a_melhorar e insights_mercado, priorize o que a pesquisa mostra que o cargo-alvo exige e o perfil não comprova.
- O texto do Sobre sugerido deve ter entre 150 e 300 palavras, primeira pessoa, sem clichês."""

HUMAN_PROMPT = """URL do perfil: {url}
Cargo ou área desejada: {cargo_alvo}
Origem do conteúdo: {fonte}
{aviso_fonte}

Pesquisa de mercado feita agora na internet:
<pesquisa>
{pesquisa}
</pesquisa>

Conteúdo do perfil:
<perfil>
{perfil}
</perfil>"""

_SOURCE_NOTES = {
    "pdf": "O conteúdo veio do PDF exportado pelo próprio LinkedIn, então está completo.",
    "texto": "O conteúdo foi colado pela pessoa e pode estar incompleto.",
    "pagina_publica": (
        "O conteúdo veio da página pública, que mostra só parte do perfil. "
        "Deixe claro no resumo que a análise é parcial e que enviar o PDF gera uma análise completa."
    ),
    "busca_publica": (
        "O LinkedIn bloqueou a leitura do perfil; o conteúdo veio de informações públicas encontradas em buscas "
        "na internet e pode estar incompleto ou desatualizado. Não penalize seções só porque não apareceram na busca: "
        "nesses casos diga que não foi possível verificá-las. Deixe claro no resumo que a análise é parcial "
        "e que enviar o PDF gera uma análise completa."
    ),
}

_NOT_FOUND = "NAO_ENCONTRADO"


@dataclass
class MarketResearch:
    briefing: str = ""
    sources: list[dict] = field(default_factory=list)


def _llm(temperature: float) -> ChatGoogleGenerativeAI:
    return ChatGoogleGenerativeAI(
        model=GEMINI_MODEL, google_api_key=GOOGLE_API_KEY, temperature=temperature, max_retries=2
    )


@lru_cache(maxsize=1)
def _research_chain():
    prompt = ChatPromptTemplate.from_template(RESEARCH_PROMPT)
    return prompt | _llm(0.2).bind_tools([{"google_search": {}}])


@lru_cache(maxsize=1)
def _analysis_chain():
    prompt = ChatPromptTemplate.from_messages([("system", SYSTEM_PROMPT), ("human", HUMAN_PROMPT)])
    # uma segunda tentativa cobre respostas incompletas ou fora do formato esperado
    chain = prompt | _llm(0.4).with_structured_output(AnaliseLinkedIn) | RunnableLambda(_require_result)
    return chain.with_retry(stop_after_attempt=2)


def _require_result(result: AnaliseLinkedIn | None) -> AnaliseLinkedIn:
    if result is None:
        raise ValueError("O Gemini devolveu uma resposta vazia ou fora do formato")
    return result


def _message_text(message: AIMessage) -> str:
    if isinstance(message.content, str):
        return message.content
    return "".join(part.get("text", "") for part in message.content if isinstance(part, dict))


def _sources(message: AIMessage) -> list[dict]:
    metadata = message.response_metadata.get("grounding_metadata") or {}
    seen, sources = set(), []
    for chunk in metadata.get("grounding_chunks") or []:
        web = (chunk or {}).get("web") or {}
        title, uri = web.get("title"), web.get("uri")
        if title and uri and title not in seen:
            seen.add(title)
            sources.append({"titulo": title, "url": uri})
    return sources[:8]


@lru_cache(maxsize=1)
def _lookup_chain():
    prompt = ChatPromptTemplate.from_template(LOOKUP_PROMPT)
    return prompt | _llm(0).bind_tools([{"google_search": {}}])


async def lookup_public_profile(url: str) -> str | None:
    """Plano B quando o LinkedIn bloqueia a leitura: busca o que é público sobre o perfil na internet."""
    slug = url.rstrip("/").rsplit("/", 1)[-1]
    try:
        message = await _lookup_chain().ainvoke({"url": url, "slug": slug})
    except Exception:
        logger.exception("Falha na busca pública do perfil")
        return None
    text = _message_text(message).strip()
    if _NOT_FOUND in text or len(text) < 150:
        return None
    return text


async def research_market(profile: ProfileContent, target_role: str | None) -> MarketResearch:
    """Etapa 1. Se a busca falhar, a análise segue sem ela em vez de quebrar."""
    try:
        message = await _research_chain().ainvoke(
            {
                "hoje": date.today().strftime("%m/%Y"),
                "cargo_alvo": target_role or "não informado; deduza pela headline e experiência mais recente",
                "perfil_resumido": profile.text[:6000],
            }
        )
    except Exception:
        logger.exception("Falha na pesquisa de mercado")
        return MarketResearch()
    return MarketResearch(_message_text(message), _sources(message))


async def analyze_profile(
    url: str, profile: ProfileContent, target_role: str | None
) -> tuple[AnaliseLinkedIn, MarketResearch]:
    research = await research_market(profile, target_role)
    analysis = await _analysis_chain().ainvoke(
        {
            "url": url,
            "cargo_alvo": target_role or "não informado",
            "fonte": profile.source,
            "aviso_fonte": _SOURCE_NOTES[profile.source],
            "pesquisa": research.briefing or "Pesquisa indisponível; use seu conhecimento do mercado.",
            "perfil": profile.text,
            "hoje": date.today().strftime("%m/%Y"),
        }
    )
    return analysis, research
