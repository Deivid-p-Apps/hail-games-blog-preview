/* Hail Games — estatísticas leves, sem cookies e sem identificadores.
   Envia UM beacon same-origin para POST /api/track com {path, title, referrer}.
   - Em hospedagem puramente estática (sem o servidor do painel) não envia nada:
     falha em silêncio, sem requisição e sem erro no console.
   - Ignora Do Not Track / GPC, bots conhecidos e rotas /admin e /api.
   - Não usa cookie, localStorage, fingerprint nem ID de visitante: só conta visitas. */
(function () {
  "use strict";
  try {
    var nav = window.navigator || {};
    if (nav.doNotTrack === "1" || window.doNotTrack === "1" || nav.globalPrivacyControl === true) return;
    /* Só envia quando o site é servido pelo servidor do painel (que injeta
       <meta name="hail-api"> no HTML). Em hospedagem puramente estática não há
       backend same-origin: não envia nada e não gera erro no console. */
    if (!document.querySelector('meta[name="hail-api"]')) return;
    var ua = String(nav.userAgent || "");
    if (/bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|whatsapp|telegrambot|discordbot|curl|wget|python-requests|go-http-client|httpclient|libwww/i.test(ua)) return;
    var path = String(window.location.pathname || "/");
    if (/^\/(admin|api)(\/|$)/.test(path)) return;
    var payload = JSON.stringify({
      path: path,
      title: String(document.title || "").slice(0, 200),
      referrer: String(document.referrer || "").slice(0, 300)
    });
    var sent = false;
    if (nav.sendBeacon) {
      try {
        sent = nav.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
      } catch (e) { sent = false; }
    }
    if (!sent && window.fetch) {
      try {
        window.fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          credentials: "same-origin",
          keepalive: true
        }).catch(function () {});
      } catch (e) { /* silêncio */ }
    }
  } catch (e) { /* nunca quebra a página */ }
})();
