/* =========================================================================
   calculator.js: the real hourly pay calculator (calculator.html) and the
   small version inside posts (any element with data-mini-calc).
   Nothing is saved or sent. A shared link keeps its numbers after the "#".
   ========================================================================= */

(function (root) {
  "use strict";

  /* ---------- The math (no page code, so it can be tested alone) ------- */

  // Hours that count as pay in a week when overtime is time and a half
  function weighted(hours) {
    return hours <= 40 ? hours : 40 + 1.5 * (hours - 40);
  }

  // job: { mode, salary, bonus, wage, normal, crunch, crunchWeeks, weeks, commute }
  function compute(job) {
    var crunchWeeks = Math.min(job.crunchWeeks, job.weeks);
    var normalWeeks = job.weeks - crunchWeeks;
    var workHours = normalWeeks * job.normal + crunchWeeks * job.crunch;
    var payHours =
      normalWeeks * weighted(job.normal) + crunchWeeks * weighted(job.crunch);
    var commuteHours = job.commute * job.weeks;
    var pay =
      job.mode === "hourly" ? job.wage * payHours : job.salary + job.bonus;
    var hours = workHours + commuteHours;
    return {
      pay: pay,
      workHours: workHours,
      hours: hours,
      perWeek: job.weeks ? hours / job.weeks : 0,
      hourly: hours ? pay / hours : 0,
      hasOvertime: payHours > workHours,
      overtimeRate: payHours ? pay / payHours : 0
    };
  }

  // The 168 hours of one week. Sleep gives way first if it does not all fit.
  function week(work, commute, sleepPerNight) {
    var w = Math.min(168, Math.round(work));
    var c = Math.min(168 - w, Math.round(commute));
    var s = Math.min(168 - w - c, Math.round(sleepPerNight * 7));
    return { work: w, commute: c, sleep: s, left: 168 - w - c - s };
  }

  var api = { compute: compute, week: week, weighted: weighted };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
    return;
  }

  /* ---------- Example jobs. Sources are listed at the bottom of the page */

  var PRESETS = [
    { id: "banker", name: "Investment banker", mode: "salary", salary: 180000, bonus: 0, normal: 75, crunch: 100, crunchWeeks: 10, weeks: 50 },
    { id: "consultant", name: "Consultant", mode: "salary", salary: 150000, bonus: 0, normal: 60, crunch: 60, crunchWeeks: 0, weeks: 50 },
    { id: "engineer", name: "Software engineer", mode: "salary", salary: 170000, bonus: 0, normal: 43, crunch: 43, crunchWeeks: 0, weeks: 50 },
    { id: "nurse", name: "Nurse", mode: "salary", salary: 97550, bonus: 0, normal: 40, crunch: 40, crunchWeeks: 0, weeks: 50 },
    { id: "teacher", name: "Teacher", mode: "salary", salary: 72040, bonus: 0, normal: 50, crunch: 50, crunchWeeks: 0, weeks: 42 },
    { id: "summer", name: "Summer job", mode: "hourly", wage: 15, normal: 30, crunch: 30, crunchWeeks: 0, weeks: 10, commute: 4 }
  ];

  var FIELDS = [
    { key: "salary", label: "Salary", min: 0, max: 400000, step: 1000, top: 5000000, unit: "$", mode: "salary" },
    { key: "bonus", label: "Bonus", min: 0, max: 200000, step: 1000, top: 5000000, unit: "$", mode: "salary" },
    { key: "wage", label: "Hourly wage", min: 0, max: 100, step: 0.25, top: 2000, unit: "$", mode: "hourly" },
    { key: "normal", label: "Hours in a normal week", min: 1, max: 100, step: 1, top: 120 },
    { key: "weeks", label: "Weeks you work a year", min: 1, max: 52, step: 1, top: 52 },
    { key: "crunchWeeks", label: "Crunch weeks a year", min: 0, max: 52, step: 1, top: 52 },
    { key: "crunch", label: "Hours in a crunch week", min: 1, max: 120, step: 1, top: 120 },
    { key: "commute", label: "Commute hours a week", min: 0, max: 25, step: 0.5, top: 60 },
    { key: "sleep", label: "Sleep a night", min: 3, max: 10, step: 0.5, top: 12 }
  ];

  var DEFAULTS = { mode: "salary", salary: 180000, bonus: 0, wage: 15, normal: 75, crunch: 100, crunchWeeks: 10, weeks: 50, commute: 0, sleep: 7 };

  // The comparison job readers fill in themselves
  var VS_FIELDS = [
    { key: "pay", label: "Yearly pay", min: 0, max: 400000, step: 1000, top: 5000000, unit: "$" },
    { key: "normal", label: "Hours a week", min: 1, max: 100, step: 1, top: 120 },
    { key: "weeks", label: "Weeks a year", min: 1, max: 52, step: 1, top: 52 }
  ];
  var VS_DEFAULTS = { pay: 60000, normal: 40, weeks: 50 };

  function $(id) { return document.getElementById(id); }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function dollars(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function rate(n) {
    // Whole dollars read better once they are big; cents matter for small wages
    return n >= 30 ? dollars(n) : "$" + n.toFixed(2);
  }
  function num(n) { return (Math.round(n * 10) / 10).toLocaleString("en-US"); }
  function preset(id) {
    return PRESETS.filter(function (p) { return p.id === id; })[0];
  }
  function fromPreset(p, base) {
    var next = {};
    Object.keys(DEFAULTS).forEach(function (k) {
      next[k] = p[k] !== undefined ? p[k] : base[k];
    });
    next.commute = p.commute || 0;
    return next;
  }

  /* Moves a list of numbers from what is on screen to new values, then stops.
     Snaps on the first draw, in hidden tabs, and when motion is turned off. */
  var still = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : { matches: true };
  function glide(draw) {
    var shown = null, frame;
    return function (next) {
      cancelAnimationFrame(frame);
      if (!shown || shown.length !== next.length || still.matches || document.hidden) {
        shown = next.slice();
        draw(shown);
        return;
      }
      var from = shown.slice(), began = null;
      frame = requestAnimationFrame(function step(now) {
        if (began === null) began = now;
        var t = Math.min(1, (now - began) / 320), e = 1 - Math.pow(1 - t, 3);
        shown = t === 1 ? next.slice() : next.map(function (v, i) { return from[i] + (v - from[i]) * e; });
        draw(shown);
        if (t < 1) frame = requestAnimationFrame(step);
      });
    };
  }

  /* One slider with a box you can type in. The box may go past the slider. */
  function fieldHtml(f, prefix) {
    var id = prefix + f.key;
    return (
      '<div class="field" data-field="' + f.key + '">' +
      '<label for="' + id + '">' + f.label + "</label>" +
      '<span class="field__box">' + (f.unit ? "<span>" + f.unit + "</span>" : "") +
      '<input type="number" inputmode="decimal" id="' + id + '" min="' + f.min +
      '" max="' + f.top + '" step="any" /></span>' +
      '<input type="range" min="' + f.min + '" max="' + f.max + '" step="' + f.step +
      '" aria-label="' + f.label + ' slider" /></div>'
    );
  }

  function wireFields(el, fields, state, onChange) {
    el.innerHTML = fields.map(function (f) { return fieldHtml(f, el.id + "-"); }).join("");
    fields.forEach(function (f) {
      var row = el.querySelector('[data-field="' + f.key + '"]');
      var box = row.querySelector('input[type="number"]');
      var range = row.querySelector('input[type="range"]');
      box.addEventListener("input", function () {
        if (box.value === "" || isNaN(Number(box.value))) return;
        state()[f.key] = clamp(Number(box.value), f.min, f.top);
        onChange(box);
      });
      box.addEventListener("blur", function () { onChange(null); });
      range.addEventListener("input", function () {
        state()[f.key] = Number(range.value);
        onChange(null);
      });
    });
    return function sync(active) {
      fields.forEach(function (f) {
        var row = el.querySelector('[data-field="' + f.key + '"]');
        var box = row.querySelector('input[type="number"]');
        var range = row.querySelector('input[type="range"]');
        var value = state()[f.key];
        if (box !== active) box.value = value;
        range.value = value;
        range.style.setProperty(
          "--fill",
          clamp((100 * (value - f.min)) / (f.max - f.min), 0, 100) + "%"
        );
      });
    };
  }

  /* ---------- Links that carry the numbers ----------------------------- */

  // own: the typed-in comparison job, or nothing when a listed job is picked
  function encode(state, other, own) {
    var parts = ["mode=" + state.mode];
    FIELDS.forEach(function (f) {
      if (f.mode && f.mode !== state.mode) return;
      parts.push(f.key + "=" + state[f.key]);
    });
    if (other) parts.push("vs=" + other);
    if (own) VS_FIELDS.forEach(function (f) { parts.push("vs-" + f.key + "=" + own[f.key]); });
    return "#" + parts.join("&");
  }

  function decode(hash) {
    var params = new URLSearchParams(String(hash).replace(/^#/, ""));
    if (!params.has("mode")) return null;
    var state = {};
    Object.keys(DEFAULTS).forEach(function (k) { state[k] = DEFAULTS[k]; });
    state.mode = params.get("mode") === "hourly" ? "hourly" : "salary";
    FIELDS.forEach(function (f) {
      var raw = params.get(f.key);
      if (raw === null || raw === "" || !isFinite(Number(raw))) return;
      state[f.key] = clamp(Number(raw), f.min, f.top);
    });
    var own = {};
    VS_FIELDS.forEach(function (f) {
      var raw = params.get("vs-" + f.key);
      own[f.key] = raw === null || raw === "" || !isFinite(Number(raw)) ? VS_DEFAULTS[f.key] : clamp(Number(raw), f.min, f.top);
    });
    return { state: state, vs: params.get("vs"), own: own };
  }

  /* ---------- The full page -------------------------------------------- */

  function fullPage() {
    var shared = decode(location.hash);
    var state = shared ? shared.state : fromPreset(preset("banker"), DEFAULTS);
    var active = shared ? null : "banker";
    var showWeek = "normal";
    var vsId = shared && (preset(shared.vs) || shared.vs === "own") ? shared.vs : "engineer";
    var vs = shared ? shared.own : { pay: VS_DEFAULTS.pay, normal: VS_DEFAULTS.normal, weeks: VS_DEFAULTS.weeks };
    var liveTimer;

    var syncFields = wireFields($("calc-fields"), FIELDS, function () { return state; }, function (box) {
      active = null;
      render(box);
    });
    var syncVs = wireFields(
      $("vs-fields"),
      VS_FIELDS,
      function () { return vs; },
      function (box) { render(box); }
    );

    function chips(el, list, isOn, onPick) {
      el.innerHTML = list.map(function (p) {
        return '<button type="button" class="topic-filter" data-id="' + p.id + '">' + p.name + "</button>";
      }).join("");
      el.addEventListener("click", function (event) {
        var button = event.target.closest("button");
        if (button) onPick(button.getAttribute("data-id"));
      });
      return function () {
        el.querySelectorAll("button").forEach(function (b) {
          b.setAttribute("aria-pressed", String(isOn(b.getAttribute("data-id"))));
        });
      };
    }

    var syncPresets = chips($("calc-presets"), PRESETS, function (id) { return id === active; }, function (id) {
      state = fromPreset(preset(id), state);
      active = id;
      showWeek = "normal";
      render(null);
    });
    var syncVsChips = chips($("vs-presets"), PRESETS.concat([{ id: "own", name: "Your own" }]), function (id) { return id === vsId; }, function (id) {
      vsId = id;
      render(null);
    });

    document.querySelectorAll('input[name="mode"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        state.mode = radio.value;
        active = null;
        render(null);
      });
    });
    $("calc-form").addEventListener("submit", function (event) { event.preventDefault(); });
    $("week-toggle").addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button) return;
      showWeek = button.getAttribute("data-week");
      render(null);
    });

    $("calc-share").addEventListener("click", function () {
      var url = location.href.split("#")[0] + encode(state, vsId, vsId === "own" ? vs : null);
      history.replaceState(null, "", url);
      var done = function (text) { $("calc-share-status").textContent = text; };
      var fallback = function () { done("Copy the link from your address bar."); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { done("Link copied."); }, fallback);
      } else {
        fallback();
      }
    });

    function renderWeek() {
      var hasCrunch = state.crunchWeeks > 0;
      if (!hasCrunch) showWeek = "normal";
      $("week-toggle").hidden = !hasCrunch;
      $("week-toggle").querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-week") === showWeek));
      });
      var w = week(showWeek === "crunch" ? state.crunch : state.normal, state.commute, state.sleep);
      var kinds = [["work", "Work"], ["commute", "Commute"], ["sleep", "Sleep"], ["left", "Everything else"]];
      $("r-week").innerHTML = kinds.map(function (k) {
        return new Array(w[k[0]] + 1).join('<i class="is-' + k[0] + '"></i>');
      }).join("");
      $("r-week").setAttribute("aria-label", kinds.map(function (k) { return k[1] + ": " + w[k[0]] + " hours"; }).join(", "));
      $("r-key").innerHTML = kinds.filter(function (k) { return k[0] !== "commute" || w.commute; }).map(function (k) {
        return '<li><i class="is-' + k[0] + '"></i>' + k[1] + " <b>" + w[k[0]] + "</b></li>";
      }).join("");
      var busy = (showWeek === "crunch" ? state.crunch : state.normal) + state.commute;
      if (busy > 168) $("r-key").innerHTML += "<li>Work and the commute add up to " + num(busy) + " hours. A week only has 168.</li>";
    }

    function renderExtra(r) {
      var title, big, text;
      if (state.mode === "hourly") {
        title = "Your real pay next to your wage";
        big = rate(r.hourly) + " vs. " + rate(state.wage);
        text = state.commute
          ? "Getting there takes " + num(state.commute * state.weeks) + " unpaid hours over " + num(state.weeks) + (state.weeks === 1 ? " week." : " weeks.")
          : r.hasOvertime
            ? "Overtime at time and a half pushes your average above your wage."
            : "No commute and no overtime, so your wage is your real pay. Add a commute to see it move.";
      } else if (r.hasOvertime) {
        title = "The overtime test";
        big = rate(r.overtimeRate) + " an hour";
        text = "An hourly job with time and a half after 40 hours would need only this wage to pay you the same.";
      } else {
        title = "The overtime test";
        big = "Passed";
        text = "You stay at 40 hours or under, so no unpaid overtime is hiding in this salary.";
      }
      $("r-extra").innerHTML = "<h2>" + title + '</h2><p class="calc__mid">' + big + "</p><p>" + text + "</p>";
    }

    var glideRate = glide(function (v) {
      $("r-hourly").textContent = rate(v[0]);
      $("r-bar").textContent = rate(v[0]);
    });
    var glideBars = glide(function (v) {
      var top = Math.max(v[0], v[1]) || 1;
      $("vs-bars").querySelectorAll(".vbar__track").forEach(function (track, i) {
        track.firstChild.style.width = (100 * v[i]) / top + "%";
        track.lastChild.textContent = rate(v[i]);
      });
    });

    function renderVersus(mine) {
      var own = vsId === "own";
      $("vs-fields").hidden = !own;
      var other = own
        ? { mode: "salary", salary: vs.pay, bonus: 0, normal: vs.normal, crunch: vs.normal, crunchWeeks: 0, weeks: vs.weeks, commute: 0 }
        : fromPreset(preset(vsId), DEFAULTS);
      var theirs = compute(other);
      var myName = active ? preset(active).name : "Your job";
      var theirName = own ? "The other job" : preset(vsId).name;
      $("vs-bars").innerHTML = [[myName, mine, "is-mine"], [theirName, theirs, ""]].map(function (row) {
        return (
          '<div class="vbar ' + row[2] + '"><p class="vbar__name">' + row[0] +
          " <span>" + dollars(row[1].pay) + " a year, " + num(row[1].perWeek) + " hours a week</span></p>" +
          '<div class="vbar__track"><i></i><b></b></div></div>'
        );
      }).join("");
      glideBars([mine.hourly, theirs.hourly]);
      var need = theirs.hourly * mine.hours;
      var line;
      if (Math.abs(theirs.hourly - mine.hourly) < 0.5) {
        line = "Per hour, these two pay about the same.";
      } else if (theirs.hourly > mine.hourly) {
        line = "To match that per hour, " + (active ? "this job" : "your job") + " would have to pay <strong>" + dollars(Math.round(need / 1000) * 1000) + "</strong> for the same hours.";
        if (need < 10000) line = line.replace(/\$[\d,]+/, dollars(need));
      } else {
        line = (active ? "This job" : "Your job") + " pays <strong>" + rate(mine.hourly - theirs.hourly) + " more an hour</strong>, even counting every hour.";
      }
      $("vs-line").innerHTML = line;
    }

    function render(typing) {
      document.querySelectorAll('input[name="mode"]').forEach(function (r) { r.checked = r.value === state.mode; });
      FIELDS.forEach(function (f) {
        var row = document.querySelector('#calc-fields [data-field="' + f.key + '"]');
        row.hidden = Boolean(f.mode && f.mode !== state.mode) || (f.key === "crunch" && !state.crunchWeeks);
      });
      syncFields(typing);
      syncVs(typing);
      syncPresets();
      syncVsChips();

      var r = compute(state);
      $("r-label").textContent = active ? preset(active).name + ", per hour" : "Your real hourly pay";
      glideRate([r.hourly]);
      $("r-sub").textContent = dollars(r.pay) + " a year ÷ " + num(r.hours) + " hours" + (state.commute ? ", commute included" : "");
      renderExtra(r);
      renderWeek();
      renderVersus(r);

      // Announce once the numbers settle, not on every slider tick
      clearTimeout(liveTimer);
      liveTimer = setTimeout(function () {
        $("calc-live").textContent = "Real hourly pay: " + rate(r.hourly);
      }, 700);
    }

    window.addEventListener("hashchange", function () {
      var next = decode(location.hash);
      if (!next) return;
      state = next.state;
      active = null;
      if (preset(next.vs) || next.vs === "own") { vsId = next.vs; vs = next.own; }
      render(null);
    });

    $("calc-app").hidden = false;
    $("versus").hidden = false;
    render(null);
  }

  /* ---------- The small version inside a post -------------------------- */

  function mini(el, index) {
    var link = el.querySelector("a");
    var page = link ? link.getAttribute("href") : "../calculator.html";
    var state = { salary: 180000, normal: 80 };
    el.innerHTML =
      '<p class="mini-calc__title">Your turn to divide</p>' +
      '<p class="mini-calc__out"><b></b> an hour</p>' +
      '<div class="mini-calc__fields" id="mini-' + index + '"></div>' +
      '<a class="card__cta" href="' + page + '">Add crunch weeks, a commute, or another job <span class="card__arrow">&#8594;</span></a>';
    var out = el.querySelector(".mini-calc__out b");
    var more = el.querySelector("a");
    var sync = wireFields(
      el.querySelector(".mini-calc__fields"),
      [
        { key: "salary", label: "Pay for the year", min: 0, max: 400000, step: 1000, top: 5000000, unit: "$" },
        { key: "normal", label: "Hours a week, 50 weeks", min: 1, max: 100, step: 1, top: 120 }
      ],
      function () { return state; },
      update
    );
    var glideOut = glide(function (v) { out.textContent = rate(v[0]); });
    function update(typing) {
      sync(typing);
      glideOut([state.salary / (state.normal * 50)]);
      more.setAttribute("href", page + encode({
        mode: "salary", salary: state.salary, bonus: 0, normal: state.normal, crunch: state.normal,
        crunchWeeks: 0, weeks: 50, commute: 0, sleep: 7
      }, "engineer"));
    }
    update(null);
  }

  // Shared with compounding.js
  root.PayTools = { wireFields: wireFields, dollars: dollars, glide: glide };

  if (document.getElementById("calc-app")) fullPage();
  document.querySelectorAll("[data-mini-calc]").forEach(mini);
})(this);
