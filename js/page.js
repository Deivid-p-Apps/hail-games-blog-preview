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
