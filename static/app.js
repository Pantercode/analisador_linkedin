import { blockMeter, careerChart, careerStats, scoreGauge, skillsChart, strengthDonut } from "./charts.js";
import { formatYears, h } from "./dom.js";

const $ = (sel) => document.querySelector(sel);

const form = $("#form");
const urlInput = $("#url");
const pdfInput = $("#pdf");
const dropzone = $("#dropzone");
const submitButton = $("#submit");
const landing = $("#landing");
const progress = $("#progress");
const report = $("#report");

const PROFILE_RE = /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+\/?/i;

const STATUS_LABEL = { otimo: "Ótimo", bom: "Bom", atencao: "Precisa de atenção", critico: "Crítico" };
const VERDICT = [
  [85, "Seu perfil está forte. Faltam só ajustes finos."],
  [70, "Bom perfil, com espaço claro para crescer."],
  [50, "Seu perfil está escondendo o seu valor."],
  [0, "Seu perfil precisa de uma reforma."],
];
const INDICATORS = [
  ["encontrabilidade", "Encontrabilidade", "Chance de aparecer nas buscas de recrutadores"],
  ["clareza", "Clareza", "Quão rápido dá para entender o que você entrega"],
  ["prova_de_resultados", "Prova de resultados", "Números e entregas concretas no perfil"],
  ["aderencia_ao_cargo", "Aderência ao cargo", "O quanto o perfil conversa com a vaga que você quer"],
];
const IMPACT_LABEL = { alto: "alto", medio: "médio", baixo: "baixo" };
const EFFORT_LABEL = { rapido: "rápido", medio: "médio", demorado: "demorado" };

function statusFor(score) {
  if (score >= 85) return "otimo";
  if (score >= 70) return "bom";
  if (score >= 50) return "atencao";
  return "critico";
}

/* ---------- Gráficos de exemplo da página inicial ---------- */

const SAMPLE = {
  skills: [
    { skill: "Mídia paga", nivel_atual: 30, nivel_esperado: 80 },
    { skill: "SEO", nivel_atual: 45, nivel_esperado: 75 },
    { skill: "CRM", nivel_atual: 70, nivel_esperado: 85 },
    { skill: "Branding", nivel_atual: 40, nivel_esperado: 65 },
  ],
  career: [
    { empresa: "Agência Norte", anos: 1.5 },
    { empresa: "Varejo Sul", anos: 2.8 },
    { empresa: "Fintech Rio", anos: 1.2 },
    { empresa: "Banco Leste", anos: 3.4, atual: true },
  ],
  forces: [
    { area: "Competências técnicas", percentual: 40 },
    { area: "Experiência prática", percentual: 30 },
    { area: "Formação", percentual: 18 },
    { area: "Resultados", percentual: 12 },
  ],
};

$("#demo-gauge").append(scoreGauge(72, { label: "Nota do perfil de exemplo" }));
$("#demo-career").append(careerChart(SAMPLE.career, { interactive: false }));
$("#demo-skills").append(skillsChart(SAMPLE.skills));
$("#demo-donut").append(strengthDonut(SAMPLE.forces));

/* ---------- Formulário ---------- */

function setFieldError(message) {
  $("#url-erro").textContent = message;
  urlInput.setAttribute("aria-invalid", message ? "true" : "false");
}

function setFormError(message, { retry = false } = {}) {
  const box = $("#form-error");
  if (!message) {
    box.replaceChildren();
    return;
  }
  box.replaceChildren(h("p", {}, message));
  if (retry) {
    box.append(h("button", { type: "button", class: "retry", onclick: () => runAnalysis(lastRequest) }, "Tentar de novo"));
  }
}

urlInput.addEventListener("input", () => setFieldError(""));
urlInput.addEventListener("blur", () => {
  const value = urlInput.value.trim();
  if (value && !PROFILE_RE.test(value)) {
    setFieldError("Use o endereço do seu perfil, no formato linkedin.com/in/seu-nome.");
  }
});

function showFile(file) {
  const hasFile = Boolean(file);
  dropzone.classList.toggle("has-file", hasFile);
  dropzone.querySelector(".dropzone-empty").hidden = hasFile;
  dropzone.querySelector(".dropzone-file").hidden = !hasFile;
  dropzone.querySelector(".file-name").textContent = hasFile ? file.name : "";
  $("#pdf-field").classList.remove("is-highlighted");
}

pdfInput.addEventListener("change", () => {
  const file = pdfInput.files[0];
  if (file && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    pdfInput.value = "";
    setFormError("Envie um arquivo PDF. No LinkedIn, use Mais > Salvar em PDF.");
    showFile(null);
    return;
  }
  setFormError("");
  showFile(file);
});

$("#remove-pdf").addEventListener("click", (event) => {
  event.preventDefault();
  pdfInput.value = "";
  showFile(null);
});

for (const type of ["dragenter", "dragover"]) dropzone.addEventListener(type, () => dropzone.classList.add("is-over"));
for (const type of ["dragleave", "drop"]) dropzone.addEventListener(type, () => dropzone.classList.remove("is-over"));

// Links "Analisar meu perfil" voltam ao formulário mesmo com o relatório aberto
document.querySelectorAll('a[href="#form"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    if (landing.hidden) resetToForm(false);
    $("#form").scrollIntoView({ behavior: "smooth", block: "center" });
    urlInput.focus({ preventScroll: true });
  });
});

/* ---------- Progresso ---------- */

let stepTimers = [];

function startProgress() {
  landing.hidden = true;
  report.hidden = true;
  progress.hidden = false;
  window.scrollTo({ top: 0 });
  const steps = [...progress.querySelectorAll("li")];
  const activate = (i) => steps.forEach((li, j) => {
    li.classList.toggle("is-done", j < i);
    li.classList.toggle("is-active", j === i);
  });
  activate(0);
  stepTimers = [
    setTimeout(() => activate(1), 3000),
    setTimeout(() => activate(2), 25000),
    setTimeout(() => activate(3), 50000),
  ];
}

function stopProgress() {
  stepTimers.forEach(clearTimeout);
  progress.hidden = true;
}

/* ---------- Envio ---------- */

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  setFormError("");

  const url = urlInput.value.trim();
  if (!PROFILE_RE.test(url)) {
    setFieldError(url ? "Use o endereço do seu perfil, no formato linkedin.com/in/seu-nome." : "Cole o endereço do seu perfil.");
    urlInput.focus();
    return;
  }

  const data = new FormData(form);
  if (!pdfInput.files[0]) data.delete("pdf");
  runAnalysis(data);
});

// Falhas da IA, de rede ou por demora podem ser repetidas com os mesmos dados
const RETRYABLE = new Set(["ai_failed", "network", "timeout"]);
const REQUEST_TIMEOUT_MS = 180_000;
let lastRequest = null;

async function runAnalysis(data) {
  lastRequest = data;
  setFormError("");
  submitButton.disabled = true;
  startProgress();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch("/api/analyze", { method: "POST", body: data, signal: controller.signal });
    const body = await response.json().catch(() => ({
      code: "ai_failed",
      message: "O servidor respondeu de um jeito inesperado. Tente de novo.",
    }));
    stopProgress();
    if (!response.ok) {
      showFormAgain(body);
      return;
    }
    renderReport(body);
  } catch (error) {
    stopProgress();
    showFormAgain(error.name === "AbortError"
      ? { code: "timeout", message: "A análise demorou mais que o normal e foi interrompida. Tente de novo." }
      : { code: "network", message: "Não foi possível falar com o servidor. Verifique sua internet e tente de novo." });
  } finally {
    clearTimeout(timer);
    submitButton.disabled = false;
  }
}

function highlightPdf() {
  $("#pdf-field").classList.add("is-highlighted");
  $("#pdf-field details").open = true;
  $("#pdf-field").scrollIntoView({ behavior: "smooth", block: "center" });
}

function showFormAgain(error) {
  landing.hidden = false;
  setFormError(error.message || "Algo deu errado. Tente de novo.", { retry: RETRYABLE.has(error.code) || !error.code });
  if (error.code === "invalid_url") {
    setFieldError(error.message);
    setFormError("");
    urlInput.focus();
  } else if (error.code === "profile_unreachable") {
    highlightPdf();
  } else {
    $("#form-error").scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

/* ---------- Relatório ---------- */

function copyButton(getText, label = "Copiar") {
  const button = h("button", { type: "button", class: "copy" }, label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(getText());
      button.textContent = "Copiado";
      button.classList.add("is-copied");
      setTimeout(() => {
        button.textContent = label;
        button.classList.remove("is-copied");
      }, 1800);
    } catch {
      button.textContent = "Selecione e copie";
    }
  });
  return button;
}

function block(title, attrs, ...children) {
  const { aside, glow, wide, sub } = attrs;
  return h("section", { class: ["block", glow && "block-glow", wide && "block-wide"].filter(Boolean).join(" ") },
    h("div", { class: "block-head" }, h("h3", {}, title), aside ?? null),
    sub ? h("p", { class: "block-sub" }, sub) : null,
    ...children,
  );
}

function sectionRow(section, index) {
  const status = section.status || statusFor(section.nota);
  const bodyId = `secao-${index}`;
  const body = h("div", { class: "section-body", id: bodyId, hidden: true },
    h("p", {}, h("span", { class: `status status-${status}` }, STATUS_LABEL[status]), ". ", section.diagnostico),
    section.melhorias?.length ? h("ul", {}, section.melhorias.map((m) => h("li", {}, m))) : null,
  );
  const toggle = h("button", { type: "button", class: `section-toggle status-${status}`, "aria-expanded": "false", "aria-controls": bodyId },
    h("span", { class: "section-name" }, section.nome),
    h("span", { class: "bar", "aria-hidden": "true" }, h("span", { style: `width:${section.nota}%` })),
    h("span", { class: "status-chip" }, STATUS_LABEL[status]),
    h("span", { class: "section-score" }, h("span", { class: "visually-hidden" }, "Nota "), String(section.nota)),
    h("span", { class: "chevron", "aria-hidden": "true" }, "▾"),
  );
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    body.hidden = open;
  });
  return h("li", {}, toggle, body);
}

/** Gráfico de colunas seguido da linha do tempo em capítulos, da primeira empresa até hoje. */
function historySection(a, career) {
  const chapters = career.map((p, i) =>
    h("li", { class: p.atual ? "chapter is-current" : "chapter", id: `capitulo-${i}`, tabindex: "-1" },
      h("div", { class: "chapter-when" },
        h("span", { class: "chapter-period" }, p.periodo),
        h("span", { class: "chapter-years" }, formatYears(p.anos))),
      h("div", { class: "chapter-body" },
        h("p", { class: "chapter-kicker" }, `Capítulo ${i + 1}: ${p.titulo_capitulo}`),
        h("h4", {}, `${p.cargo} na ${p.empresa}`),
        p.setor ? h("span", { class: "tag" }, p.setor) : null,
        h("p", { class: "chapter-company" }, p.descricao_empresa),
        h("div", { class: "chapter-grid" },
          h("div", {}, h("h5", {}, "O que você fez"), h("p", {}, p.atuacao)),
          h("div", {}, h("h5", {}, "Destaque"), h("p", {}, p.destaque))),
        p.descricao_sugerida
          ? h("div", { class: "rewrite" },
              h("div", { class: "rewrite-head" },
                h("h5", {}, "Como descrever essa experiência no LinkedIn"),
                copyButton(() => p.descricao_sugerida)),
              h("p", { class: "rewrite-text" }, p.descricao_sugerida))
          : null)));

  const goToChapter = (i) => {
    const chapter = document.getElementById(`capitulo-${i}`);
    chapter.scrollIntoView({ behavior: "smooth", block: "center" });
    chapter.focus({ preventScroll: true });
  };

  return block("Sua história profissional", { glow: true, wide: true, sub: a.historia || a.leitura_trajetoria },
    careerStats(career),
    careerChart(career, { onPick: goToChapter }),
    a.leitura_trajetoria && a.historia
      ? h("p", { class: "recruiter-read" }, h("strong", {}, "Como um recrutador lê isso: "), a.leitura_trajetoria)
      : null,
    h("ol", { class: "timeline" }, chapters));
}

function marketSection(insights, fontes) {
  return block("O que o mercado está pedindo", { sub: "Pesquisa feita na internet agora, para o seu cargo e as suas ferramentas." },
    h("ul", { class: "insights" }, insights.map((t) => h("li", {}, t))),
    fontes?.length
      ? h("details", { class: "sources" },
          h("summary", {}, `Fontes consultadas (${fontes.length})`),
          h("ul", {}, fontes.map((f) =>
            h("li", {}, h("a", { href: f.url, target: "_blank", rel: "noopener noreferrer" }, f.titulo)))))
      : null);
}

/** Capa do PDF: só aparece na impressão. */
function printCover(a, verdict, url) {
  const role = lastRequest?.get("cargo_alvo")?.trim();
  const today = new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  return h("section", { class: "print-cover", "aria-hidden": "true" },
    h("div", { class: "cover-brand" }, h("span", { class: "wordmark" }, h("span", {}, "revisa", h("span", { class: "wordmark-dot" }, "."), "in"))),
    h("div", { class: "cover-main" },
      h("p", { class: "cover-kicker" }, "Relatório de revisão do perfil no LinkedIn"),
      h("h1", {}, a.nome || "Seu perfil"),
      a.headline_atual ? h("p", { class: "cover-headline" }, a.headline_atual) : null,
      h("dl", { class: "cover-meta" },
        role ? [h("dt", {}, "Cargo desejado"), h("dd", {}, role)] : null,
        h("dt", {}, "Perfil"), h("dd", {}, url.replace("https://www.", "")),
        h("dt", {}, "Data da análise"), h("dd", {}, today)),
    ),
    h("div", { class: "cover-score" },
      scoreGauge(a.nota_geral),
      h("p", {}, verdict)),
    h("p", { class: "cover-foot" }, "Análise feita com IA (Gemini via LangChain), com pesquisa de mercado na internet. Desenvolvido por Marcell Felipe de Paula Oliveira."),
  );
}

/** Gera o PDF pela impressão do navegador, com nome de arquivo padronizado. */
function downloadPdf(name) {
  const original = document.title;
  document.title = `revisa.in - Relatório LinkedIn${name ? ` - ${name}` : ""}`;
  report.querySelectorAll("details").forEach((d) => { d.open = true; });
  window.addEventListener("afterprint", () => { document.title = original; }, { once: true });
  window.print();
}

function renderReport({ analise: a, fonte, fontes_pesquisa: fontes, url }) {
  const verdict = VERDICT.find(([min]) => a.nota_geral >= min)[1];
  const worstFirst = [...a.secoes].sort((x, y) => x.nota - y.nota);
  const career = (a.trajetoria || []).filter((p) => p.anos > 0);

  const blocks = [
    printCover(a, verdict, url || ""),

    h("div", { class: "verdict" },
      scoreGauge(a.nota_geral),
      h("div", { class: "verdict-copy" },
        a.nome ? h("p", { class: "verdict-who" }, `Revisão do perfil de ${a.nome}`) : null,
        h("h2", { id: "report-title" }, verdict),
        h("p", { class: "verdict-summary" }, a.resumo),
        a.primeira_impressao
          ? h("blockquote", { class: "first-look" },
              h("span", { class: "first-look-label" }, "Primeira impressão de um recrutador"),
              h("p", {}, `“${a.primeira_impressao}”`))
          : null,
      ),
    ),

    fonte === "pagina_publica" || fonte === "busca_publica"
      ? h("div", { class: "notice", role: "note" },
          h("p", {}, fonte === "busca_publica"
            ? "O LinkedIn bloqueou a leitura direta, então esta análise usou as informações públicas do seu perfil encontradas na internet. Para avaliar todas as seções com precisão, envie o PDF."
            : "Esta análise usou só a parte pública do perfil. Envie o PDF para avaliar todas as seções e sua trajetória."),
          h("button", { type: "button", class: "button", onclick: () => resetToForm(true) }, "Enviar o PDF"))
      : null,

    a.indicadores
      ? h("div", { class: "indicators" }, INDICATORS.map(([key, label, note]) =>
          h("div", { class: "indicator" },
            h("span", { class: "stat-label" }, label),
            h("strong", {}, String(a.indicadores[key]), h("small", {}, "/100")),
            blockMeter(a.indicadores[key]),
            h("span", { class: "stat-note" }, note))))
      : null,

    career.length ? historySection(a, career) : null,

    a.insights_mercado?.length ? marketSection(a.insights_mercado, fontes) : null,

    h("div", { class: "two-col" },
      block("Pontos fortes", {},
        h("ul", { class: "strengths" }, a.pontos_fortes.map((p) =>
          h("li", {}, h("strong", {}, p.titulo), h("span", {}, p.evidencia))))),
      a.distribuicao_forcas?.length
        ? block("Onde está sua força", { glow: true, sub: "Peso de cada área no valor do seu perfil." },
            strengthDonut(a.distribuicao_forcas))
        : null,
    ),

    a.skills_a_melhorar?.length
      ? block("Skills a desenvolver", { wide: true, sub: "O que seu perfil mostra hoje contra o que o mercado espera para o cargo." },
          skillsChart(a.skills_a_melhorar),
          h("ul", { class: "skill-tips" }, a.skills_a_melhorar.map((sk) =>
            h("li", {}, h("strong", {}, sk.skill), h("span", {}, sk.como_desenvolver)))))
      : null,

    h("div", { class: "two-col" },
      a.alertas?.length
        ? block("O que faz um recrutador passar direto", {},
            h("ul", { class: "alerts" }, a.alertas.map((t) => h("li", {}, t))))
        : null,
      a.cargos_compativeis?.length
        ? block("Cargos para os quais você já é competitivo", {},
            h("ul", { class: "roles" }, a.cargos_compativeis.map((c) =>
              h("li", {},
                h("span", { class: "role-name" }, c.cargo),
                h("span", { class: "role-value" }, `${c.aderencia}%`),
                h("span", { class: "role-bar", "aria-hidden": "true" }, h("span", { style: `width:${c.aderencia}%` }))))))
        : null,
    ),

    block("Nota por seção", { aside: h("span", { class: "hint" }, "Das mais fracas para as mais fortes. Clique para ver o que mudar.") },
      h("ul", { class: "sections" }, worstFirst.map(sectionRow))),

    block("Plano de ação", { sub: "Em ordem de prioridade." },
      h("ol", { class: "plan" }, a.plano_acao.map((item) =>
        h("li", {},
          h("span", {}, item.acao),
          h("span", { class: "plan-tags" },
            "Impacto ", h("strong", {}, IMPACT_LABEL[item.impacto] ?? item.impacto),
            ", esforço ", h("strong", {}, EFFORT_LABEL[item.esforco] ?? item.esforco)))))),

    block("Headlines sugeridas", {},
      a.headline_atual ? h("p", { class: "current" }, "Hoje: ", h("s", {}, a.headline_atual)) : null,
      h("ul", { class: "suggestions" }, a.headlines_sugeridas.map((text) =>
        h("li", { class: "suggestion" }, h("p", {}, h("span", { class: "marked" }, text)), copyButton(() => text))))),

    block("Seção Sobre reescrita", { aside: copyButton(() => a.sobre_sugerido) },
      h("p", { class: "about-text" }, a.sobre_sugerido),
      h("p", { class: "hint", style: "margin-top:1rem" }, "Troque os trechos entre colchetes pelos seus dados reais antes de publicar.")),

    h("div", { class: "two-col" },
      block("Palavras-chave para incluir", { aside: copyButton(() => a.palavras_chave.join(", "), "Copiar todas") },
        h("ul", { class: "keywords" }, a.palavras_chave.map((k) => h("li", {}, k)))),
      a.ideias_de_posts?.length
        ? block("Ideias de posts", { sub: "Para reforçar seu posicionamento." },
            h("ul", { class: "posts" }, a.ideias_de_posts.map((p) =>
              h("li", {}, h("strong", {}, p.tema), h("span", {}, p.gancho), copyButton(() => p.gancho, "Copiar gancho")))))
        : null,
    ),

    h("div", { class: "report-actions" },
      h("button", { type: "button", class: "primary", onclick: () => resetToForm(false) }, "Analisar outro perfil"),
      h("button", { type: "button", class: "button", onclick: () => downloadPdf(a.nome) }, "Baixar relatório em PDF"),
    ),
  ];

  report.replaceChildren(...blocks.filter(Boolean));
  report.hidden = false;
  window.scrollTo({ top: 0 });
  report.focus();
}

function resetToForm(focusPdf) {
  report.hidden = true;
  landing.hidden = false;
  setFormError("");
  if (focusPdf) {
    highlightPdf();
  } else {
    form.reset();
    showFile(null);
    window.scrollTo({ top: 0 });
    urlInput.focus();
  }
}
