/* Hail Games — efeito sazonal de ano novo: neve em recorte de papel + papel
   picado nas cores do site (vermelho #D93A22, tinta #171310, cinza #5C574E).
   - Janela: 26/12 a 06/01 (fuso local). ?nye=1 força a prévia em qualquer data.
   - Preferências: hail-nye-enabled=0 desliga de vez (tela de Configurações);
     hail-reduce-motion=1 ou prefers-reduced-motion: NÃO cria canvas (só texto).
   - Botão "Pausar efeito" (WCAG 2.2.2): vem logo após o skip-link (2º Tab),
     alterna partículas, estado em sessionStorage, alvo >= 44px, teclado OK.
   - O canvas só é criado quando o efeito realmente vai rodar (se a sessão
     começa pausada, nada é alocado).
   - Reage ao vivo a hail-prefs-change (tela de Configurações) e a storage.
   Para desligar o recurso de vez: remova este script das páginas (ou ajuste a
   janela em SEASON). */
(function () {
  "use strict";

  /* Janela sazonal (mês 0 = janeiro, 11 = dezembro). */
  var SEASON = { startMonth: 11, startDay: 26, endMonth: 0, endDay: 6 };
  var STORE_KEY = "hail-nye-paused";
  var force = /[?&]nye=1(?:&|$)/.test(window.location.search);

  /* Papel picado no papel claro (vermelho, tinta, cinza) e no modo noturno
     (vermelho claro, papel e areia), sempre visível no fundo da vez. */
  var LIGHT_PAPER = [
    [217, 58, 34, 0.88],
    [23, 19, 16, 0.5],
    [92, 87, 78, 0.55]
  ];
  var DARK_PAPER = [
    [255, 122, 99, 0.9],
    [247, 247, 245, 0.55],
    [201, 193, 178, 0.62]
  ];
  var PAPER_COLORS = LIGHT_PAPER;
  var lastTheme = null;
  function isDark() {
    return document.documentElement.getAttribute("data-theme") === "escuro";
  }

  var W = 0;
  var H = 0;
  var dpr = 1;
  var parts = [];
  var canvas = null;
  var ctx = null;
  var snowSprite = null;
  var toggle = null;
  var inited = false;
  var raf = 0;
  var lastDraw = 0;
  var paused = readPaused();

  function prefEnabled() {
    try { return window.localStorage.getItem("hail-nye-enabled") !== "0"; } catch (e) { return true; }
  }
  function readPaused() {
    try { return window.sessionStorage.getItem(STORE_KEY) === "1"; } catch (e) { return false; }
  }
  function motionReduced() {
    var system = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var user = document.documentElement.getAttribute("data-reduce-motion") === "1";
    return system || user;
  }

  /* Floco de neve = estrela de 6 braços em "recorte de papel": contorno de
     tinta + miolo de papel (visível sobre o fundo claro E sobre fotos/escuras).
     Sem gradiente/azul: nada de bokeh genérico. */
  var SPRITE = 64;
  function buildSprite() {
    var s = document.createElement("canvas");
    s.width = SPRITE;
    s.height = SPRITE;
    var sctx = s.getContext("2d");
    if (!sctx) return s;
    var half = SPRITE / 2;
    var L = 24;
    function arms(lineWidth, color) {
      sctx.strokeStyle = color;
      sctx.lineWidth = lineWidth;
      sctx.lineCap = "round";
      for (var i = 0; i < 3; i++) {
        var a = Math.PI / 3 * i;
        var dx = Math.cos(a) * L;
        var dy = Math.sin(a) * L;
        sctx.beginPath();
        sctx.moveTo(half - dx, half - dy);
        sctx.lineTo(half + dx, half + dy);
        sctx.stroke();
      }
    }
    arms(8.5, isDark() ? "rgba(247,247,245,0.30)" : "rgba(23,19,16,0.55)");
    arms(3.6, "rgba(247,247,245,0.98)");
    return s;
  }

  function targetCount() {
    var n = Math.round((window.innerWidth * window.innerHeight) / 10500);
    return Math.max(40, Math.min(120, n));
  }

  function makeSnow(initial) {
    var hero = Math.random() < 0.05; /* poucas partículas "herói", bem à frente */
    var layer = hero ? 1 : Math.random(); /* 0 = longe (menor/lenta/transparente) */
    var r = hero ? 7.5 + Math.random() * 2 : 1.9 + layer * 5.4;
    return {
      kind: "snow",
      layer: layer,
      x: Math.random(),
      y: initial ? Math.random() : -0.06,
      r: r,
      size: r * 2,
      vy: (0.012 + layer * 0.030) * (hero ? 0.7 : 1),
      sway: 0.006 + layer * 0.020,
      phase: Math.random() * Math.PI * 2,
      alpha: hero ? 1 : 0.5 + layer * 0.5
    };
  }

  function makePaper(initial) {
    var hero = Math.random() < 0.05;
    var layer = hero ? 1 : Math.random();
    var c = PAPER_COLORS[Math.floor(Math.random() * PAPER_COLORS.length)];
    var shape = Math.floor(Math.random() * 3); /* 0 retângulo, 1 losango, 2 fita */
    var w;
    var h;
    if (hero) {
      w = 12 + Math.random() * 4;
      h = 5 + Math.random() * 3.5;
    } else if (shape === 2) {
      w = 9 + Math.random() * 6;
      h = 2.4 + Math.random() * 1.4;
    } else {
      w = 5 + layer * 6;
      h = 3.5 + Math.random() * 4.5;
    }
    return {
      kind: "paper",
      layer: layer,
      shape: shape,
      x: Math.random(),
      y: initial ? Math.random() : -0.05,
      w: w,
      h: h,
      vy: (0.022 + layer * 0.036) * (hero ? 0.75 : 1),
      sway: 0.008 + layer * 0.016,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 1.8,
      style: "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + c[3] + ")"
    };
  }

  /* ~60% neve, ~40% papel picado. */
  function make(initial) {
    return Math.random() < 0.6 ? makeSnow(initial) : makePaper(initial);
  }

  function resize() {
    if (!canvas || !ctx) return;
    var newDpr = Math.min(window.devicePixelRatio || 1, 2);
    var nw = window.innerWidth;
    var nh = window.innerHeight;
    var changed = nw !== W || nh !== H || newDpr !== dpr;
    W = nw;
    H = nh;
    dpr = newDpr;
    if (changed) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    var n = targetCount();
    while (parts.length < n) parts.push(make(true));
    if (parts.length > n) parts.length = n;
    parts.sort(function (a, b) { return a.layer - b.layer; });
  }

  /* Cria canvas, sprite e partículas só quando o efeito vai rodar de fato. */
  function init() {
    if (inited) return;
    inited = true;
    canvas = document.createElement("canvas");
    canvas.className = "nye-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.style.display = "none";
      return;
    }
    snowSprite = buildSprite();
    resize();
  }

  function draw(dt) {
    if (!ctx || !canvas || canvas.style.display === "none") return;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.y += p.vy * dt;
      p.phase += dt * 1.4;
      p.x += (0.006 + 0.01 * p.layer) * dt; /* vento suave para a direita */
      if (p.x >= 1) p.x -= 1;
      if (p.y > 1.06) {
        parts[i] = make(false);
        continue;
      }
      var x = (p.x + Math.sin(p.phase) * p.sway) * W;
      var y = p.y * H;
      if (p.kind === "snow") {
        ctx.globalAlpha = p.alpha;
        ctx.drawImage(snowSprite, x - p.r, y - p.r, p.size, p.size);
        ctx.globalAlpha = 1;
      } else {
        p.rot += p.vr * dt;
        var cos = Math.cos(p.rot);
        var sin = Math.sin(p.rot);
        /* Sem save/restore: matriz de rotação direto no transform. */
        ctx.setTransform(cos * dpr, sin * dpr, -sin * dpr, cos * dpr, x * dpr, y * dpr);
        ctx.fillStyle = p.style;
        if (p.shape === 1) {
          ctx.beginPath();
          ctx.moveTo(0, -p.h / 2);
          ctx.lineTo(p.w / 2, 0);
          ctx.lineTo(0, p.h / 2);
          ctx.lineTo(-p.w / 2, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
  }

  function step(ts) {
    raf = 0;
    if (paused || document.hidden) return;
    var gap = W < 700 ? 33 : 16; /* 30 fps no celular, 60 fps no desktop */
    if (lastDraw && ts - lastDraw < gap) {
      raf = window.requestAnimationFrame(step);
      return;
    }
    var dt = lastDraw ? Math.min((ts - lastDraw) / 1000, 0.05) : 0.016;
    lastDraw = ts;
    draw(dt);
    raf = window.requestAnimationFrame(step);
  }

  function start() {
    if (paused || document.hidden || raf) return;
    init();
    if (!ctx) return;
    lastDraw = 0;
    raf = window.requestAnimationFrame(step);
  }

  function stop() {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
  }

  /* ---------- Botão de pausa (WCAG 2.2.2) ---------- */
  function syncToggle() {
    if (!toggle) return;
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.textContent = paused ? "Retomar efeito" : "Pausar efeito";
    if (canvas) canvas.style.display = paused ? "none" : "block";
  }

  function createToggle() {
    if (toggle) return;
    toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "nye-toggle";
    toggle.addEventListener("click", function () {
      paused = !paused;
      try { window.sessionStorage.setItem(STORE_KEY, paused ? "1" : "0"); } catch (e) { /* sem storage */ }
      syncToggle();
      if (paused) stop();
      else start();
    });
    var skip = document.querySelector(".skip-link");
    if (skip && skip.parentNode) skip.parentNode.insertBefore(toggle, skip.nextSibling);
    else document.body.insertBefore(toggle, document.body.firstChild);
    syncToggle();
  }

  function teardown() {
    stop();
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = null;
    ctx = null;
    snowSprite = null;
    parts = [];
    W = 0;
    H = 0;
    dpr = 1;
    inited = false;
    if (toggle && toggle.parentNode) toggle.parentNode.removeChild(toggle);
    toggle = null;
  }

  /* Aplica o estado atual: sazonalidade + preferência + movimento reduzido. */
  function apply() {
    /* Tema mudou (Configurações → Modo noturno): recria as partículas com a
       paleta certa para o fundo claro ou escuro. */
    var theme = isDark() ? "dark" : "light";
    if (theme !== lastTheme) {
      if (inited) teardown();
      lastTheme = theme;
    }
    PAPER_COLORS = theme === "dark" ? DARK_PAPER : LIGHT_PAPER;

    var now = new Date();
    var month = now.getMonth();
    var day = now.getDate();
    var inSeason = (month === SEASON.startMonth && day >= SEASON.startDay) ||
      (month === SEASON.endMonth && day <= SEASON.endDay);
    var on = (force || inSeason) && prefEnabled();
    var year = month === 0 ? now.getFullYear() : now.getFullYear() + 1;

    document.querySelectorAll("[data-nye-greet]").forEach(function (el) {
      if (on) {
        el.textContent = "Boas entradas " + year;
        el.hidden = false;
      } else {
        el.textContent = "";
        el.hidden = true;
      }
    });

    if (!on || motionReduced()) {
      teardown();
      return;
    }
    paused = readPaused();
    createToggle();
    syncToggle();
    if (paused) stop();
    else start();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
    else if (toggle && !paused) start();
  });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    if (!inited) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 150);
  });

  /* Tela de Configurações e outras abas mudando preferências ao vivo. */
  window.addEventListener("hail-prefs-change", function (e) {
    var k = e && e.detail ? e.detail.key : "all";
    if (k === "all" || k === "hail-nye-enabled" || k === "hail-reduce-motion" || k === "hail-theme") apply();
  });
  window.addEventListener("storage", function (e) {
    if (e.key === null || e.key === "hail-nye-enabled" || e.key === "hail-reduce-motion" || e.key === "hail-theme") apply();
  });
  if (window.matchMedia) {
    var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.addEventListener) mq.addEventListener("change", apply);
    else if (mq.addListener) mq.addListener(apply);
  }

  apply();
})();
