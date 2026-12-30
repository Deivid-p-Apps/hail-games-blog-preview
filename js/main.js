/* Hail Games — home: destaques, artigos (busca no texto completo + filtro
   derivado das categorias presentes nos dados) e catálogo verificado. */
(function () {
  "use strict";
  var H = window.HailHelpers;
  var POSTS = window.HAIL_POSTS || [];
  var GAMES = window.HAIL_GAMES || [];

  H.initMenu();
  H.initFooterYear();

  function renderCounts() {
    document.querySelectorAll("[data-games-count]").forEach(function (el) {
      el.textContent = String(GAMES.length);
    });
  }

  /* ---------- Destaques: exatamente os artigos com featured:true ---------- */
  var featuredGrid = document.getElementById("featured-grid");
  function renderFeatured() {
    if (!featuredGrid) return;
    featuredGrid.textContent = "";
    POSTS.filter(function (p) { return p.featured; }).forEach(function (p) {
      featuredGrid.appendChild(H.articleCard(p, { featured: true }));
    });
  }

  /* ---------- Filtros derivados dos dados ---------- */
  function presentKeys(items, keyField) {
    var seen = {};
    var order = [];
    items.forEach(function (it) {
      var keys = Array.isArray(keyField) ? keyField.reduce(function (acc, f) { return acc.concat(it[f] || []); }, []) : [it[keyField]];
      keys.forEach(function (k) { if (k && !seen[k]) { seen[k] = true; order.push(k); } });
    });
    /* Ordem estável: a ordem de declaração em H.CATEGORIES, restrita às presentes. */
    return Object.keys(H.CATEGORIES).filter(function (k) { return seen[k]; });
  }

  function buildFilters(containerId, keys, onChange) {
    var box = document.getElementById(containerId);
    if (!box) return;
    box.textContent = "";
    var options = [{ value: "todos", label: "Todos" }].concat(
      keys.map(function (k) { return { value: k, label: (H.CATEGORIES[k] || {}).label || k }; })
    );
    options.forEach(function (opt) {
      var btn = H.el("button", "filter-btn", opt.label);
      btn.type = "button";
      btn.setAttribute("aria-pressed", opt.value === "todos" ? "true" : "false");
      btn.dataset.value = opt.value;
      btn.addEventListener("click", function () {
        box.querySelectorAll(".filter-btn").forEach(function (b) {
          b.setAttribute("aria-pressed", b.dataset.value === opt.value ? "true" : "false");
        });
        onChange(opt.value);
      });
      box.appendChild(btn);
    });
  }

  function resetFilters(containerId) {
    document.querySelectorAll("#" + containerId + " .filter-btn").forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.value === "todos" ? "true" : "false");
    });
  }

  /* ---------- Artigos ---------- */
  var articleGrid = document.getElementById("articles-grid");
  var articleEmpty = document.getElementById("articles-empty");
  var articleCount = document.getElementById("article-count");
  var articleSearch = document.getElementById("article-search");
  var activeArticleCat = "todos";
  var articleHaystacks = new Map();
  function rebuildArticleHaystacks() { articleHaystacks = new Map(POSTS.map(function (p) { return [p.slug, H.articleHaystack(p)]; })); }

  function renderArticles() {
    if (!articleGrid) return;
    var q = H.normalize(articleSearch ? articleSearch.value : "");
    var list = POSTS.filter(function (p) {
      if (activeArticleCat !== "todos" && (p.categories || []).indexOf(activeArticleCat) === -1) return false;
      return !q || articleHaystacks.get(p.slug).indexOf(q) !== -1;
    });
    articleGrid.textContent = "";
    list.forEach(function (p) { articleGrid.appendChild(H.articleCard(p, {})); });
    if (articleEmpty) articleEmpty.hidden = list.length !== 0;
    if (articleCount) {
      articleCount.textContent = "";
      articleCount.appendChild(H.el("b", null, String(list.length)));
      articleCount.appendChild(document.createTextNode(list.length === 1 ? " artigo encontrado" : " artigos encontrados"));
    }
  }
  function buildArticleFilters() {
    var keys = presentKeys(POSTS, "categories");
    if (activeArticleCat !== "todos" && keys.indexOf(activeArticleCat) === -1) activeArticleCat = "todos";
    buildFilters("article-filters", keys, function (v) {
      activeArticleCat = v;
      renderArticles();
    });
    if (activeArticleCat !== "todos") {
      document.querySelectorAll("#article-filters .filter-btn").forEach(function (b) {
        b.setAttribute("aria-pressed", b.dataset.value === activeArticleCat ? "true" : "false");
      });
    }
  }
  if (articleSearch) articleSearch.addEventListener("input", renderArticles);
  var articlesReset = document.getElementById("articles-reset");
  if (articlesReset) articlesReset.addEventListener("click", function () {
    if (articleSearch) articleSearch.value = "";
    activeArticleCat = "todos";
    resetFilters("article-filters");
    renderArticles();
    if (articleSearch) articleSearch.focus();
  });

  /* ---------- Catálogo (somente vídeos verificados) ---------- */
  function gameCard(game) {
    var card = H.el("article", "card");

    var media = H.el("div", "card-media");
    var img = document.createElement("img");
    img.src = H.thumbUrl(game.videoId, "hqdefault");
    img.srcset = H.thumbSrcset(game.videoId);
    /* Coluna do catálogo: 248px >=901px, 128px 421–900px, 96px <=420px (blog.css). */
    img.sizes = "(min-width:901px) 248px, (min-width:421px) 128px, 96px";
    img.width = 480; img.height = 360;
    img.loading = "lazy"; img.decoding = "async"; img.alt = "";
    media.appendChild(img);
    card.appendChild(media);

    var body = H.el("div", "card-body");
    body.appendChild(H.el("h3", null, game.title));
    body.appendChild(H.el("p", "card-summary", game.desc));

    var missing = (game.methodKey || "nao-informado") === "nao-informado";
    var ficha = H.el("p", "ficha");
    var chipMethod = missing
      ? "Método não informado"
      : (game.methodLabel || "Método não informado");
    ficha.appendChild(H.el("span", "badge", chipMethod));
    if (!missing && game.chipRef) ficha.appendChild(H.el("span", "badge", game.chipRef));
    body.appendChild(ficha);

    var meta = H.el("p", "meta");
    if (game.platformOriginal) meta.appendChild(H.el("span", null, "Original: " + game.platformOriginal));
    meta.appendChild(H.el("span", "views", H.formatViews(game.views) + " visualizações"));
    body.appendChild(meta);

    var foot = H.el("div", "card-foot");
    var watch = H.el("a", "btn btn-ghost btn-small");
    watch.href = H.watchUrl(game.videoId);
    watch.target = "_blank";
    watch.rel = "noopener";
    watch.appendChild(H.playIcon());
    watch.appendChild(document.createTextNode("Assistir no YouTube"));
    /* Accessible name contém o texto visível (WCAG 2.5.3 Label-in-Name). */
    watch.setAttribute("aria-label", "Assistir no YouTube: " + game.title);
    foot.appendChild(watch);
    body.appendChild(foot);
    card.appendChild(body);
    return card;
  }

  var catalogGrid = document.getElementById("catalog-grid");
  var catalogEmpty = document.getElementById("catalog-empty");
  var catalogCount = document.getElementById("catalog-count");
  var catalogSearch = document.getElementById("catalog-search");
  var activeCatalogFilter = "todos";
  var gameHaystacks = new Map();
  function rebuildGameHaystacks() { gameHaystacks = new Map(GAMES.map(function (g) { return [g.videoId, H.gameHaystack(g)]; })); }

  function renderCatalog() {
    if (!catalogGrid) return;
    var q = H.normalize(catalogSearch ? catalogSearch.value : "");
    var list = GAMES.filter(function (g) {
      if (activeCatalogFilter !== "todos" && g.methodKey !== activeCatalogFilter) return false;
      return !q || gameHaystacks.get(g.videoId).indexOf(q) !== -1;
    });
    catalogGrid.textContent = "";
    list.forEach(function (g) { catalogGrid.appendChild(gameCard(g)); });
    if (catalogEmpty) catalogEmpty.hidden = list.length !== 0;
    if (catalogCount) {
      catalogCount.textContent = "";
      catalogCount.appendChild(H.el("b", null, String(list.length)));
      catalogCount.appendChild(document.createTextNode(list.length === 1 ? " jogo verificado" : " jogos verificados"));
    }
  }
  function buildCatalogFilters() {
    var keys = presentKeys(GAMES, "methodKey");
    if (activeCatalogFilter !== "todos" && keys.indexOf(activeCatalogFilter) === -1) activeCatalogFilter = "todos";
    buildFilters("catalog-filters", keys, function (v) {
      activeCatalogFilter = v;
      renderCatalog();
    });
    if (activeCatalogFilter !== "todos") {
      document.querySelectorAll("#catalog-filters .filter-btn").forEach(function (b) {
        b.setAttribute("aria-pressed", b.dataset.value === activeCatalogFilter ? "true" : "false");
      });
    }
  }
  if (catalogSearch) catalogSearch.addEventListener("input", renderCatalog);
  var catalogReset = document.getElementById("catalog-reset");
  if (catalogReset) catalogReset.addEventListener("click", function () {
    if (catalogSearch) catalogSearch.value = "";
    activeCatalogFilter = "todos";
    resetFilters("catalog-filters");
    renderCatalog();
    if (catalogSearch) catalogSearch.focus();
  });
  function renderAll() {
    renderCounts();
    renderFeatured();
    rebuildArticleHaystacks();
    buildArticleFilters();
    renderArticles();
    rebuildGameHaystacks();
    buildCatalogFilters();
    renderCatalog();
    lastVisibleSig = visibleSignature();
  }
  renderAll();

  /* ---------- Refresh do Supabase sem anular o lazy loading ---------- */
  /* A resposta do Supabase pode trocar HAIL_POSTS/HAIL_GAMES sem que NADA do
     que aparece na tela mude (diferem só metadados invisíveis: updatedAt,
     sortOrder, publishedAt, id…). Reconstruir os grids recriaria cada <img>:
     as 26+ thumbs abaixo do dobramento carregariam de uma vez (~450KB) e o
     lazy loading seria anulado. Por isso cada render guarda a assinatura do
     que é VISÍVEL e o evento só toca no DOM quando ela muda de verdade. */
  function postVisibleSig(p) {
    return [
      p.title,
      p.summary,
      p.date,
      (p.categories || []).join("|"),
      p.readingTime,
      /* Destino do link do card (hasStaticPage só importa quando muda o href). */
      p.hasStaticPage === false ? "/post.html?slug=" + p.slug : "/posts/" + p.slug + ".html",
      p.cover || null,
      p.coverSrcset || null,
      p.videoId || null,
      /* Contador de visualizações é visível no card: sem isto, a chegada
         do pageViews pelo refresh não re-renderizaria a home. */
      typeof p.pageViews === "number" ? p.pageViews : null
    ];
  }
  function gameVisibleSig(g) {
    return [
      g.title,
      g.desc,
      g.videoId,
      g.methodKey,
      g.methodLabel,
      g.chipRef,
      g.platformOriginal,
      g.views
    ];
  }
  function visibleSignature() {
    return JSON.stringify({
      posts: POSTS.map(postVisibleSig),
      games: GAMES.map(gameVisibleSig),
      /* As linhas de filtro são renderizadas a partir das chaves presentes. */
      postCats: presentKeys(POSTS, "categories"),
      gameCats: presentKeys(GAMES, "methodKey")
    });
  }
  var lastVisibleSig = visibleSignature();

  document.addEventListener("hail:data-updated", function () {
    POSTS = window.HAIL_POSTS || POSTS;
    GAMES = window.HAIL_GAMES || GAMES;
    /* A busca em texto completo sempre acompanha os dados vivos: reconstruir
       os haystacks não toca no DOM (zero requisições) e a próxima busca/filtro
       já usa o conteúdo novo. */
    rebuildArticleHaystacks();
    rebuildGameHaystacks();
    /* Nada visível mudou: zero mutações (nenhum <img> recriado). */
    if (visibleSignature() === lastVisibleSig) return;
    lastVisibleSig = visibleSignature();
    var focused = document.activeElement;
    var focusBox = focused && focused.closest ? focused.closest(".filter-row") : null;
    var focusValue = focusBox && focused.dataset ? focused.dataset.value : null;
    renderAll();
    if (focusBox && focusValue != null) {
      var again = focusBox.querySelector('[data-value="' + focusValue + '"]');
      if (again) again.focus();
    }
  });
})();
