/* =========================================================================
   main.js: the only script that runs the site.
   Jobs: the mobile menu toggle, the "Current"
   menu and status block, and rendering the post lists. Plain vanilla JS.
   ========================================================================= */

(function () {
  "use strict";

  /* =====================================================================
     EDIT YOUR "CURRENT" STATUS HERE
     Put a short line next to any of these. Leave a value as "" to hide it
     from both the Current menu and the Reading List page. Fill one in later
     and it appears in both places automatically, nothing else to change.
     ===================================================================== */
  var CURRENT = {
    researching:
      "Acquirer returns around M&A announcements. The published studies are linked below.",
    reading: "When Genius Failed, by Roger Lowenstein",
    question:
      "Is the private equity seat at the end of the banking track actually the job I think it is?"
  };

  /* ---------- Mobile navigation toggle -------------------------------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    // Close the menu after tapping a link
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  if (toggle && nav) {
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) { nav.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); toggle.focus(); }
    });
  }

  /* ---------- "Current" page: nav link + the list of what I'm doing ---- */
  // Built from the CURRENT object at the top. The nav link goes to its own
  // page (current.html), which lists every facet that has text.
  var CURRENT_FACETS = [
    { key: "researching", line: "Currently researching" },
    { key: "reading", line: "Last recorded reading" },
    { key: "question", line: "A question from my journal" }
  ];

  var currentFilled = CURRENT_FACETS.filter(function (facet) {
    return CURRENT[facet.key] && String(CURRENT[facet.key]).trim() !== "";
  });

  if (currentFilled.length) {
    // 1) add a "Current" link to the nav on every page, after Reading List
    var rlLink = document.querySelector(
      '.site-nav__list a[href$="reading-list.html"]'
    );
    if (rlLink) {
      var prefix = rlLink.getAttribute("href").replace("reading-list.html", "");
      var onCurrentPage = /current\.html$/.test(location.pathname);
      var li = document.createElement("li");
      li.innerHTML =
        '<a href="' + prefix + 'current.html"' +
        (onCurrentPage ? ' class="is-active" aria-current="page"' : "") +
        ">Current</a>";
      rlLink.closest("li").insertAdjacentElement("afterend", li);
    }

    // 2) on the Current page, list everything I am currently doing
    var currentList = document.getElementById("current-list");
    if (currentList) {
      currentList.innerHTML = currentFilled
        .map(function (facet) {
          return (
            '<div class="current-item">' +
            '<p class="current-item__label">' + facet.line + "</p>" +
            '<p class="current-item__text">' + escapeHtml(CURRENT[facet.key]) + "</p>" +
            "</div>"
          );
        })
        .join("");
    }
  }

  /* ---------- Post list rendering ------------------------------------- */
  var MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[c];
    });
  }

  // Turn "2026-06-14" into "June 14, 2026" without timezone surprises
  function formatDate(iso) {
    var parts = String(iso).split("-");
    var month = MONTHS[Number(parts[1]) - 1] || "";
    return month + " " + Number(parts[2]) + ", " + parts[0];
  }

  function sortedPosts() {
    return POSTS.filter(function (post) { return !post.draft; }).sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
  }

  // Entry number: the oldest post is No. 1. refresh.py writes the same number into each post
  function entryNumber(post) { return POSTS.filter(function (p) { return !p.draft; }).length - sortedPosts().indexOf(post); }

  /* Small bar chart for the journal list. Every value is printed in the post
     it belongs to; set "spark" on an entry in posts.js to add one. */
  function sparkHtml(spark) {
    if (!spark) return "";
    var v = spark.values;
    var hi = Math.max(0, Math.max.apply(null, v));
    var lo = Math.min(0, Math.min.apply(null, v));
    var span = hi - lo || 1;
    var slot = 96 / v.length;
    var zero = 2 + (36 * hi) / span;
    var bars = v.map(function (n, i) {
      var height = Math.max(1, (36 * Math.abs(n)) / span);
      var tone = spark.tone || (n < 0 ? "loss" : "gain");
      return (
        '<rect class="spark--' + tone + '" x="' + (i * slot + slot * 0.14).toFixed(1) +
        '" y="' + (n < 0 ? zero : zero - height).toFixed(1) +
        '" width="' + (slot * 0.72).toFixed(1) + '" height="' + height.toFixed(1) + '"/>'
      );
    }).join("");
    return (
      '<svg viewBox="0 0 96 40" preserveAspectRatio="xMinYMid meet" aria-hidden="true" focusable="false">' + bars +
      '<line x1="0" x2="96" y1="' + zero.toFixed(1) + '" y2="' + zero.toFixed(1) + '"/></svg>' +
      "<span>" + escapeHtml(spark.label) + "</span>"
    );
  }

  function rowHtml(post) {
    return (
      '<article class="post-row"><a href="' + escapeHtml(post.url) + '">' +
      '<p class="post-row__date"><b>No. ' + entryNumber(post) + '</b><time datetime="' + escapeHtml(post.date) + '">' +
      escapeHtml(formatDate(post.date)) + "</time><span>" + escapeHtml(post.topic || "") +
      (post.readingMinutes ? ", " + post.readingMinutes + " min" : "") + "</span></p>" +
      '<div class="post-row__main"><h3>' + escapeHtml(post.title) + "</h3><p>" +
      escapeHtml(post.excerpt) + "</p></div>" +
      '<div class="post-row__spark">' + sparkHtml(post.spark) + "</div>" +
      "</a></article>"
    );
  }

  // Home page: three most recent, minus the story already in the spotlight
  var recent = document.getElementById("recent-posts");
  if (recent && typeof POSTS !== "undefined") {
    var spotlight = document.querySelector(".spotlight__title a");
    var shown = spotlight ? spotlight.getAttribute("href") : "";
    recent.innerHTML = sortedPosts()
      .filter(function (post) { return post.url !== shown; })
      .slice(0, 3).map(rowHtml).join("");
  }

  /* ---------- Home hero: one dot per post along a growth curve --------- */
  var growth = document.getElementById("growth-curve");
  if (growth && typeof POSTS !== "undefined") {
    var ordered = sortedPosts().reverse();
    var total = ordered.length;
    // The posts fill the first 80% of the curve; the dashed part is what is next
    var point = function (t) {
      return [14 + 392 * t, 286 - 262 * (Math.exp(2.6 * t) - 1) / (Math.exp(2.6) - 1)];
    };
    var trace = function (from, to) {
      var d = "";
      for (var i = 0; i <= 60; i++) {
        var q = point(from + ((to - from) * i) / 60);
        d += (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1);
      }
      return d;
    };
    growth.innerHTML =
      '<svg viewBox="0 0 420 300" role="group" aria-label="Every post so far, oldest to newest">' +
      '<path class="growth__base" d="M14 286H406"/>' +
      '<path class="growth__area" d="' + trace(0, 0.8) + "L" + point(0.8)[0] + ' 286L14 286Z"/>' +
      '<path class="growth__line" d="' + trace(0, 0.8) + '"/>' +
      '<path class="growth__next" d="' + trace(0.8, 1) + '"/>' +
      ordered.map(function (post, i) {
        var q = point(total > 1 ? 0.03 + (0.77 * i) / (total - 1) : 0.8);
        var last = i === total - 1;
        return (
          '<a href="' + escapeHtml(post.url) + '" data-title="' + escapeHtml(post.title) + '" aria-label="' + escapeHtml(post.title) + '">' +
          '<circle class="growth__hit" cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="11"/>' +
          '<circle class="growth__dot' + (last ? " is-last" : "") + '" cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + (last ? 7 : 4.5) + '"/></a>'
        );
      }).join("") +
      "</svg><figcaption></figcaption>";
    var caption = growth.querySelector("figcaption");
    var idle = total + " posts so far. Each dot is one of them.";
    caption.textContent = idle;
    growth.querySelectorAll("a").forEach(function (dot) {
      var name = function () { caption.textContent = dot.getAttribute("data-title"); };
      var reset = function () { caption.textContent = idle; };
      dot.addEventListener("mouseenter", name);
      dot.addEventListener("focus", name);
      dot.addEventListener("mouseleave", reset);
      dot.addEventListener("blur", reset);
    });
  }

  var filters = document.getElementById("topic-filters");
  if (filters && typeof POSTS !== "undefined") {
    var topics = ["All", "Research", "Trading Journal", "Field Notes"];
    var initialTopic = new URLSearchParams(location.search).get("topic");
    function filterPosts(topic, updateUrl) {
      var list = sortedPosts().filter(function (post) { return topic === "All" || post.topic === topic; });
      document.getElementById("all-posts").innerHTML = list.map(rowHtml).join("");
      document.getElementById("post-count").textContent = list.length + (list.length === 1 ? " post" : " posts");
      filters.querySelectorAll("button").forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.textContent === topic));
      });
      if (updateUrl) {
        var url = new URL(location.href);
        if (topic === "All") url.searchParams.delete("topic");
        else url.searchParams.set("topic", topic);
        history.replaceState(null, "", url);
      }
    }
    topics.forEach(function (topic) {
      var button = document.createElement("button");
      button.type = "button"; button.className = "topic-filter"; button.textContent = topic;
      button.addEventListener("click", function () { filterPosts(topic, true); });
      filters.appendChild(button);
    });
    var readingLink = document.createElement("a");
    readingLink.href = "reading-list.html"; readingLink.className = "topic-filter"; readingLink.textContent = "Reading notes ↗";
    filters.appendChild(readingLink);
    filterPosts(topics.indexOf(initialTopic) >= 0 ? initialTopic : "All", false);
  }

})();
