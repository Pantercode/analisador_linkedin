const SVG_NS = "http://www.w3.org/2000/svg";

function build(el, attrs, children) {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (key === "class") el.setAttribute("class", value);
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** Cria elementos com textContent, nunca innerHTML, porque o conteúdo vem da IA. */
export const h = (tag, attrs = {}, ...children) => build(document.createElement(tag), attrs, children);
export const s = (tag, attrs = {}, ...children) => build(document.createElementNS(SVG_NS, tag), attrs, children);

const tooltip = document.getElementById("tooltip");

function placeTooltip(target) {
  const rect = target.getBoundingClientRect();
  const width = tooltip.offsetWidth;
  const left = Math.min(
    Math.max(8, rect.left + rect.width / 2 - width / 2),
    document.documentElement.clientWidth - width - 8,
  );
  let top = rect.top - tooltip.offsetHeight - 10;
  if (top < 8) top = rect.bottom + 10;
  tooltip.style.left = `${left + window.scrollX}px`;
  tooltip.style.top = `${top + window.scrollY}px`;
}

/** Tooltip em hover e foco de teclado. `render` devolve os nós do conteúdo. */
export function bindTooltip(el, render) {
  const show = () => {
    tooltip.replaceChildren(...[render()].flat());
    tooltip.hidden = false;
    placeTooltip(el);
  };
  const hide = () => { tooltip.hidden = true; };
  el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(); });
  el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
  // no celular, tocar mostra o tooltip; tocar fora esconde
  el.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") show(); });
  el.addEventListener("focus", show);
  el.addEventListener("blur", hide);
}

document.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" && !tooltip.hidden) tooltip.hidden = true;
}, { capture: true });
window.addEventListener("scroll", () => { tooltip.hidden = true; }, { passive: true });

export const formatYears = (value) => {
  const rounded = Math.round(value * 10) / 10;
  const text = rounded.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return `${text} ${rounded === 1 ? "ano" : "anos"}`;
};
