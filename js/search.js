/* Hail Games — busca global instantânea (sem rede, índice em memória).
   - Botão no header ([data-search-open]) abre um dialog acessível.
   - Índice: artigos publicados (window.HAIL_POSTS), catálogo (window.HAIL_GAMES)
     e páginas fixas do site. Índice construído só na primeira abertura.
   - Atalhos: Ctrl/Cmd+K e "/" abrem (fora de campos de texto); Esc fecha.
   - Teclado no resultado: ↑ ↓ navegam, Enter abre; foco preso no dialog.
   Nada de innerHTML com dados: tudo é criado com createElement/textContent. */
(function () {
  "use strict";
  var H = window.HailHelpers;
  if (!H) return;

  var REL_BASE = /\/posts\/[^/]*\.html$/.test(window.location.pathname) ? "../" : "";
  var SUGGESTIONS = ["GTA V", "Sonic", "Machlator", "888", "Ultimate Spider-Man"];
  var GROUP_LABEL = { article: "Artigos", game: "Jogos", page: "Páginas" };
  var LIMIT = { article: 6, game: 8, page: 6 };

  var index = null; // array de entradas {type,title,subtitle,href,hay,titleHay,tagsHay,order,external}
  var metrics = { indexMs: 0, openMs: 0, searchMs: 0, warmed: false };

  function nfc(str) { return H.normalize(String(str == null ? "" : str)); }

  function catLabels(post) {
    return (post.categories || []).map(function (c) { return (H.CATEGORIES[c] || {}).label || c; }).join(" / ");
  }

  function buildIndex() {
    var t0 = performance.now();
    var entries = [];
    var posts = window.HAIL_POSTS || [];
    posts.forEach(function (p) {
      var faqText = (p.faq || []).map(function (it) { return it && typeof it === "object" ? (it.q || "") + " " + (it.a || "") : ""; }).join(" ");
      var tags = (p.tags || []).join(" ");
      var hay = H.articleHaystack(p) + " " + nfc(faqText);
      var sub = [catLabels(p), H.formatDatePT(p.date), (p.readingTime || 1) + " min de leitura"].filter(Boolean).join(" / ");
      entries.push({
        type: "article",
        title: p.title,
        subtitle: sub,
        href: REL_BASE + (p.hasStaticPage === false ? "post.html?slug=" + encodeURIComponent(p.slug) : "posts/" + encodeURIComponent(p.slug) + ".html"),
        hay: hay,
        titleHay: nfc(p.title),
        tagsHay: nfc(tags),
        order: entries.length
      });
    });
    var games = window.HAIL_GAMES || [];
    games.forEach(function (g) {
      var tags = (g.tags || []).join(" ");
      entries.push({
        type: "game",
        title: g.title,
        subtitle: [g.methodLabel || "Método não informado no vídeo", g.chipRef || "Não informado no vídeo"].join(" · "),
        href: H.watchUrl(g.videoId),
        external: true,
        hay: H.gameHaystack(g),
        titleHay: nfc(g.title),
        tagsHay: nfc(tags + " " + (g.methodLabel || "") + " " + (g.chipRef || "")),
        order: entries.length
      });
    });
    var pages = [
      { title: "Início", subtitle: "Página inicial — último teste e destaques", href: REL_BASE + "index.html#inicio", kw: "inicio home pagina inicial destaque" },
      { title: "Artigos", subtitle: "Todos os artigos publicados no blog", href: REL_BASE + "index.html#artigos", kw: "artigos posts blog ler testes" },
      { title: "Jogos testados", subtitle: "Catálogo de jogos com vídeo verificado", href: REL_BASE + "index.html#catalogo", kw: "jogos catalogo games testados lista" },
      { title: "Sobre", subtitle: "Sobre o Hail Games e o canal", href: REL_BASE + "index.html#sobre", kw: "sobre hail games canal autor" },
      { title: "Comunidade", subtitle: "YouTube, Telegram e WhatsApp Android Ports BR", href: REL_BASE + "index.html#comunidade", kw: "comunidade youtube telegram whatsapp canal" },
      { title: "Configurações", subtitle: "Aparência, movimento e privacidade", href: REL_BASE + "configuracoes.html", kw: "configuracoes ajustes tema modo noturno aparencia acessibilidade" }
    ];
    pages.forEach(function (pg) {
      entries.push({
        type: "page",
        title: pg.title,
        subtitle: pg.subtitle,
        href: pg.href,
        hay: nfc(pg.title + " " + pg.subtitle + " " + pg.kw),
        titleHay: nfc(pg.title),
        tagsHay: nfc(pg.kw),
        order: entries.length
      });
    });
    index = entries;
    metrics.indexMs = performance.now() - t0;
  }

  /* Busca: todos os termos precisam aparecer (sem acento, sem caixa). */
  function runSearch(query) {
    if (!index) buildIndex();
    var t0 = performance.now();
    var q = nfc(query).trim().replace(/\s+/g, " ");
    var result = { query: q, groups: { article: [], game: [], page: [] }, total: 0, tokens: [] };
    if (!q) { metrics.searchMs = performance.now() - t0; return result; }
    var tokens = q.split(" ");
    result.tokens = tokens;
    var found = [];
    for (var i = 0; i < index.length; i++) {
      var e = index[i];
      var ok = true;
      for (var t = 0; t < tokens.length; t++) {
        if (e.hay.indexOf(tokens[t]) === -1) { ok = false; break; }
      }
      if (!ok) continue;
      var score = 0;
      if (e.titleHay === q) score += 100;
      else if (e.titleHay.indexOf(q) === 0) score += 60;
      else if (e.titleHay.indexOf(q) !== -1) score += 40;
      if (e.tagsHay.indexOf(q) !== -1) score += 18;
      for (var k = 0; k < tokens.length; k++) {
        if (e.titleHay.indexOf(tokens[k]) !== -1) score += 8;
      }
      found.push({ e: e, score: score });
    }
    found.sort(function (a, b) { return b.score - a.score || a.e.order - b.e.order; });
    for (var g = 0; g < found.length; g++) {
      var item = found[g].e;
      var bucket = result.groups[item.type];
      if (bucket.length < LIMIT[item.type]) {
        bucket.push(item);
        result.total++;
      }
    }
    metrics.searchMs = performance.now() - t0;
    return result;
  }

  /* ---------- destaque do termo (preserva acentos e maiúsculas do original) ---------- */
  function normWithMap(str) {
    var norm = "";
    var map = [];
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      var n = typeof ch.normalize === "function"
        ? ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        : ch.toLowerCase();
      for (var j = 0; j < n.length; j++) { norm += n[j]; map.push(i); }
    }
    return { norm: norm, map: map };
  }
  function highlightInto(parent, text, tokens) {
    text = String(text || "");
    if (!tokens || !tokens.length || !text) { parent.appendChild(document.createTextNode(text)); return; }
    var nm = normWithMap(text);
    var ranges = [];
    tokens.forEach(function (tk) {
      if (!tk) return;
      var from = 0, pos;
      while ((pos = nm.norm.indexOf(tk, from)) !== -1) {
        ranges.push([nm.map[pos], nm.map[pos + tk.length - 1] + 1]);
        from = pos + tk.length;
      }
    });
    if (!ranges.length) { parent.appendChild(document.createTextNode(text)); return; }
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [ranges[0]];
    for (var i = 1; i < ranges.length; i++) {
      var last = merged[merged.length - 1];
      if (ranges[i][0] <= last[1]) last[1] = Math.max(last[1], ranges[i][1]);
      else merged.push(ranges[i]);
    }
    var cursor = 0;
    merged.forEach(function (r) {
      if (r[0] > cursor) parent.appendChild(document.createTextNode(text.slice(cursor, r[0])));
      var mark = document.createElement("mark");
      mark.className = "hs-mark";
      mark.textContent = text.slice(r[0], r[1]);
      parent.appendChild(mark);
      cursor = r[1];
    });
    if (cursor < text.length) parent.appendChild(document.createTextNode(text.slice(cursor)));
  }

  /* ---------- DOM do overlay (criado uma vez, só quando a página carrega) ---------- */
  var overlay, dialog, input, resultsEl, statusEl, countEl, openerEl = null, lastFocused = null;
  document.addEventListener("hail:data-updated", function () {
    index = null;
    if (overlay && !overlay.hidden && input) render(input.value);
  });
  var optionEls = [];
  var activeIndex = -1;
  var debounceTimer = 0;
  var lastQuery = "";
  var isOpen = false;

  function buildOverlay() {
    overlay = document.createElement("div");
    overlay.className = "hs-overlay";
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="hs-backdrop" data-search-dismiss></div>' +
      '<div class="hs-dialog" role="dialog" aria-modal="true" aria-labelledby="hs-heading">' +
        '<h2 id="hs-heading" class="sr-only">Buscar no site</h2>' +
        '<div class="hs-field">' +
          '<svg class="hs-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
          '<input id="hs-input" class="hs-input" type="search" role="combobox" aria-expanded="true" aria-controls="hs-results" aria-autocomplete="list" aria-activedescendant="" aria-describedby="hs-status" aria-label="Buscar artigos, jogos e páginas" placeholder="Buscar artigos, jogos e páginas…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" maxlength="80">' +
          '<button type="button" class="hs-esc" data-search-dismiss aria-label="Fechar busca (Esc)">Esc</button>' +
        '</div>' +
        '<p id="hs-status" class="sr-only" role="status" aria-live="polite"></p>' +
        '<div id="hs-results" class="hs-results" role="listbox" aria-label="Resultados da busca"></div>' +
        '<div class="hs-foot" aria-hidden="true"><span>↑ ↓ navegar / Enter abrir / Esc fechar</span><span class="hs-foot-count" data-hs-count></span></div>' +
      '</div>';
    document.body.appendChild(overlay);
    dialog = overlay.querySelector(".hs-dialog");
    input = overlay.querySelector("#hs-input");
    resultsEl = overlay.querySelector("#hs-results");
    statusEl = overlay.querySelector("#hs-status");
    countEl = overlay.querySelector("[data-hs-count]");

    input.addEventListener("input", function () {
      window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(function () { render(input.value); }, 40);
    });
    input.addEventListener("keydown", onInputKeydown);
    overlay.addEventListener("keydown", onOverlayKeydown);
    overlay.addEventListener("click", function (e) {
      var dismiss = e.target.closest && e.target.closest("[data-search-dismiss]");
      if (dismiss) { close(); return; }
      var chip = e.target.closest && e.target.closest("[data-suggest]");
      if (chip) {
        input.value = chip.getAttribute("data-suggest");
        render(input.value);
        input.focus();
      }
    });
    overlay.addEventListener("mousemove", function (e) {
      var opt = e.target.closest && e.target.closest(".hs-option");
      if (opt) setActive(Number(opt.getAttribute("data-index")));
    });
  }

  function setStatus(text) { if (statusEl) statusEl.textContent = text; }

  function setActive(i) {
    if (!optionEls.length) { activeIndex = -1; input.setAttribute("aria-activedescendant", ""); return; }
    if (i < 0) i = optionEls.length - 1;
    if (i >= optionEls.length) i = 0;
    if (activeIndex >= 0 && optionEls[activeIndex]) {
      optionEls[activeIndex].setAttribute("aria-selected", "false");
      optionEls[activeIndex].classList.remove("is-active");
    }
    activeIndex = i;
    var el = optionEls[i];
    el.setAttribute("aria-selected", "true");
    el.classList.add("is-active");
    input.setAttribute("aria-activedescendant", el.id);
    if (el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }

  function makeOption(entry, tokens) {
    var a = document.createElement("a");
    a.className = "hs-option";
    a.id = "hs-opt-" + optionEls.length;
    a.setAttribute("role", "option");
    a.setAttribute("aria-selected", "false");
    a.setAttribute("tabindex", "-1");
    a.setAttribute("data-index", String(optionEls.length));
    a.href = entry.href;
    if (entry.external) { a.target = "_blank"; a.rel = "noopener"; }
    var badge = document.createElement("span");
    badge.className = "hs-option-kind";
    badge.setAttribute("aria-hidden", "true");
    badge.textContent = entry.type === "article" ? "Artigo" : entry.type === "game" ? "Jogo" : "Página";
    var body = document.createElement("span");
    body.className = "hs-option-body";
    var title = document.createElement("span");
    title.className = "hs-option-title";
    highlightInto(title, entry.title, tokens);
    var sub = document.createElement("span");
    sub.className = "hs-option-sub";
    highlightInto(sub, entry.subtitle, tokens);
    body.appendChild(title);
    body.appendChild(sub);
    a.appendChild(badge);
    a.appendChild(body);
    if (entry.external) {
      var ext = document.createElement("span");
      ext.className = "hs-option-ext";
      ext.setAttribute("aria-hidden", "true");
      ext.textContent = "YouTube ↗";
      a.appendChild(ext);
    }
    a.addEventListener("click", function () {
      /* navegação normal do link; só fecha o overlay sem devolver foco */
      close(true);
    });
    optionEls.push(a);
    return a;
  }

  function addGroup(label, entryList, tokens, startIndex) {
    var group = document.createElement("div");
    group.className = "hs-group";
    group.setAttribute("role", "group");
    group.setAttribute("aria-labelledby", "hs-group-" + startIndex);
    var head = document.createElement("div");
    head.className = "hs-group-title";
    head.id = "hs-group-" + startIndex;
    var name = document.createElement("span");
    name.textContent = label;
    var count = document.createElement("span");
    count.className = "hs-group-count";
    count.textContent = String(entryList.length);
    head.appendChild(name);
    head.appendChild(count);
    group.appendChild(head);
    entryList.forEach(function (entry) { group.appendChild(makeOption(entry, tokens)); });
    resultsEl.appendChild(group);
  }

  function addSuggestionChips(parent, tokens) {
    var wrap = document.createElement("div");
    wrap.className = "hs-chips";
    SUGGESTIONS.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hs-chip";
      b.setAttribute("data-suggest", s);
      highlightInto(b, s, tokens || []);
      wrap.appendChild(b);
    });
    parent.appendChild(wrap);
  }

  function render(rawQuery) {
    var query = String(rawQuery == null ? "" : rawQuery);
    lastQuery = query;
    var res = runSearch(query);
    optionEls = [];
    activeIndex = -1;
    input.setAttribute("aria-activedescendant", "");
    resultsEl.textContent = "";
    var tokens = res.tokens;

    if (!res.query) {
      /* Estado inicial: sugestões rápidas + atalhos de páginas (navegáveis por teclado). */
      var intro = document.createElement("div");
      intro.className = "hs-intro";
      var p = document.createElement("p");
      p.className = "hs-intro-title";
      p.textContent = "Sugestões rápidas";
      intro.appendChild(p);
      addSuggestionChips(intro, []);
      resultsEl.appendChild(intro);
      addGroup("Atalhos", res.groups.page, [], 0);
      countEl.textContent = "";
      setStatus("Digite para buscar. " + SUGGESTIONS.length + " sugestões rápidas disponíveis.");
      setActive(0);
      return;
    }

    if (!res.total) {
      var empty = document.createElement("div");
      empty.className = "hs-empty";
      var eTitle = document.createElement("p");
      eTitle.className = "hs-empty-title";
      eTitle.textContent = "Nada encontrado para “" + query.trim() + "”";
      var eText = document.createElement("p");
      eText.className = "hs-empty-text";
      eText.textContent = "Confira a grafia ou tente uma destas sugestões:";
      empty.appendChild(eTitle);
      empty.appendChild(eText);
      addSuggestionChips(empty, []);
      resultsEl.appendChild(empty);
      countEl.textContent = "0 resultados";
      setStatus("Nenhum resultado para " + query.trim() + ". Tente outra palavra ou use as sugestões.");
      return;
    }

    var order = ["article", "game", "page"];
    order.forEach(function (type, gi) {
      if (res.groups[type].length) addGroup(GROUP_LABEL[type], res.groups[type], tokens, gi);
    });
    countEl.textContent = res.total + (res.total === 1 ? " resultado" : " resultados");
    setStatus(res.total + (res.total === 1 ? " resultado" : " resultados") + " para " + query.trim() + ".");
    setActive(0);
  }

  function onInputKeydown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (optionEls.length) setActive(activeIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (optionEls.length) setActive(activeIndex - 1);
    } else if (e.key === "Enter") {
      if (activeIndex >= 0 && optionEls[activeIndex]) {
        e.preventDefault();
        optionEls[activeIndex].click();
      } else {
        /* sem opções ativas: espera o debounce e tenta abrir a primeira */
        window.clearTimeout(debounceTimer);
        render(input.value);
        if (activeIndex >= 0 && optionEls[activeIndex]) {
          e.preventDefault();
          optionEls[activeIndex].click();
        }
      }
    }
  }

  function focusables() {
    var nodes = overlay.querySelectorAll('button:not([disabled]), a[href], input:not([disabled])');
    var list = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.getAttribute("tabindex") === "-1") continue;
      if (n.offsetParent === null && n !== input) continue;
      list.push(n);
    }
    return list;
  }
  function onOverlayKeydown(e) {
    if (e.key === "Tab") {
      var list = focusables();
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      var idx = list.indexOf(document.activeElement);
      if (e.shiftKey) {
        if (idx <= 0) { e.preventDefault(); last.focus(); }
      } else if (idx === -1 || idx === list.length - 1) {
        e.preventDefault(); first.focus();
      }
    }
  }

  function open(query) {
    var t0 = performance.now();
    if (!index) buildIndex();
    if (!overlay) { buildOverlay(); render(""); }
    var active = document.activeElement;
    lastFocused = active && active !== document.body && active !== document.documentElement
      ? active
      : (openerEl || document.querySelector("[data-search-open]"));
    overlay.hidden = false;
    document.documentElement.classList.add("hs-locked");
    overlay.classList.add("is-open");
    input.setAttribute("aria-expanded", "true");
    if (typeof query === "string") input.value = query; else input.value = "";
    /* Reaproveita o estado inicial já montado no aquecimento (abertura instantânea). */
    if (lastQuery !== input.value || !resultsEl.firstChild) render(input.value);
    input.focus({ preventScroll: true });
    if (input.setSelectionRange) { try { input.setSelectionRange(input.value.length, input.value.length); } catch (err) { /* type=search */ } }
    isOpen = true;
    metrics.openMs = performance.now() - t0;
  }

  function close(skipRestore) {
    if (!overlay || overlay.hidden) return;
    window.clearTimeout(debounceTimer);
    overlay.classList.remove("is-open");
    overlay.hidden = true;
    document.documentElement.classList.remove("hs-locked");
    input.setAttribute("aria-expanded", "false");
    isOpen = false;
    if (!skipRestore) {
      var target = lastFocused && document.contains(lastFocused) && lastFocused !== document.body
        ? lastFocused
        : (openerEl || document.querySelector("[data-search-open]"));
      if (target && typeof target.focus === "function") target.focus({ preventScroll: true });
    }
  }

  function isTyping(el) {
    if (!el) return false;
    var tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true;
  }

  /* ---------- ligação com a página ---------- */
  function bindOpeners() {
    var buttons = document.querySelectorAll("[data-search-open]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function (e) {
        openerEl = e.currentTarget;
        open();
      });
    }
    if (!buttons.length) openerEl = null;
  }

  document.addEventListener("keydown", function (e) {
    if (isOpen) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      return;
    }
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey) && !e.altKey) {
      e.preventDefault();
      open();
      return;
    }
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (isTyping(e.target) || isTyping(document.activeElement)) return;
      e.preventDefault();
      open();
    }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindOpeners);
  else bindOpeners();

  /* Aquecimento: monta índice e overlay oculto nos tempos livres depois do load,
     para que a primeira abertura seja tão rápida quanto as seguintes (sem rede). */
  function warmUp() {
    if (isOpen) return;
    try {
      if (!index) buildIndex();
      if (!overlay) buildOverlay();
      if (!resultsEl.firstChild) render("");
      /* Força estilo + layout do overlay oculto uma vez, no tempo livre, para
         que o primeiro open() real não pague essa conta (foco/medição). */
      overlay.hidden = false;
      overlay.classList.add("is-warming");
      void overlay.offsetHeight;
      overlay.classList.remove("is-warming");
      overlay.hidden = true;
      metrics.warmed = true;
    } catch (e) { /* a busca continua funcionando sob demanda */ }
  }
  function scheduleWarmUp() {
    if (window.requestIdleCallback) window.requestIdleCallback(warmUp, { timeout: 2000 });
    else window.setTimeout(warmUp, 900);
  }
  if (document.readyState === "complete") scheduleWarmUp();
  else window.addEventListener("load", scheduleWarmUp, { once: true });

  /* Superfície pública mínima para testes/depuração. */
  window.HailSearch = {
    open: open,
    close: close,
    search: function (q) {
      var r = runSearch(q);
      return {
        total: r.total,
        articles: r.groups.article.map(function (e) { return e.title; }),
        games: r.groups.game.map(function (e) { return e.title; }),
        pages: r.groups.page.map(function (e) { return e.title; })
      };
    },
    metrics: metrics,
    isOpen: function () { return isOpen; }
  };
})();
