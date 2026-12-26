/* compounding.js: start now vs. start later (compounding.html). */
(function (root) {
  "use strict";

  // Balance at the end of each year, with deposits at the end of every month
  function grow(start, monthly, yearlyReturn, years) {
    var m = Math.pow(1 + yearlyReturn / 100, 1 / 12) - 1;
    var balance = start, out = [start];
    for (var i = 1; i <= years * 12; i++) {
      balance = balance * (1 + m) + monthly;
      if (i % 12 === 0) out.push(balance);
    }
    return out;
  }

  // Monthly amount that reaches a target
  function monthlyFor(target, start, yearlyReturn, years) {
    if (years <= 0) return Infinity;
    var base = grow(start, 0, yearlyReturn, years)[years];
    return Math.max(0, (target - base) / grow(0, 1, yearlyReturn, years)[years]);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { grow: grow, monthlyFor: monthlyFor };
    return;
  }

  function $(id) { return document.getElementById(id); }
  var dollars = root.PayTools.dollars;
  var state = { monthly: 50, start: 0, age: 17, wait: 10, end: 65, rate: 7 };
  var timer;

  var sync = root.PayTools.wireFields($("race-fields"), [
    { key: "monthly", label: "Put away each month", min: 0, max: 1000, step: 5, top: 100000, unit: "$" },
    { key: "start", label: "Already saved", min: 0, max: 20000, step: 100, top: 10000000, unit: "$" },
    { key: "age", label: "Your age", min: 13, max: 60, step: 1, top: 80 },
    { key: "wait", label: "Years the other person waits", min: 1, max: 30, step: 1, top: 60 },
    { key: "end", label: "Age you stop", min: 25, max: 80, step: 1, top: 100 },
    { key: "rate", label: "Yearly return, %", min: 0, max: 12, step: 0.5, top: 20 }
  ], function () { return state; }, render);

  function short(n) {
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M";
    if (n >= 1e3) return "$" + Math.round(n / 1e3) + "k";
    return "$" + Math.round(n);
  }

  function render(typing) {
    // Ages that cannot work together are nudged into range
    var age = Math.round(state.age);
    var end = Math.max(age + 1, Math.round(state.end));
    var years = end - age;
    var wait = Math.min(years, Math.round(state.wait));
    // Show the nudged numbers in the boxes too, once the reader is done typing
    if (!typing) { state.age = age; state.end = end; state.wait = wait; }
    var real = $("race-real").checked;
    // Dividing by inflation keeps the same dollars going in each month
    var adjust = function (list, offset) {
      return list.map(function (v, i) { return real ? v / Math.pow(1.03, i + offset) : v; });
    };
    var rawNow = grow(state.start, state.monthly, state.rate, years);
    // The one who waits keeps the same starting savings in cash until then
    var rawLater = grow(state.start, state.monthly, state.rate, years - wait);
    var now = adjust(rawNow, 0), later = adjust(rawLater, wait);
    var a = now[now.length - 1], b = later[later.length - 1];
    var put = state.start + state.monthly * 12 * years;
    var need = monthlyFor(rawNow[years], state.start, state.rate, years - wait);
    sync(typing);

    $("race-label").textContent = "By age " + end + ", starting at " + age;
    $("race-big").textContent = dollars(a);
    $("race-bar").textContent = dollars(a);
    $("race-bar2").textContent = dollars(b);
    $("race-sub").textContent = "Starting at " + (age + wait) + " instead: " + dollars(b);
    $("race-k1").textContent = "Start at " + age;
    $("race-k2").textContent = "Start at " + (age + wait);
    $("race-gap").textContent = dollars(a - b);
    $("race-catch").textContent = Math.abs(rawNow[years] - rawLater[years - wait]) < 0.5
      ? "With these numbers, waiting costs nothing."
      : !isFinite(need)
      ? "Waiting that long leaves no time to catch up."
      : "Waiting saves " + dollars(state.monthly * 12 * wait) + " in deposits. To catch up, the late starter would have to put away " + dollars(need) + " a month instead of " + dollars(state.monthly) + (real ? ", before adjusting for inflation." : ".");

    var growth = Math.max(0, rawNow[years] - put), whole = put + growth || 1;
    $("race-split").innerHTML = '<i style="width:' + (100 * put) / whole + '%"></i><i style="width:' + (100 * growth) / whole + '%"></i>';
    $("race-from").textContent = "You put in " + dollars(put) + ". Growth added " + dollars(growth) + (real ? ", before adjusting for inflation." : ".");

    var W = 520, H = 260, L = 48, B = 28, T = 10, top = Math.max.apply(null, now.concat(later, 1));
    var x = function (i) { return L + ((W - L - 6) * i) / years; };
    var y = function (v) { return H - B - ((H - B - T) * v) / top; };
    var line = function (list, offset) {
      return list.map(function (v, i) { return (i ? "L" : "M") + x(i + offset).toFixed(1) + " " + y(v).toFixed(1); }).join("");
    };
    var marks = [0, 0.5, 1].map(function (f) {
      return '<line x1="' + L + '" x2="' + W + '" y1="' + y(top * f) + '" y2="' + y(top * f) + '"/><text x="' + (L - 8) + '" y="' + (y(top * f) + 4) + '" text-anchor="end">' + short(top * f) + "</text>";
    }).join("");
    $("race-chart").innerHTML = marks +
      '<path class="race__fill" d="' + line(now, 0) + "L" + x(years) + " " + y(0) + "L" + x(0) + " " + y(0) + 'Z"/>' +
      '<path class="race__later" d="' + line(later, wait) + '"/><path class="race__now" d="' + line(now, 0) + '"/>' +
      '<text x="' + L + '" y="' + (H - 6) + '">Age ' + age + '</text><text x="' + (W - 6) + '" y="' + (H - 6) + '" text-anchor="end">Age ' + end + "</text>";
    $("race-chart").setAttribute("aria-label", "Starting at " + age + " reaches " + dollars(a) + ". Starting at " + (age + wait) + " reaches " + dollars(b) + ".");
    clearTimeout(timer);
    timer = setTimeout(function () { $("race-live").textContent = "Starting now: " + dollars(a) + ". Waiting: " + dollars(b); }, 700);
  }

  $("race-real").addEventListener("change", function () { render(null); });
  $("race-form").addEventListener("submit", function (event) { event.preventDefault(); });
  $("race-app").hidden = false;
  render(null);
})(this);
