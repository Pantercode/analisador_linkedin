import { bindTooltip, formatYears, h, s } from "./dom.js";

/* Rampa ordinal de laranja (validada no fundo escuro): fatias maiores ficam mais claras. */
const FORCE_RAMP = ["#ffc29e", "#ff9a5c", "#ff5a1f", "#c8430f", "#8f300b"];

const rad = (deg) => (deg * Math.PI) / 180;
const polar = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];

/** Setor de anel entre dois ângulos (graus, 0 = direita, sentido horário). */
function sector(cx, cy, outer, inner, start, end) {
  const large = end - start > 180 ? 1 : 0;
  const [x1, y1] = polar(cx, cy, outer, start);
  const [x2, y2] = polar(cx, cy, outer, end);
  const [x3, y3] = polar(cx, cy, inner, end);
  const [x4, y4] = polar(cx, cy, inner, start);
  return `M${x1} ${y1}A${outer} ${outer} 0 ${large} 1 ${x2} ${y2}L${x3} ${y3}A${inner} ${inner} 0 ${large} 0 ${x4} ${y4}Z`;
}

/* ---------- Medidor segmentado da nota geral ---------- */

export function scoreGauge(score, { label = "Nota geral" } = {}) {
  const count = 24;
  const step = 180 / count;
  const filled = Math.round((score / 100) * count);
  const svg = s("svg", { viewBox: "0 0 240 132", "aria-hidden": "true" });
  for (let i = 0; i < count; i += 1) {
    const start = 180 + i * step + 1.4;
    const end = 180 + (i + 1) * step - 1.4;
    const on = i < filled;
    svg.append(s("path", {
      d: sector(120, 122, 112, 80, start, end),
      class: on ? "gauge-seg is-on" : "gauge-seg",
      style: on ? `--i:${i};--o:${0.55 + (0.45 * i) / Math.max(filled - 1, 1)}` : null,
    }));
  }
  return h("div", { class: "gauge", role: "img", "aria-label": `${label}: ${score} de 100` },
    svg,
    h("div", { class: "gauge-value", "aria-hidden": "true" }, h("strong", {}, String(score)), h("span", {}, "de 100")),
  );
}

/* ---------- Rosca: onde está a força do perfil ---------- */

export function strengthDonut(areas) {
  const total = areas.reduce((sum, a) => sum + a.percentual, 0) || 1;
  const data = [...areas]
    .sort((a, b) => b.percentual - a.percentual)
    .slice(0, FORCE_RAMP.length)
    .map((a, i) => ({ ...a, share: Math.round((a.percentual / total) * 100), color: FORCE_RAMP[i] }));

  const svg = s("svg", { viewBox: "0 0 200 200", "aria-hidden": "true" });
  const legendRows = [];
  const segments = [];
  let angle = -90;
  const highlight = (index) => {
    segments.forEach((seg, i) => seg.classList.toggle("is-dim", index !== null && i !== index));
    legendRows.forEach((row, i) => row.classList.toggle("is-dim", index !== null && i !== index));
  };

  // Mouse destaca ao passar; no toque, um toque fixa o destaque e outro toque solta.
  let pinned = null;
  const bindHighlight = (el, i) => {
    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") highlight(i); });
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") highlight(pinned); });
    el.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse") return;
      pinned = pinned === i ? null : i;
      highlight(pinned);
    });
  };

  data.forEach((item, i) => {
    const sweep = (item.share / 100) * 360;
    const gap = data.length > 1 ? 1.6 : 0;
    const seg = s("path", {
      d: sector(100, 100, 92, 62, angle + gap, angle + Math.max(sweep - gap, gap + 0.5)),
      fill: item.color,
      class: "donut-seg",
    });
    angle += sweep;
    bindHighlight(seg, i);
    bindTooltip(seg, () => [h("strong", {}, item.area), h("span", {}, `${item.share}% do valor do perfil`)]);
    segments.push(seg);
    svg.append(seg);

    const row = h("li", { tabindex: "0" },
      h("span", { class: "swatch", style: `background:${item.color}`, "aria-hidden": "true" }),
      h("span", { class: "legend-name" }, item.area),
      h("span", { class: "legend-value" }, `${item.share}%`),
    );
    bindHighlight(row, i);
    row.addEventListener("focus", () => highlight(i));
    row.addEventListener("blur", () => highlight(pinned));
    legendRows.push(row);
  });

  const top = data[0];
  return h("div", { class: "donut-chart" },
    h("div", { class: "donut", role: "img", "aria-label": data.map((d) => `${d.area} ${d.share}%`).join(", ") },
      svg,
      top ? h("div", { class: "donut-center", "aria-hidden": "true" }, h("strong", {}, `${top.share}%`), h("span", {}, top.area)) : null,
    ),
    h("ul", { class: "legend legend-list" }, legendRows),
  );
}

/* ---------- Barras em pílula: skills a melhorar ---------- */

export function skillsChart(skills) {
  const biggestGap = Math.max(...skills.map((sk) => sk.nivel_esperado - sk.nivel_atual));
  const groups = skills.map((sk) => {
    const gap = sk.nivel_esperado - sk.nivel_atual;
    const group = h("div", { class: "skill-group", tabindex: "0", "aria-label": `${sk.skill}: hoje ${sk.nivel_atual}, esperado ${sk.nivel_esperado}` },
      h("div", { class: "pills" },
        gap === biggestGap && gap > 0
          ? h("span", { class: "gap-tag", style: `--top:${Math.max(sk.nivel_atual, sk.nivel_esperado)}` }, `faltam ${gap}`)
          : null,
        h("span", { class: "bar-pill pill-now", style: `--v:${Math.max(sk.nivel_atual, 3)}` }),
        h("span", { class: "bar-pill pill-goal", style: `--v:${Math.max(sk.nivel_esperado, 3)}` }),
      ),
      h("span", { class: "skill-label" }, sk.skill),
    );
    bindTooltip(group, () => [
      h("strong", {}, sk.skill),
      h("span", {}, `Hoje no perfil: ${sk.nivel_atual}`),
      h("span", {}, `Esperado para o cargo: ${sk.nivel_esperado}`),
    ]);
    return group;
  });

  return h("div", { class: "skills-chart" },
    h("ul", { class: "legend legend-inline" },
      h("li", {}, h("span", { class: "swatch swatch-now", "aria-hidden": "true" }), "Hoje no perfil"),
      h("li", {}, h("span", { class: "swatch swatch-goal", "aria-hidden": "true" }), "Esperado para o cargo"),
    ),
    h("div", { class: "skills-plot" },
      h("div", { class: "grid-lines", "aria-hidden": "true" },
        [100, 75, 50, 25, 0].map((v) => h("span", { style: `--y:${v}` }, String(v)))),
      h("div", { class: "skill-groups" }, groups),
    ),
  );
}

/* ---------- Colunas: tempo em cada empresa ---------- */

function niceMax(value) {
  if (value <= 2) return 2;
  if (value <= 5) return Math.ceil(value);
  return Math.ceil(value / 2) * 2;
}

export function careerChart(passagens, { interactive = true, onPick = null } = {}) {
  const max = niceMax(Math.max(...passagens.map((p) => p.anos), 1));
  const tickStep = max <= 5 ? 1 : max / 4;
  const ticks = [];
  for (let v = max; v >= 0; v -= tickStep) ticks.push(Math.round(v * 10) / 10);

  const detail = h("div", { class: "company-card", "aria-live": "polite" });
  const columns = [];

  const select = (index) => {
    const p = passagens[index];
    columns.forEach((col, i) => {
      col.classList.toggle("is-selected", i === index);
      col.setAttribute("aria-pressed", String(i === index));
    });
    if (!interactive) return;
    detail.replaceChildren(...[
      h("div", { class: "company-head" },
        h("h4", {}, p.empresa),
        p.setor ? h("span", { class: "tag" }, p.setor) : null,
      ),
      h("p", { class: "company-role" }, p.cargo),
      h("p", { class: "company-period" }, `${p.periodo}, ${formatYears(p.anos)}${p.atual ? ", emprego atual" : ""}`),
      h("dl", {},
        h("dt", {}, "Sobre a empresa"), h("dd", {}, p.descricao_empresa),
        h("dt", {}, "O que você fez"), h("dd", {}, p.atuacao),
        h("dt", {}, "Destaque"), h("dd", {}, p.destaque),
      ),
      onPick ? h("p", { class: "hint" }, "Clique na coluna para ver esse capítulo na sua linha do tempo.") : null,
    ].filter(Boolean));
  };

  passagens.forEach((p, i) => {
    const col = h("button", {
      type: "button",
      class: "career-col",
      style: `--v:${(p.anos / max) * 100}`,
      "aria-label": `${p.empresa}: ${formatYears(p.anos)}`,
      tabindex: interactive ? null : "-1",
    },
      h("span", { class: "career-bar" }, h("span", { class: "career-years" }, formatYears(p.anos))),
      h("span", { class: "career-label", title: p.empresa }, p.empresa),
    );
    if (interactive) {
      col.addEventListener("mouseenter", () => select(i));
      col.addEventListener("focus", () => select(i));
      col.addEventListener("click", () => {
        select(i);
        onPick?.(i);
      });
    }
    columns.push(col);
  });

  const current = passagens.findIndex((p) => p.atual);
  select(current >= 0 ? current : passagens.length - 1);

  return h("div", { class: interactive ? "career" : "career career-preview" },
    h("div", { class: "career-plot" },
      h("div", { class: "grid-lines grid-years", "aria-hidden": "true" },
        ticks.map((v) => h("span", { style: `--y:${(v / max) * 100}` }, `${v.toLocaleString("pt-BR")}a`))),
      h("div", { class: "career-cols" }, columns),
    ),
    interactive ? detail : null,
  );
}

export function careerStats(passagens) {
  const total = passagens.reduce((sum, p) => sum + p.anos, 0);
  const longest = passagens.reduce((a, b) => (b.anos > a.anos ? b : a));
  const stat = (label, value, note) =>
    h("div", { class: "stat" }, h("span", { class: "stat-label" }, label), h("strong", {}, value), note ? h("span", { class: "stat-note" }, note) : null);
  return h("div", { class: "stats" },
    stat("Experiência total", formatYears(total)),
    stat("Empresas", String(passagens.length)),
    stat("Tempo médio por empresa", formatYears(total / passagens.length)),
    stat("Maior permanência", formatYears(longest.anos), longest.empresa),
  );
}

/* ---------- Medidores em blocos: indicadores e cargos ---------- */

export function blockMeter(value, blocks = 12) {
  const filled = Math.round((value / 100) * blocks);
  return h("span", { class: "block-meter", "aria-hidden": "true" },
    Array.from({ length: blocks }, (_, i) => h("span", { class: i < filled ? "is-on" : null })));
}
