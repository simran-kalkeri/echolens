import { person, icon, BOX, LOOKS } from "./people.js?v=4";

const D = window.ECHOLENS, S = D.stats, API = "https://echolens-api-0ok3.onrender.com";
const $ = (id) => document.getElementById(id), root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const num = (v) => new Intl.NumberFormat("en-GB").format(Math.round(v));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const css = (n) => getComputedStyle(root).getPropertyValue(n).trim();
const date = (iso, opt = { day: "numeric", month: "long" }) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { ...opt, timeZone: "UTC" });
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

document.querySelectorAll("[data-k]").forEach((e) => { e.textContent = num(S[e.dataset.k]); });

/* ---------- the square ---------- */
const hero = $("hero"), cv = $("crowd"), cx = cv.getContext("2d"), square = $("square"), bubble = $("bubble");
let W = 0, HH = 0, dpr = 1, area = { x: 0, y: 0, w: 1, h: 1 }, tall = 50, C = {};
let spots = [], crowd = [], strollers = [], inc = D.incidents[0], day = 0, loud = 0, loudTo = 0, playing = null;

function colours() { C = Object.fromEntries(["sq", "sq2", "alarm", "alarm2", "ink", "mute", "ring", "lamp"].map((n) => [n, css("--" + n)])); }

function layout() {
  const b = hero.getBoundingClientRect(), s = square.getBoundingClientRect();
  W = b.width; HH = b.height; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(HH * dpr);
  area = { x: s.left - b.left, y: s.top - b.top, w: s.width, h: s.height };
  const cell = Math.sqrt(area.w * area.h / 400), dx = cell * 1.2, dy = cell * 0.8;
  tall = clamp(dx * 1.75, 26, 74);
  seed = 11; spots = [];
  const mx = area.x + area.w * 0.52, my = area.y + area.h * 0.55;
  for (let r = 0, y = area.y + dy; y < area.y + area.h; r++, y += dy) {
    for (let x = area.x + (r % 2 ? dx * 0.5 : 0) + dx * 0.4; x < area.x + area.w - dx * 0.3; x += dx) {
      const px = x + (rnd() - 0.5) * dx * 0.45, py = y + (rnd() - 0.5) * dy * 0.5;
      spots.push({ x: px, y: py, d: Math.hypot((px - mx) / area.w, (py - my) / area.h) + rnd() * 0.12 });
    }
  }
  spots.sort((a, b2) => a.d - b2.d);
  crowd = spots.slice(0, 300).map((p, i) => {
    const left = p.x < mx === rnd() < 0.75, exit = { x: left ? -60 - rnd() * 200 : W + 60 + rnd() * 200, y: p.y + (rnd() - 0.5) * 60 };
    return { i, home: p, exit, x: exit.x, y: exit.y, look: Math.floor(rnd() * LOOKS), v: 0.8 + rnd() * 0.6, t: rnd() * 9, sign: i % 7 === 3, wait: rnd() * 0.5 };
  });
  strollers = Array.from({ length: W < 700 ? 12 : 34 }, () => ({ x: low() + rnd() * (W - low()), y: area.y + rnd() * area.h, look: Math.floor(rnd() * LOOKS), v: (rnd() < 0.5 ? -1 : 1) * (14 + rnd() * 22), t: rnd() * 9, mute: true }));
  lens.x = lens.tx = mx; lens.y = lens.ty = my;
  settle(reduced);
}
const count = () => inc.series[day][1], flagged = () => inc.series[day][4];

// Who should be standing here today; `now` skips the walk.
const low = () => (W < 800 ? -40 : area.x + 10); // passers-by keep clear of the headline
function settle(now) {
  const n = count();
  crowd.forEach((p, i) => {
    const here = i < n;
    if (here !== p.here) p.since = performance.now();
    p.here = here; p.quote = null;
    if (now) Object.assign(p, here ? p.home : p.exit, { still: true });
  });
  const today = inc.quotes.map((q, k) => ({ ...q, k })).filter((q) => q.date === inc.series[day][0]);
  today.forEach((q, j) => { const p = crowd[Math.floor((j + 0.35) * Math.min(n, 180) / today.length)]; if (p && p.i < n) p.quote = q; });
  tour.list = crowd.filter((p) => p.quote); tour.at = 0; tour.next = 0;
  loudTo = flagged() ? 1 : 0; if (now) loud = loudTo;
}

/* ---------- the lens ---------- */
const lens = { x: 0, y: 0, tx: 0, ty: 0, hand: -1e9, r: 100 }, tour = { list: [], at: 0, next: 0 };
hero.addEventListener("pointermove", (e) => {
  const b = hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
  if (x < area.x - 40 || y > area.y + area.h + 20 || y < area.y - 20) return;
  lens.tx = x; lens.ty = y; lens.hand = performance.now();
}, { passive: true });

function aim(now) {
  const list = tour.list;
  if (now - lens.hand < 2600) return list.reduce((m, p) => { const d = Math.hypot(p.x - lens.x, p.y - tall * 0.6 - lens.y); return d < m[1] ? [p, d] : m; }, [null, lens.r * 1.15])[0];
  if (!list.length) { lens.tx = area.x + area.w * (0.5 + 0.28 * Math.sin(now / 2600)); lens.ty = area.y + area.h * (0.5 + 0.2 * Math.cos(now / 3100)); return null; }
  if (now > tour.next) { tour.at++; tour.next = now + 5200; }
  const p = list[tour.at % list.length];
  if (Math.hypot(p.x - p.home.x, p.y - p.home.y) > 30) return null;
  lens.tx = p.x; lens.ty = p.y - tall * 0.62;
  return Math.hypot(lens.x - lens.tx, lens.y - lens.ty) < 26 ? p : null;
}
let shown = null;
function speak(p) {
  if (p !== shown) {
    shown = p; bubble.hidden = !p;
    if (p) {
      const t = p.quote.text.replace(/<url>/g, "").trim();
      bubble.firstElementChild.textContent = t.length > 150 ? t.slice(0, 148).replace(/\s+\S*$/, "") + "…" : t;
      bubble.lastElementChild.textContent = `${inc.workspace} ${p.quote.source.toLowerCase()}, ${date(p.quote.date, { day: "numeric", month: "short", year: "numeric" })}`;
    }
  }
  if (!p) return;
  const w = bubble.offsetWidth, h = bubble.offsetHeight, up = lens.y - lens.r - h - 26 > 70;
  bubble.classList.toggle("under", !up);
  const x = clamp(lens.x - w * 0.5, 12, W - w - 12);
  bubble.style.setProperty("--tail", clamp(lens.x - x, 34, w - 34) + "px");
  bubble.style.transform = `translate(${x}px, ${up ? lens.y - lens.r - h - 24 : lens.y + lens.r + 24}px)`;
}

/* ---------- drawing ---------- */
const mix = (a, b, t) => `color-mix(in srgb, ${b} ${Math.round(t * 100)}%, ${a})`;
function ground(t) {
  const g1 = mix(C.sq, C.alarm, loud), g2 = mix(C.sq2, C.alarm2, loud), mx = area.x + area.w * 0.52, my = area.y + area.h * 0.55;
  cx.fillStyle = g1; cx.fillRect(0, 0, W, HH);
  cx.fillStyle = g2; // rings in the paving, which travel outwards when the crowd is loud
  const gap = Math.max(90, tall * 2.1), o = (t * (12 + loud * 120)) % (gap * 2);
  for (let r = Math.ceil(W / gap) * gap + o; r > 0; r -= gap * 2) { cx.beginPath(); cx.ellipse(mx, my, r, r * 0.62, 0, 0, 7); if (r > gap) cx.ellipse(mx, my, r - gap, (r - gap) * 0.62, 0, 7, 0, true); cx.fill(); }
  if (C.lamp !== "none") for (const [a, b] of [[0.12, 0.1], [0.9, 0.2], [0.5, 0.95]]) { // street lamps at night
    const x = area.x + area.w * a, y = area.y + area.h * b, g = cx.createRadialGradient(x, y, 0, x, y, 340);
    g.addColorStop(0, C.lamp); g.addColorStop(1, "transparent"); cx.fillStyle = g; cx.fillRect(0, 0, W, HH);
  }
}
function stamp(p, t) {
  const moving = p.mute || !p.still, shout = !p.mute && p.still && loud > 0.5;
  const step = Math.floor(t * 7 * (p.v > 2 || p.v < -2 ? 0.8 : p.v) + p.t) % 2;
  const pose = reduced ? (shout ? 3 : 0) : shout ? 3 : moving ? 1 + step : 0;
  const hop = reduced ? 0 : shout ? Math.abs(Math.sin(t * 5.5 * p.v + p.t)) * tall * 0.2 : moving && !p.mute ? Math.abs(Math.sin(t * 11 + p.t)) * tall * 0.07 : 0;
  const k = tall / BOX.foot, w = BOX.w * k, h = BOX.h * k;
  cx.globalAlpha = 0.2; cx.fillStyle = "#1a0c30"; cx.beginPath(); cx.ellipse(p.x, p.y, w * (0.3 - hop / tall * 0.4), w * 0.09, 0, 0, 7); cx.fill(); cx.globalAlpha = 1;
  const y = p.y - hop - BOX.foot * k;
  if (p.sign && p.still) { // a placard
    const s = tall * 0.52, sx = p.x + w * 0.36, sy = y - s * 0.82;
    cx.fillStyle = "#7d5a3c"; cx.fillRect(sx - 1.2, sy + s * 0.5, 2.4, s * 1.1);
    cx.fillStyle = "#fff"; cx.beginPath(); cx.roundRect(sx - s * 0.62, sy - s * 0.5, s * 1.24, s * 1.06, 3); cx.fill();
    cx.drawImage(icon(inc.workspace, 96), sx - s * 0.4, sy - s * 0.38, s * 0.8, s * 0.8);
  }
  cx.drawImage(person(p.look, pose, p.mute ? C.mute : undefined), p.x - w / 2, y, w, h);
}
function frame(now, dt) {
  const t = now / 1000;
  loud += (loudTo - loud) * Math.min(1, dt * 5);
  for (const p of strollers) { if (!reduced) p.x += p.v * dt; if (p.x < low() || p.x > W + 40) { p.x = clamp(p.x, low(), W + 40); p.v *= -1; } }
  for (const p of crowd) {
    if (p.still && p.here === p.was) continue;
    if (now - (p.since || 0) < p.wait * 400) continue;
    const to = p.here ? p.home : p.exit, dx = to.x - p.x, dy = to.y - p.y, d = Math.hypot(dx, dy), s = Math.max(340, W * 0.7) * p.v * dt;
    p.was = p.here;
    if (d <= s) { p.x = to.x; p.y = to.y; p.still = true; } else { p.still = false; p.x += dx / d * s; p.y += dy / d * s; }
  }
  const who = aim(now);
  lens.r = clamp(Math.min(area.w, area.h) * 0.2, 62, 118);
  const f = reduced ? 1 : 1 - Math.pow(0.0008, dt);
  lens.x += (lens.tx - lens.x) * f; lens.y += (lens.ty - lens.y) * f;

  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ground(t);
  const all = [...strollers, ...crowd.filter((p) => p.here || !p.still)].sort((a, b) => a.y - b.y);
  for (const p of all) stamp(p, t);

  // under the glass, everything again but bigger
  const { x, y, r } = lens, z = 2.3;
  cx.save();
  cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.clip();
  cx.translate(x, y); cx.scale(z, z); cx.translate(-x, -y);
  ground(t);
  for (const p of all) if (Math.abs(p.x - x) < r && p.y > y - r && p.y < y + r + tall) stamp(p, t);
  cx.restore();
  const a = 0.85;
  cx.lineCap = "round"; cx.strokeStyle = C.ink; cx.lineWidth = r * 0.2;
  cx.beginPath(); cx.moveTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12); cx.lineTo(x + Math.cos(a) * r * 1.85, y + Math.sin(a) * r * 1.85); cx.stroke();
  cx.lineWidth = r * 0.1; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke();
  cx.strokeStyle = "#ffffffb0"; cx.lineWidth = r * 0.045; cx.beginPath(); cx.arc(x, y, r * 0.84, Math.PI * 1.08, Math.PI * 1.42); cx.stroke();
  speak(who);
}

/* ---------- days ---------- */
const bars = $("bars"), range = $("day");
function drawBars() {
  const n = inc.series.length, top = Math.max(...inc.series.map((s) => Math.max(s[1], s[3])));
  bars.setAttribute("viewBox", `0 0 ${n * 10} 100`);
  bars.innerHTML = inc.series.map((s, i) => `<rect x="${i * 10 + 1}" width="8" y="${100 - Math.max(5, s[1] / top * 100)}" height="100" class="${s[4] ? "hot" : ""}"/>`).join("");
}
function setDay(i, now) {
  day = i; range.value = i;
  const s = inc.series[i];
  range.setAttribute("aria-valuetext", `${date(s[0])}, ${s[1]} messages${s[4] ? ", alarm" : ""}`);
  [...bars.children].forEach((b, k) => b.classList.toggle("on", k === i));
  $("n").textContent = s[1];
  $("what").textContent = `${s[1] === 1 ? "message" : "messages"} about ${inc.theme.toLowerCase().replace("wwii", "WWII").replace("call of duty", "Call of Duty").replace("app/website", "app and website")} on ${date(s[0])}`;
  $("hint").textContent = s[4] ? `Alarm! ${s[2] < 1 ? "It's usually none or one" : `It's usually about ${Math.round(s[2])}`} a day.` : "One person is one real message. Drag along the days.";
  hero.classList.toggle("loud", s[4]);
  if (crowd.length) settle(now || reduced);
}
const peakDay = () => inc.series.findIndex((s) => s[0] === inc.peak);
function play() { // walk up to the day it all kicked off
  clearTimeout(playing);
  const end = peakDay();
  if (reduced) return setDay(end, true);
  let i = Math.max(0, end - 9); setDay(i);
  const next = () => { if (i >= end) return; i++; setDay(i); playing = setTimeout(next, i === end - 1 ? 750 : 260); };
  playing = setTimeout(next, 600);
}
range.addEventListener("input", () => { clearTimeout(playing); setDay(+range.value); });

const who = $("who");
D.incidents.forEach((it, i) => {
  const b = document.createElement("button"); b.type = "button"; b.append(icon(it.workspace, 72), it.workspace);
  b.addEventListener("click", () => choose(i, true)); who.append(b);
});
function choose(i, push) {
  inc = D.incidents[i];
  [...who.children].forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  drawBars(); play(); tell();
  if (push) { const u = new URL(location.href); u.searchParams.set("incident", inc.workspace.toLowerCase()); history.replaceState(null, "", u); }
}

/* ---------- the write-up and the messages it cites ---------- */
function tell() {
  const out = $("summary"), ids = inc.quotes.map((q) => "#" + q.id); out.textContent = "";
  inc.summary.split(/(\[#[^\]]+\])/).forEach((part) => {
    const m = part.match(/^\[(#[^\]]+)\]$/);
    if (!m) { out.append(part.replace(/\s+/g, " ")); return; }
    const k = ids.indexOf(m[1]); if (k < 0) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "cite"; b.textContent = k + 1; b.setAttribute("aria-label", `Show message ${k + 1}`);
    b.addEventListener("click", () => {
      const li = $("quotes").children[k]; li.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      [...$("quotes").children].forEach((e) => e.classList.toggle("on", e === li));
    });
    out.append(b);
  });
  $("quotes").replaceChildren(...inc.quotes.map((q, k) => {
    const li = document.createElement("li"), p = document.createElement("p"), face = document.createElement("i"), s = document.createElement("small");
    p.textContent = q.text.replace(/\s*<url>/g, "").trim(); face.append(person((k * 5 + 2) % LOOKS, 0)); s.textContent = `${k + 1}. ${q.source}, ${date(q.date, { day: "numeric", month: "long", year: "numeric" })}`;
    li.append(p, face, s); return li;
  }));
}

/* ---------- circles to scale ---------- */
{
  const R = (v) => Math.sqrt(v / S.rawTweets) * 248, small = Math.max(R(S.alerts), 1.9), c = (r) => `<circle cx="250" cy="${496 - r}" r="${r}"/>`;
  $("pond").innerHTML = `<svg viewBox="0 0 500 500"><g class="r1">${c(R(S.rawTweets))}</g><g class="r2">${c(R(S.unified))}</g><g class="r3">${c(R(S.clean))}</g><g class="r4"><circle cx="250" cy="${496 - R(S.clean)}" r="${small}"/><circle class="ping" cx="250" cy="${496 - R(S.clean)}" r="20"/></g></svg>`;
}

/* ---------- the class of a thousand ---------- */
const school = $("school");
function drawSchool() {
  const w = school.clientWidth, cols = w < 500 ? 25 : 50, rows = 1000 / cols, cw = w / cols, ch = cw * 1.22, r = Math.min(devicePixelRatio || 1, 2);
  const h = rows * ch + cw; school.style.height = h + "px"; school.width = w * r; school.height = h * r;
  const x = school.getContext("2d"); x.scale(r, r); seed = 7;
  const hot = new Set(); while (hot.size < Math.round(S.llmShare * 1000)) hot.add(Math.floor(rnd() * 1000));
  const line = css("--mute"), pw = cw * 1.18, ph = pw * BOX.h / BOX.w;
  for (let i = 0; i < 1000; i++) {
    const px = (i % cols + 0.5) * cw, py = (Math.floor(i / cols) + 1) * ch + cw * 0.5, on = hot.has(i), k = on ? 1.5 : 1;
    x.drawImage(person(i * 7 % LOOKS, on ? 3 : 0, on ? css("--alarm") : line), px - pw * k / 2, py - ph * k * 0.92, pw * k, ph * k);
  }
}

/* ---------- scores ---------- */
const ROWS = [["Feelings", 0.696, 0.817], ["Reason for writing", 0.582, 0.624], ["Urgency", 0.439, 0.497], ["Feeling about each product part", 0.471, 0.558], ["Restaurant reviews", null, 0.849], ["Finding the right messages", 0.467, 0.493], ["Spotting planted spikes", 0.633, 0.667], ["Claims its sources back up", null, 0.686, 0.8]];
ROWS.forEach(([name, base, v, goal], i) => {
  const r = document.createElement("div"); r.className = "row";
  r.setAttribute("role", "img"); r.setAttribute("aria-label", `${name}: ${Math.round(v * 100)} out of 100${base ? `, simple method ${Math.round(base * 100)}` : ""}${goal ? `, goal ${goal * 100}` : ""}`);
  r.innerHTML = `<span>${name}</span><div class="lane" style="--v:${v * 100};--b:${(base ?? 0) * 100}">${base ? "<em></em>" : ""}${goal ? `<u style="--g:${goal * 100}"></u>` : ""}<i></i></div><b>${Math.round(v * 100)}</b>`;
  r.querySelector("i").append(person((i * 5 + 1) % LOOKS, 1)); $("track").append(r);
});
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { $("track").classList.add("run"); o.disconnect(); } }, { threshold: 0.25 }).observe($("track"));

/* ---------- is the server awake? ---------- */
const state = $("state"), say = (k, t) => { state.dataset.api = k; state.textContent = t; };
async function knock(until = Date.now() + 180000) {
  const slow = setTimeout(() => say("wait", "Waking the free server. This can take a minute."), 2500);
  try {
    const r = await fetch(API + "/api/ready", { cache: "no-store", signal: AbortSignal.timeout(75000) });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(); clearTimeout(slow);
    say("up", `The server is awake, with ${num(j.feedback_count)} messages loaded.`);
  } catch {
    clearTimeout(slow);
    if (Date.now() < until) { say("wait", "Waking the free server. This can take a minute."); setTimeout(() => knock(until), 4000); }
    else say("down", "The server isn't answering. Try again in a few minutes.");
  }
}

$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("cmd").textContent); $("copy").textContent = "Copied"; }
  catch { getSelection().selectAllChildren($("cmd")); $("copy").textContent = "Selected"; }
  setTimeout(() => ($("copy").textContent = "Copy"), 1600);
});

function theme(t, save) {
  root.dataset.theme = t; if (save) try { localStorage.setItem("echolens-theme", t); } catch {}
  $("theme").setAttribute("aria-label", t === "dark" ? "Switch to day" : "Switch to night");
  colours(); drawSchool();
}
$("theme").addEventListener("click", () => theme(root.dataset.theme === "dark" ? "light" : "dark", true));

/* ---------- go ---------- */
theme(root.dataset.theme); layout();
const want = new URLSearchParams(location.search).get("incident");
choose(Math.max(0, D.incidents.findIndex((x) => x.workspace.toLowerCase() === want)));
let last = performance.now(), on = true, size = "";
(function loop(now) {
  const dt = Math.min(0.1, ((now || last) - last) / 1000); last = now || last;
  if (on && !document.hidden) frame(last, dt);
  requestAnimationFrame(loop);
})();
new IntersectionObserver((e) => { on = e[0].isIntersecting; }).observe(hero);
new ResizeObserver(() => { const s = hero.clientWidth + "x" + hero.clientHeight; if (s !== size) { size = s; layout(); drawSchool(); } }).observe(hero);
knock();
