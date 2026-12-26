/* cooked-play.js: "Play it out" on are-you-cooked.html. Drops the reader's plan
   into a random real stretch of market history and stops when they have to decide. */
(function (root) {
  "use strict";
  var node = typeof module !== "undefined" && module.exports;
  var data = node ? require("./cooked.js") : root.Cooked;
  var REAL = data.REAL, FIRST = data.FIRST;

  // What cash earned each year from 1928: 3-month Treasury bills after inflation,
  // in percent. Same source as REAL in cooked.js, and it needs the same yearly update.
  var CASH = [
    4.29, 2.56, 11.69, 12.82, 12.64, 0.20, -1.22, -2.74, -1.26, -2.51, 2.92, 0.05, -0.67, -8.91,
    -7.97, -2.50, -1.88, -1.83, -15.03, -7.57, -1.89, 3.26, -4.46, -4.23, 0.96, 1.13, 1.69, 1.34,
    -0.35, 0.32, 0.01, 1.63, 1.49, 1.67, 1.42, 1.49, 2.55, 1.99, 1.35, 1.22, 0.59, 0.44,
    0.78, 1.03, 0.63, -1.54, -4.00, -1.08, 0.11, -1.35, -1.69, -2.86, -1.00, 4.69, 6.99, 4.97,
    5.74, 3.78, 5.00, 1.46, 2.37, 3.58, 1.55, 2.40, 0.59, 0.31, 1.65, 3.04, 1.77, 3.44,
    3.25, 2.04, 2.53, 1.90, -0.72, -0.83, -1.80, -0.19, 2.25, 0.38, 1.31, -2.50, -1.34, -2.83,
    -1.62, -1.42, -0.72, -0.67, -1.72, -1.14, 0.06, -0.17, -0.99, -6.54, -4.10, 1.87, 2.23, 1.44
  ];
  var DROP = -10, BOOM = 30;

  function grow(balance, monthly, percent) {
    var g = 1 + percent / 100, m = Math.pow(g, 1 / 12) - 1;
    return balance * g + monthly * (Math.abs(m) < 1e-9 ? 12 : (g - 1) / m);
  }

  function begin(plan, startIndex) {
    return { plan: plan, start: startIndex, year: 0, balance: plan.saved, still: plan.saved, inCash: false, boost: false, extra: 0, path: [plan.saved], stillPath: [plan.saved], spent: [], moves: [] };
  }
  // Live one year. Returns what the reader has to decide, if anything.
  function advance(game) {
    var i = game.start + game.year, market = REAL[i], plan = game.plan;
    game.before = game.balance;
    game.balance = grow(game.balance, plan.monthly * (game.boost ? 2 : 1), game.inCash ? CASH[i] : market);
    game.still = grow(game.still, plan.monthly, market);
    if (game.boost) game.extra += plan.monthly * 12;
    game.boost = false;
    game.market = market;
    game.spent.push(game.inCash ? "cash" : market <= DROP ? "drop" : "in");
    game.year++;
    game.path.push(game.balance);
    game.stillPath.push(game.still);
    if (game.year >= plan.years) return "end";
    if (game.inCash) return "cash";
    if (market <= DROP) return "drop";
    if (market >= BOOM) return "boom";
    return null;
  }
  function decide(game, move) {
    if (move === "sell") game.inCash = true;
    if (move === "back") game.inCash = false;
    if (move === "buy") game.boost = true;
    game.moves.push({ move: move, year: FIRST + game.start + game.year - 1, age: game.plan.age + game.year, at: game.year, market: game.market });
  }
  // How often selling after every bad year, then sitting out one year, beat holding
  function panicScore(plan) {
    var wins = 0, total = REAL.length - plan.years + 1;
    for (var s = 0; s < total; s++) {
      var game = begin(plan, s), next;
      while ((next = advance(game)) !== "end") {
        if (next === "drop") decide(game, "sell");
        else if (next === "cash") decide(game, "back");
      }
      if (game.balance > game.still + 0.005) wins++;
    }
    return { wins: wins, total: total };
  }

  if (node) {
    module.exports = { CASH: CASH, begin: begin, advance: advance, decide: decide, panicScore: panicScore };
    return;
  }

  var EVENTS = {
    1928: "the 1920s boom, right before the crash", 1930: "the Great Depression", 1931: "the Great Depression",
    1933: "a rebound during the Depression", 1935: "a rebound during the Depression", 1936: "a rebound during the Depression",
    1937: "the 1937 recession", 1940: "World War II", 1941: "World War II", 1945: "the end of World War II",
    1946: "inflation after the war", 1957: "the 1957 recession", 1973: "the oil crisis", 1974: "the oil crisis",
    1981: "the early 1980s recession", 1995: "the dot-com boom", 1997: "the dot-com boom", 2000: "the dot-com crash",
    2001: "the dot-com crash", 2002: "the dot-com crash", 2008: "the financial crisis", 2022: "inflation and rising interest rates"
  };
  var ASK = {
    drop: [["hold", "Hold"], ["sell", "Sell everything"], ["buy", "Buy more"]],
    boom: [["hold", "Hold"], ["sell", "Take the win and sell"]],
    cash: [["back", "Get back in"], ["wait", "Stay in cash"]]
  };

  function $(id) { return document.getElementById(id); }
  var money = data.money;
  function round(n) { return money(Math.round(n)); }
  function pct(n) { return Math.abs(Math.round(n)) + "%"; }
  var game, timer, pending = null, waits = 0, lastStart = -1, played = 0, madeIt = 0, share = "";

  /* ---- Motion ---- */
  var calm = root.matchMedia("(prefers-reduced-motion: reduce)");
  var frames = {};
  // Runs draw(0 to 1). Jumps straight to the end when motion is off or the tab is hidden.
  function animate(name, ms, draw) {
    cancelAnimationFrame(frames[name]);
    if (calm.matches || document.hidden || !ms) return draw(1);
    var began = null;
    frames[name] = requestAnimationFrame(function step(now) {
      if (began === null) began = now;
      var t = Math.min(1, (now - began) / ms);
      draw(t);
      if (t < 1) frames[name] = requestAnimationFrame(step);
    });
  }
  function stopMotion() { Object.keys(frames).forEach(function (k) { cancelAnimationFrame(frames[k]); }); }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  // Restarts a one-shot CSS animation
  function flash(el, name) {
    el.classList.remove("is-crash", "is-boom", "is-in");
    void el.getBoundingClientRect();
    el.classList.add(name);
  }
  function confetti() {
    if (calm.matches) return;
    var box = $("play-confetti"), html = "";
    for (var i = 0; i < 70; i++) {
      html += '<i style="left:' + (Math.random() * 100).toFixed(1) + "%;--delay:" + (Math.random() * 0.7).toFixed(2) + "s;--fall:" + (1.7 + Math.random() * 1.5).toFixed(2) +
        "s;--sway:" + Math.round(Math.random() * 140 - 70) + "px;--spin:" + Math.round(360 + Math.random() * 720) + 'deg"></i>';
    }
    box.innerHTML = html;
    setTimeout(function () { box.innerHTML = ""; }, 4200);
  }

  /* ---- Chart ---- */
  var W = 520, H = 250, L = 54, B = 26, T = 12;
  var shown = { year: 0, top: 1, still: 0 };
  function goalFits(top, done) { return game.plan.goal <= top * (done ? 2.5 : 1.6); }
  function topFor(done) {
    var top = Math.max.apply(null, game.path.concat(done ? game.stillPath : [], 1)) * 1.12;
    // Make room for the goal line only once it would not flatten everything else
    return goalFits(top, done) ? Math.max(top, game.plan.goal * 1.08) : top;
  }
  function short(n) { return n >= 1e6 ? "$" + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M" : n >= 1e3 ? "$" + Math.round(n / 1e3) + "k" : "$" + Math.round(n); }
  function valueAt(list, year) {
    var k = Math.min(list.length - 1, Math.floor(year)), n = list[Math.min(list.length - 1, k + 1)];
    return list[k] + (n - list[k]) * (year - k);
  }
  // shown.year can sit between two years, so the line grows instead of jumping
  function draw(done) {
    var years = game.plan.years, goal = game.plan.goal, top = shown.top;
    var x = function (i) { return L + ((W - L - 6) * i) / years; };
    var y = function (n) { return H - B - ((H - B - T) * n) / top; };
    var point = function (list, at) { return x(at).toFixed(1) + " " + y(valueAt(list, at)).toFixed(1); };
    var showGoal = goal <= top;
    var first = FIRST + game.start, lines = "", at = 0;
    while (at < shown.year) {
      // One path for each run of years spent the same way
      var kind = game.spent[at], d = "M" + point(game.path, at);
      while (at < shown.year && game.spent[at] === kind) { at++; d += "L" + point(game.path, Math.min(at, shown.year)); }
      lines += '<path class="race__now' + (kind === "in" ? "" : " is-" + kind) + '" d="' + d + '"/>';
    }
    var still = "";
    if (done && shown.still > 0) {
      still = "M" + point(game.stillPath, 0);
      for (var k = 1; k <= Math.ceil(shown.still * years); k++) still += "L" + point(game.stillPath, Math.min(k, shown.still * years));
    }
    $("play-plot").innerHTML =
      [0, 0.5].filter(function (f) { return !f || !showGoal || Math.abs(y(goal) - y(top * f)) > 24; }).map(function (f) { return '<line x1="' + L + '" x2="' + W + '" y1="' + y(top * f) + '" y2="' + y(top * f) + '"/><text x="' + (L - 8) + '" y="' + (y(top * f) + 4) + '" text-anchor="end">' + short(top * f) + "</text>"; }).join("") +
      (showGoal ? '<line class="play__goal" x1="' + L + '" x2="' + W + '" y1="' + y(goal) + '" y2="' + y(goal) + '"/><text x="' + (L - 8) + '" y="' + (y(goal) + 4) + '" text-anchor="end">Goal</text>' : "") +
      (still ? '<path class="race__later" d="' + still + '"/>' : "") + lines +
      '<text x="' + L + '" y="' + (H - 4) + '">' + (done ? first : "Age " + game.plan.age) + '</text><text x="' + (W - 6) + '" y="' + (H - 4) + '" text-anchor="end">' + (done ? first + years - 1 : "Age " + game.plan.by) + "</text>";

    // These stay in the page between frames so their own animations can play
    $("play-head").setAttribute("transform", "translate(" + point(game.path, shown.year).replace(" ", ",") + ")");
    var marks = $("play-marks"), list = game.moves.filter(function (m) { return m.move !== "wait"; });
    while (marks.childNodes.length > list.length) marks.removeChild(marks.lastChild);
    list.forEach(function (m, i) {
      var c = marks.childNodes[i];
      if (!c) {
        c = marks.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "circle"));
        c.setAttribute("r", 5);
        if (m.move === "sell") c.setAttribute("class", "is-sell");
      }
      c.setAttribute("cx", x(m.at).toFixed(1));
      c.setAttribute("cy", y(game.path[m.at]).toFixed(1));
    });
    $("play-money").textContent = round(valueAt(game.path, shown.year));
    $("play-age").textContent = game.plan.age + Math.floor(shown.year + 0.001);
  }
  // Slides the line, the scale and the money counter up to the current year
  function catchUp(ms) {
    var from = shown.year, fromTop = shown.top, toTop = topFor(false);
    animate("line", ms, function (t) {
      shown.year = from + (game.year - from) * t;
      shown.top = fromTop + (toTop - fromTop) * ease(t);
      draw(false);
    });
  }
  function where() { $("play-where").textContent = game.inCash ? "In cash" : "In the market"; }
  function say(title) {
    $("play-title").textContent = title;
    flash($("play-title"), "is-in");
  }

  /* ---- Playing ---- */
  function start() {
    var plan = data.plan;
    if (!plan || $("cooked-play").disabled) return;
    var total = REAL.length - plan.years + 1, pick;
    do { pick = Math.floor(Math.random() * total); } while (total > 1 && pick === lastStart);
    lastStart = pick;
    game = begin(Object.assign({}, plan), pick);
    waits = 0;
    $("play").hidden = false;
    $("play-end").hidden = true;
    $("play-ask").hidden = true;
    $("play-run").hidden = false;
    $("play-key-still").hidden = true;
    $("play-head").classList.remove("is-done");
    $("play-marks").textContent = "";
    $("play-confetti").innerHTML = "";
    $("play-goal").textContent = round(plan.goal) + " by " + plan.by;
    clearTimeout(timer);
    stopMotion();
    pending = null;
    shown = { year: 0, top: topFor(false), still: 0 };
    say("You are " + plan.age + ". Good luck.");
    where(); draw(false);
    // Focus first: moving focus would cancel a smooth scroll already under way
    $("play-title").focus({ preventScroll: true });
    $("play").scrollIntoView({ block: "start" });
    clearTimeout(timer);
    timer = setTimeout(tick, 1100);
  }
  function pace() { return Math.min(650, Math.max(230, 12000 / game.plan.years)); }
  function tick() {
    pending = advance(game) || "go";
    catchUp(pace());
    timer = setTimeout(react, pace());
  }
  // Runs once the line has reached the year that was just lived
  function react() {
    var next = pending;
    clearTimeout(timer);
    pending = null;
    if (next === "end") return finish();
    if (next === "cash" && waits < 0) next = "go";
    if (next === "go") return tick();
    if (next === "drop" || next === "boom") {
      $("play-chart").style.setProperty("--hit", Math.min(11, Math.abs(game.market) / 3.2).toFixed(1) + "px");
      flash($("play"), next === "drop" ? "is-crash" : "is-boom");
    }
    ask(next);
  }
  function skip() {
    // Ignore extra clicks while a question or the ending is up
    if ($("play-run").hidden) return;
    clearTimeout(timer);
    var from = shown.year;
    // A year already under way keeps its question
    if (!pending || pending === "go" || (pending === "cash" && waits < 0)) {
      do { pending = advance(game); if (pending === "cash" && waits < 0) pending = null; } while (!pending);
    }
    var ms = Math.min(900, 160 * (game.year - from));
    catchUp(ms);
    timer = setTimeout(react, ms);
  }
  function ask(kind) {
    var m = game.market, age = game.plan.age + game.year;
    var went = "You went from " + round(game.before) + " to " + round(game.balance) + ", even with the money you added.";
    var text = kind === "drop"
      ? ["You are " + age + ". The market just fell " + pct(m) + ".", (game.balance < game.before ? went : "What you added this year covered it, but everyone is nervous.") + " Nobody knows if this is the bottom."]
      : kind === "boom"
      ? ["You are " + age + ". The market just jumped " + pct(m) + ".", "You have " + round(game.balance) + ". Everybody is bragging about their returns. Some people say it has gone too far."]
      : ["You are " + age + " and in cash.", "This year the market " + (Math.round(m) === 0 ? "went nowhere" : (m < 0 ? "fell " : "rose ") + pct(m)) + " without you. You have " + round(game.balance) + "."];
    var options = ASK[kind].slice();
    if (kind === "drop" && !game.plan.monthly) options.pop();
    if (kind === "cash" && waits >= 2) options.push(["out", "Stay out for good"]);
    say(text[0]);
    $("play-text").textContent = text[1];
    $("play-options").innerHTML = options.map(function (o, i) { return '<button class="topic-filter" type="button" style="--i:' + i + '" data-move="' + o[0] + '">' + o[1] + "</button>"; }).join("");
    $("play-buynote").hidden = !options.some(function (o) { return o[0] === "buy"; });
    $("play-ask").hidden = false;
    $("play-run").hidden = true;
    $("play-title").focus({ preventScroll: true });
  }
  $("play-options").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    var move = button.dataset.move;
    waits = move === "out" ? -1 : move === "wait" ? waits + 1 : 0;
    decide(game, move === "out" ? "wait" : move);
    $("play-ask").hidden = true;
    $("play-run").hidden = false;
    say({ hold: "You held.", sell: "You sold everything.", buy: "You doubled what you add for a year.", back: "You are back in.", wait: "Still in cash.", out: "You are out for good." }[move]);
    $("play-title").focus({ preventScroll: true });
    where(); draw(false);
    timer = setTimeout(tick, 700);
  });

  function row(title, amount, text) { return "<li><span>" + title + '</span><b data-n="' + amount + '">' + round(amount) + "</b>" + (text ? "<p>" + text + "</p>" : "") + "</li>"; }
  // Draws what doing nothing looked like first, then shows the results
  function finish() {
    var fromTop = shown.top, toTop = topFor(true), wait = calm.matches || document.hidden ? 0 : 1500;
    $("play-run").hidden = true;
    $("play-ask").hidden = true;
    $("play-key-still").hidden = false;
    $("play-head").classList.add("is-done");
    if (wait) say("Now, if you had done nothing...");
    animate("line", wait && wait - 250, function (t) {
      shown.year = game.year;
      shown.top = fromTop + (toTop - fromTop) * ease(Math.min(1, t * 2.5));
      shown.still = t;
      draw(true);
    });
    timer = setTimeout(results, wait);
  }
  function countUp(el) {
    var to = Number(el.dataset.n);
    animate("row" + el.dataset.row, 900, function (t) { el.textContent = round(to * ease(t)); });
  }
  function results() {
    var plan = game.plan, first = FIRST + game.start, last = first + plan.years - 1;
    var made = game.balance >= plan.goal, stillMade = game.still >= plan.goal;
    var net = game.balance - game.still - game.extra;
    var sold = game.moves.some(function (m) { return m.move === "sell"; });
    played++; if (made) madeIt++;
    say(made ? "You made it." : "You fell short.");
    // The years spin before they land
    animate("years", 1100, function (t) {
      var off = t < 1 ? Math.round((1 - ease(t)) * 60 * Math.sin(t * 40)) : 0;
      $("play-lived").textContent = "You lived through " + (first + off) + " to " + (last + off) + ".";
    });
    $("play-sum").textContent = made && stillMade ? "Doing nothing would have made it too."
      : made ? "Doing nothing would have fallen short, so your moves got you there."
      : stillMade ? "Doing nothing would have made it."
      : "Doing nothing would have fallen short too.";
    if (game.inCash) $("play-sum").textContent += " You were still in cash at the end.";
    var same = Math.abs(net) < 1 && !game.extra;
    var rows = [row("You ended with", game.balance), row("Doing nothing", game.still, "Never selling, and adding the same amount every month.")];
    rows.push(same
      ? row("Your moves", 0, sold ? "They made no difference this time." : "You never sold, so you matched it exactly. That is harder than it sounds.")
      : row(net < 0 ? "Your moves cost you" : "Your moves made you", Math.abs(net), game.extra ? "After taking out the extra " + round(game.extra) + " you put in." : ""));
    $("play-rows").innerHTML = rows.join("");
    Array.prototype.forEach.call($("play-rows").querySelectorAll("b"), function (b, i) { b.dataset.row = i; b.parentNode.style.setProperty("--i", i); countUp(b); });

    var said = { hold: "You held.", sell: "You sold.", buy: "You bought more.", back: "You got back in." };
    var list = game.moves.filter(function (m) { return said[m.move] && !(m.move === "hold" && m.market > 0); });
    $("play-moves-tile").hidden = !list.length;
    $("play-moves").innerHTML = list.map(function (m) {
      var what = "The market " + (m.market < 0 ? "fell " : "rose ") + pct(m.market);
      return "<li><b>" + m.year + ", age " + m.age + "</b><span>" + what + (EVENTS[m.year] ? " (" + EVENTS[m.year] + ")" : "") + ". " + said[m.move] + "</span></li>";
    }).join("");

    var p = panicScore(plan);
    $("play-luck").textContent = "I ran your plan through all " + p.total + " stretches. Selling after every drop of 10% or more, then waiting a year to get back in, beat holding in " + p.wins + " of them.";
    $("play-tally").textContent = played > 1 ? "You have made it in " + madeIt + " of " + played + " lives." : "";
    $("play-share-status").textContent = "";
    var panic = game.moves.filter(function (m) { return m.move === "sell"; })[0];
    share = "I lived through " + first + " to " + last + " and " + (made ? "made it" : "fell short") + ". " +
      (panic ? "I sold in " + panic.year + (net < 0 ? " and my moves cost me " + round(-net) : net > 0 ? " and somehow came out ahead" : "") + ". " : "I never sold. ") +
      "Would you panic? https://compoundingwithliam.com/are-you-cooked.html";
    $("play-end").hidden = false;
    if (made) confetti();
    $("play-title").focus({ preventScroll: true });
  }

  $("cooked-play").addEventListener("click", start);
  $("play-again").addEventListener("click", start);
  $("play-skip").addEventListener("click", skip);
  $("play-share").addEventListener("click", function () {
    var done = function (text) { $("play-share-status").textContent = text; };
    var fallback = function () { done("Your browser blocked copying. A screenshot works too."); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(share).then(function () { done("Copied. Go paste it somewhere."); }, fallback);
    else fallback();
  });
})(this);
