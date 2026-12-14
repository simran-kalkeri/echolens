(function () {
  "use strict";
  var D = window.ECHOLENS;
  var API = "https://echolens-api-0ok3.onrender.com";
  var NS = "http://www.w3.org/2000/svg";
  var fmt = new Intl.NumberFormat("en-GB");
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function day(iso, withYear) {
    var p = iso.split("-");
    return +p[2] + " " + MONTHS[+p[1] - 1] + (withYear ? " " + p[0] : "");
  }
  function num(x) { return fmt.format(x); }
  function approx(x) { return x < 1 ? x.toFixed(1) : x < 10 ? x.toFixed(1).replace(/\.0$/, "") : num(Math.round(x)); }

  /* ---------- theme toggle ---------- */
  $("theme").addEventListener("click", function () {
    var root = document.documentElement;
    var dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    localStorage.setItem("echolens-theme", root.dataset.theme);
  });

  /* ---------- stats in copy ---------- */
  document.querySelectorAll("[data-stat]").forEach(function (n) {
    var v = D.stats[n.dataset.stat];
    if (typeof v === "number") n.textContent = num(Math.round(v));
  });

  /* ---------- incidents ---------- */
  var tabs = $("tabs");
  var current = 0;
  var SEV = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 15 14H1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 6v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="12" r=".9" fill="currentColor"/></svg>';

  D.incidents.forEach(function (inc, i) {
    var b = h("button", "tab");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.id = "tab-" + i;
    b.setAttribute("aria-controls", "incident");
    b.appendChild(h("span", "co", inc.workspace));
    b.appendChild(h("span", "th", inc.theme));
    b.addEventListener("click", function () { show(i, true); });
    b.addEventListener("keydown", function (e) {
      var k = e.key, n = D.incidents.length, j = null;
      if (k === "ArrowRight") j = (i + 1) % n;
      if (k === "ArrowLeft") j = (i - 1 + n) % n;
      if (k === "Home") j = 0;
      if (k === "End") j = n - 1;
      if (j !== null) { e.preventDefault(); show(j, true); tabs.children[j].focus(); }
    });
    tabs.appendChild(b);
  });

  function show(i, push) {
    current = i;
    var inc = D.incidents[i];
    Array.prototype.forEach.call(tabs.children, function (b, j) {
      b.setAttribute("aria-selected", j === i ? "true" : "false");
      b.tabIndex = j === i ? 0 : -1;
    });
    $("incident").setAttribute("aria-labelledby", "tab-" + i);
    $("inc-theme").textContent = inc.theme;
    var src = inc.quotes.length ? inc.quotes[0].source.toLowerCase() + "s" : "messages";
    $("inc-meta").innerHTML = "";
    $("inc-meta").append(inc.workspace + " " + src + ", " + num(inc.themeSize) + " messages in this theme. ");
    var sev = h("span", "sev");
    sev.innerHTML = SEV;
    sev.append(" " + inc.severity.charAt(0).toUpperCase() + inc.severity.slice(1) + " alert");
    $("inc-meta").appendChild(sev);
    drawChart(inc);
    renderSummary(inc);
    if (push) {
      var u = new URL(location.href);
      u.searchParams.set("incident", inc.workspace.toLowerCase());
      history.replaceState(null, "", u);
    }
  }

  function niceMax(v) {
    var steps = [1, 2, 2.5, 5, 10];
    var p = Math.pow(10, Math.floor(Math.log10(v)));
    for (var s = 0; s < steps.length; s++) if (steps[s] * p >= v) return steps[s] * p;
    return 10 * p;
  }

  function drawChart(inc) {
    var box = $("chart");
    box.innerHTML = "";
    var W = Math.max(280, Math.round(box.clientWidth || 720));
    var small = W < 520;
    var H = small ? 230 : 290, L = small ? 34 : 40, R = 10, T = 26, B = 30;
    var S = inc.series, n = S.length;
    var ymax = 0;
    S.forEach(function (r) { ymax = Math.max(ymax, r[1], r[3]); });
    ymax = niceMax(ymax * 1.08);
    var bw = (W - L - R) / n;
    function x(i) { return L + i * bw; }
    function y(v) { return T + (H - T - B) * (1 - v / ymax); }

    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", tabindex: "0" });
    var peakI = 0;
    S.forEach(function (r, i) { if (r[1] > S[peakI][1]) peakI = i; });
    svg.setAttribute("aria-label", inc.theme + ": daily messages from " + day(S[0][0], true) + " to " + day(S[n - 1][0], true) +
      ". Peak of " + S[peakI][1] + " on " + day(S[peakI][0], true) + " against about " + approx(S[peakI][2]) + " expected. Use the left and right arrow keys to read each day.");

    // gridlines and y labels
    var g = el("g", { "class": "grid" }, svg);
    for (var t = 0; t <= 4; t++) {
      var v = ymax * t / 4, yy = y(v);
      el("line", { x1: L, x2: W - R, y1: yy, y2: yy }, g);
      var lab = el("text", { x: L - 8, y: yy + 4, "text-anchor": "end" }, svg);
      lab.textContent = num(v);
    }

    // alert window band
    var a0 = -1, a1 = -1;
    S.forEach(function (r, i) { if (r[0] >= inc.start && r[0] <= inc.end) { if (a0 < 0) a0 = i; a1 = i; } });
    if (a0 >= 0) el("rect", { "class": "alertband", x: x(a0), y: T, width: (a1 - a0 + 1) * bw, height: H - T - B }, svg);

    // bars
    var gap = Math.min(2, bw * 0.25);
    S.forEach(function (r, i) {
      if (r[1] <= 0) return;
      var top = y(r[1]), base = y(0), hgt = Math.max(1.5, base - top);
      var rad = Math.min(3, (bw - gap) / 2, hgt);
      var x0 = x(i) + gap / 2, x1 = x(i) + bw - gap / 2, y0 = base - hgt;
      el("path", {
        "class": "day" + (r[4] ? " flag" : ""),
        d: "M" + x0 + "," + base + "V" + (y0 + rad) + "Q" + x0 + "," + y0 + " " + (x0 + rad) + "," + y0 +
           "H" + (x1 - rad) + "Q" + x1 + "," + y0 + " " + x1 + "," + (y0 + rad) + "V" + base + "Z"
      }, svg);
    });

    // expected and alert line
    var pe = "", pu = "";
    S.forEach(function (r, i) {
      var cx = x(i) + bw / 2;
      pe += (i ? "L" : "M") + cx.toFixed(1) + "," + y(r[2]).toFixed(1);
      pu += (i ? "L" : "M") + cx.toFixed(1) + "," + y(r[3]).toFixed(1);
    });
    el("path", { "class": "lim", d: pu }, svg);
    el("path", { "class": "exp", d: pe }, svg);

    // x labels: first of each fortnight-ish
    var step = Math.ceil(n / (small ? 4 : 6));
    for (var i = 0; i < n; i += step) {
      var tx = el("text", { x: x(i) + bw / 2, y: H - 8, "text-anchor": "middle" }, svg);
      tx.textContent = day(S[i][0]);
    }

    // peak callout
    var px = x(peakI) + bw / 2, py = y(S[peakI][1]);
    var anchor = px > W - 60 ? "end" : px < L + 50 ? "start" : "middle";
    var c = el("text", { "class": "callout", x: px, y: Math.max(14, py - 8), "text-anchor": anchor }, svg);
    c.textContent = num(S[peakI][1]) + " on " + day(S[peakI][0]);

    // hover layer
    var hover = el("rect", { "class": "hover", x: 0, y: T, width: bw, height: H - T - B, visibility: "hidden" }, svg);
    var tip = h("div", "tip");
    tip.setAttribute("aria-hidden", "true");
    box.appendChild(svg);
    box.appendChild(tip);
    var sel = -1;
    function focusDay(i) {
      sel = i;
      if (i < 0) { hover.setAttribute("visibility", "hidden"); tip.classList.remove("on"); return; }
      var r = S[i];
      hover.setAttribute("x", x(i));
      hover.setAttribute("visibility", "visible");
      tip.innerHTML = "<b>" + day(r[0], true) + "</b><br>" + num(r[1]) + " message" + (r[1] === 1 ? "" : "s") +
        "<br>Expected about " + approx(r[2]) + (r[4] ? "<br>Flagged as a spike" : "");
      var scale = box.clientWidth / W;
      var left = (x(i) + bw / 2) * scale;
      left = Math.max(70, Math.min(box.clientWidth - 70, left));
      tip.style.left = left + "px";
      tip.style.top = Math.max(T, y(Math.max(r[1], r[3]))) * scale + "px";
      tip.classList.add("on");
    }
    for (var k = 0; k < n; k++) {
      (function (k) {
        var hit = el("rect", { "class": "hit", x: x(k), y: 0, width: bw, height: H }, svg);
        hit.addEventListener("pointerenter", function () { focusDay(k); });
      })(k);
    }
    svg.addEventListener("pointerleave", function () { focusDay(-1); });
    svg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var j = sel < 0 ? peakI : sel + (e.key === "ArrowRight" ? 1 : -1);
        focusDay(Math.max(0, Math.min(n - 1, j)));
      } else if (e.key === "Escape") focusDay(-1);
    });
    svg.addEventListener("blur", function () { focusDay(-1); });

    // peak sentence
    var pk = S[peakI];
    var txt = $("inc-peak");
    txt.innerHTML = "";
    var b = h("b", null, num(pk[1]) + " messages on " + day(pk[0], true));
    txt.appendChild(b);
    txt.append(", when the model expected about " + approx(pk[2]) + " a day" +
      (inc.start !== inc.end ? ". The alert covers " + day(inc.start) + " to " + day(inc.end) + "." : "."));
  }

  function renderSummary(inc) {
    var order = {};
    inc.quotes.forEach(function (q, i) { order[q.id] = i + 1; });
    var box = $("inc-summary");
    box.innerHTML = "";
    var parts = inc.summary.split(/\s*(\[#[^\]]+\])/);
    parts.forEach(function (p) {
      var m = /^\[#([^\]]+)\]$/.exec(p);
      if (!m) { if (p) box.append(p.replace(/\s+$/, " ")); return; }
      var k = order[m[1]];
      if (!k) return;
      var c = h("button", "cite", String(k));
      c.type = "button";
      c.dataset.q = k;
      c.setAttribute("aria-label", "Show cited message " + k);
      c.addEventListener("click", function () { pick(k, true); });
      box.appendChild(c);
    });
    var list = $("quotes");
    list.innerHTML = "";
    $("q-count").textContent = "(" + inc.quotes.length + ")";
    inc.quotes.forEach(function (q, i) {
      var li = h("li");
      li.id = "q-" + (i + 1);
      li.appendChild(h("span", "n", String(i + 1)));
      var body = h("div");
      body.appendChild(h("span", null, q.text));
      body.appendChild(h("span", "src", q.source + ", " + day(q.date, true)));
      li.appendChild(body);
      list.appendChild(li);
    });
    pick(1, false);
  }

  function pick(k, scroll) {
    document.querySelectorAll(".cite").forEach(function (c) { c.classList.toggle("on", +c.dataset.q === k); });
    var list = $("quotes");
    Array.prototype.forEach.call(list.children, function (li, i) { li.classList.toggle("on", i + 1 === k); });
    if (!scroll) return;
    var li = $("q-" + k);
    if (!li) return;
    if (list.scrollHeight > list.clientHeight + 2) {
      list.scrollTo({ top: li.offsetTop - list.offsetTop - 4, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    } else {
      li.scrollIntoView({ block: "nearest" });
    }
  }

  var want = new URLSearchParams(location.search).get("incident");
  var start = 0;
  D.incidents.forEach(function (inc, i) { if (inc.workspace.toLowerCase() === want) start = i; });
  show(start, false);
  var rt;
  var lastW = $("chart").clientWidth;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var w = $("chart").clientWidth;
      if (w !== lastW) { lastW = w; drawChart(D.incidents[current]); }
    }, 150);
  });

  /* ---------- funnel ---------- */
  var s = D.stats;
  var STEPS = [
    [s.rawTweets, "Support tweets in the public dataset", "Threaded into " + num(s.conversations) + " customer conversations, then joined with " + num(s.bySource.review) + " Spotify reviews and " + num(s.bySource.survey) + " synthetic surveys."],
    [s.unified, "Messages in one validated schema", "Spark checks every type, timestamp, rating and ID. None were rejected."],
    [s.clean, "Left after cleaning", "Non-English and trivial messages dropped, " + num(s.piiRedactions) + " pieces of personal data redacted, exact and near-duplicates (MinHash LSH) removed. A distilled model labels each one."],
    [s.themeDays, "Theme-days scored", "The messages fall into " + num(s.themes) + " themes, found with embeddings, UMAP and HDBSCAN and named by an LLM. Each theme's daily count is tested against its previous 14 days."],
    [s.alerts, "Alerts", "Days where a theme jumped (Poisson z-score of 4 or more), plus two themes that appeared out of nowhere."],
    [s.summaries, "Cited summaries and insight cards", "Written by the analyst with [#id] citations. A judge model checks each claim against the messages it cites."]
  ];
  var LOGMAX = 6.5;
  var fl = $("funnel");
  STEPS.forEach(function (st, i) {
    var li = h("li", i === STEPS.length - 1 ? "end" : "");
    li.appendChild(h("div", "f-num", num(st[0])));
    var body = h("div", "f-body");
    var bar = h("div", "f-bar");
    bar.style.width = (Math.log10(st[0]) / LOGMAX * 100).toFixed(2) + "%";
    body.appendChild(bar);
    body.appendChild(h("div", "f-what", st[1]));
    body.appendChild(h("div", "f-how", st[2]));
    li.appendChild(body);
    fl.appendChild(li);
  });
  var sc = h("div", "f-scale");
  sc.setAttribute("aria-hidden", "true");
  ["10", "100", "1k", "10k", "100k", "1M"].forEach(function (lab, i) {
    var sp = h("span", null, lab);
    sp.style.left = ((i + 1) / LOGMAX * 100) + "%";
    sc.appendChild(sp);
  });
  fl.after(sc);

  /* ---------- dots ---------- */
  var dots = $("dots");
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  var hot = {};
  var want17 = Math.round(s.llmShare * 1000);
  while (Object.keys(hot).length < want17) hot[Math.floor(rnd() * 1000)] = 1;
  var frag = document.createDocumentFragment();
  for (var d = 0; d < 1000; d++) frag.appendChild(h("i", hot[d] ? "t" : ""));
  dots.appendChild(frag);

  /* ---------- results dumbbell ---------- */
  var RES = [
    ["Sentiment", "macro-F1, vs TF-IDF + logistic regression", 0.696, 0.817],
    ["Intent", "macro-F1, same baseline", 0.582, 0.624],
    ["Urgency", "macro-F1, same baseline", 0.439, 0.497],
    ["Aspect sentiment", "joint F1, same baseline", 0.471, 0.558],
    ["Aspect categories, human labels", "SemEval-2014 restaurants F1", null, 0.849],
    ["Search", "Recall@10, hybrid + reranker vs dense only", 0.467, 0.493],
    ["Spike detection", "recall on injected incidents, vs a 2× mean rule", 0.633, 0.667],
    ["Groundedness", "share of claims supported by citations, target 0.80", null, 0.686, 0.80]
  ];
  var LO = 0.3, HI = 0.9;
  function pos(v) { return ((v - LO) / (HI - LO) * 100).toFixed(2) + "%"; }
  var db = $("dumbbell");
  RES.forEach(function (r) {
    var row = h("div", "db-row");
    var name = h("div", "db-name", r[0]);
    name.appendChild(h("small", null, r[1]));
    row.appendChild(name);
    var tr = h("div", "db-track");
    tr.setAttribute("role", "img");
    tr.setAttribute("aria-label", r[0] + ": " + r[3].toFixed(3) + (r[2] != null ? ", baseline " + r[2].toFixed(3) : "") + (r[4] ? ", target " + r[4].toFixed(2) : ""));
    if (r[2] != null) {
      var ln = h("div", "db-line");
      ln.style.left = pos(Math.min(r[2], r[3]));
      ln.style.width = ((Math.abs(r[3] - r[2])) / (HI - LO) * 100).toFixed(2) + "%";
      tr.appendChild(ln);
      var b = h("div", "db-dot b");
      b.style.left = pos(r[2]);
      tr.appendChild(b);
    }
    if (r[4]) { var tg = h("div", "db-tgt"); tg.style.left = pos(r[4]); tr.appendChild(tg); }
    var e = h("div", "db-dot e");
    e.style.left = pos(r[3]);
    tr.appendChild(e);
    row.appendChild(tr);
    row.appendChild(h("div", "db-val", r[3].toFixed(3)));
    db.appendChild(row);
  });
  var ax = h("div", "db-axis");
  ax.setAttribute("aria-hidden", "true");
  ax.appendChild(h("div"));
  var ticks = h("div", "ticks");
  for (var tv = 3; tv <= 9; tv++) { var sp = h("span", null, "0." + tv); sp.style.left = pos(tv / 10); ticks.appendChild(sp); }
  ax.appendChild(ticks);
  ax.appendChild(h("div"));
  db.appendChild(ax);

  /* ---------- live API status ---------- */
  var state = $("api-state");
  function setState(kind, text) {
    state.dataset.api = kind;
    state.querySelector(".txt").textContent = text;
    $("st-state").textContent = kind === "up" ? "Awake" : kind === "waking" ? "Waking up" : kind === "down" ? "Not answering" : "Checking…";
  }
  function check(attempt) {
    var ctrl = new AbortController();
    var slow = setTimeout(function () { setState("waking", "Waking the Render API. On the free plan this takes up to a minute."); }, 2500);
    var kill = setTimeout(function () { ctrl.abort(); }, 75000);
    fetch(API + "/api/ready", { signal: ctrl.signal, cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        clearTimeout(slow); clearTimeout(kill);
        setState("up", "Render API is awake: " + num(j.feedback_count) + " records" + (j.analyst_configured ? ", analyst ready." : "."));
        $("st-count").textContent = num(j.feedback_count);
        $("st-analyst").textContent = j.analyst_configured ? "Ready" : "Off";
        $("st-search").textContent = (j.search_method || "").toUpperCase() || "–";
      })
      .catch(function () {
        clearTimeout(slow); clearTimeout(kill);
        if (attempt < 1) { setState("waking", "Still waking the Render API…"); setTimeout(function () { check(attempt + 1); }, 4000); return; }
        setState("down", "The Render API isn't answering yet. The dashboard needs it, so give it another minute.");
      });
  }
  check(0);

  /* ---------- copy buttons ---------- */
  document.querySelectorAll(".copy").forEach(function (b) {
    b.addEventListener("click", function () {
      var code = b.parentNode.querySelector("pre").innerText;
      navigator.clipboard.writeText(code).then(function () {
        b.textContent = "Copied";
        setTimeout(function () { b.textContent = "Copy"; }, 1600);
      });
    });
  });
})();
