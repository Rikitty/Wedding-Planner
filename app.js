(function () {
  "use strict";

  var STORAGE_KEY = "civil-wedding-tracker-v1";
  var SEED = window.SEED_DATA;
  var DAY = 86400000;

  /* ---------- helpers ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") n.textContent = attrs[k];
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) {
      if (c == null) return;
      n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }
  var peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 2 });
  function money(v) { return v === "" || v == null ? "" : peso.format(v); }
  function num(v) { return v === "" || v == null || isNaN(v) ? 0 : Number(v); }
  function isBlank(v) { return v === "" || v == null; }
  function today() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function parseDate(s) {
    if (!s) return null;
    var p = String(s).split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function fmtDate(s) {
    var d = parseDate(s);
    return d ? d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "";
  }
  function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-"); }

  var toastTimer;
  function toast(msg) {
    var t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ---------- state ---------- */
  var state;
  function load() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
    if (!data || typeof data !== "object") data = clone(SEED);
    Object.keys(SEED).forEach(function (k) { if (data[k] === undefined) data[k] = clone(SEED[k]); });
    return data;
  }
  var saveWarned = false;
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) {
      if (!saveWarned) { toast("This browser is not saving changes. Export a backup to keep them."); saveWarned = true; }
    }
  }
  state = load();

  /* ---------- computed values (mirror the spreadsheet formulas) ---------- */
  function daysRemaining(row) {
    if (!row.end) return "";
    if (row.status === "Completed" || row.status === "Not Applicable") return 0;
    return Math.round((parseDate(row.end) - today()) / DAY);
  }
  function deadlineStatus(row) {
    if (row.status === "Not Applicable") return "N/A";
    if (row.status === "Completed") return "Completed";
    if (!row.end) return "Set dates";
    var t = today();
    if (t > parseDate(row.end)) return "Overdue";
    if (!row.start || t >= parseDate(row.start)) return "In progress / due soon";
    return "Upcoming";
  }
  var BADGE = { "Completed": "ok", "Paid": "ok", "Overdue": "bad", "Unpaid": "bad",
    "In progress / due soon": "warn", "Partial": "warn", "Upcoming": "info" };
  function badge(text) { return { text: text, badge: BADGE[text] || "" }; }

  function expenseBalance(r) { return isBlank(r.actual) ? "" : num(r.actual) - num(r.paid); }
  function expenseStatus(r) {
    if (isBlank(r.actual)) return "";
    if (isBlank(r.paid)) return "Not recorded";
    if (num(r.paid) >= num(r.actual)) return "Paid";
    if (num(r.paid) > 0) return "Partial";
    return "Unpaid";
  }
  function budgetBalance(r) { return isBlank(r.estimation) && isBlank(r.downpayment) ? "" : num(r.estimation) - num(r.downpayment); }
  function budgetVariance(r) { return isBlank(r.planned) && isBlank(r.actual) ? "" : num(r.planned) - num(r.actual); }
  function moneyCell(v) { return { text: money(v), cls: v !== "" && v < 0 ? "neg" : "" }; }

  /* ---------- table definitions ---------- */
  var TASK_STATUS = ["Not Started", "In Progress", "Completed", "Blocked"];
  var DOC_STATUS = TASK_STATUS.concat(["Not Applicable"]);
  var CATEGORIES = ["Prenup", "Wedding attire", "Ceremony", "Reception", "Photo & video", "Beauty", "Rings", "Styling", "Stationery", "Transport", "Gifts", "Other"];

  var TABLES = {
    timeline: {
      title: "Wedding Timeline", tab: "Timeline",
      desc: "Preparation tasks for the January–March 2027 window. Days remaining and deadline status update automatically.",
      cols: [
        { key: "period", label: "Target period", type: "text", width: 120 },
        { key: "task", label: "Task", type: "long", width: 260 },
        { key: "owner", label: "Owner", type: "select", options: ["Both", "Bride", "Groom"] },
        { key: "priority", label: "Priority", type: "select", options: ["High", "Medium", "Low"] },
        { key: "status", label: "Status", type: "select", options: TASK_STATUS },
        { key: "start", label: "Start (planned)", type: "date" },
        { key: "end", label: "End / target", type: "date" },
        { key: "_days", label: "Days left", type: "calc", num: true, calc: function (r) { return { text: String(daysRemaining(r)) }; } },
        { key: "_deadline", label: "Deadline status", type: "calc", calc: function (r) { return badge(deadlineStatus(r)); } },
        { key: "notes", label: "Notes", type: "long", width: 240 }
      ]
    },
    documents: {
      title: "Document Checklist", tab: "Documents",
      desc: "Bride 28 • Groom 32. Mark items Not Applicable to remove them from the remaining count.",
      cols: [
        { key: "category", label: "Category", type: "text", width: 130 },
        { key: "document", label: "Document / requirement", type: "long", width: 240 },
        { key: "person", label: "Person", type: "select", options: ["Bride", "Groom", "Both", "As applicable", "Neither"] },
        { key: "applicability", label: "Applicability", type: "text", width: 150 },
        { key: "status", label: "Status", type: "select", options: DOC_STATUS },
        { key: "start", label: "Start (planned)", type: "date" },
        { key: "end", label: "End (planned)", type: "date" },
        { key: "_days", label: "Days left", type: "calc", num: true, calc: function (r) { return { text: String(daysRemaining(r)) }; } },
        { key: "_deadline", label: "Deadline status", type: "calc", calc: function (r) { return badge(deadlineStatus(r)); } },
        { key: "notes", label: "Notes", type: "long", width: 240 }
      ]
    },
    budget: {
      title: "Budget & Actuals", tab: "Budget",
      desc: "Planned budget against actual spending. Estimates are planning allowances, not vendor quotes.",
      cols: [
        { key: "expense", label: "Expense", type: "long", width: 230 },
        { key: "status", label: "Status", type: "select", options: ["", "Not specified", "Paid", "Unpaid"] },
        { key: "downpayment", label: "Downpayment (₱)", type: "num", total: true },
        { key: "estimation", label: "Estimation (₱)", type: "num", total: true },
        { key: "_balance", label: "Balance (₱)", type: "calc", num: true, total: budgetBalance, calc: function (r) { return moneyCell(budgetBalance(r)); } },
        { key: "planned", label: "Planned (₱)", type: "num", total: true },
        { key: "actual", label: "Actual spent (₱)", type: "num", total: true },
        { key: "_variance", label: "Variance (₱)", type: "calc", num: true, total: budgetVariance, calc: function (r) { return moneyCell(budgetVariance(r)); } }
      ]
    },
    expenses: {
      title: "Master Expense Tracker", tab: "Expenses",
      desc: "One expense per row. Actual cost is the full agreed price; amount paid includes deposits.",
      cols: [
        { key: "category", label: "Category", type: "select", options: [""].concat(CATEGORIES) },
        { key: "item", label: "Expense / item", type: "long", width: 210 },
        { key: "supplier", label: "Supplier", type: "text", width: 170 },
        { key: "estimated", label: "Estimated (₱)", type: "num", total: true },
        { key: "actual", label: "Actual (₱)", type: "num", total: true },
        { key: "paid", label: "Paid (₱)", type: "num", total: true },
        { key: "_balance", label: "Balance (₱)", type: "calc", num: true, total: expenseBalance, calc: function (r) { return moneyCell(expenseBalance(r)); } },
        { key: "_status", label: "Payment", type: "calc", calc: function (r) { return badge(expenseStatus(r)); } },
        { key: "notes", label: "Notes", type: "long", width: 200 }
      ]
    },
    guests: {
      title: "List of Guests", tab: "Guests",
      desc: "Bride's guests, groom's guests and hired personnel.",
      cols: [
        { key: "name", label: "Name", type: "text", width: 220 },
        { key: "side", label: "Side", type: "select", options: ["Bride", "Groom", "Personnel"] },
        { key: "confirmed", label: "Confirmed", type: "select", options: ["", "Yes", "No", "Maybe"] }
      ]
    },
    venues: {
      title: "Venue Options", tab: "Venues",
      desc: "Target venues for the reception.",
      cols: [
        { key: "name", label: "Venue", type: "text", width: 260 },
        { key: "url", label: "Link", type: "url", width: 320 },
        { key: "notes", label: "Notes", type: "long", width: 260 }
      ]
    },
    info: {
      title: "Important Info", tab: "Info",
      desc: "Supreme Court wedding details. Verify everything with the official offices.",
      cols: [
        { key: "label", label: "Topic", type: "text", width: 200 },
        { key: "value", label: "Details", type: "long", width: 520 }
      ]
    }
  };

  var VIEWS = [{ id: "dashboard", tab: "Dashboard" }].concat(
    Object.keys(TABLES).map(function (k) { return { id: k, tab: TABLES[k].tab }; })
  );
  var current = "dashboard";
  var searches = {};

  /* ---------- tabs & routing ---------- */
  function renderTabs() {
    var nav = document.getElementById("tabs");
    nav.textContent = "";
    VIEWS.forEach(function (v) {
      nav.appendChild(el("button", {
        type: "button", class: "tab", role: "tab", "aria-selected": String(v.id === current),
        text: v.tab, onclick: function () { location.hash = v.id; }
      }));
    });
  }
  function route() {
    var id = (location.hash || "").slice(1);
    current = VIEWS.some(function (v) { return v.id === id; }) ? id : "dashboard";
    renderTabs();
    render();
  }
  function render() {
    var view = document.getElementById("view");
    view.textContent = "";
    view.appendChild(current === "dashboard" ? renderDashboard() : renderTable(current));
  }

  /* ---------- generic editable table ---------- */
  function renderTable(key) {
    var def = TABLES[key];
    var rows = state[key];
    var frag = document.createDocumentFragment();

    var search = el("input", { type: "search", class: "search", placeholder: "Search…", "aria-label": "Search " + def.title });
    search.value = searches[key] || "";
    var addBtn = el("button", { type: "button", class: "btn", text: "+ Add row", onclick: function () {
      var blank = {};
      def.cols.forEach(function (c) { if (c.type !== "calc") blank[c.key] = ""; });
      rows.push(blank);
      save();
      searches[key] = "";
      render();
      var trs = document.querySelectorAll("#view tbody tr");
      var first = trs[trs.length - 1] && trs[trs.length - 1].querySelector("input,select,textarea");
      if (first) first.focus();
    } });

    frag.appendChild(el("div", { class: "section-head" }, [
      el("div", null, [el("h2", { text: def.title }), el("p", { text: def.desc })]),
      el("div", { class: "controls" }, [search, addBtn])
    ]));

    var thead = el("thead", null, [el("tr", null, def.cols.map(function (c) {
      return el("th", { class: c.type === "num" || c.num ? "num" : "", text: c.label });
    }).concat([el("th", { "aria-label": "Actions" })]))]);

    var tbody = el("tbody");
    var totalCells = {};
    var tfoot = null;
    if (def.cols.some(function (c) { return c.total; })) {
      var cells = def.cols.map(function (c, i) {
        var td = el("td", { class: c.total ? "num" : "", text: i === 0 ? "Total" : "" });
        if (c.total) totalCells[c.key] = td;
        return td;
      });
      tfoot = el("tfoot", null, [el("tr", null, cells.concat([el("td")]))]);
    }
    function updateTotals() {
      Object.keys(totalCells).forEach(function (k) {
        var col = def.cols.filter(function (c) { return c.key === k; })[0];
        var sum = rows.reduce(function (s, r) {
          var v = typeof col.total === "function" ? col.total(r) : r[k];
          return s + num(v);
        }, 0);
        totalCells[k].textContent = money(sum);
        totalCells[k].classList.toggle("neg", sum < 0);
      });
    }

    rows.forEach(function (row, idx) {
      var tr = el("tr");
      var calcCells = [];
      function refresh() {
        calcCells.forEach(function (pair) {
          var out = pair.col.calc(row);
          var td = pair.td;
          td.textContent = "";
          td.className = "computed" + (pair.col.num ? " num" : "") + (out.cls ? " " + out.cls : "");
          if (out.badge !== undefined && out.text) td.appendChild(el("span", { class: "badge " + out.badge, text: out.text }));
          else td.textContent = out.text;
        });
      }
      def.cols.forEach(function (col) {
        var td = el("td");
        if (col.type === "calc") {
          calcCells.push({ col: col, td: td });
        } else {
          td.appendChild(makeInput(col, row, function () { save(); refresh(); updateTotals(); }));
          if (col.width) td.style.minWidth = col.width + "px";
        }
        tr.appendChild(td);
      });
      tr.appendChild(el("td", { class: "actions" }, [el("button", {
        type: "button", class: "icon-btn", title: "Delete row", "aria-label": "Delete row", text: "×",
        onclick: function () {
          var name = row.task || row.document || row.item || row.expense || row.name || row.label || "this row";
          if (!confirm("Delete “" + name + "”?")) return;
          rows.splice(idx, 1);
          save();
          render();
          toast("Row deleted");
        }
      })]));
      tr._text = function () { return Object.keys(row).map(function (k) { return row[k]; }).join(" ").toLowerCase(); };
      refresh();
      tbody.appendChild(tr);
    });
    updateTotals();

    function applyFilter() {
      var q = search.value.trim().toLowerCase();
      searches[key] = search.value;
      Array.prototype.forEach.call(tbody.children, function (tr) {
        tr.hidden = q && tr._text().indexOf(q) === -1;
      });
    }
    search.addEventListener("input", applyFilter);
    applyFilter();

    var table = el("table", null, [thead, tbody, tfoot]);
    frag.appendChild(el("div", { class: "table-wrap" }, [table]));
    if (!rows.length) frag.appendChild(el("p", { class: "empty", text: "No rows yet. Use “Add row” to start." }));
    if (key === "guests") frag.insertBefore(guestSummary(), frag.childNodes[1]);
    return frag;
  }

  function makeInput(col, row, onChange) {
    var input;
    var value = row[col.key] == null ? "" : row[col.key];
    if (col.type === "select") {
      input = el("select", { "aria-label": col.label });
      var opts = col.options.slice();
      if (value !== "" && opts.indexOf(value) === -1) opts.push(value);
      opts.forEach(function (o) { input.appendChild(el("option", { value: o, text: o || "—" })); });
      input.value = value;
      var setCls = function () { input.className = input.value ? "st-" + slug(input.value) : ""; };
      setCls();
      input.addEventListener("change", function () { row[col.key] = input.value; setCls(); onChange(); });
      return input;
    }
    if (col.type === "long") {
      input = el("textarea", { rows: "1", "aria-label": col.label });
      input.value = value;
      var grow = function () { input.style.height = "auto"; input.style.height = input.scrollHeight + 2 + "px"; };
      input.addEventListener("input", function () { row[col.key] = input.value; grow(); onChange(); });
      requestAnimationFrame(grow);
      return input;
    }
    if (col.type === "url") {
      input = el("input", { type: "url", placeholder: "https://", "aria-label": col.label });
      input.value = value;
      var link = el("a", { class: "link-out", target: "_blank", rel: "noopener noreferrer", title: "Open link", text: "↗" });
      var setLink = function () {
        var ok = /^https?:\/\//i.test(input.value);
        link.style.visibility = ok ? "visible" : "hidden";
        if (ok) link.href = input.value; else link.removeAttribute("href");
      };
      setLink();
      input.addEventListener("input", function () { row[col.key] = input.value.trim(); setLink(); onChange(); });
      return el("div", { style: "display:flex;align-items:center;gap:4px" }, [input, link]);
    }
    input = el("input", { type: col.type === "num" ? "number" : col.type === "date" ? "date" : "text", "aria-label": col.label });
    if (col.type === "num") { input.step = "any"; input.min = "0"; input.style.minWidth = "110px"; }
    input.value = value;
    input.addEventListener("input", function () {
      if (col.type === "num") row[col.key] = input.value === "" ? "" : Number(input.value);
      else row[col.key] = input.value;
      onChange();
    });
    return input;
  }

  function guestSummary() {
    var counts = { Bride: 0, Groom: 0, Personnel: 0 };
    state.guests.forEach(function (g) { if (counts[g.side] !== undefined) counts[g.side]++; });
    var yes = state.guests.filter(function (g) { return g.confirmed === "Yes"; }).length;
    return el("div", { class: "grid stats" }, [
      statCard("Bride's guests", counts.Bride),
      statCard("Groom's guests", counts.Groom),
      statCard("Personnel", counts.Personnel),
      statCard("Confirmed", yes + " of " + state.guests.length)
    ]);
  }

  /* ---------- dashboard ---------- */
  function statCard(label, value, sub, opts) {
    opts = opts || {};
    var card = el("div", { class: "card stat" + (opts.alert ? " alert" : "") }, [
      el("div", { class: "label", text: label }),
      el("div", { class: "value" + (opts.small ? " small" : ""), text: String(value) }),
      sub ? el("div", { class: "sub", text: sub }) : null
    ]);
    if (opts.meter != null) {
      var bar = el("span");
      bar.style.width = Math.max(0, Math.min(100, opts.meter)) + "%";
      card.appendChild(el("div", { class: "meter", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(opts.meter)) }, [bar]));
    }
    return card;
  }

  function renderDashboard() {
    var frag = document.createDocumentFragment();
    var tasks = state.timeline.filter(function (r) { return r.task; });
    var done = tasks.filter(function (r) { return r.status === "Completed"; }).length;
    var pct = tasks.length ? done / tasks.length * 100 : 0;
    var docsLeft = state.documents.filter(function (r) { return r.status && r.status !== "Completed" && r.status !== "Not Applicable"; }).length;
    var docsDone = state.documents.filter(function (r) { return r.status === "Completed"; }).length;
    var docsApplicable = state.documents.filter(function (r) { return r.status !== "Not Applicable"; }).length;
    var overdueTasks = state.timeline.filter(function (r) { return deadlineStatus(r) === "Overdue"; }).length;
    var overdueDocs = state.documents.filter(function (r) { return deadlineStatus(r) === "Overdue"; }).length;

    var planned = state.budget.reduce(function (s, r) { return s + num(r.planned); }, 0);
    var spent = state.budget.reduce(function (s, r) { return s + num(r.actual); }, 0);

    var est = 0, act = 0, paid = 0, bal = 0;
    state.expenses.forEach(function (r) { est += num(r.estimated); act += num(r.actual); paid += num(r.paid); bal += num(expenseBalance(r)); });

    var t = today();
    var upcoming = state.timeline.concat(state.documents.map(function (d) { return { task: d.document + (d.person && d.person !== "Both" ? " (" + d.person + ")" : ""), status: d.status, end: d.end, start: d.start, _doc: true }; }))
      .filter(function (r) { return r.end && r.status !== "Completed" && r.status !== "Not Applicable"; })
      .sort(function (a, b) { return parseDate(a.end) - parseDate(b.end); });
    var next = upcoming.filter(function (r) { return parseDate(r.end) >= t; });
    var nextTask = state.timeline.filter(function (r) { return r.end && r.status !== "Completed" && parseDate(r.end) >= t; })
      .sort(function (a, b) { return parseDate(a.end) - parseDate(b.end); })[0];

    frag.appendChild(el("div", { class: "section-head" }, [
      el("div", null, [el("h2", { text: "Dashboard" }), el("p", { text: "Counters and totals recalculate as you edit the other tabs." })])
    ]));

    frag.appendChild(el("div", { class: "grid stats" }, [
      statCard("Preparation progress", Math.round(pct) + "%", done + " of " + tasks.length + " tasks completed", { meter: pct }),
      statCard("Documents remaining", docsLeft, docsDone + " of " + docsApplicable + " applicable done", { meter: docsApplicable ? docsDone / docsApplicable * 100 : 0 }),
      statCard("Overdue tasks", overdueTasks, "Wedding timeline", { alert: overdueTasks > 0 }),
      statCard("Overdue documents", overdueDocs, "Document checklist", { alert: overdueDocs > 0 }),
      statCard("Next task deadline", nextTask ? fmtDate(nextTask.end) : "—", nextTask ? nextTask.task : "No upcoming dated tasks", { small: true })
    ]));

    frag.appendChild(el("div", { class: "grid stats" }, [
      statCard("Total estimated", money(est), "Master expense tracker", { small: true }),
      statCard("Total actual", money(act), "Agreed prices so far", { small: true }),
      statCard("Total paid", money(paid), act ? Math.round(paid / act * 100) + "% of actual" : "", { small: true, meter: act ? paid / act * 100 : 0 }),
      statCard("Remaining balance", money(bal), "Still to pay suppliers", { small: true, alert: bal > 0 }),
      statCard("Budget remaining", money(planned - spent), money(spent) + " spent of " + money(planned) + " planned", { small: true, alert: planned - spent < 0 })
    ]));

    // Details + upcoming
    var settings = state.settings || (state.settings = {});
    function settingInput(key, label) {
      var input = el("input", { type: "text", id: "set-" + key });
      input.value = settings[key] || "";
      input.addEventListener("input", function () { settings[key] = input.value; save(); });
      return el("div", { class: "editable-line" }, [el("label", { for: "set-" + key, text: label }), input]);
    }
    var guestCounts = { Bride: 0, Groom: 0, Personnel: 0 };
    state.guests.forEach(function (g) { if (guestCounts[g.side] !== undefined) guestCounts[g.side]++; });

    var upList = el("ul", { class: "list" });
    var overdueList = upcoming.filter(function (r) { return parseDate(r.end) < t; });
    overdueList.slice(0, 5).forEach(function (r) {
      upList.appendChild(el("li", null, [el("span", null, [el("span", { class: "badge bad", text: "Overdue" }), " " + r.task]), el("span", { class: "when", text: fmtDate(r.end) })]));
    });
    next.slice(0, 6).forEach(function (r) {
      upList.appendChild(el("li", null, [el("span", { text: r.task }), el("span", { class: "when", text: fmtDate(r.end) })]));
    });
    if (!upList.children.length) upList.appendChild(el("li", null, [el("span", { text: "Nothing due — all caught up." })]));

    frag.appendChild(el("div", { class: "grid two-col" }, [
      el("div", { class: "card" }, [
        el("h3", { text: "Wedding details" }),
        settingInput("window", "Wedding window"),
        settingInput("venue", "Wedding venue"),
        el("div", { class: "editable-line" }, [el("label", { text: "Guests" }),
          el("span", { text: guestCounts.Bride + " bride · " + guestCounts.Groom + " groom · " + guestCounts.Personnel + " personnel" })]),
        el("h3", { text: "How to use", style: "margin-top:18px" }),
        el("ol", { class: "howto" }, [
          el("li", { text: "Update statuses in Timeline and Documents." }),
          el("li", { text: "Enter planned budgets and actual expenses in Budget and Expenses." }),
          el("li", { text: "Dashboard counters and spending variance recalculate automatically." }),
          el("li", { text: "Confirm all official requirements with the local civil registrar and the Justice's office." })
        ])
      ]),
      el("div", { class: "card" }, [el("h3", { text: "Overdue & coming up" }), upList])
    ]));
    return frag;
  }

  /* ---------- toolbar actions ---------- */
  function download(name, content, type) {
    var blob = new Blob([content], { type: type });
    var a = el("a", { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }
  function stamp() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function csvCell(v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  document.getElementById("btn-csv").addEventListener("click", function () {
    if (current === "dashboard") { toast("Open a table tab (e.g. Expenses) to download it as CSV"); return; }
    var def = TABLES[current];
    var lines = [def.cols.map(function (c) { return csvCell(c.label); }).join(",")];
    state[current].forEach(function (r) {
      lines.push(def.cols.map(function (c) {
        if (c.type === "calc") return csvCell(c.calc(r).text);
        return csvCell(r[c.key]);
      }).join(","));
    });
    download(slug(def.title) + "-" + stamp() + ".csv", "﻿" + lines.join("\r\n"), "text/csv;charset=utf-8");
  });

  document.getElementById("btn-export").addEventListener("click", function () {
    download("wedding-tracker-backup-" + stamp() + ".json", JSON.stringify(state, null, 2), "application/json");
    toast("Backup downloaded");
  });

  document.getElementById("file-import").addEventListener("change", function (e) {
    var file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(reader.result); } catch (err) { toast("That file is not a valid backup"); return; }
      var ok = data && Object.keys(TABLES).every(function (k) { return Array.isArray(data[k]); });
      if (!ok) { toast("That file is not a tracker backup"); return; }
      if (!confirm("Replace all current data with this backup?")) return;
      state = data;
      Object.keys(SEED).forEach(function (k) { if (state[k] === undefined) state[k] = clone(SEED[k]); });
      save();
      render();
      toast("Backup imported");
    };
    reader.readAsText(file);
  });

  document.getElementById("btn-reset").addEventListener("click", function () {
    if (!confirm("Discard all edits in this browser and reload the original spreadsheet data? Export a backup first if you want to keep them.")) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    state = clone(SEED);
    render();
    toast("Reset to the original spreadsheet data");
  });

  function growAll() {
    Array.prototype.forEach.call(document.querySelectorAll("td textarea"), function (t) {
      t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px";
    });
  }
  var growTimer;
  window.addEventListener("resize", function () { clearTimeout(growTimer); growTimer = setTimeout(growAll, 100); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(growAll);
  window.addEventListener("load", growAll);

  window.addEventListener("hashchange", route);
  route();
})();
