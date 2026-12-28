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
    if (window.history && window.history.replaceState && window.URLSearchParams) {
      var params = new URLSearchParams();
      ["q", "window", "level", "field", "location"].forEach(function (name) {
        if (!form[name]) return;
        var val = (form[name].value || "").trim();
        if (val) params.set(name, val);
      });
      var qs = params.toString();
      var nextUrl = window.location.pathname + (qs ? "?" + qs : "") + window.location.hash;
      if (nextUrl !== window.location.pathname + window.location.search + window.location.hash) {
        window.history.replaceState(null, "", nextUrl);
      }
    }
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
    show("Sending your signup…");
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
          show("Thanks for signing up for Scholarship Luach deadline reminders. Check your email if you are asked to confirm. You can unsubscribe from any email.");
          form.reset();
          return;
        }
        if (payload.status === "quarantined") {
          var checkUrl = kitCheckUrl(payload.url);
          if (note) {
            note.textContent = "One more check is needed before this signup can finish. ";
            if (checkUrl) {
              var link = document.createElement("a");
              link.href = checkUrl;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              link.textContent = "Continue to confirm";
              note.appendChild(link);
            }
          }
          return;
        }
        show("That signup was not accepted. Check the email address and try again.");
      })
      .catch(function () {
        show("The signup could not be sent. Try again in a moment.");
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
    Array.prototype.forEach.call(document.querySelectorAll('nav a[href="/jewish-scholarships/shortlist/"]'), function (link) {
      link.textContent = saved.length > 0 ? "Shortlist (" + saved.length + ")" : "Shortlist";
    });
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
    var tools = document.getElementById("shortlist-tools");
    var toolFeedback = document.getElementById("shortlist-tool-feedback");
    if (toolFeedback) toolFeedback.textContent = "";
    if (!saved.length) {
      root.innerHTML = "<p>No scholarships are saved in this browser yet.</p>";
      if (status) status.textContent = "";
      if (tools) tools.hidden = true;
      return;
    }
    if (status) status.textContent = saved.length === 1 ? "1 saved scholarship." : saved.length + " saved scholarships.";
    if (tools) {
      tools.hidden = false;
      var calBtn = document.getElementById("shortlist-download-ics");
      var datedItems = saved.map(function (id) { return byId[id]; }).filter(function (item) { return Boolean(item.calendar); });
      if (calBtn) {
        calBtn.hidden = datedItems.length === 0;
        calBtn.textContent = datedItems.length === 1
          ? "Download 1 deadline (.ics)"
          : "Download all " + datedItems.length + " deadlines (.ics)";
      }
    }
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
  (function wireShortlistTools() {
    var copyBtn = document.getElementById("shortlist-copy");
    var icsBtn = document.getElementById("shortlist-download-ics");
    var catalogNode = document.getElementById("scholarship-catalog");
    var feedback = document.getElementById("shortlist-tool-feedback");
    if (!catalogNode || (!copyBtn && !icsBtn)) return;
    var catalog = JSON.parse(catalogNode.textContent);
    var byId = {};
    catalog.forEach(function (item) { byId[item.id] = item; });
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var saved = read().filter(function (id) { return byId[id]; });
        if (!saved.length) return;
        var origin = window.location.origin || "https://chumzygood.github.io";
        var lines = ["Scholarship Luach shortlist (" + saved.length + " saved):", ""];
        saved.forEach(function (id, idx) {
          var item = byId[id];
          lines.push((idx + 1) + ". " + item.name + " (" + item.provider + ")");
          lines.push("   Deadline: " + item.deadline);
          lines.push("   Amount: " + item.amount);
          lines.push("   Details: " + origin + item.href);
        });
        var text = lines.join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            if (feedback) feedback.textContent = "Copied " + saved.length + " saved scholarship" + (saved.length === 1 ? "" : "s") + " to your clipboard.";
          }).catch(function () {
            if (feedback) feedback.textContent = "Could not copy automatically. Select and copy from the list below.";
          });
        } else {
          if (feedback) feedback.textContent = "Clipboard copy is not available in this browser.";
        }
      });
    }
    if (icsBtn) {
      icsBtn.addEventListener("click", function () {
        var saved = read().filter(function (id) { return byId[id] && byId[id].calendar; });
        if (!saved.length) return;
        icsBtn.disabled = true;
        if (feedback) feedback.textContent = "Building combined calendar file…";
        Promise.all(saved.map(function (id) {
          return fetch(byId[id].calendar).then(function (r) { return r.ok ? r.text() : ""; }).catch(function () { return ""; });
        })).then(function (files) {
          var events = [];
          files.forEach(function (content) {
            var match = content.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g);
            if (match) events = events.concat(match);
          });
          if (!events.length) {
            if (feedback) feedback.textContent = "No dated calendar events were found for the saved scholarships.";
            return;
          }
          var ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Scholarship Luach//Shortlist//EN\r\n" + events.join("\r\n") + "\r\nEND:VCALENDAR\r\n";
          var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url;
          a.download = "scholarship-luach-shortlist.ics";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          if (feedback) feedback.textContent = "Downloaded " + events.length + " deadline" + (events.length === 1 ? "" : "s") + " in scholarship-luach-shortlist.ics.";
        }).catch(function () {
          if (feedback) feedback.textContent = "Could not build the combined calendar file.";
        }).then(function () {
          icsBtn.disabled = false;
        });
      });
    }
  })();
  syncButtons();
  renderShortlist();
})();

/* Days left: computed in the visitor's browser from the dated deadline, so it stays accurate after the last build. */
(function () {
  var nodes = document.querySelectorAll("[data-due]");
  if (!nodes.length) return;
  var now = new Date();
  var today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  Array.prototype.forEach.call(nodes, function (el) {
    if (el.querySelector(".days-left")) return;
    var p = (el.getAttribute("data-due") || "").split("-");
    if (p.length !== 3) return;
    var due = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    var days = Math.round((due - today) / 86400000);
    var label;
    if (days > 1) label = days + " days left";
    else if (days === 1) label = "1 day left";
    else if (days === 0) label = "Due today";
    else label = "Listed deadline has passed; check the official page";
    var span = document.createElement("span");
    span.className = "days-left" + (days <= 14 ? " soon" : "");
    span.textContent = label;
    el.appendChild(document.createTextNode(" "));
    el.appendChild(span);
  });
})();

/* Recently viewed scholarships, stored only in this browser. */
(function () {
  var KEY = "scholarshipLuachRecentlyViewed";
  var catalogEl = document.getElementById("recent-catalog");
  if (!catalogEl) return;
  var catalog;
  try { catalog = JSON.parse(catalogEl.textContent); } catch (e) { return; }
  var byId = {};
  catalog.forEach(function (item) { byId[item.id] = item; });
  function read() {
    try {
      var parsed = JSON.parse(window.localStorage.getItem(KEY) || "[]");
      return Array.isArray(parsed) ? parsed.filter(function (id) { return typeof id === "string" && byId[id]; }) : [];
    } catch (e) { return []; }
  }
  function write(ids) {
    try { window.localStorage.setItem(KEY, JSON.stringify(ids.slice(0, 8))); } catch (e) {}
  }
  var m = window.location.pathname.match(/\/jewish-scholarships\/scholarships\/([^\/]+)\/?$/);
  var current = m ? m[1] : null;
  var list = read();
  var section = document.getElementById("recently-viewed");
  if (section) {
    var show = list.filter(function (id) { return id !== current; }).slice(0, 5);
    if (show.length) {
      var ul = section.querySelector("ul");
      ul.innerHTML = "";
      show.forEach(function (id) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = byId[id].href;
        a.textContent = byId[id].name;
        li.appendChild(a);
        li.appendChild(document.createTextNode(" \u00b7 " + byId[id].status));
        ul.appendChild(li);
      });
      section.hidden = false;
    }
  }
  if (current && byId[current]) {
    write([current].concat(list.filter(function (id) { return id !== current; })));
  }
})();
