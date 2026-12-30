/* Hail Games — páginas estáticas de artigo (posts/*.html):
   menu mobile, ano no rodapé, compartilhar no topo e no rodapé
   (URL real da página; hrefs já vêm prontos no HTML). */
(function () {
  "use strict";
  var H = window.HailHelpers;
  if (!H) return;
  H.initMenu();
  H.initFooterYear();

  var pageUrl = window.location.href.split("#")[0];
  var title = document.title.replace(/\s— Hail Games$/, "");

  /* Contador de visualizações: slug vem do caminho /posts/<slug>.html.
     Incrementa 1x por sessão (robôs não contam) e mostra o total no
     meta do post; sem resposta do Supabase, nada aparece. */
  (function initViews() {
    var m = /^\/posts\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.html)?\/?$/.exec(window.location.pathname);
    var meta = document.querySelector(".post-meta");
    if (!m || !meta) return;
    var span = document.createElement("span");
    span.className = "post-views";
    span.hidden = true;
    meta.appendChild(span);
    var tries = 0;
    (function waitSupabase() {
      if (window.HailSupabase && window.HailSupabase.incrementView) {
        window.HailSupabase.incrementView(m[1]).then(function (total) {
          var label = total == null ? null : window.HailSupabase.formatViewsLabel(total);
          if (label) { span.textContent = label; span.hidden = false; }
        });
        return;
      }
      if (++tries > 50) return;
      setTimeout(waitSupabase, 100);
    })();
  })();

  document.querySelectorAll("[data-share]").forEach(function (a) {
    var kind = a.getAttribute("data-share");
    if (kind === "whatsapp") {
      a.href = "https://wa.me/?text=" + encodeURIComponent(title + " " + pageUrl);
    } else if (kind === "telegram") {
      a.href = "https://t.me/share/url?url=" + encodeURIComponent(pageUrl) + "&text=" + encodeURIComponent(title);
    }
    a.target = "_blank";
    a.rel = "noopener";
  });

  function feedbackFor(el) {
    var box = el.closest ? el.closest("[data-share-box]") : null;
    return (box && box.querySelector("[data-share-feedback]")) ||
      document.querySelector("[data-share-feedback]");
  }

  /* Compartilhar nativo: o botão nasce oculto no HTML e só aparece
     quando o navegador oferece navigator.share. */
  document.querySelectorAll("[data-share-native]").forEach(function (btn) {
    if (!navigator.share) return;
    btn.hidden = false;
    btn.addEventListener("click", function () {
      navigator.share({ title: title, text: title, url: pageUrl }).catch(function () {
        /* usuário cancelou ou o navegador recusou: sem ruído */
      });
    });
  });

  document.querySelectorAll("[data-copy]").forEach(function (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var feedback = feedbackFor(copyBtn);
      function fail() {
        if (feedback) {
          feedback.textContent = "Não foi possível copiar automaticamente. Copie manualmente: " + pageUrl;
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(pageUrl).then(function () {
          if (feedback) feedback.textContent = "Link copiado.";
        }, fail);
      } else {
        fail();
      }
    });
  });
})();
