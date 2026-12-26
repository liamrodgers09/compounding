/* scoreboard.js: draws scoreboard.html from scoreboard-data.js. */
(function () {
  "use strict";
  var el = document.getElementById("scoreboard");
  if (!el || typeof SCOREBOARD === "undefined" || !SCOREBOARD.length) return;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var ROWS = [
    ["sp500", "The boring one", "Everything in an S&P 500 fund, then left alone.", "#331a4d"],
    ["core", "The core plan", "70% S&P 500, 20% Bitcoin, 10% cash.", "#9a7fb8"],
    ["mine", "My picks", "Memecoins I bought and sold by hand.", "#b3372f"],
    ["twin", "Random vs. my picks", "A random coin bought each time I pick one. What my picks have to beat.", "#2f7d7a"],
    ["bots", "My bots", "Five sets of memecoin rules, added together.", "#9a6412"],
    ["random", "Random vs. my bots", "One coin bought at random every 10 minutes. What my bots have to beat.", "#8a8491"]
  ];
  function day(iso) { var p = iso.split("-"); return MONTHS[p[1] - 1] + " " + Number(p[2]) + ", " + p[0]; }
  function change(r) { return (100 * (r.value - r.start)) / r.start; }
  function pct(n) { return (n > 0 ? "+" : n < 0 ? "\u2212" : "") + Math.abs(n).toFixed(1) + "%"; }
  var latest = SCOREBOARD[SCOREBOARD.length - 1];
  var html = '<p class="section__note">As of ' + day(latest.date) + ". Updated once a month.</p>" +
    '<table class="score"><thead><tr><th>Who</th><th>Started with</th><th>Now</th><th>Change</th></tr></thead><tbody>' +
    ROWS.map(function (row) {
      var r = latest[row[0]];
      var note = row[2];
      if (r) note += " Since " + day(r.since) + (r.trades !== undefined ? ", " + r.trades + " finished trade" + (r.trades === 1 ? "" : "s") : "") + "." + (r.asOf && r.asOf !== latest.date ? " Prices from " + day(r.asOf) + "." : "");
      return "<tr><td><b>" + row[1] + "</b><small>" + note.replace(/&/g, "&amp;") + "</small></td>" + (r
        ? '<td data-label="Started">$' + r.start.toLocaleString("en-US") + '</td><td data-label="Now">$' + r.value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
          '</td><td class="' + (change(r) < 0 ? "is-down" : "is-up") + '">' + pct(change(r)) + "</td>"
        : '<td data-label="Started">$1,000</td><td class="is-wait" colspan="2">Starts at the next market open</td>') + "</tr>";
    }).join("") + "</tbody></table>";

  if (SCOREBOARD.length > 1) {
    var W = 900, H = 320, L = 56, B = 30, T = 12, n = SCOREBOARD.length - 1;
    var all = [0];
    ROWS.forEach(function (row) { SCOREBOARD.forEach(function (s) { if (s[row[0]]) all.push(change(s[row[0]])); }); });
    var hi = Math.max.apply(null, all), lo = Math.min.apply(null, all), span = hi - lo || 1;
    var x = function (i) { return L + ((W - L - 10) * i) / n; }, y = function (v) { return T + ((H - T - B) * (hi - v)) / span; };
    html += '<div class="score-chart"><svg class="race" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Change since each one started, by month">' +
      [lo, 0, hi].filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (v) {
        return '<line x1="' + L + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + Math.round(v) + "%</text>";
      }).join("") +
      ROWS.map(function (row) {
        var d = "";
        SCOREBOARD.forEach(function (s, i) { if (s[row[0]]) d += (d ? "L" : "M") + x(i).toFixed(1) + " " + y(change(s[row[0]])).toFixed(1); });
        var dots = SCOREBOARD.map(function (s, i) {
          return s[row[0]] ? '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(change(s[row[0]])).toFixed(1) + '" r="4" fill="' + row[3] + '"/>' : "";
        }).join("");
        return '<path d="' + d + '" stroke="' + row[3] + '"/>' + dots;
      }).join("") +
      '<text x="' + L + '" y="' + (H - 6) + '">' + day(SCOREBOARD[0].date) + '</text><text x="' + (W - 10) + '" y="' + (H - 6) + '" text-anchor="end">' + day(latest.date) + "</text></svg>" +
      '<ul class="key">' + ROWS.map(function (row) { return '<li><i style="background:' + row[3] + '"></i>' + row[1] + "</li>"; }).join("") + "</ul></div>";
  }
  el.innerHTML = html;
})();
