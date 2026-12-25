(function () {
  var form = document.getElementById("filters");
  if (!form) return;
  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-scholarship]"));
  var status = document.getElementById("filter-status");
  /* Location filter: merge duplicate spellings of the same area into one option. */
  var LOCATION_GROUPS = {
    "baltimore area": ["baltimore", "baltimore, maryland"],
    "chicago area": ["chicago", "chicago metropolitan area"],
    "houston area": ["houston, texas", "greater houston, texas"],
    "washington area": ["washington", "washington, dc", "greater washington"],
    "atlanta area": ["atlanta, georgia", "greater atlanta, georgia"]
  };
  function canonicalLocation(value) {
    value = (value || "").trim().toLowerCase();
    if (!value || LOCATION_GROUPS[value]) return value;
    for (var key in LOCATION_GROUPS) {
      if (LOCATION_GROUPS[key].indexOf(value) !== -1) return key;
    }
    return value;
  }
  function locationMatches(attr, selected) {
    var tokens = (attr || "").toLowerCase().split("|").map(function (t) { return t.trim(); });
    var group = LOCATION_GROUPS[selected];
    if (group) return tokens.some(function (t) { return group.indexOf(t) !== -1; });
    return tokens.indexOf(selected) !== -1;
  }
  function apply() {
    var q = (form.q.value || "").toLowerCase();
    var windowValue = form.window.value;
    var level = form.level.value;
    var field = form.field.value;
    var location = canonicalLocation(form.location.value);
    var filtering = Boolean(q || windowValue || level || field || location);
    var shown = 0;
    cards.forEach(function (card, index) {
      var text = card.getAttribute("data-text");
      var ok = (!q || text.indexOf(q) !== -1)
        && (!windowValue || card.getAttribute("data-window") === windowValue)
        && (!level || card.getAttribute("data-levels").split("|").indexOf(level) !== -1)
        && (!field || card.getAttribute("data-fields").split("|").indexOf(field) !== -1)
        && (!location || locationMatches(card.getAttribute("data-locations"), location));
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
      if (shown === 0) status.textContent = "No scholarships match these filters. Clear a filter or try a shorter search.";
      else status.textContent = shown === 1 ? "1 scholarship matches these filters." : shown + " scholarships match these filters.";
    }
  };
  form.addEventListener("input", apply);
  form.addEventListener("change", apply);
  form.addEventListener("reset", function () { setTimeout(apply, 0); });
  /* Pressing Enter must filter, not reload the page and lose the search. */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    apply();
  });
  /* Fill the filters from the URL (?q=..., &level=..., etc.) so shared or reloaded URLs keep their filters. */
  (function hydrateFromUrl() {
    if (!window.URLSearchParams) return;
    var params = new URLSearchParams(window.location.search);
    var any = false;
    ["q", "window", "level", "field", "location"].forEach(function (name) {
      if (!params.has(name) || !form[name]) return;
      var v = params.get(name) || "";
      var field = form[name];
      if (field.tagName === "SELECT") {
        var want = name === "location" ? canonicalLocation(v) : v;
        var found = false;
        for (var i = 0; i < field.options.length; i++) {
          if (field.options[i].value === want) { found = true; break; }
        }
        if (!found) return;
        field.value = want;
      } else {
        field.value = v;
      }
      if (v) any = true;
    });
    if (any) apply();
  })();
})();

(function () {
  var form = document.getElementById("deadline-reminders");
  if (!form) return;
  var note = document.getElementById("signup-status");
  var button = form.querySelector("button[type='submit']");

  function show(message) {
    if (note) note.textContent = message;
  }

  function kitCheckUrl(value) {
    try {
      var url = new URL(value);
      if (url.protocol === "https:" && (url.hostname === "app.kit.com" || url.hostname === "app.convertkit.com")) {
        return url.href;
      }
    } catch (err) {
      return "";
    }
    return "";
  }

  form.addEventListener("submit", function (event) {
    if (!form.action || form.action.indexOf("https://app.kit.com/forms/") !== 0 || !window.fetch || !window.URLSearchParams) return;
    event.preventDefault();
    var emailInput = form.querySelector("[name='email_address']");
    var optIn = form.querySelector("[name='optin']");
    var email = emailInput ? emailInput.value.trim() : "";
    if (!email || (optIn && !optIn.checked)) {
      show("Enter an email address and confirm that you want Scholarship Luach deadline reminders.");
      return;
    }
    if (button) button.disabled = true;
    show("Sending your signup to Kit…");
    var body = new URLSearchParams();
    body.set("email_address", email);
    fetch(form.action, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: body,
    })
      .then(function (response) {
        return response.json().then(function (payload) {
          return { ok: response.ok, payload: payload || {} };
        });
      })
      .then(function (result) {
        var payload = result.payload;
        if (payload.status === "success") {
          show("Signup sent to Kit for Scholarship Luach deadline reminders. Check your email if Kit asks you to confirm. You can unsubscribe from any update email.");
          form.reset();
          return;
        }
        if (payload.status === "quarantined") {
          var checkUrl = kitCheckUrl(payload.url);
          if (note) {
            note.textContent = "Kit needs one more check before this signup can finish. ";
            if (checkUrl) {
              var link = document.createElement("a");
              link.href = checkUrl;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              link.textContent = "Continue on Kit";
              note.appendChild(link);
            }
          }
          return;
        }
        show("Kit did not accept that signup. Check the email address and try again.");
      })
      .catch(function () {
        show("The signup could not reach Kit. Try again in a moment.");
      })
      .then(function () {
        if (button) button.disabled = false;
      });
  });
})();

(function () {
  var key = "scholarship-luach-shortlist";
  function read() {
    try {
      var raw = window.localStorage.getItem(key);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(function (id) { return typeof id === "string"; }) : [];
    } catch (error) {
      return [];
    }
  }
  function write(ids) {
    window.localStorage.setItem(key, JSON.stringify(ids));
  }
  function syncButtons() {
    var saved = read();
    Array.prototype.forEach.call(document.querySelectorAll("[data-save]"), function (button) {
      var id = button.getAttribute("data-save");
      var on = saved.indexOf(id) !== -1;
      button.setAttribute("aria-pressed", on ? "true" : "false");
      button.textContent = on ? "Remove from shortlist" : "Save";
    });
  }
  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-save]");
    if (!button) return;
    var id = button.getAttribute("data-save");
    var saved = read();
    var index = saved.indexOf(id);
    if (index === -1) saved.push(id);
    else saved.splice(index, 1);
    write(saved);
    syncButtons();
    renderShortlist();
  });
  function renderShortlist() {
    var root = document.getElementById("shortlist");
    var catalogNode = document.getElementById("scholarship-catalog");
    if (!root || !catalogNode) return;
    var catalog = JSON.parse(catalogNode.textContent);
    var byId = {};
    catalog.forEach(function (item) { byId[item.id] = item; });
    var saved = read().filter(function (id) { return byId[id]; });
    var status = document.getElementById("shortlist-status");
    if (!saved.length) {
      root.innerHTML = "<p>No scholarships are saved in this browser yet.</p>";
      if (status) status.textContent = "";
      return;
    }
    if (status) status.textContent = saved.length === 1 ? "1 saved scholarship." : saved.length + " saved scholarships.";
    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, function (ch) {
        return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
      });
    }
    root.innerHTML = saved.map(function (id) {
      var item = byId[id];
      var calendar = item.calendar
        ? '<a class="calendar" download="' + escapeHtml(item.id) + '.ics" href="' + escapeHtml(item.calendar) + '">Add deadline to calendar</a>'
        : "";
      return '<article class="card"><p class="status">' + escapeHtml(item.status) + "</p><h2><a href=\"" + escapeHtml(item.href) + "\">" + escapeHtml(item.name) + "</a></h2><p class=\"deadline\">" + escapeHtml(item.deadline) + "</p><p class=\"meta\">" + escapeHtml(item.provider) + " · " + escapeHtml(item.amount) + '</p><p class="actions"><button type="button" class="save" data-save="' + escapeHtml(item.id) + '" aria-pressed="true">Remove from shortlist</button>' + calendar + "</p></article>";
    }).join("");
  }
  syncButtons();
  renderShortlist();
})();
