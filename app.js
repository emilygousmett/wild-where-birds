(function () {
"use strict";
var KEY = "wildwherebirds1", MAX = 6, START = new Date(2026, 11, 25), LINK = location.protocol === "https:" ? location.href.split(/[?#]/)[0] : "";
var A = window.ANIMALS, C = {}, app = document.getElementById("app"), dlg = document.getElementById("dlg"), view = null, G = null;
window.MAP.rows.forEach(function (r) { C[r[0]] = { id: r[0], name: r[1], ll: r[2], xy: r[3], alt: r[4], d: r[6] }; });
A.forEach(function (a) { a.cc = a.cc.split(" "); });
var LANDS = Object.keys(C).map(function (k) { return C[k]; }).filter(function (c) { return c.name; }).sort(function (a, b) { return a.name.localeCompare(b.name); });

/* ---------- saving ---------- */
var S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} S = S || { games: {}, found: {}, days: [], seen: [] };
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- helpers ---------- */
function h(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function $(s) { return app.querySelector(s); }
function img(f, w) {
  var t = window.THUMBS && window.THUMBS[f], n = encodeURIComponent(f);
  if (w === 250 && t) return "https://upload.wikimedia.org/wikipedia/commons/thumb/" + t[0] + "/" + t + "/" + n + "/250px-" + n;
  return "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(f) + "?width=" + w;
}
/* the zoomed photo: starts close and shows more of the bird after each guess */
function frame(a, t) {
  var z = a.zoom, w = z[2] * Math.pow(z[5] / z[2], t), m = function (i) { return z[i] + (z[i + 3] - z[i]) * t; };
  return '<div class="zoomed"><img alt="Close-up photo of the mystery bird" data-z="' + [m(0), m(1), w].join(",") + '" src="' + h(img(a.photo, 1920)) + '"></div>';
}
function fit(i) {
  var z = i.dataset.z.split(",").map(Number), f = 3 / 4, r = i.naturalHeight / i.naturalWidth, w = Math.min(z[2], 1, r / f), hh = w * f / r;
  var x = Math.max(0, Math.min(1 - w, z[0] - w / 2)), y = Math.max(0, Math.min(1 - hh, z[1] - hh / 2));
  i.style.width = 100 / w + "%"; i.style.left = -x / w * 100 + "%"; i.style.top = -y / hh * 100 + "%"; i.style.opacity = 1;
}
function choices(a) { // the same set each time for the same bird, with a few lookalikes
  var n = a.level === "hard" ? 9 : 6, seed = 7, i; for (i = 0; i < a.id.length; i++) seed = (seed * 31 + a.id.charCodeAt(i)) % 2147483647;
  function mix(l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { seed = (seed * 48271) % 2147483647; var j = seed % (i + 1), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
  var o = mix(A.filter(function (b) { return b !== a; })), like = o.filter(function (b) { return b.look === a.look; }).slice(0, a.level === "hard" ? 4 : 2);
  return mix([a].concat(like, o.filter(function (b) { return like.indexOf(b) < 0; })).slice(0, n));
}
function thumb(b) { return '<img alt="" style="object-position:' + b.zoom[3] * 100 + "% " + b.zoom[4] * 70 + '%" src="' + h(img(b.photo, 250)) + '">'; }
function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
function say(t) { document.getElementById("live").textContent = t; }
function day(d) { d = d || new Date(); return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - START) / 864e5); }
function dayNo() { return Math.max(0, day()); }
function pool(l) { return A.filter(function (a) { return a.level === l; }); }
function daily(l, n) { // a new shuffled order each time every bird has had a turn
  var p = pool(l), round = Math.floor(n / p.length), seed = (l === "hard" ? 977 : 131) + round * 7919;
  for (var i = p.length - 1; i > 0; i--) { seed = (seed * 48271) % 2147483647; var j = seed % (i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
  return p[n % p.length];
}
function low(n) { return /^(Atlantic|Andean|African|Steller|Gouldian|Humboldt|Inca|Victoria|Himalayan)/.test(n) ? n : n.toLowerCase(); }
function bird() { return A.find(function (a) { return a.id === G.id; }); }
function clues(a) { var c = a.clues.slice(), where = "It lives in this part of the world: " + a.cont + "."; if (a.level === "hard") c.push(where); else c.splice(3, 0, where); return c; }
function km(a, b) { var r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2), y = Math.sin((b[1] - a[1]) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a[0] * r) * Math.cos(b[0] * r) * y * y)); }
var HEAT = [[1500, "Very hot", "#d7263d", "🟥"], [3000, "Hot", "#f3722c", "🟧"], [5000, "Warm", "#f9c74f", "🟨"], [8000, "Cool", "#a8d5e8", "🟦"], [1e9, "Cold", "#8566b0", "🟪"]];
function judge(a, cc) {
  if (a.cc.indexOf(cc) > -1) return { ok: true, word: "Correct", col: "#15803d", e: "🟩", km: 0 };
  var best = null; a.cc.forEach(function (t) { var d = km(C[cc].ll, C[t].ll); if (!best || d < best.km) best = { km: d, t: t }; });
  var b = HEAT.find(function (x) { return best.km < x[0]; }), f = C[cc].xy, t = C[best.t].xy;
  return { km: Math.round(best.km / 10) * 10, word: b[1], col: b[2], e: b[3], ang: Math.atan2(t[1] - f[1], t[0] - f[0]) * 180 / Math.PI };
}
function compass(ang) { return ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"][Math.round(((ang + 360) % 360) / 45) % 8]; }
var SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/></svg>';
function sayBtn(t) { return window.speechSynthesis ? '<button class="say" data-say="' + h(t) + '" aria-label="Read aloud">' + SPK + "</button>" : ""; }
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-say]"); if (!b) return;
  speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(b.dataset.say); u.lang = "en-AU"; u.rate = .95;
  var v = speechSynthesis.getVoices().find(function (v) { return /en[-_]AU/i.test(v.lang); }); if (v) u.voice = v; speechSynthesis.speak(u);
});
function pips(list) { var s = ""; for (var i = 0; i < MAX; i++) s += '<span class="pip' + (i < list.length ? " used" : "") + '"></span>'; var left = MAX - list.length; return '<div class="pips" aria-label="' + left + ' guesses left">' + s + "<span>" + left + (left === 1 ? " guess left" : " guesses left") + "</span></div>"; }
function title() { return (G.level === "hard" ? "Hard" : "Medium") + (G.mode === "daily" ? " daily " + (G.n + 1) : ""); }
/* if a picture doesn't load, wait a moment and try again */
document.addEventListener("error", function (e) {
  var i = e.target; if (i.tagName !== "IMG") return; var n = +(i.dataset.t || 0), src = i.src.split("#")[0];
  i.style.visibility = "hidden"; if (n >= 5) { if (i.closest(".zoomed")) i.closest(".zoomed").innerHTML = "<p><b>The photo didn't load.</b> Check your internet connection, then refresh the page.</p>"; return; }
  i.dataset.t = n + 1; setTimeout(function () { i.removeAttribute("src"); i.src = src; }, 800 * Math.pow(1.8, n) + Math.random() * 600);
}, true);
document.addEventListener("load", function (e) { if (e.target.tagName === "IMG") { e.target.style.visibility = ""; if (e.target.dataset.z) fit(e.target); } }, true);
var lock = 0;
document.addEventListener("click", function (e) { if (e.target.closest("header")) lock = 0; else if (Date.now() < lock) { e.preventDefault(); e.stopPropagation(); } }, true);
function settle() { lock = Date.now() + 900; }
function go(f) { if (window.speechSynthesis) speechSynthesis.cancel(); f(); window.scrollTo(0, 0); }

/* ---------- home ---------- */
function streak() { var n = 0, d = day(); if (S.days.indexOf(d) < 0) d--; while (S.days.indexOf(d) > -1) { n++; d--; } return n; }
function home() {
  G = null; var n = dayNo(), st = streak(), f = Object.keys(S.found).length;
  function lev(l, name, text) {
    var g = S.games["d" + n + l], t = !g ? "Play today's " + name : g.phase === "end" ? "See today's result" : "Carry on with today's " + name;
    return '<section class="level"><h2>' + name + "</h2><p>" + text + '</p><button class="main" data-d="' + l + '">' + t + '</button><button data-f="' + l + '">Play a random ' + name + "</button></section>";
  }
  app.innerHTML = '<div class="stack"><section class="hero"><div><h1>Name the bird. Find its home.</h1><p>Work out who the close-up belongs to, then track it down on the world map.</p></div>' + frame(A[1], .45).replace("Close-up photo of the mystery bird", "") + "</section>" +
    '<div class="levels">' + lev("medium", "Medium", "The bird lives in several countries. Find any one of them.") + lev("hard", "Hard", "The bird lives in only one country, and there are no arrows to help.") + "</div>" +
    '' + (S.games.free ? '<div><button id="last">' + (S.games.free.phase === "end" ? "See your last random bird" : "Carry on with your random bird") + "</button></div>" : "") + '<p class="streak">' + (st ? "Your streak: " + st + (st === 1 ? " day. " : " days. ") : "") + "Birds named: " + f + " of " + A.length + '.</p><footer><button id="cred">Photo and data credits</button></footer></div>';
  app.querySelectorAll("[data-d]").forEach(function (b) { b.onclick = function () { start(b.dataset.d, "daily"); }; });
  app.querySelectorAll("[data-f]").forEach(function (b) { b.onclick = function () { start(b.dataset.f, "free"); }; });
  $("#cred").onclick = credits;
  if ($("#last")) $("#last").onclick = function () { G = S.games.free; go(show); };
}
function start(l, mode) {
  var n = dayNo(), k = mode === "daily" ? "d" + n + l : "free";
  if (mode === "daily" && S.games[k]) { G = S.games[k]; return go(show); }
  var a;
  if (mode === "daily") a = daily(l, n);
  else {
    var today = daily(l, n).id, p = pool(l).filter(function (x) { return x.id !== today && S.seen.indexOf(x.id) < 0; });
    if (!p.length) { var ids = pool(l).map(function (x) { return x.id; }); S.seen = S.seen.filter(function (i) { return ids.indexOf(i) < 0; }); p = pool(l).filter(function (x) { return x.id !== today; }); }
    a = p[Math.floor(Math.random() * p.length)]; S.seen.push(a.id);
  }
  G = { id: a.id, level: l, mode: mode, n: n, phase: "name", ag: [], mg: [], bonus: null };
  Object.keys(S.games).forEach(function (x) { if (x !== "free" && parseInt(x.slice(1), 10) < n - 1) delete S.games[x]; });
  S.games[k] = G; save(); go(show);
}
function show() { view = null; if (G.phase === "name") nameRound(); else if (G.phase === "map") mapRound(); else end(); }

/* ---------- round 1: name it ---------- */
function nameRound(msg) {
  var a = bird(), cl = clues(a).slice(0, G.ag.length), pick = null, wrong = G.ag.filter(function (g) { return g !== "?"; }), t = Math.min(1, (a.level === "hard" ? 0 : .15) + G.ag.length * .25);
  app.innerHTML = '<div class="stack"><div class="top"><div><p class="small">' + title() + "</p><h1>Which bird is this?</h1></div>" + pips(G.ag) + '</div><div class="play"><div class="stack">' + frame(a, t) +
    (cl.length ? '<ul class="clues">' + cl.map(function (c, i) { return "<li" + (i === cl.length - 1 ? ' class="new"' : "") + "><span>" + h(c) + "</span>" + sayBtn(c) + "</li>"; }).join("") + "</ul>" : "<p>Each wrong guess zooms out and gives you a clue.</p>") +
    '</div><div class="stack">' + (msg ? '<p class="note">' + h(msg) + "</p>" : "") + '<div class="picks" id="list">' + choices(a).map(function (b) { return '<button aria-pressed="false" data-n="' + h(b.name) + '"' + (wrong.indexOf(b.name) > -1 ? " disabled" : "") + ">" + thumb(b) + "<span>" + h(b.name) + "</span></button>"; }).join("") +
    '</div><div class="row"><button class="main" id="ok" disabled>Choose a bird</button><button id="hint"' + (G.ag.length >= MAX - 1 ? " disabled" : "") + ">Zoom out and get a clue (uses 1 guess)</button></div></div></div></div>";
  $("#list").onclick = function (e) {
    var b = e.target.closest("button"); if (!b || b.disabled) return; pick = b.dataset.n;
    app.querySelectorAll("#list button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
    $("#ok").disabled = false; $("#ok").textContent = "Guess " + pick;
  };
  $("#ok").onclick = function () {
    if (pick === a.name) { G.won1 = G.ag.length + 1; S.found[a.id] = 1; G.phase = "map"; save(); settle(); return go(function () { mapRound({ good: true, t: "Yes, it's the " + low(a.name) + "!" }); }); }
    G.ag.push(pick); next("Not the " + low(pick) + ". Here's more of the photo, and another clue.");
  };
  $("#hint").onclick = function () { G.ag.push("?"); next("Here's more of the photo, and a clue."); };
  function next(t) {
    if (G.ag.length >= MAX) { G.phase = "map"; save(); settle(); return go(function () { mapRound({ t: "It's the " + low(a.name) + ". You can still find its home." }); }); }
    save(); nameRound(t); say(t + " " + clues(a)[G.ag.length - 1]);
    if (innerWidth <= 760) window.scrollTo(0, 0);
  }
}

/* ---------- the map ---------- */
var full = [0, 0, 1000, 480];
function mapHTML() {
  return '<div class="mapbox"><svg viewBox="' + (view || full).join(" ") + '" role="img" aria-label="World map. You can also type a country below.">' +
    window.MAP.rows.map(function (r) { return '<path class="c' + (r[1] ? " on" : "") + '" id="m' + r[0] + '" d="' + r[6] + '"/>'; }).join("") +
    '</svg><div class="zoom"><button data-z=".6" aria-label="Zoom in">+</button><button data-z="1.67" aria-label="Zoom out">&minus;</button></div></div>';
}
function paint(id, col) { var p = document.getElementById("m" + id); if (p) { p.style.fill = col; } }
function mapInit(onTap) {
  var svg = $(".mapbox svg"), v = (view || full).slice(), P = {}, moved = 0, last = null;
  function scale() { var r = svg.getBoundingClientRect(); return { r: r, k: Math.min(r.width / v[2], r.height / v[3]) }; }
  function pt(x, y) { var s = scale(); return [v[0] + v[2] / 2 + (x - s.r.left - s.r.width / 2) / s.k, v[1] + v[3] / 2 + (y - s.r.top - s.r.height / 2) / s.k]; }
  function set() { v[2] = Math.max(60, Math.min(1000, v[2])); v[3] = v[2] * .48; v[0] = Math.max(-v[2] / 3, Math.min(1000 - v[2] * 2 / 3, v[0])); v[1] = Math.max(-v[3] / 3, Math.min(480 - v[3] * 2 / 3, v[1])); if (v[2] >= 999) v = full.slice(); view = v.slice(); svg.setAttribute("viewBox", v.join(" ")); }
  function zoom(f, x, y) { var a = pt(x, y), w = Math.max(60, Math.min(1000, v[2] * f)), g = w / v[2]; v = [a[0] - (a[0] - v[0]) * g, a[1] - (a[1] - v[1]) * g, w, w * .48]; set(); }
  app.querySelectorAll("[data-z]").forEach(function (b) { b.onclick = function () { var r = svg.getBoundingClientRect(); zoom(+b.dataset.z, r.left + r.width / 2, r.top + r.height / 2); }; });
  svg.addEventListener("wheel", function (e) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.2 : .83, e.clientX, e.clientY); }, { passive: false });
  svg.onpointerdown = function (e) { P[e.pointerId] = [e.clientX, e.clientY]; if (Object.keys(P).length === 1) moved = 0; last = null; };
  window.onpointermove = function (e) {
    if (!P[e.pointerId]) return; var o = P[e.pointerId], ks = Object.keys(P); P[e.pointerId] = [e.clientX, e.clientY];
    if (ks.length === 1) { var s = scale(), dx = e.clientX - o[0], dy = e.clientY - o[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { v[0] -= dx / s.k; v[1] -= dy / s.k; set(); } }
    else { moved = 99; var a = P[ks[0]], b = P[ks[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (last && d) zoom(last / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); last = d; }
  };
  window.onpointercancel = function (e) { delete P[e.pointerId]; last = null; };
  window.onpointerup = function (e) {
    if (!P[e.pointerId]) return; delete P[e.pointerId]; last = null; if (moved > 8 || !onTap) return;
    var t = document.elementFromPoint(e.clientX, e.clientY), id = t && t.id && t.classList.contains("on") ? t.id.slice(1) : null;
    if (!id) { // a near miss picks the closest small country
      var q = pt(e.clientX, e.clientY), k = scale().k, b = 24 / k; LANDS.forEach(function (c) { var d = Math.hypot(c.xy[0] - q[0], c.xy[1] - q[1]); if (d < b) { b = d; id = c.id; } });
    }
    if (id) onTap(id);
  };
}
function chooser(label) { return '<div class="choose"><div><label class="sr" for="cq">Type a country</label><input id="cq" class="search" autocomplete="off" placeholder="Tap the map, or type a country"></div><button class="main" id="cok" disabled>' + label + '</button><div class="drop" id="drop" hidden></div></div>'; }
function wireChooser(used, onGuess, label) {
  var pick = null;
  function choose(id) {
    if (used(id)) { $("#cq").value = C[id].name + " (already guessed)"; return clear(); }
    clear(); pick = id; var p = document.getElementById("m" + id); p.classList.add("pick"); p.parentNode.appendChild(p);
    $("#cq").value = C[id].name; $("#cok").disabled = false; $("#cok").textContent = "Guess " + C[id].name; $("#drop").hidden = true; say(C[id].name + " chosen");
  }
  function clear() { pick = null; app.querySelectorAll(".pick").forEach(function (x) { x.classList.remove("pick"); }); $("#cok").disabled = true; $("#cok").textContent = label; $("#drop").hidden = true; }
  $("#cq").onfocus = function () { this.select(); };
  $("#cq").oninput = function () {
    var q = norm(this.value.replace(/[()]/g, " ")).replace(/\s+/g, " ").trim(); clear(); if (!q) return;
    var l = LANDS.filter(function (c) { return !used(c.id) && norm(c.name + " " + c.id + " " + c.alt).split(/[\s()]+/).some(function (w, i, all) { return all.slice(i).join(" ").indexOf(q) === 0; }); });
    $("#drop").hidden = false; $("#drop").innerHTML = l.map(function (c) { return '<button data-c="' + c.id + '">' + h(c.name) + "</button>"; }).join("") || '<p class="none" style="padding:10px">No country matches that.</p>';
  };
  $("#cq").onkeydown = function (e) { if (e.key === "Enter") { if (pick) onGuess(pick); else { var b = $("#drop button"); if (b && !$("#drop").hidden) choose(b.dataset.c); } } };
  $("#drop").onclick = function (e) { var b = e.target.closest("button"); if (b) choose(b.dataset.c); };
  $("#cok").onclick = function () { if (pick) onGuess(pick); };
  mapInit(choose);
}

/* ---------- round 2: find it ---------- */
function mapHints(a) {
  var l = [], seenWhere = clues(a).slice(0, G.ag.length).some(function (c) { return c.indexOf("It lives in this part") === 0; });
  if (!seenWhere) l.push("Look in this part of the world: " + a.cont + ".");
  var n = a.cc.map(function (c) { return C[c].name; }).sort(function (x, y) { return x.length - y.length; })[0];
  l.push((a.level === "hard" ? "The country starts with " : "One of its countries starts with ") + n[0] + "."); return l;
}
function mapRound(msg) {
  var a = bird(), hs = mapHints(a), used = G.mg.filter(function (g) { return g[0] === "?"; }).length, gs = G.mg.filter(function (g) { return g[0] !== "?"; });
  app.innerHTML = '<div class="stack"><div class="top"><div><p class="small">' + title() + "</p><h1>Where does the " + h(low(a.name)) + " live?</h1></div>" + pips(G.mg) + "</div>" +
    (msg ? '<p class="note' + (msg.good ? " good" : "") + '">' + h(msg.t) + "</p>" : "") + "<p>" + (a.level === "hard" ? "It lives in just one country in the wild." : "It lives in more than one country in the wild. Find any of them.") + "</p>" +
    mapHTML() + chooser("Choose a country") +
    '<div class="row"><button id="hint"' + (used >= hs.length || G.mg.length >= MAX - 1 ? " disabled" : "") + ">Get a hint (uses 1 guess)</button>" + "</div>" +
    (used ? '<ul class="clues">' + hs.slice(0, used).map(function (t) { return "<li><span>" + h(t) + "</span>" + sayBtn(t) + "</li>"; }).join("") + "</ul>" : "") +
    guessList(a, gs) + '<div class="key">' + HEAT.map(function (x) { return '<span><i class="sw" style="background:' + x[2] + '"></i>' + x[1] + "</span>"; }).join("") + "</div></div>";
  gs.forEach(function (g) { paint(g, judge(a, g).col); });
  wireChooser(function (id) { return G.mg.indexOf(id) > -1; }, function (id) {
    var j = judge(a, id); G.mg.push(id);
    if (j.ok) { G.won2 = G.mg.length; return finish(); }
    if (G.mg.length >= MAX) return finish();
    save(); var t = C[id].name + ": " + j.word.toLowerCase() + ". " + j.km.toLocaleString("en-AU") + " km away" + (a.level === "medium" ? ". Go " + compass(j.ang) : "") + ".";
    mapRound({ t: t }); say(t);
  }, "Choose a country");
  $("#hint").onclick = function () { G.mg.push("?" + used); save(); mapRound({ t: "Here's your hint." }); say(hs[used]); };
}
function guessList(a, gs) {
  return gs.length ? '<ul class="guesses">' + gs.slice().reverse().map(function (g) { var j = judge(a, g); return '<li><i class="sw" style="background:' + j.col + '"></i><b>' + h(C[g].name) + '</b><span class="word">' + j.word + "</span><span>" + j.km.toLocaleString("en-AU") + " km</span>" + (a.level === "medium" && !j.ok ? '<svg class="arrow" viewBox="0 0 30 30" role="img" aria-label="Go ' + compass(j.ang) + '" style="transform:rotate(' + j.ang + 'deg)"><path d="M4 15h21M17 7l8 8-8 8"/></svg>' : "<i></i>") + "</li>"; }).join("") + "</ul>" : "";
}
function finish() {
  G.phase = "end"; if (G.mode === "daily" && S.days.indexOf(G.n) < 0) { S.days.push(G.n); S.days = S.days.slice(-400); }
  save(); settle(); go(function () { view = null; end(); });
}

/* ---------- result ---------- */
function shareText() {
  var a = bird(), n = G.ag.map(function (g) { return g === "?" ? "💡" : "⬛"; }).join("") + (G.won1 ? "🟩" : ""), m = G.mg.map(function (g) { return g[0] === "?" ? "💡" : judge(a, g).e; }).join("");
  var t = "Wild Where Birds " + title() + "\n🐦 " + n + " " + (G.won1 || "X") + "/6\n🌍 " + m + " " + (G.won2 || "X") + "/6";
  if (G.bonus) t += "\n⭐ " + right().length + "/" + a.cc.length + " countries";
  return t + (LINK ? "\n" + LINK : "");
}
function right() { var a = bird(); return (G.bonus || []).filter(function (c) { return a.cc.indexOf(c) > -1; }); }
function foundCC() { return G.bonus ? right() : G.won2 ? [G.mg[G.mg.length - 1]] : []; }
function places(a) {
  var got = foundCC(), l = a.cc.slice().sort(function (x, y) { return C[x].name.localeCompare(C[y].name); });
  return '<section class="stack" id="places"><h2>' + (l.length > 1 ? "The " + l.length + " countries where it lives" : "The country where it lives") + '</h2>' + mapHTML() + '<div class="names">' + l.map(function (c) { return '<button aria-pressed="false" data-p="' + c + '"><i class="sw" style="background:' + (got.indexOf(c) < 0 ? "#ffb81c" : "#15803d") + '"></i>' + h(C[c].name) + "</button>"; }).join("") + "</div>" +
    '<div class="key">' + (got.length ? '<span><i class="sw" style="background:#15803d"></i>You found it</span>' : "") + (got.length < l.length ? '<span><i class="sw" style="background:#ffb81c"></i>Not found this time</span>' : "") + "<span>Tap a name to see it on the map.</span></div></section>";
}
function inC(c) { var n = C[c].name; return (/^(United|Netherlands|Philippines|Republic|Central African|Bahamas|Gambia|Maldives|Solomon|Marshall|Dominican)/.test(n) ? "the " : "") + n; }
function names(l) { l = l.slice().sort(function (x, y) { return C[x].name.localeCompare(C[y].name); }).map(inC); return l.length < 2 ? l[0] : l.slice(0, -1).join(", ") + " and " + l[l.length - 1]; }
function end() {
  var a = bird(), canBonus = a.cc.length > 1 && !G.bdone, home2 = G.won2 ? inC(G.mg[G.mg.length - 1]) : "", head = G.won1 && G.won2 ? "You found the " + low(a.name) + " in " + home2 + "!" : G.won1 ? "You named the " + low(a.name) : G.won2 ? "You found its home in " + home2 : "It was the " + low(a.name);
  var sum = (G.won1 ? "You named it in " + G.won1 + (G.won1 === 1 ? " guess" : " guesses") : "You didn't name it this time") + (G.won2 ? (G.won1 ? " and" : ", but you") + " found its home in " + G.won2 + "." : (G.won1 ? ", but its home got away." : ", and its home got away."));
  app.innerHTML = '<div class="stack"><div><p class="small">' + title() + "</p><h1>" + h(head) + "</h1><p>" + sum + '</p></div><div class="play"><figure class="photo"><img style="object-position:' + a.zoom[3] * 100 + "% " + a.zoom[1] * 100 + '%" alt="' + h(a.name) + '" src="' + h(img(a.photo, 960)) + '"><figcaption>Photo: ' + h(a.by) + '</figcaption></figure><div class="stack"><div class="row" style="flex-wrap:nowrap;align-items:start"><p class="fact">' + h(a.fact) + "</p>" + sayBtn(a.fact) + "</div>" +
    (canBonus ? '<div class="stack"><p>The ' + h(low(a.name)) + " lives in " + a.cc.length + ' countries. Can you find them all?</p><div class="row"><button class="main" id="bon">' + (G.bonus ? "Carry on with the bonus round" : "Play the bonus round") + '</button><button id="rev">Just show me</button></div></div>' : "") +
    '<pre class="share">' + h(shareText()) + '</pre><div class="row"><button id="copy">Copy result</button></div></div></div>' + (canBonus ? "" : places(a)) + '<div class="row next"><button class="main" id="again">Next bird (' + (G.level === "hard" ? "Hard" : "Medium") + ')</button><button id="hm">Home</button></div></div>';
  if (canBonus) { $("#bon").onclick = function () { G.bonus = G.bonus || (G.won2 ? [G.mg[G.mg.length - 1]] : []); save(); go(function () { view = null; bonus(); }); }; $("#rev").onclick = function () { G.bdone = 1; save(); view = null; end(); $("#places").scrollIntoView(); }; }
  else {
    var got = foundCC(); a.cc.forEach(function (c) { paint(c, got.indexOf(c) < 0 ? "#ffb81c" : "#15803d"); });
    var point = function (id) {
      if (a.cc.indexOf(id) < 0) return; app.querySelectorAll(".pick2").forEach(function (x) { x.classList.remove("pick2"); });
      var p = document.getElementById("m" + id); p.classList.add("pick2"); p.parentNode.appendChild(p);
      app.querySelectorAll("[data-p]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.p === id); }); say(C[id].name);
    };
    mapInit(point); app.querySelectorAll("[data-p]").forEach(function (b) { b.onclick = function () { point(b.dataset.p); }; });
  }
  $("#copy").onclick = function () {
    var b = this, t = shareText(); function ok() { b.textContent = "Copied"; }
    function old() { var r = document.createRange(); r.selectNodeContents($(".share")); var s = getSelection(); s.removeAllRanges(); s.addRange(r); if (document.execCommand("copy")) ok(); }
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, old); else old();
  };
  $("#again").onclick = function () { start(G.level, "free"); }; $("#hm").onclick = function () { go(home); };
}
function bonus(msg) {
  var a = bird(), got = right();
  app.innerHTML = '<div class="stack"><div class="top"><div><p class="small">Bonus round</p><h1>Find every country where the ' + h(low(a.name)) + " lives</h1></div><p class=\"streak\">" + got.length + " of " + a.cc.length + ' found</p></div><p class="note' + (msg && msg.good ? " good" : "") + '">' + h(msg ? msg.t : "Take as many guesses as you like.") + "</p>" + mapHTML() + chooser("Choose a country") + '<div class="row"><button id="stop">Finish and show me the rest</button></div></div>';
  G.bonus.forEach(function (c) { paint(c, a.cc.indexOf(c) > -1 ? "#15803d" : "#9aa9ae"); });
  wireChooser(function (id) { return G.bonus.indexOf(id) > -1; }, function (id) {
    G.bonus.push(id); var ok = a.cc.indexOf(id) > -1; if (right().length === a.cc.length) return stop();
    save(); var t = ok ? "Yes, " + C[id].name + "!" : "Not " + C[id].name + "."; bonus({ good: ok, t: t }); say(t);
  }, "Choose a country");
  function stop() { G.bdone = 1; save(); settle(); go(function () { view = null; end(); }); $("#places").scrollIntoView(); }
  $("#stop").onclick = stop;
}

/* ---------- other screens ---------- */
function collection() {
  G = null; var f = Object.keys(S.found).length;
  app.innerHTML = '<div class="stack"><h1>My birds</h1><p>You\'ve named ' + f + " of " + A.length + ". Name a bird in a puzzle to add it here.</p>" + ["medium", "hard"].map(function (l) {
    return "<h2>" + (l === "hard" ? "Hard" : "Medium") + '</h2><div class="grid">' + pool(l).map(function (a) { return S.found[a.id] ? '<button class="card" data-a="' + a.id + '"><img loading="lazy" alt="" src="' + h(img(a.photo, 250)) + '"><span>' + h(a.name) + "</span></button>" : '<div class="card no"><div class="q" aria-hidden="true">?</div><span>Not found yet</span></div>'; }).join("") + "</div>";
  }).join("") + "</div>";
  app.querySelectorAll("[data-a]").forEach(function (b) { b.onclick = function () { var a = A.find(function (x) { return x.id === b.dataset.a; }); modal("<h2>" + h(a.name) + '</h2><figure class="photo"><img style="height:240px" alt="" src="' + h(img(a.photo, 960)) + '"><figcaption>Photo: ' + h(a.by) + "</figcaption></figure><p>" + h(a.fact) + "</p><p>Lives in the wild in " + h(names(a.cc)) + ".</p>"); }; });
}
function modal(html) { dlg.innerHTML = '<div class="stack">' + html + '<div><button class="main" id="cl">Close</button></div></div>'; dlg.showModal(); dlg.scrollTop = 0; dlg.querySelector("#cl").onclick = function () { dlg.close(); }; }
function help() {
  modal("<h2>How to play</h2><h3>1. Name the bird</h3><p>Look at the close-up photo and choose a bird. You get 6 guesses. Each wrong guess zooms out and gives you a clue.</p><h3>2. Find where it lives</h3><p>Tap a country on the map, or type its name. You get 6 guesses. The colour and distance show how close you are to the nearest country where it lives.</p><p>On Medium, an arrow points the way. On Hard, there's no arrow.</p><h3>Good to know</h3><ul><li>Only places where the bird lives in the wild count, not zoos.</li><li>Distances go from the middle of one country to the middle of the other.</li><li>There are two new daily puzzles every day, and you can play random ones any time.</li></ul>");
}
function credits() {
  modal("<h2>Photo and data credits</h2><p>Photos are from Wikimedia Commons. The map uses Natural Earth data. The countries are a simple guide to where each bird lives.</p><h3>Birds</h3><ul class=\"small\">" + A.map(function (a) { return "<li>" + h(a.name) + ". Photo: " + h(a.by) + "</li>"; }).join("") + "</ul>");
}
document.getElementById("home").onclick = function () { go(home); };
document.getElementById("btnCol").onclick = function () { go(collection); };
document.getElementById("btnHelp").onclick = help;
home();
})();
