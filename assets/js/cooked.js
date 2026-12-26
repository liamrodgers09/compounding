/* cooked.js: rates a money goal against every stretch of market history
   since 1928 (are-you-cooked.html). Everything is in today's dollars. */
(function (root) {
  "use strict";

  // S&P 500 yearly returns after inflation, dividends included, in percent.
  // Source: Aswath Damodaran, NYU Stern. Add one number each January.
  var FIRST = 1928;
  var REAL = [
    45.49, -8.83, -20.01, -38.07, 1.82, 48.85, -2.66, 42.49, 30.06, -37.13, 32.98, -1.10, -11.31, -20.65,
    9.30, 21.47, 16.36, 32.84, -22.48, -3.34, 2.63, 20.81, 23.48, 16.68, 17.27, -1.94, 53.71, 32.10,
    4.33, -12.98, 41.23, 10.15, -1.01, 25.79, -10.01, 20.63, 15.30, 10.28, -12.98, 20.15, 5.82, -13.60,
    -1.90, 10.61, 14.84, -21.17, -34.04, 28.11, 18.09, -12.82, -2.30, 4.61, 17.08, -12.51, 15.98, 17.87,
    2.11, 26.43, 17.21, 1.32, 11.60, 25.64, -8.64, 26.36, 4.46, 7.03, -1.31, 33.80, 18.74, 30.88,
    26.30, 17.72, -12.01, -13.20, -23.78, 25.99, 7.25, 1.37, 12.75, 1.35, -36.61, 22.60, 13.13, -0.84,
    13.91, 30.19, 12.67, 0.64, 9.50, 19.09, -6.02, 28.28, 16.44, 20.02, -23.01, 21.97, 21.37, 14.59
  ];

  // For every starting year with enough history after it: what $1 saved today
  // grows to, and what $1 a month grows to. Any plan is a mix of those two.
  var cache = {};
  function windows(years) {
    if (cache[years]) return cache[years];
    var out = [];
    for (var s = 0; s + years <= REAL.length; s++) {
      var lump = 1, monthly = 0;
      for (var i = s; i < s + years; i++) {
        var g = 1 + REAL[i] / 100, m = Math.pow(g, 1 / 12) - 1;
        lump *= g;
        monthly = monthly * g + (Math.abs(m) < 1e-9 ? 12 : (g - 1) / m);
      }
      out.push({ year: FIRST + s, lump: lump, monthly: monthly });
    }
    return (cache[years] = out);
  }

  function results(plan) {
    return windows(plan.years).map(function (w) {
      var end = plan.saved * w.lump + plan.monthly * w.monthly;
      return { year: w.year, end: end, made: end >= plan.goal };
    });
  }
  function hitRate(plan) {
    var r = results(plan);
    return r.filter(function (w) { return w.made; }).length / r.length;
  }

  // "Safe" here means it worked in at least 3 out of every 4 stretches
  var SAFE = 0.75;
  function safest(values, lowest) {
    // The value that at least 3 in 4 windows are at or under (or at or over)
    var v = values.slice().sort(function (a, b) { return lowest ? b - a : a - b; });
    return v[Math.ceil(SAFE * v.length) - 1];
  }
  function monthlyNeeded(plan) {
    return Math.max(0, safest(windows(plan.years).map(function (w) { return (plan.goal - plan.saved * w.lump) / w.monthly; })));
  }
  function goalInReach(plan) {
    return safest(results(plan).map(function (w) { return w.end; }), true);
  }
  function yearsNeeded(plan, most) {
    for (var n = 1; n <= most; n++) {
      if (hitRate({ saved: plan.saved, monthly: plan.monthly, goal: plan.goal, years: n }) >= SAFE) return n;
    }
    return null;
  }

  var LEVELS = [
    [10, "Not cooked", "You are on track. This plan has worked almost every time."],
    [30, "Lightly toasted", "Mostly on track. A bad stretch of years could still get in the way."],
    [60, "Simmering", "This could go either way. A lot of it comes down to timing."],
    [90, "Cooked", "Off track. It has worked before, but most of the time it did not."],
    [101, "Burnt to a crisp", "Way off track. Something has to change, and the options are below."]
  ];
  function level(percent) {
    for (var i = 0; i < LEVELS.length; i++) if (percent <= LEVELS[i][0]) return LEVELS[i];
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { REAL: REAL, FIRST: FIRST, windows: windows, results: results, hitRate: hitRate, monthlyNeeded: monthlyNeeded, goalInReach: goalInReach, yearsNeeded: yearsNeeded, level: level };
    return;
  }

  function $(id) { return document.getElementById(id); }
  var tools = root.PayTools, dollars = tools.dollars;
  var MOST_YEARS = 60;
  var EXAMPLES = {
    school: { age: 17, income: 12000, saved: 1000, monthly: 200, goal: 1000000, by: 65 },
    working: { age: 30, income: 65000, saved: 15000, monthly: 600, goal: 1000000, by: 60 },
    later: { age: 50, income: 90000, saved: 200000, monthly: 1500, goal: 1250000, by: 67 }
  };
  var state = Object.assign({}, EXAMPLES.working);
  var share = "", timer;

  var sync = tools.wireFields($("cooked-fields"), [
    { key: "age", label: "Your age", min: 13, max: 70, step: 1, top: 90 },
    { key: "income", label: "Yearly income, before taxes", min: 0, max: 250000, step: 1000, top: 100000000, unit: "$" },
    { key: "saved", label: "Saved so far", min: 0, max: 500000, step: 1000, top: 1000000000, unit: "$" },
    { key: "monthly", label: "Added each month", min: 0, max: 5000, step: 25, top: 10000000, unit: "$" },
    { key: "goal", label: "Your goal", min: 10000, max: 5000000, step: 10000, top: 10000000000, unit: "$" },
    { key: "by", label: "Age you want it by", min: 18, max: 80, step: 1, top: 120 }
  ], function () { return state; }, render);

  var glideScore = tools.glide(function (v) {
    var n = Math.round(v[0]) + "%";
    $("cooked-big").textContent = n;
    $("cooked-bar").textContent = n;
    $("cooked-heat").style.width = v[0] + "%";
  });

  // $1.25 million reads better than $1,250,000
  function money(n) {
    if (n < 1e6) return dollars(n);
    var big = n >= 1e9;
    return "$" + String(Number((n / (big ? 1e9 : 1e6)).toFixed(2))) + (big ? " billion" : " million");
  }
  function roundDown(n) {
    if (n < 100) return Math.floor(n);
    var step = Math.pow(10, Math.floor(Math.log(n) / Math.LN10) - 1);
    return Math.floor(n / step) * step;
  }
  function fix(title, value, text) {
    return "<li><span>" + title + "</span><b>" + value + "</b><p>" + text + "</p></li>";
  }

  // cooked-play.js reads the plan from here
  var shared = root.Cooked = { REAL: REAL, FIRST: FIRST, money: money, plan: null };

  function render(typing) {
    var age = Math.round(state.age);
    var by = Math.min(age + MOST_YEARS, Math.max(age + 1, Math.round(state.by)));
    var goal = Math.max(1, state.goal);
    if (!typing) { state.age = age; state.by = by; }
    sync(typing);

    var plan = { saved: state.saved, monthly: state.monthly, goal: goal, years: by - age };
    var runs = results(plan), made = runs.filter(function (r) { return r.made; }).length;
    var there = state.saved >= goal;
    var tooMuch = !there && state.income > 0 && state.monthly * 12 > state.income;
    var percent = there ? 0 : tooMuch ? 100 : Math.round(100 * (1 - made / runs.length));
    // Never round a miss down to "0% cooked", or a win up to "100%"
    if (!there && !tooMuch) {
      if (made < runs.length) percent = Math.max(1, percent);
      if (made > 0) percent = Math.min(99, percent);
    }
    var verdict = level(percent);

    glideScore([percent]);
    $("cooked-label").textContent = money(goal) + " by age " + by;
    $("cooked-verdict").textContent = verdict[1];
    $("cooked-bar-word").textContent = money(goal) + " by " + by;
    $("cooked-sub").textContent = there
      ? "You already have it. Pick a bigger goal."
      : tooMuch
      ? "You are adding more than your income. Check those two numbers first."
      : made === runs.length
      ? "You are on track. This plan has worked every single time."
      : verdict[2];

    $("cooked-history").hidden = there || tooMuch;
    $("cooked-fixes").hidden = there || tooMuch;
    if (!there && !tooMuch) {
      $("cooked-count").textContent = "It worked in " + made + " of " + runs.length;
      $("cooked-years").innerHTML = runs.map(function (r) {
        return '<i class="' + (r.made ? "is-made" : "") + '" title="Started in ' + r.year + ": " + money(Math.round(r.end)) + '"></i>';
      }).join("");
      $("cooked-years").setAttribute("aria-label", "Starting years from " + FIRST + " to " + runs[runs.length - 1].year + ". The plan worked in " + made + " of " + runs.length + ".");
      $("cooked-span").textContent = "Each box is " + (plan.years === 1 ? "1 year" : plan.years + " years in a row") + ". The first started in " + FIRST + " and the last in " + runs[runs.length - 1].year + "." + (plan.years <= 5 ? " For a goal this close, stocks are a gamble. A savings account is the safer place for it." : "");

      var need = Math.ceil(monthlyNeeded(plan) / 5) * 5;
      var reach = roundDown(goalInReach(plan));
      var ok = made / runs.length >= SAFE;
      var portion = state.income > 0 ? Math.round((need * 1200) / state.income) : null;
      var needText = ok
        ? "Enough to keep the same goal at good odds."
        : portion === null
        ? "Instead of " + dollars(state.monthly) + "."
        : portion > 100
        ? "That is more than your whole income, so it would take earning more first."
        : "Instead of " + dollars(state.monthly) + ". That is " + portion + "% of your income before taxes.";
      var list = [fix(ok ? "You could add as little as" : "Add more each month", money(need) + " a month", needText)];
      if (!ok) {
        var wait = yearsNeeded(plan, MOST_YEARS);
        list.push(wait
          ? fix("Or give it longer", "Age " + (age + wait), "Instead of " + by + ", with the same money going in.")
          : fix("Or give it longer", "Not enough", "Even " + MOST_YEARS + " years does not get this plan there."));
      }
      list.push(ok
        ? fix("Or aim higher", money(reach), "Same money, same age, still good odds.")
        : fix("Or aim for less", money(reach), "What this plan can reach by " + by + " at good odds."));
      $("cooked-fix-title").textContent = ok ? "You have some room" : "How to fix it. Pick one";
      $("cooked-list").innerHTML = list.join("");
    }

    shared.plan = { saved: state.saved, monthly: state.monthly, goal: goal, years: plan.years, age: age, by: by };
    var playable = !there && !tooMuch && plan.years >= 5;
    $("cooked-play").disabled = !playable;
    $("cooked-play-note").textContent = playable
      ? "Live through a real stretch of history and see if you panic."
      : there || tooMuch ? "Fix the numbers above to play it out." : "Set the goal at least 5 years away to play it out.";

    share = percent + "% cooked (" + verdict[1].toLowerCase() + ") on my goal of " + money(goal) + " by " + by + ". Are you cooked? https://compoundingwithliam.com/are-you-cooked.html";
    $("cooked-share-status").textContent = "";
    Array.prototype.forEach.call($("cooked-goals").children, function (b) {
      b.setAttribute("aria-pressed", String(Number(b.dataset.goal) === state.goal));
    });
    Array.prototype.forEach.call($("cooked-examples").children, function (b) {
      var e = EXAMPLES[b.dataset.example];
      b.setAttribute("aria-pressed", String(Object.keys(e).every(function (k) { return e[k] === state[k]; })));
    });
    clearTimeout(timer);
    timer = setTimeout(function () { $("cooked-live").textContent = percent + "% cooked. " + verdict[1]; }, 700);
  }

  $("cooked-goals").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    state.goal = Number(button.dataset.goal);
    render(null);
  });
  $("cooked-examples").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    Object.assign(state, EXAMPLES[button.dataset.example]);
    render(null);
  });
  $("cooked-share").addEventListener("click", function () {
    var done = function (text) { $("cooked-share-status").textContent = text; };
    var fallback = function () { done("Your browser blocked copying. A screenshot works too."); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText("I am " + share).then(function () { done("Copied. Go paste it somewhere."); }, fallback);
    } else fallback();
  });
  $("cooked-form").addEventListener("submit", function (event) { event.preventDefault(); });
  $("cooked-app").hidden = false;
  render(null);
})(this);
