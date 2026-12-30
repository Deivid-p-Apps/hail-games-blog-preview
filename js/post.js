/* Hail Games — compatibilidade post.html?slug=<slug> + leitor dinâmico.
   Slug com página estática → redireciona para posts/<slug>.html.
   Slug só no Supabase (post novo, ainda sem página gerada) → busca o post
   publicado e renderiza aqui com textContent (sem innerHTML de dados).
   Nesse caminho o OG é o genérico de post.html: a prévia rica continua
   sendo a da página estática após o próximo generate-posts + deploy.
   Slug inválido/ausente → aviso amigável com noindex dinâmico. */
(function () {
  "use strict";
  var H = window.HailHelpers;
  if (H) {
    H.initMenu();
    H.initFooterYear();
  }

  var heading = document.getElementById("post-heading");
  var message = document.getElementById("post-message");
  var params = new URLSearchParams(window.location.search);
  var slug = params.get("slug") || "";
  var known = (window.HAIL_POSTS || []).some(function (p) { return p.slug === slug; });

  if (slug && known) {
    if (heading) heading.textContent = "Redirecionando para o artigo…";
    window.location.replace("/posts/" + encodeURIComponent(slug) + ".html");
    return;
  }

  function notFound() {
    var meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.appendChild(meta);
    document.title = "Artigo não encontrado — Hail Games";
    if (heading) heading.textContent = "Artigo não encontrado";
    if (message) {
      message.textContent = slug
        ? "Não existe um artigo publicado com o endereço informado. Volte para a home e escolha um dos artigos em destaque ou no catálogo."
        : "Nenhum artigo foi especificado. As páginas de artigo agora vivem em posts/<slug>.html — volte para a home e escolha um título.";
    }
  }

  function el(tag, cls, text) { return H ? H.el(tag, cls, text) : document.createElement(tag); }

  function internalHref(url) {
    /* Links do corpo são relativos a posts/; o leitor vive na raiz. */
    if (/^https:\/\//i.test(url) || url.charAt(0) === "/") return url;
    if (url.indexOf("../") === 0) return url.slice(3);
    return "/posts/" + url;
  }

  function renderBlock(article, b) {
    if (b.t === "h2" || b.t === "h3") { article.appendChild(el(b.t, null, b.text)); return; }
    if (b.t === "p") { article.appendChild(el("p", null, b.text)); return; }
    if (b.t === "note") {
      var note = el("div", b.variant === "info" ? "callout callout-info" : "callout");
      var inner = el("div");
      if (b.title) inner.appendChild(el("strong", null, b.title + ": "));
      inner.appendChild(document.createTextNode(b.text || ""));
      note.appendChild(inner);
      article.appendChild(note); return;
    }
    if (b.t === "quote") {
      var q = el("blockquote");
      q.appendChild(el("p", null, b.text));
      if (b.cite) q.appendChild(el("cite", null, "— " + b.cite));
      article.appendChild(q); return;
    }
    if (b.t === "ul" || b.t === "ol") {
      var list = el(b.t);
      (b.items || []).forEach(function (it) {
        list.appendChild(el("li", null, typeof it === "string" ? it : (it.label || it.q || "")));
      });
      article.appendChild(list); return;
    }
    if (b.t === "table") {
      var wrap = el("div", "table-wrap");
      var table = el("table");
      if (b.caption) table.appendChild(el("caption", null, b.caption));
      var thead = el("thead"); var hrow = el("tr");
      (b.head || []).forEach(function (h) {
        var th = el("th", null, h); th.setAttribute("scope", "col"); hrow.appendChild(th);
      });
      thead.appendChild(hrow); table.appendChild(thead);
      var tbody = el("tbody");
      (b.rows || []).forEach(function (r) {
        var tr = el("tr");
        (Array.isArray(r) ? r : []).forEach(function (c) { tr.appendChild(el("td", null, c)); });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody); wrap.appendChild(table); article.appendChild(wrap); return;
    }
    if (b.t === "proscons") {
      var pc = el("div", "proscons");
      [["proscons-box pros", "Pontos fortes", b.pros], ["proscons-box cons", "Pontos de atenção", b.cons]]
        .forEach(function (part) {
          var box = el("div", part[0]);
          box.appendChild(el("h3", null, part[1]));
          var ul = el("ul");
          (part[2] || []).forEach(function (i) { ul.appendChild(el("li", null, i)); });
          box.appendChild(ul); pc.appendChild(box);
        });
      article.appendChild(pc); return;
    }
    if (b.t === "faq") {
      var dl = el("dl", "faq-list");
      (b.items || []).forEach(function (it) {
        if (!it || typeof it !== "object") return;
        dl.appendChild(el("dt", null, it.q || ""));
        dl.appendChild(el("dd", null, it.a || ""));
      });
      article.appendChild(dl); return;
    }
    if (b.t === "links") {
      (b.items || []).forEach(function (it) {
        if (!it || typeof it !== "object") return;
        var p = el("p");
        if (it.url) {
          var a = el("a", null, it.label || it.url);
          a.href = internalHref(it.url);
          if (/^https:\/\//i.test(it.url)) { a.target = "_blank"; a.rel = "noopener"; }
          p.appendChild(a);
        } else {
          p.appendChild(el("strong", null, it.label || ""));
        }
        if (it.desc) p.appendChild(document.createTextNode(" — " + it.desc));
        article.appendChild(p);
      });
    }
  }

  function renderPost(post) {
    document.title = post.title + " — Hail Games";
    var main = document.getElementById("conteudo-artigo");
    if (!main) return;
    /* Remove só o placeholder (mantém breadcrumb/scaffold estático da página). */
    var stale = main.querySelector(".not-found");
    if (stale) stale.remove();
    var section = el("section", "container");
    section.appendChild(el("h1", null, post.title));
    var meta = el("p", "meta");
    if (post.date && H) meta.appendChild(el("span", null, H.formatDatePT(post.date)));
    meta.appendChild(el("span", null, (post.readingTime || 2) + " min de leitura"));
    var viewsSpan = el("span", "post-views");
    viewsSpan.hidden = true;
    meta.appendChild(viewsSpan);
    section.appendChild(meta);
    /* Contador agregado: 1x por sessão, robôs não contam, falha some. */
    if (window.HailSupabase && window.HailSupabase.incrementView) {
      window.HailSupabase.incrementView(post.slug).then(function (total) {
        var label = total == null ? null : window.HailSupabase.formatViewsLabel(total);
        if (label) { viewsSpan.textContent = label; viewsSpan.hidden = false; }
      });
    }
    var article = el("article", "article-body");
    article.setAttribute("aria-label", "Texto do artigo");
    if (post.lead) article.appendChild(el("p", "lead-box", post.lead));
    if (post.download && post.download.url) {
      var box = el("div", "download-box");
      box.appendChild(el("p", "download-title", "Download oficial"));
      if (post.download.note) box.appendChild(el("p", null, post.download.note));
      var actions = el("div", "download-actions");
      var dl = el("a", "btn btn-red", post.download.label || "Baixar (link oficial)");
      dl.href = post.download.url; dl.target = "_blank"; dl.rel = "noopener";
      actions.appendChild(dl);
      if (post.videoId && H) {
        var watch = el("a", "btn", "Assistir ao vídeo no YouTube");
        watch.href = H.watchUrl(post.videoId); watch.target = "_blank"; watch.rel = "noopener";
        actions.appendChild(watch);
      }
      box.appendChild(actions);
      if (post.download.sourceUrl) {
        var src = el("a", "btn", post.download.sourceLabel || "Código-fonte");
        src.href = post.download.sourceUrl; src.target = "_blank"; src.rel = "noopener";
        actions.appendChild(src);
      }
      if (post.download.version) box.appendChild(el("p", "download-meta", post.download.version));
      article.appendChild(box);
    }
    if (!post.download && post.videoId && H) {
      var watchOnly = el("a", "btn btn-red", "Assistir ao vídeo no YouTube");
      watchOnly.href = H.watchUrl(post.videoId); watchOnly.target = "_blank"; watchOnly.rel = "noopener";
      article.appendChild(watchOnly);
    }
    (post.body || []).forEach(function (b) { renderBlock(article, b); });
    if (post.faq && post.faq.length) {
      article.appendChild(el("h2", null, "Perguntas frequentes"));
      var dl2 = el("dl", "faq-list");
      post.faq.forEach(function (it) {
        dl2.appendChild(el("dt", null, it.q));
        dl2.appendChild(el("dd", null, it.a));
      });
      article.appendChild(dl2);
    }
    section.appendChild(article);
    main.appendChild(section);
  }

  if (!slug) { notFound(); return; }
  if (message) message.textContent = "Procurando o artigo…";
  /* supabase-data.js é defer: espera ele (ou o evento) antes de desistir. */
  var tries = 0;
  (function waitSupabase() {
    if (window.HailSupabase && window.HailSupabase.fetchPost) {
      window.HailSupabase.fetchPost(slug).then(function (post) {
        if (post) renderPost(post); else notFound();
      });
      return;
    }
    if (++tries > 50) { notFound(); return; }
    setTimeout(waitSupabase, 100);
  })();
})();
