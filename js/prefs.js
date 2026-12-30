/* Hail Games — preferências locais (lidas em <head>, antes do body pintar).
   Chaves em localStorage (nada sai deste navegador):
   - hail-textsize: "normal" (padrão) | "grande"  → html[data-textsize="grande"] (raiz 112.5%)
   - hail-reduce-motion: "1" → html[data-reduce-motion="1"] (desliga transições/animações e o canvas)
   - hail-nye-enabled: "0" desliga o efeito de ano novo (padrão: ligado no período)
   - hail-theme: "claro" (padrão) | "escuro" → html[data-theme="escuro"] (modo noturno)
   - hail-mascote-enabled: "0" oculta o mascote da barra de navegação (padrão: ligado)
   Expõe window.HailPrefs para a tela de configurações. */
(function () {
  "use strict";
  var KEYS = ["hail-textsize", "hail-reduce-motion", "hail-nye-enabled", "hail-nye-paused", "hail-theme", "hail-mascote-enabled"];

  function get(key, fallback) {
    try {
      var v = window.localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function set(key, value) {
    try {
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, String(value));
    } catch (e) { /* storage indisponível: vale só para a sessão */ }
    apply();
    window.dispatchEvent(new CustomEvent("hail-prefs-change", { detail: { key: key, value: value } }));
  }

  function clearAll() {
    try {
      KEYS.forEach(function (k) { window.localStorage.removeItem(k); });
      window.sessionStorage.removeItem("hail-nye-paused");
    } catch (e) { /* ignora */ }
    apply();
    window.dispatchEvent(new CustomEvent("hail-prefs-change", { detail: { key: "all", value: null } }));
  }

  /* Efeito de ano novo — texto do greeting. A janela é a mesma de js/nye.js
     (SEASON): 26/12–06/01, ou ?nye=1 para a prévia. Este script roda no <head>,
     ANTES do primeiro paint: marca html[data-nye-state="on"|"preview"|"off"]
     para o CSS (css/paper.css) esconder/reservar/aceitar o <p data-nye-greet>
     sem layout shift — o js/nye.js é defer e desoculta depois do paint. Fora
     do "on"/"preview" o CSS esconde de vez (usuário desligou o efeito ou está
     fora da janela), mesmo quando a build sazonal entregou o HTML com o texto
     já visível. "preview" (?nye=1) permite ao CSS reservar a altura do
     greeting em build não-sazonal (o <p> nasce hidden/vazio e o desocultar
     pós-paint não causa shift). O atributo da raiz é data-nye-state (NÃO
     data-nye-greet): [data-nye-greet] é o seletor que o js/nye.js usa para
     escrever o texto — se casasse com o <html>, o textContent do greeting
     substituiria o documento inteiro. */
  function nyeState() {
    if (get("hail-nye-enabled", "1") === "0") return "off";
    if (/[?&]nye=1(?:&|$)/.test(window.location.search)) return "preview";
    var now = new Date();
    if ((now.getMonth() === 11 && now.getDate() >= 26) ||
      (now.getMonth() === 0 && now.getDate() <= 6)) return "on";
    return "off";
  }

  function apply() {
    var root = document.documentElement;
    if (get("hail-textsize", "normal") === "grande") root.setAttribute("data-textsize", "grande");
    else root.removeAttribute("data-textsize");
    if (get("hail-reduce-motion", "0") === "1") root.setAttribute("data-reduce-motion", "1");
    else root.removeAttribute("data-reduce-motion");
    var dark = get("hail-theme", "claro") === "escuro";
    if (dark) root.setAttribute("data-theme", "escuro");
    else root.removeAttribute("data-theme");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#121418" : "#FFFFFF");
    root.setAttribute("data-nye-state", nyeState());
    if (get("hail-mascote-enabled", "1") === "0") root.setAttribute("data-mascote", "off");
    else root.removeAttribute("data-mascote");
  }

  apply();
  window.HailPrefs = { KEYS: KEYS, get: get, set: set, clearAll: clearAll, apply: apply };
})();
