/* Efeitos da página inicial: faíscas no feixe de luz, holofote que segue o mouse
   e entrada dos blocos ao rolar. Tudo desliga com "reduzir movimento". */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;

/* ---------- Entrada dos blocos ao rolar ---------- */

const revealTargets = document.querySelectorAll(".reveal");
if (reduceMotion || !("IntersectionObserver" in window)) {
  revealTargets.forEach((el) => el.classList.add("is-visible"));
} else {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.18, rootMargin: "0px 0px -40px 0px" });
  revealTargets.forEach((el) => observer.observe(el));
}

/* ---------- Holofote que acompanha o mouse nos cartões ---------- */

if (finePointer && !reduceMotion) {
  document.querySelectorAll(".spotlight").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  });

  // brilho de fundo do hero segue o cursor devagar
  const hero = document.querySelector(".intro");
  let targetX = 0.7, targetY = 0.3, x = targetX, y = targetY, frame = null;
  const follow = () => {
    x += (targetX - x) * 0.06;
    y += (targetY - y) * 0.06;
    document.body.style.setProperty("--cx", `${(x * 100).toFixed(2)}%`);
    document.body.style.setProperty("--cy", `${(y * 100).toFixed(2)}%`);
    frame = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.001 ? requestAnimationFrame(follow) : null;
  };
  hero?.addEventListener("pointermove", (event) => {
    targetX = event.clientX / window.innerWidth;
    targetY = (event.clientY + window.scrollY) / document.documentElement.scrollHeight;
    if (!frame) frame = requestAnimationFrame(follow);
  });
}

/* ---------- Faíscas subindo pelo feixe de luz ---------- */

const canvas = document.getElementById("sparks");
if (canvas && !reduceMotion) {
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = 0, height = 0, beamX = 0, running = true;
  const sparks = [];

  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    beamX = width * (width < 760 ? 0.5 : 0.72);
  };

  const spawn = () => ({
    x: beamX + (Math.random() - 0.5) * (width < 760 ? 220 : 340) * Math.random(),
    y: height * (0.55 + Math.random() * 0.5),
    r: 0.6 + Math.random() * 1.8,
    vy: 0.25 + Math.random() * 0.7,
    vx: (Math.random() - 0.5) * 0.25,
    life: 0,
    max: 260 + Math.random() * 320,
    cream: Math.random() < 0.3,
  });

  const tick = () => {
    if (!running) return;
    ctx.clearRect(0, 0, width, height);
    if (sparks.length < (width < 760 ? 35 : 70)) sparks.push(spawn());
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const p = sparks[i];
      p.life += 1;
      p.y -= p.vy;
      p.x += p.vx + Math.sin((p.life + i * 13) / 40) * 0.15;
      const t = p.life / p.max;
      if (t >= 1 || p.y < -10) {
        sparks.splice(i, 1);
        continue;
      }
      const alpha = Math.sin(Math.PI * t) * 0.85;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.cream ? `rgba(242, 230, 214, ${alpha})` : `rgba(255, 122, 61, ${alpha})`;
      ctx.shadowColor = "rgba(255, 90, 31, .9)";
      ctx.shadowBlur = 8;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  };

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) requestAnimationFrame(tick);
  });
  // pausa quando o hero sai da tela
  new IntersectionObserver(([entry]) => {
    const wasRunning = running;
    running = entry.isIntersecting && !document.hidden;
    if (running && !wasRunning) requestAnimationFrame(tick);
  }).observe(canvas);
  requestAnimationFrame(tick);
}
