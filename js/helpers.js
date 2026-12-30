/* Hail Games — helpers compartilhados (home + redirector + páginas estáticas). */
(function () {
  "use strict";

  var CATEGORIES = {
    "port-nativo": { label: "Port Nativo", badge: "badge-amber" },
    "machlator": { label: "Machlator LD", badge: "badge-cyan" },
    "machlator-app": { label: "Machlator", badge: "badge-cyan" },
    "lemon-native": { label: "Lemon Native", badge: "badge-lime" },
    "bachata": { label: "Bachata S4", badge: "badge-red" },
    "hakux": { label: "hakuX", badge: "badge-cyan" },
    "3decker-nx": { label: "3decker-NX", badge: "badge-cyan" },
    "navegador": { label: "Pelo navegador", badge: "badge-lime" },
    "nao-informado": { label: "Método não informado", badge: "" },
    "classicos": { label: "Clássicos testados", badge: "badge-cyan" },
    "guias": { label: "Guias", badge: "badge-amber" },
    "noticias": { label: "Notícias", badge: "badge-lime" }
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function formatDatePT(iso) {
    var d = new Date(iso + "T12:00:00");
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  }

  function formatViews(n) {
    return Number(n).toLocaleString("pt-BR");
  }

  function watchUrl(videoId) {
    return "https://www.youtube.com/watch?v=" + videoId;
  }

  function thumbUrl(videoId, size) {
    return "https://i.ytimg.com/vi/" + videoId + "/" + (size || "hqdefault") + ".jpg";
  }

  /* Larguras reais das variantes públicas do ytimg. */
  var THUMB_WIDTHS = { mqdefault: 320, hqdefault: 480, sddefault: 640, maxresdefault: 1280 };
  /* Tamanho de exibição do media dos cards de artigo/relacionados: 3 colunas
     >=921px, 2 colunas 681–920px, 1 coluna <=680px (css/blog.css). */
  var CARD_MEDIA_SIZES = "(min-width:921px) calc((min(1180px, 100vw - 2.5rem) - 2.8rem) / 3), (min-width:681px) calc((100vw - 3.7rem) / 2), calc(100vw - 2.5rem)";

  /* srcset das THUMBS de card, só até sddefault (640w): com densidade de tela
     alta o navegador tentaria pegar 1280w (250–380 KB por thumb, e há dezenas
     por página). mq/hq/sd existem para todo vídeo público do YouTube — nunca
     colocar variante inexistente no srcset (seria 404 na imagem escolhida).
     O teto de 640w vale para TODO srcset do site, inclusive hero e figura dos
     artigos (montados no HTML estático pelo gerador) — maxresdefault segue
     só no og:image, que a página não baixa. */
  function thumbSrcset(videoId) {
    var list = ["mqdefault", "hqdefault", "sddefault"];
    var parts = [];
    for (var i = 0; i < list.length; i++) {
      parts.push(thumbUrl(videoId, list[i]) + " " + THUMB_WIDTHS[list[i]] + "w");
    }
    return parts.join(", ");
  }

  function categoryBadge(key) {
    var cat = CATEGORIES[key] || { label: key, badge: "" };
    return el("span", "badge " + cat.badge, cat.label);
  }

  function normalize(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function playIcon() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M8 5.14v13.72c0 .8.87 1.3 1.56.88l10.5-6.86a1 1 0 0 0 0-1.76L9.56 4.26A1 1 0 0 0 8 5.14Z");
    svg.appendChild(path);
    return svg;
  }

  /* Texto completo de um bloco (para busca) — mesma coleta usada no gerador/validador. */
  function blockText(block) {
    if (!block) return "";
    var parts = [];
    if (block.text) parts.push(block.text);
    if (block.title) parts.push(block.title);
    if (block.cite) parts.push(block.cite);
    (block.items || []).forEach(function (it) {
      if (typeof it === "string") parts.push(it);
      else { if (it.q) parts.push(it.q); if (it.a) parts.push(it.a); if (it.label) parts.push(it.label); if (it.desc) parts.push(it.desc); }
    });
    if (block.caption) parts.push(block.caption);
    (block.head || []).forEach(function (h) { parts.push(h); });
    (block.rows || []).forEach(function (r) { r.forEach(function (c) { parts.push(c); }); });
    (block.pros || []).forEach(function (p) { parts.push(p); });
    (block.cons || []).forEach(function (p) { parts.push(p); });
    return parts.join(" ");
  }

  function articleHaystack(post) {
    var parts = [post.title, post.summary, post.lead, (post.tags || []).join(" ")];
    (post.categories || []).forEach(function (c) {
      var cat = CATEGORIES[c];
      if (cat) parts.push(cat.label);
    });
    (post.body || []).forEach(function (b) { parts.push(blockText(b)); });
    return normalize(parts.join(" "));
  }

  function gameHaystack(game) {
    return normalize([
      game.title, game.methodLabel, game.chipRef, game.platformOriginal,
      game.desc, formatViews(game.views), (game.tags || []).join(" ")
    ].join(" "));
  }

  /* Card de artigo — usado na home (destaques/grade). Linka a página estática. */
  function articleCard(post, opts) {
    opts = opts || {};
    var card = el("article", "card" + (opts.featured ? " featured-card" : ""));

    /* Sem vídeo correspondente, não há foto: só título e texto (nada de capa falsa). */
    if (post.cover || post.videoId) {
      var media = el("div", "card-media");
      var img = document.createElement("img");
      img.width = 480; img.height = 360;
      img.loading = "lazy"; img.decoding = "async"; img.alt = "";
      img.src = post.cover || thumbUrl(post.videoId, "hqdefault");
      /* Capa local com variantes geradas (coverSrcset) ou thumb do YouTube.
         Com capa local e sem coverSrcset, não misturar fontes: o srcset do
         YouTube sobreporia uma capa própria do site pela thumb do vídeo. */
      var srcset = post.coverSrcset || (post.cover ? "" : (post.videoId ? thumbSrcset(post.videoId) : ""));
      if (srcset) { img.srcset = srcset; img.sizes = CARD_MEDIA_SIZES; }
      /* Capa local que não existe (ex.: post publicado no Supabase apontando
         arquivo ausente no repositório) → cai para a thumb do vídeo; sem
         vídeo, remove a mídia em vez de exibir capa quebrada. */
      img.addEventListener("error", function () {
        if (post.videoId && post.cover) {
          img.onerror = null;
          img.srcset = "";
          img.src = thumbUrl(post.videoId, "hqdefault");
        } else if (post.cover) {
          media.remove();
        }
      });
      media.appendChild(img);
      card.appendChild(media);
    }

    var body = el("div", "card-body");
    var h3 = el("h3");
    var link = el("a", null, post.title);
    link.href = post.hasStaticPage === false
      ? "/post.html?slug=" + encodeURIComponent(post.slug)
      : "/posts/" + encodeURIComponent(post.slug) + ".html";
    h3.appendChild(link);
    body.appendChild(h3);
    body.appendChild(el("p", "card-summary", post.summary));

    var meta = el("p", "meta");
    var catLabels = (post.categories || []).map(function (c) { return (CATEGORIES[c] || {}).label || c; });
    if (catLabels.length) meta.appendChild(el("span", "meta-cats", catLabels.join(" / ")));
    var time = el("time", null, formatDatePT(post.date));
    time.setAttribute("datetime", post.date);
    meta.appendChild(time);
    meta.appendChild(el("span", null, post.readingTime + " min de leitura"));
    /* Visualizações da postagem (contador agregado do Supabase); só
       aparece quando o número veio — sem dado, sem elemento vazio. */
    if (typeof post.pageViews === "number" && isFinite(post.pageViews)) {
      var viewsLabel = window.HailSupabase && window.HailSupabase.formatViewsLabel
        ? window.HailSupabase.formatViewsLabel(post.pageViews)
        : "👁 " + formatViews(post.pageViews);
      if (viewsLabel) meta.appendChild(el("span", "meta-views", viewsLabel));
    }
    body.appendChild(meta);

    var foot = el("div", "card-foot");
    var read = el("a", "btn btn-yellow btn-small", "Ler artigo");
    read.href = link.href;
    read.setAttribute("aria-label", "Ler artigo: " + post.title);
    foot.appendChild(read);
    body.appendChild(foot);
    card.appendChild(body);
    return card;
  }

  function initMenu() {
    var toggle = document.querySelector("[data-menu-toggle]");
    var nav = document.querySelector("[data-mobile-nav]");
    if (!toggle || !nav) return;
    var root = document.documentElement;
    function isOpen() { return nav.classList.contains("is-open"); }
    /* Painel cobre o conteúdo enquanto aberto: rolagem da página travada. */
    function open() {
      nav.classList.add("is-open");
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Fechar menu");
      root.classList.add("menu-lock");
    }
    function close(refocus) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Abrir menu");
      root.classList.remove("menu-lock");
      if (refocus) toggle.focus();
    }
    toggle.addEventListener("click", function () {
      if (isOpen()) close(false); else open();
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("a")) close(false);
    });
    document.addEventListener("keydown", function (e) {
      if (!isOpen()) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
        return;
      }
      /* Foco preso no menu: Tab/Shift+Tab ciclam entre o botão e os links. */
      if (e.key === "Tab") {
        var items = [toggle].concat(Array.prototype.slice.call(nav.querySelectorAll("a")));
        var idx = items.indexOf(document.activeElement);
        if (e.shiftKey && idx <= 0) {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (!e.shiftKey && (idx === -1 || idx === items.length - 1)) {
          e.preventDefault();
          items[0].focus();
        }
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 860 && isOpen()) close(false);
    });
  }

  function initFooterYear() {
    var y = document.querySelector("[data-year]");
    if (y) y.textContent = String(new Date().getFullYear());
  }

  window.HailHelpers = {
    CATEGORIES: CATEGORIES,
    el: el,
    formatDatePT: formatDatePT,
    formatViews: formatViews,
    watchUrl: watchUrl,
    thumbUrl: thumbUrl,
    thumbSrcset: thumbSrcset,
    thumbSizes: { cardMedia: CARD_MEDIA_SIZES },
    categoryBadge: categoryBadge,
    normalize: normalize,
    playIcon: playIcon,
    blockText: blockText,
    articleHaystack: articleHaystack,
    gameHaystack: gameHaystack,
    articleCard: articleCard,
    initMenu: initMenu,
    initFooterYear: initFooterYear
  };
})();
