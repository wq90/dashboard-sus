// The SUS survey page: builds the ten items, checks that all are answered, and sends the answers to the
// Google Apps Script web app named in config.js. Each browser gets a random respondent id, kept in localStorage,
// so a respondent who comes back and changes their answers updates their own row instead of adding one.
(function () {
  "use strict";
  var C = window.SURVEY_CONFIG || {};
  var params = new URLSearchParams(location.search);
  var TEST = params.has("test") || !C.scriptUrl;
  var KEY = "dashboard-sus:" + (C.version || "v1") + (TEST ? ":test" : "");

  var ITEMS = [
    "I think that I would like to use this dashboard frequently.",
    "I found the dashboard unnecessarily complex.",
    "I thought the dashboard was easy to use.",
    "I think that I would need the support of a technical person to be able to use this dashboard.",
    "I found the various functions in this dashboard were well integrated.",
    "I thought there was too much inconsistency in this dashboard.",
    "I would imagine that most people would learn to use this dashboard very quickly.",
    "I found the dashboard very cumbersome to use.",
    "I felt very confident using the dashboard.",
    "I needed to learn a lot of things before I could get going with this dashboard."
  ];
  var $ = function (id) { return document.getElementById(id); };

  // ---------- saved state (this browser only) ----------
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* kept in memory only */ } }
  function newId() {
    var a = new Uint8Array(8);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return "r" + Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  var state = load() || {};
  if (!state.rid) { state.rid = newId(); store(state); }

  // ---------- build items ----------
  var itemsEl = $("items");
  ITEMS.forEach(function (text, i) {
    var n = i + 1;
    var row = document.createElement("div");
    row.className = "item"; row.id = "item-" + n;
    row.setAttribute("role", "radiogroup"); row.setAttribute("aria-labelledby", "qt-" + n);
    var num = document.createElement("span"); num.className = "num"; num.textContent = String(n).padStart(2, "0");
    var q = document.createElement("span"); q.className = "q"; q.id = "qt-" + n; q.textContent = text;
    row.appendChild(num); row.appendChild(q);
    var scale = document.createElement("div"); scale.className = "scale";
    var boxes = document.createElement("div"); boxes.className = "boxes";
    for (var v = 1; v <= 5; v++) {
      var id = "q" + n + "-" + v;
      var inp = document.createElement("input");
      inp.type = "radio"; inp.name = "q" + n; inp.value = String(v); inp.id = id;
      var lab = document.createElement("label"); lab.htmlFor = id; lab.textContent = v;
      if (v === 1) lab.title = "Strongly disagree";
      if (v === 5) lab.title = "Strongly agree";
      boxes.appendChild(inp); boxes.appendChild(lab);
    }
    var ends = document.createElement("div"); ends.className = "ends";
    ends.innerHTML = "<span>Strongly disagree</span><span>Strongly agree</span>";
    scale.appendChild(boxes); scale.appendChild(ends); row.appendChild(scale);
    itemsEl.appendChild(row);
  });

  var form = $("sus");
  function readAnswers() {
    return ITEMS.map(function (_, i) {
      var c = form.querySelector('input[name="q' + (i + 1) + '"]:checked');
      return c ? Number(c.value) : null;
    });
  }
  function setAnswers(a, comment) {
    (a || []).forEach(function (v, i) {
      var el = $("q" + (i + 1) + "-" + v); if (el) el.checked = true;
    });
    $("comment").value = typeof comment === "string" ? comment : "";
    updateProgress();
  }
  function updateProgress() {
    var a = readAnswers();
    $("progress").textContent = a.filter(function (v) { return v !== null; }).length + " of 10 answered";
    a.forEach(function (v, i) { if (v !== null) $("item-" + (i + 1)).classList.remove("missing"); });
  }
  form.addEventListener("change", updateProgress);

  function susScore(a) {
    var s = 0;
    for (var i = 0; i < 10; i++) s += (i % 2 === 0) ? (a[i] - 1) : (5 - a[i]);
    return s * 2.5;
  }
  function plainText(a, comment) {
    return "Dashboard SUS answers (1-5): " + a.join(", ") + "\nComment: " + (comment || "(none)");
  }

  function showExisting(when) {
    var d = when ? new Date(when) : null;
    $("existing").textContent = "You already answered" +
      (d && !isNaN(d) ? " on " + d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "") +
      ". Your answers are filled in below. Change any of them and submit again to update.";
    $("existing").hidden = false;
    $("submit").textContent = "Update answers";
  }

  function copyText(text, pre, btn) {
    var orig = btn.textContent;
    function selectIt() {
      var r = document.createRange(); r.selectNodeContents(pre);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      btn.textContent = "Selected, press Ctrl/⌘+C";
    }
    try {
      navigator.clipboard.writeText(text).then(function () {
        btn.textContent = "Copied"; setTimeout(function () { btn.textContent = orig; }, 1800);
      }, selectIt);
    } catch (e) { selectIt(); }
  }
  function showFallback(reason) {
    var box = $("formmsg");
    box.replaceChildren();
    var p = document.createElement("p"); p.textContent = reason; box.appendChild(p);
    var pre = document.createElement("pre"); pre.textContent = plainText(readAnswers(), $("comment").value.trim()); box.appendChild(pre);
    var b = document.createElement("button"); b.type = "button"; b.className = "btn ghost"; b.textContent = "Copy my answers";
    b.addEventListener("click", function () { copyText(pre.textContent, pre, b); });
    var wrap = document.createElement("div"); wrap.appendChild(b); box.appendChild(wrap);
    box.hidden = false;
  }

  function post(payload) {
    var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 20000);
    // a plain-text body keeps this a "simple" request, which an Apps Script web app accepts from any site
    return fetch(C.scriptUrl, { method: "POST", body: JSON.stringify(payload), signal: ctrl.signal })
      .then(function (r) { return r.json(); })
      .then(function (d) { clearTimeout(timer); if (!d || !d.ok) throw new Error((d && d.error) || "not stored"); return true; },
            function (e) { clearTimeout(timer); throw e; });
  }
  function postWithRetry(payload, attempt) {
    attempt = attempt || 1;
    return post(payload).catch(function (e) {
      if (attempt >= 3) throw e;
      return new Promise(function (res) { setTimeout(res, attempt * 1500); }).then(function () { return postWithRetry(payload, attempt + 1); });
    });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var a = readAnswers(), missing = [];
    a.forEach(function (v, i) {
      var el = $("item-" + (i + 1));
      if (v === null) { missing.push(i + 1); el.classList.add("missing"); } else el.classList.remove("missing");
    });
    $("formmsg").hidden = true;
    if (missing.length) {
      var first = $("item-" + missing[0]);
      first.scrollIntoView({ behavior: "smooth", block: "center" });
      var r = first.querySelector("input"); if (r) r.focus({ preventScroll: true });
      return;
    }
    var comment = $("comment").value.trim();
    var now = new Date().toISOString();
    var payload = {
      rid: state.rid, answers: a, sus: susScore(a), comment: comment,
      submitted_at: state.submittedAt || now, sent_at: now, test: TEST, version: C.version || "",
      lang: navigator.language || "", screen: window.innerWidth + "x" + window.innerHeight
    };
    var btn = $("submit"), label = btn.textContent;
    btn.disabled = true; btn.textContent = "Saving…";

    var sending = TEST ? Promise.resolve(true) : postWithRetry(payload);
    sending.then(function () {
      state.submittedAt = payload.submitted_at; state.updatedAt = now; state.answers = a; state.comment = comment;
      store(state);
      btn.disabled = false; btn.textContent = "Update answers";
      $("testout").hidden = !TEST;
      if (TEST) $("testout").textContent = "Test mode, not sent:\n" + JSON.stringify(payload, null, 2);
      form.hidden = true; $("existing").hidden = true; $("thanks").hidden = false;
      $("thanks").scrollIntoView({ behavior: "smooth", block: "start" });
    }, function () {
      btn.disabled = false; btn.textContent = label;
      showFallback("Your answers could not be sent. Check your connection and press Submit again. If it keeps failing, copy your answers below and send them to the study team.");
    });
  });

  $("edit-again").addEventListener("click", function () {
    $("thanks").hidden = true; form.hidden = false; showExisting(state.updatedAt);
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ---------- start ----------
  $("testnote").hidden = !TEST;
  if (state.answers && state.answers.length === 10) {
    setAnswers(state.answers, state.comment);
    showExisting(state.updatedAt);
  }
})();
