(function () {
  var form = document.getElementById("filters");
  if (!form) return;
  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-scholarship]"));
  var status = document.getElementById("filter-status");
  function apply() {
    var q = (form.q.value || "").toLowerCase();
    var windowValue = form.window.value;
    var level = form.level.value;
    var field = form.field.value;
    var location = form.location.value;
    var filtering = Boolean(q || windowValue || level || field || location);
    var shown = 0;
    cards.forEach(function (card, index) {
      var text = card.getAttribute("data-text");
      var ok = (!q || text.indexOf(q) !== -1)
        && (!windowValue || card.getAttribute("data-window") === windowValue)
        && (!level || card.getAttribute("data-levels").split("|").indexOf(level) !== -1)
        && (!field || card.getAttribute("data-fields").split("|").indexOf(field) !== -1)
        && (!location || card.getAttribute("data-locations").indexOf(location) !== -1);
      if (!filtering) ok = index < 25;
      card.hidden = !ok;
      if (ok) shown += 1;
    });
    if (status) status.textContent = filtering ? shown + " scholarships match these filters." : "";
  }
  var pager = document.getElementById("pager");
  var originalApply = apply;
  apply = function () {
    originalApply();
    var filtering = Boolean(form.q.value || form.window.value || form.level.value || form.field.value || form.location.value);
    if (pager) pager.hidden = filtering;
    if (status && filtering) {
      var shown = cards.filter(function (card) { return !card.hidden; }).length;
      status.textContent = shown === 1 ? "1 scholarship matches these filters." : shown + " scholarships match these filters.";
    }
  };
  form.addEventListener("input", apply);
  form.addEventListener("change", apply);
  form.addEventListener("reset", function () { setTimeout(apply, 0); });
})();

(function () {
  var form = document.getElementById("deadline-reminders");
  if (!form) return;
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var note = document.getElementById("signup-status");
    if (note) note.textContent = "Signups are not open yet. This form does not store or send email.";
  });
})();
