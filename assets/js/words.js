/* words.js: filters the list on words.html as you type. */
(function () {
  var box = document.getElementById("word-find");
  var rows = Array.prototype.slice.call(document.querySelectorAll(".word"));
  box.addEventListener("input", function () {
    var q = box.value.trim().toLowerCase(), shown = 0;
    rows.forEach(function (row) {
      row.hidden = q !== "" && row.textContent.toLowerCase().indexOf(q) < 0;
      if (!row.hidden) shown++;
    });
    document.getElementById("word-none").textContent = shown ? "" : "Nothing matches that yet.";
  });
})();
