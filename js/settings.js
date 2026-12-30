/* Hail Games — tela de Configurações (configuracoes.html).
   - Lista de subcategorias ↔ tela de cada uma (hash na URL: #aparencia etc.).
   - Preferências persistidas em localStorage via HailPrefs (js/prefs.js):
     hail-textsize, hail-reduce-motion, hail-nye-enabled. */
(function () {
  "use strict";

  var H = window.HailHelpers;
  if (H) {
    H.initMenu();
    H.initFooterYear();
  }
  var P = window.HailPrefs;
  if (!P) return;

  var CATS = {
    aparencia: {
      title: "Aparência",
      desc: "Tamanho do texto em todo o site. A preferência fica salva neste navegador."
    },
    movimento: {
      title: "Movimento e efeitos",
      desc: "Controle o mascote da barra de navegação, o efeito sazonal de ano novo e a redução de animações."
    },
    dados: {
      title: "Privacidade e dados",
      desc: "O que fica salvo neste navegador e como restaurar o padrão."
    },
    sobre: {
      title: "Sobre este site",
      desc: "O que é o blog do Hail Games e atalhos para o canal e a comunidade."
    }
  };

  var list = document.getElementById("settings-list");
  var view = document.getElementById("settings-view");
  var vTitle = document.getElementById("settings-title");
  var vDesc = document.getElementById("settings-desc");
  var back = document.getElementById("settings-back");
  var panels = Array.prototype.slice.call(document.querySelectorAll(".settings-panel"));
  var activeCat = null;

  function isCat(cat) {
    return Object.prototype.hasOwnProperty.call(CATS, cat);
  }

  /* ---------- Navegação entre a lista e cada subcategoria ---------- */
  function showList() {
    view.hidden = true;
    if (list) list.hidden = false;
    panels.forEach(function (p) { p.hidden = true; });
    activeCat = null;
  }

  function openCat(cat) {
    if (!isCat(cat)) return;
    activeCat = cat;
    if (list) list.hidden = true;
    view.hidden = false;
    vTitle.textContent = CATS[cat].title;
    vDesc.textContent = CATS[cat].desc;
    panels.forEach(function (p) {
      p.hidden = p.getAttribute("data-panel") !== cat;
    });
    window.scrollTo(0, 0);
  }

  function route() {
    var cat = window.location.hash.replace(/^#/, "");
    if (isCat(cat)) openCat(cat);
    else showList();
  }

  if (list) {
    list.addEventListener("click", function (e) {
      var link = e.target.closest ? e.target.closest("a[data-cat]") : null;
      if (!link) return;
      e.preventDefault();
      var cat = link.getAttribute("data-cat");
      if (!isCat(cat)) return;
      if (window.history && window.history.pushState) {
        window.history.pushState({ cat: cat }, "", "#" + cat);
        openCat(cat);
      } else {
        window.location.hash = cat;
      }
    });
  }

  if (back) {
    back.addEventListener("click", function () {
      var previous = activeCat;
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } else {
        window.location.hash = "";
      }
      showList();
      if (previous) {
        var link = list ? list.querySelector('a[data-cat="' + previous + '"]') : null;
        if (link) link.focus();
      }
    });
  }

  window.addEventListener("popstate", route);
  window.addEventListener("hashchange", route);

  /* ---------- Preferências: controles ---------- */
  var nye = document.getElementById("pref-nye");
  var mascote = document.getElementById("pref-mascote");
  var reduce = document.getElementById("pref-reduce");
  var dark = document.getElementById("pref-dark");
  var segBtns = Array.prototype.slice.call(document.querySelectorAll(".seg-btn[data-textsize]"));
  var sysNote = document.getElementById("sys-motion-note");
  var prefsList = document.getElementById("prefs-list");
  var resetBtn = document.getElementById("prefs-reset");
  var feedback = document.getElementById("prefs-feedback");

  function systemReduced() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function renderPrefsList() {
    if (!prefsList) return;
    var nyeOn = P.get("hail-nye-enabled", "1") !== "0";
    var redOn = P.get("hail-reduce-motion", "0") === "1";
    var size = P.get("hail-textsize", "normal") === "grande" ? "Grande (+12,5%)" : "Normal";
    var pausedNow = false;
    try { pausedNow = window.sessionStorage.getItem("hail-nye-paused") === "1"; } catch (e) { pausedNow = false; }

    var darkOn = P.get("hail-theme", "claro") === "escuro";
    var rows = [
      ["Modo noturno", darkOn ? "Ligado" : "Desligado"],
      ["Efeito de ano novo", nyeOn ? "Ligado" : "Desligado"],
      ["Mascote na barra de navegação", P.get("hail-mascote-enabled", "1") !== "0" ? "Ligado" : "Desligado"],
      ["Reduzir animações", redOn ? "Ligado" : "Desligado"],
      ["Tamanho do texto", size],
      ["Pausa temporária do efeito (só nesta aba)", pausedNow ? "Pausado" : "Não"]
    ];
    prefsList.textContent = "";
    rows.forEach(function (r) {
      var li = document.createElement("li");
      var label = document.createElement("span");
      label.textContent = r[0];
      var value = document.createElement("b");
      value.textContent = r[1];
      li.appendChild(label);
      li.appendChild(value);
      prefsList.appendChild(li);
    });
  }

  function syncControls() {
    if (dark) dark.checked = P.get("hail-theme", "claro") === "escuro";
    if (nye) nye.checked = P.get("hail-nye-enabled", "1") !== "0";
    if (mascote) mascote.checked = P.get("hail-mascote-enabled", "1") !== "0";
    if (reduce) reduce.checked = P.get("hail-reduce-motion", "0") === "1";
    var size = P.get("hail-textsize", "normal");
    segBtns.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-textsize") === size));
    });
    if (sysNote) {
      sysNote.textContent = systemReduced()
        ? "O sistema deste aparelho já pede movimento reduzido: o efeito de ano novo fica só em texto e nenhum canvas é criado."
        : "O sistema deste aparelho não pede movimento reduzido. Você pode ligar a opção acima a qualquer momento.";
    }
    renderPrefsList();
  }

  if (dark) {
    dark.addEventListener("change", function () {
      P.set("hail-theme", dark.checked ? "escuro" : "claro");
      syncControls();
      if (feedback) feedback.textContent = dark.checked ? "Modo noturno ligado." : "Modo noturno desligado.";
    });
  }

  if (nye) {
    nye.addEventListener("change", function () {
      P.set("hail-nye-enabled", nye.checked ? "1" : "0");
      if (nye.checked) {
        /* ao religar, limpa uma pausa temporária antiga para o efeito voltar na hora */
        try { window.sessionStorage.removeItem("hail-nye-paused"); } catch (e) { /* ignora */ }
        window.dispatchEvent(new CustomEvent("hail-prefs-change", { detail: { key: "hail-nye-enabled", value: "1" } }));
      }
      syncControls();
      if (feedback) feedback.textContent = nye.checked ? "Efeito de ano novo ligado." : "Efeito de ano novo desligado.";
    });
  }

  if (mascote) {
    mascote.addEventListener("change", function () {
      P.set("hail-mascote-enabled", mascote.checked ? "1" : "0");
      syncControls();
      if (feedback) feedback.textContent = mascote.checked ? "Mascote ligado." : "Mascote desligado.";
    });
  }

  if (reduce) {
    reduce.addEventListener("change", function () {
      P.set("hail-reduce-motion", reduce.checked ? "1" : "0");
      syncControls();
      if (feedback) feedback.textContent = reduce.checked ? "Animações reduzidas neste navegador." : "Animações normais.";
    });
  }

  segBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      P.set("hail-textsize", btn.getAttribute("data-textsize") === "grande" ? "grande" : "normal");
      syncControls();
    });
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      P.clearAll();
      syncControls();
      if (feedback) feedback.textContent = "Preferências restauradas ao padrão.";
    });
  }

  window.addEventListener("hail-prefs-change", function () {
    syncControls();
  });

  syncControls();
  route();
})();
