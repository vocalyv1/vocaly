/* Vocaly : agent vocal sur votre site. Installation : <script src="https://VOTRE-ESPACE-VOCALY/widget.js" data-vocaly="VOTRE_CLE" async></script> */
(function () {
  var me = document.currentScript;
  var key = me && me.getAttribute("data-vocaly");
  if (!key || window.__vocalyWidget) return;
  window.__vocalyWidget = true;
  var base = new URL(me.src).origin;
  var EMBED = "https://unpkg.com/@elevenlabs/convai-widget-embed@0.22.2";
  var fetchedAt = 0;

  function session() {
    return fetch(base + "/api/widget/" + encodeURIComponent(key), { credentials: "omit", cache: "no-store" }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j.signedUrl) throw new Error(j.error || "Widget indisponible");
        fetchedAt = Date.now();
        return j;
      });
    });
  }
  function loadEmbed(cb) {
    if (window.customElements && customElements.get("elevenlabs-convai")) return cb();
    var s = document.createElement("script");
    s.src = EMBED; s.async = true; s.onload = cb;
    document.head.appendChild(s);
  }
  function start() {
    session().then(function (cfg) {
      loadEmbed(function () {
        var w = document.createElement("elevenlabs-convai");
        w.setAttribute("signed-url", cfg.signedUrl);
        w.setAttribute("action-text", "Parler \u00e0 " + cfg.agentName);
        w.setAttribute("start-call-text", "D\u00e9marrer l'appel");
        w.setAttribute("end-call-text", "Raccrocher");
        w.setAttribute("expand-text", "Parler \u00e0 " + cfg.agentName);
        w.setAttribute("listening-text", "J'\u00e9coute\u2026");
        w.setAttribute("speaking-text", cfg.agentName + " vous r\u00e9pond");
        if (cfg.avatar) w.setAttribute("avatar-image-url", cfg.avatar);
        document.body.appendChild(w);
        // Les adresses sign\u00e9es expirent : on en redemande une quand la page revient au premier plan
        // ou quand le visiteur approche du bouton, si la derni\u00e8re date de plus de 10 minutes.
        function refresh() {
          if (Date.now() - fetchedAt < 10 * 60 * 1000) return;
          fetchedAt = Date.now();
          session().then(function (c) { w.setAttribute("signed-url", c.signedUrl); }).catch(function () {});
        }
        document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(); });
        w.addEventListener("pointerenter", refresh);
      });
    }).catch(function (e) { if (window.console) console.warn("[Vocaly] " + e.message); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
