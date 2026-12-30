/* Hail Games — dados vivos do Supabase (somente leitura).
   As páginas estáticas e os dados embutidos (js/posts-data.js +
   js/catalog-data.js) são a base: carregam sempre, sem rede, e é neles
   que os crawlers (prévia do WhatsApp/Telegram) leem OG/canonical.
   Depois do carregamento, este script busca posts publicados e catálogo
   no Supabase (PostgREST + chave publishable pública, RLS somente
   leitura) e atualiza home/catálogo/busca sem redeploy.
   Semântica: resposta OK e não-vazia do Supabase é a verdade (post
   despublicado/apagado sai da home); erro/timeout/resposta vazia mantém
   os dados estáticos — o site nunca quebra nem fica vazio.
   Post que existe só no Supabase (sem página estática) linka para o
   leitor dinâmico post.html?slug=... (OG genérico nesse caminho; a
   prévia rica continua sendo a da página estática gerada).
   A chave abaixo é publishable por desenho (pode ir no código público);
   a chave secreta NUNCA entra aqui. */
(function () {
  "use strict";

  var SUPABASE_URL = "https://osmyxjvtiaccsgnyxtrc.supabase.co";
  var SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xFO81M4rzZxykXn9wXeEcQ_XufW6RcT";
  var TIMEOUT_MS = 6000;
  var SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  var VIDEO_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;
  var BLOCK_TYPES = { h2: 1, h3: 1, p: 1, ul: 1, ol: 1, quote: 1, table: 1, proscons: 1, note: 1, links: 1, faq: 1 };

  function str(v) { return typeof v === "string" ? v : ""; }
  function strArr(v) {
    return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : [];
  }
  function httpsUrl(v) {
    if (typeof v !== "string") return null;
    try {
      var u = new URL(v);
      return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
    } catch (e) { return null; }
  }
  function coverUrl(v) {
    if (typeof v !== "string" || !v) return null;
    if (/^assets\/[A-Za-z0-9._/-]+\.(?:svg|png|jpe?g|webp)$/.test(v) && v.indexOf("..") === -1) return v;
    var u = httpsUrl(v);
    if (!u) return null;
    try { var parsed = new URL(u); return parsed.username || parsed.password ? null : u; }
    catch (e) { return null; }
  }
  function sanitizeItems(v) {
    if (!Array.isArray(v)) return [];
    var out = [];
    v.forEach(function (it) {
      if (typeof it === "string") out.push(it);
      else if (it && typeof it === "object") {
        out.push({ q: str(it.q), a: str(it.a), label: str(it.label), desc: str(it.desc), url: httpsUrl(it.url) || (/^[\w./-]+\.html(#[\w-]*)?$/.test(str(it.url)) && str(it.url).indexOf('//') !== 0 && str(it.url).indexOf('..') === -1 || /^\.\.\/[\w./-]+\.html(#[\w-]*)?$/.test(str(it.url)) && str(it.url).indexOf('..', 3) === -1 ? str(it.url) : null) });
      }
    });
    return out;
  }
  function sanitizeBody(v) {
    if (!Array.isArray(v)) return [];
    var out = [];
    v.forEach(function (b) {
      if (!b || typeof b !== "object" || !BLOCK_TYPES[b.t]) return;
      out.push({
        t: b.t,
        text: str(b.text), title: str(b.title), cite: str(b.cite), caption: str(b.caption),
        items: sanitizeItems(b.items),
        head: strArr(b.head),
        rows: Array.isArray(b.rows) ? b.rows.map(strArr) : [],
        pros: strArr(b.pros), cons: strArr(b.cons),
        url: httpsUrl(b.url), label: str(b.label), variant: b.variant === 'info' ? 'info' : ''
      });
    });
    return out;
  }
  function sanitizeDownload(v) {
    if (!v || typeof v !== "object") return null;
    var url = httpsUrl(v.url);
    if (!url) return null;
    return {
      label: str(v.label) || "Baixar (link oficial)",
      url: url,
      sourceLabel: str(v.sourceLabel),
      sourceUrl: httpsUrl(v.sourceUrl),
      version: str(v.version),
      note: str(v.note)
    };
  }

  /* Linha de public.posts -> formato do site (data/posts.json). */
  function mapPost(row) {
    if (!row || typeof row.slug !== "string" || !SLUG_RE.test(row.slug)) return null;
    if (typeof row.title !== "string" || !row.title) return null;
    var date = typeof row.post_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.post_date)
      ? row.post_date
      : (row.published_at ? String(row.published_at).slice(0, 10) : null);
    return {
      id: str(row.source_id) || row.slug,
      slug: row.slug,
      title: row.title,
      summary: str(row.summary),
      lead: str(row.lead),
      date: date,
      categories: strArr(row.categories),
      tags: strArr(row.tags),
      featured: row.featured === true,
      seed: row.seed === true,
      status: "published",
      videoId: typeof row.video_id === "string" && VIDEO_ID_RE.test(row.video_id) ? row.video_id : null,
      cover: coverUrl(row.cover_path),
      download: sanitizeDownload(row.download),
      body: sanitizeBody(row.body),
      faq: sanitizeItems(row.faq).filter(function (it) { return typeof it === "object" && (it.q || it.a); }),
      readingTime: typeof row.reading_time === "number" && row.reading_time > 0 ? row.reading_time : 2,
      createdAt: str(row.source_created_at) || null,
      updatedAt: str(row.source_updated_at) || str(row.updated_at) || null,
      publishedAt: str(row.published_at) || null,
      sortOrder: typeof row.sort_order === "number" ? row.sort_order : 9999
    };
  }

  /* Linha de public.catalog_games -> formato de js/catalog-data.js. */
  function mapGame(row) {
    if (!row || typeof row.title !== "string" || !row.title) return null;
    if (typeof row.video_id !== "string" || !VIDEO_ID_RE.test(row.video_id)) return null;
    return {
      title: row.title,
      videoTitle: str(row.video_title),
      videoId: row.video_id,
      views: typeof row.views === "number" && isFinite(row.views) ? row.views : 0,
      methodKey: str(row.method_key) || "nao-informado",
      methodLabel: str(row.method_label),
      chipRef: str(row.chip_ref),
      platformOriginal: str(row.platform_original),
      desc: str(row.description),
      tags: strArr(row.tags),
      sortOrder: typeof row.sort_order === "number" ? row.sort_order : 9999
    };
  }

  /* Resposta viva OK = verdade: ordena por sortOrder, deduplica e marca
     hasStaticPage (slug/videoId presente nos dados estáticos). Capa
     estática é reaproveitada quando o Supabase não traz cover_path — junto
     com o coverSrcset dela (variantes -320/-480/-640 geradas pelo gerador;
     sem isso o card vivo perderia o srcset local e misturaria fontes). */
  function applyLive(staticItems, liveItems, key, compare) {
    var staticByKey = new Map();
    (staticItems || []).forEach(function (it) { staticByKey.set(it[key], it); });
    var seen = new Set();
    var out = [];
    liveItems.slice().sort(compare || function (a, b) { return a.sortOrder - b.sortOrder; }).forEach(function (it) {
      if (seen.has(it[key])) return;
      seen.add(it[key]);
      var st = staticByKey.get(it[key]);
      var merged = Object.assign({}, it, { hasStaticPage: !!st });
      if (!merged.cover && st && st.cover) merged.cover = st.cover;
      if (st && st.cover && merged.cover === st.cover) merged.coverSrcset = st.coverSrcset;
      out.push(merged);
    });
    return out;
  }

  function fetchTable(table, query) {
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;
    return fetch(SUPABASE_URL + "/rest/v1/" + table + "?" + query, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + SUPABASE_PUBLISHABLE_KEY,
        Accept: "application/json"
      },
      signal: controller ? controller.signal : undefined,
      credentials: "omit"
    }).then(function (res) {
      if (!res.ok) throw new Error(table + " HTTP " + res.status);
      return res.json();
    }).then(function (rows) {
      if (!Array.isArray(rows)) throw new Error(table + ": resposta não é lista");
      return rows;
    }).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  var POST_FIELDS = "source_id,slug,title,summary,lead,post_date,categories,tags," +
    "featured,seed,video_id,cover_path,download,body,faq,reading_time,published_at," +
    "source_created_at,source_updated_at,updated_at,sort_order";
  var POSTS_QUERY = "select=" + POST_FIELDS + "&status=eq.published&order=sort_order.asc&limit=200";
  var GAMES_QUERY = "select=title,video_title,video_id,views,method_key,method_label," +
    "chip_ref,platform_original,description,tags,sort_order&order=sort_order.asc&limit=500";
  /* Contador agregado de visualizações: 1 linha por post (slug, views).
     Leitura pública; escrita direta negada por RLS/grants — o incremento
     só acontece pela RPC increment_post_view (SECURITY DEFINER, valida
     slug de post publicado). Query leve, junto da leitura existente. */
  var VIEWS_QUERY = "select=slug,views&order=slug.asc&limit=500";
  var BOT_RE = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|whatsapp|telegrambot|discordbot|curl|wget|python-requests|go-http-client|httpclient|libwww/i;

  function isBot() {
    var nav = window.navigator || {};
    if (nav.doNotTrack === "1" || window.doNotTrack === "1" || nav.globalPrivacyControl === true) return true;
    return BOT_RE.test(String(nav.userAgent || ""));
  }

  function formatViewsLabel(n) {
    var v = Number(n);
    if (!isFinite(v) || v < 0) return null;
    v = Math.floor(v);
    return "👁 " + v.toLocaleString("pt-BR") + (v === 1 ? " visualização" : " visualizações");
  }

  function fetchViewCount(slug) {
    if (!SLUG_RE.test(slug || "")) return Promise.resolve(null);
    return fetchTable("post_views",
      "select=views&slug=eq." + encodeURIComponent(slug) + "&limit=1"
    ).then(function (rows) {
      return rows.length && typeof rows[0].views === "number" ? rows[0].views : null;
    }).catch(function () { return null; });
  }

  var viewInFlight = {};
  var viewedInPage = {};
  /* Conta 1 visualização por sessão por slug (sessionStorage; sem
     storage, a trava em memória segura ao menos nesta página) e devolve
     o total atual. Robôs/prévias e DNT/GPC não contam (mas veem o total).
     Qualquer falha devolve null: o contador some, a página nunca quebra. */
  function incrementView(slug) {
    if (!SLUG_RE.test(slug || "") || typeof fetch !== "function") return Promise.resolve(null);
    if (isBot()) return fetchViewCount(slug);
    var key = "hail:viewed:" + slug;
    var already = !!viewedInPage[slug];
    try { already = already || !!window.sessionStorage.getItem(key); } catch (e) { /* trava em memória acima */ }
    if (already) return fetchViewCount(slug);
    if (viewInFlight[slug]) return viewInFlight[slug];
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;
    viewInFlight[slug] = fetch(SUPABASE_URL + "/rest/v1/rpc/increment_post_view", {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ p_slug: slug }),
      signal: controller ? controller.signal : undefined,
      credentials: "omit",
      keepalive: true
    }).then(function (res) {
      if (!res.ok) throw new Error("rpc HTTP " + res.status);
      return res.json();
    }).then(function (total) {
      if (typeof total !== "number" || !isFinite(total)) return null;
      viewedInPage[slug] = true;
      try { window.sessionStorage.setItem(key, "1"); } catch (e) { /* ok */ }
      return total;
    }).catch(function () { return null; }).finally(function () {
      if (timer) clearTimeout(timer);
      delete viewInFlight[slug];
    });
    return viewInFlight[slug];
  }

  function signature(items) {
    try { return JSON.stringify(items); } catch (e) { return ""; }
  }

  /* Snapshot dos dados estáticos na carga: hasStaticPage/capa nunca são
     calculados contra a lista viva (refresh repetido é idempotente). */
  var STATIC_POSTS = (window.HAIL_POSTS || []).slice();
  var STATIC_GAMES = (window.HAIL_GAMES || []).slice();
  var inFlight = null;
  function refresh() {
    if (inFlight) return inFlight;
    if (typeof fetch !== "function") return Promise.resolve({ posts: 0, games: 0, source: "static" });
    var postsP = fetchTable("posts", POSTS_QUERY).then(function (rows) {
      var live = rows.map(mapPost).filter(Boolean);
      if (!live.length) return { count: 0, changed: false };
      var next = applyLive(STATIC_POSTS, live, "slug", function (a, b) {
        var da = a.publishedAt || a.date || "", db = b.publishedAt || b.date || "";
        return db < da ? -1 : db > da ? 1 : a.sortOrder - b.sortOrder;
      });
      var changed = signature(next) !== signature(window.HAIL_POSTS || []);
      if (changed) window.HAIL_POSTS = next;
      return { count: live.length, changed: changed };
    }).catch(function () { return { count: 0, changed: false }; });
    var gamesP = fetchTable("catalog_games", GAMES_QUERY).then(function (rows) {
      var live = rows.map(mapGame).filter(Boolean);
      if (!live.length) return { count: 0, changed: false };
      var next = applyLive(STATIC_GAMES, live, "videoId");
      var changed = signature(next) !== signature(window.HAIL_GAMES || []);
      if (changed) window.HAIL_GAMES = next;
      return { count: live.length, changed: changed };
    }).catch(function () { return { count: 0, changed: false }; });
    var viewsP = fetchTable("post_views", VIEWS_QUERY).then(function (rows) {
      var map = {};
      rows.forEach(function (r) {
        if (r && typeof r.slug === "string" && SLUG_RE.test(r.slug) &&
            typeof r.views === "number" && isFinite(r.views)) map[r.slug] = r.views;
      });
      return map;
    }).catch(function () { return null; });
    inFlight = Promise.all([postsP, gamesP, viewsP]).then(function (counts) {
      var viewsChanged = false;
      var viewsMap = counts[2];
      if (viewsMap && Array.isArray(window.HAIL_POSTS)) {
        window.HAIL_POSTS.forEach(function (p) {
          if (Object.prototype.hasOwnProperty.call(viewsMap, p.slug) &&
              p.pageViews !== viewsMap[p.slug]) {
            p.pageViews = viewsMap[p.slug];
            viewsChanged = true;
          }
        });
      }
      var result = {
        posts: counts[0].count,
        games: counts[1].count,
        changed: counts[0].changed || counts[1].changed || viewsChanged,
        source: counts[0].count || counts[1].count ? "supabase" : "static"
      };
      window.HAIL_DATA_SOURCE = result.source;
      inFlight = null;
      if (result.changed && typeof document !== "undefined") {
        document.dispatchEvent(new CustomEvent("hail:data-updated", { detail: result }));
      }
      return result;
    });
    return inFlight;
  }

  /* Leitor dinâmico: um post publicado pelo slug (post.html?slug=...). */
  function fetchPost(slug) {
    if (!SLUG_RE.test(slug || "")) return Promise.resolve(null);
    return fetchTable("posts",
      "select=" + POST_FIELDS + "&status=eq.published&slug=eq." + encodeURIComponent(slug) + "&limit=1"
    ).then(function (rows) {
      return rows.length ? mapPost(rows[0]) : null;
    }).catch(function () { return null; });
  }

  window.HailSupabase = {
    mapPost: mapPost,
    mapGame: mapGame,
    applyLive: applyLive,
    refresh: refresh,
    fetchPost: fetchPost,
    incrementView: incrementView,
    fetchViewCount: fetchViewCount,
    formatViewsLabel: formatViewsLabel,
    isBot: isBot,
    url: SUPABASE_URL
  };

  if (!window.HAIL_SUPABASE_DISABLE) refresh();
})();
