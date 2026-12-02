/* Outline drawer for /reports/*.html (injected by the backend for every viewer).
 * One arrow tab on the left edge (› show, ‹ hide — like the platform's agent edge); the page moves right to make room. The drawer lists the page's
 * h2–h4 headings, rebuilt each time it opens (headings can change, e.g. language switch). Click = jump there.
 * Open/closed is remembered. Only for pages with several headings that run longer than two screens (first-level
 * platform pages have the sidebar on the left and fold their sections instead). */
(function () {
  "use strict";
  var KEY = "report-outline:open";
  var W = 260;
  var heads = function () {
    return Array.prototype.filter.call(document.querySelectorAll("h2,h3,h4"), function (h) {
      return h.textContent.trim() && !h.closest("template,#ro-drawer") && h.offsetParent !== null;
    });
  };
  // Opened as a page of its own (not inside the platform's frame): "‹ Research" at the top left goes back to where
  // you came from in the platform (or its home page).
  if (window.top === window) {
    var back = document.createElement("a");
    back.id = "ro-back"; back.href = "/"; back.textContent = "‹ Research";
    back.addEventListener("click", function (e) {
      if (document.referrer.indexOf(location.origin + "/") === 0 && history.length > 1) { e.preventDefault(); history.back(); }
    });
    var bcss = document.createElement("style");
    bcss.textContent = "#ro-back{position:fixed;top:10px;left:12px;z-index:61;font:13px/1 Inter,system-ui,sans-serif;color:#6b7280;" +
      "text-decoration:none;padding:6px 8px;border-radius:6px}#ro-back:hover{color:#2f5bd3;background:#eef1f5}" +
      "html.ro-open #ro-back{left:" + (W + 12) + "px}";
    document.head.appendChild(bcss); document.body.appendChild(back);
  }
  if (heads().length < 3 || document.documentElement.scrollHeight < 2 * innerHeight) return;

  var css = document.createElement("style");
  css.textContent = [
    "#ro-tab{position:fixed;top:50%;left:0;margin-top:-28px;width:16px;height:56px;padding:0;z-index:60;cursor:pointer;",
    "  border:1px solid #c9ced6;border-left:0;border-radius:0 6px 6px 0;background:#eef1f5;color:#4b5563;font:14px/1 system-ui,sans-serif;transition:left .2s}",
    "#ro-tab:hover{background:#2f5bd3;border-color:#2f5bd3;color:#fff}",
    "#ro-drawer{position:fixed;top:0;bottom:0;left:0;width:" + W + "px;z-index:59;overflow-y:auto;box-sizing:border-box;padding:16px 10px 16px 14px;",
    "  background:#fff;border-right:1px solid #e3e6eb;transform:translateX(-100%);transition:transform .2s;",
    "  font:13px/1.35 Inter,system-ui,sans-serif}",
    "body.ro-open #ro-drawer{transform:none}body.ro-open #ro-tab{left:" + W + "px}",
    // the page moves over to make room — the outline is a column beside it, not a layer on top
    "html{transition:padding-left .2s}html.ro-open{padding-left:" + W + "px}",
    "#ro-drawer a{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;padding:0 6px;margin:6px 0;border-radius:6px;color:#1f2430;text-decoration:none}",
    "#ro-drawer a:hover{background:#f1f3f6}#ro-drawer a.on{color:#2f5bd3;font-weight:600}",
    "#ro-drawer a.l2{font-weight:600}#ro-drawer a.l2:not(:first-child){margin-top:10px}",
    "#ro-drawer a.l3,#ro-drawer a.l4{font-size:12px;color:#4b5563;border-left:1px solid #e3e6eb;border-radius:0 6px 6px 0;margin-left:8px}",
    "#ro-drawer a.l3{padding-left:10px}#ro-drawer a.l4{padding-left:22px;color:#6b7280}",
    "@media (prefers-color-scheme: dark){#ro-tab{background:#1c2029;border-color:#262c36;color:#8b93a1}",
    "  #ro-drawer{background:#171b22;border-color:#262c36}#ro-drawer a{color:#e4e7ec}#ro-drawer a:hover{background:#1c2029}",
    "  #ro-drawer a.l3{color:#b4bac6;border-color:#262c36}#ro-drawer a.l4{color:#8b93a1;border-color:#262c36}#ro-drawer a.on{color:#7aa2ff}}"
  ].join("\n");
  document.head.appendChild(css);

  var drawer = document.createElement("nav");
  drawer.id = "ro-drawer"; drawer.setAttribute("aria-label", "Outline");
  var tab = document.createElement("button");
  tab.id = "ro-tab"; tab.type = "button"; tab.setAttribute("aria-controls", "ro-drawer");
  document.body.appendChild(drawer); document.body.appendChild(tab);

  var links = [];
  function build() {
    drawer.textContent = ""; links = [];
    heads().forEach(function (h, i) {
      if (!h.id) h.id = "ro-" + i;
      var a = document.createElement("a");
      a.href = "#" + h.id; a.textContent = a.title = h.textContent.trim(); a.className = "l" + h.tagName[1];
      a.addEventListener("click", function (e) { e.preventDefault(); h.scrollIntoView({ behavior: "smooth", block: "start" }); });
      drawer.appendChild(a); links.push([a, h]);
    });
    mark();
  }
  function mark() {   // highlight the section being read
    var cur = null;
    links.forEach(function (x) { if (x[1].getBoundingClientRect().top < 120) cur = x; });
    links.forEach(function (x) { x[0].classList.toggle("on", x === cur); });
  }
  function set(open) {
    document.body.classList.toggle("ro-open", open);
    document.documentElement.classList.toggle("ro-open", open);
    tab.textContent = open ? "‹" : "›";
    tab.title = open ? "Hide outline" : "Show outline";
    tab.setAttribute("aria-expanded", String(open));
    if (open) build();
    try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* private mode */ }
  }
  tab.addEventListener("click", function () { set(!document.body.classList.contains("ro-open")); });
  addEventListener("scroll", function () { if (links.length) mark(); }, { passive: true });
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
  set(saved === "1");
})();
