/* ============================================================
   tasks-page.js — Full-screen "Tasks" (المهام) Manager Page.

   Opened from the "Tasks" tile on the Home Screen, from
   Settings › Tasks, or from Control Center:
     - Shows the Next Task & live remaining countdown;
     - Adds new tasks or edits existing tasks inside the launcher
       with full TV Remote D-pad support (stepper rows, quick
       presets, TV keyboard input, AND built-in on-screen Arabic /
       English remote keyboard);
     - Toggles the Home Screen Next-Task Countdown & Vetro
       Background Task Alerts;
     - Marks tasks complete, snoozes (+15m / +1h), or deletes them.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var root, titleEl, subEl, bodyEl, hintEl, nav, tiles = [], barTiles = [], barEl = null;
    var mode = "main";          // "main" | "edit" | "kbd"
    var openFlag = false, clearArmedAt = 0;
    var tickTimer = null;
    var focusIndex = 0;
    var emptyList = false;      /* set by buildMain: the list has no tasks, so the ring starts on «إضافة مهمة» */
    var addBtn = null;          /* «إضافة مهمة», so the ring can start there */
    var kbdLang = "ar";

    var PRESETS = [
        "Prayer / Quran Reading",
        "Medicine Time",
        "Work / Meeting",
        "Study Session",
        "Phone Call",
        "Errand / Appointment",
        "Workout",
        "General Reminder"
    ];

    var KBD_AR = [
        ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج", "د"],
        ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ط", "ذ"],
        ["ئ", "ء", "ؤ", "ر", "لا", "ى", "ة", "و", "ز", "ظ", "أ", "إ"],
        ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", ":"]
    ];
    var KBD_EN = [
        ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
        ["A", "S", "D", "F", "G", "H", "J", "K", "L", "-"],
        ["Z", "X", "C", "V", "B", "N", "M", ".", ":", "/"],
        ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]
    ];

    var draft = {
        editId: null,
        title: "",
        presetIdx: -1,
        dayMode: 0,      // -1 = "daily", -2..-8 = every Sunday..Saturday (v1.2.117), 0 = Today, 1 = Tomorrow, 2..30 = +N days
        hour: 18,
        minute: 0,
        baseIso: "",     // v8.9.100: the day the form was opened; relative day modes resolve from it, not from save time
        keepIso: ""      // v8.9.100: an edited task's own date while the user has not picked a day
    };

    function tApi() { return APL.tasks; }
    function pad(n) { return (n < 10 ? "0" : "") + n; }

    function esc(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
        });
    }

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }

    function initDraft(existing) {
        if (existing) {
            var m = /^(\d{1,2}):(\d{2})/.exec(existing.time || "18:00");
            var dm = 0, dayFound = false;
            if (existing.repeat === "daily") {
                dm = -1;
            } else if (existing.repeat === "weekly") {
                dm = -2 - (existing.wd >= 0 && existing.wd <= 6 ? existing.wd : 0);
            } else if (existing.date && tApi()) {
                var tk = tApi().todayKey();
                for (var d = 0; d <= 30; d++) {
                    if (tApi().dayPlus(d, tk) === existing.date) { dm = d; dayFound = true; break; }
                }
            }
            draft = {
                editId: existing.id,
                rel: existing.rel || "",
                /* 18 Dec 2026 (report item 65): a stored time like 99:99 was parsed as it was, and the screen then showed
                   and saved 99:99 (the Date built from it rolls over to another day). The draft keeps a real clock time. */
                hour0: m ? Math.min(23, Math.max(0, parseInt(m[1], 10) || 0)) : 18,
                minute0: m ? Math.min(59, Math.max(0, parseInt(m[2], 10) || 0)) : 0,
                title: existing.title || "",
                presetIdx: -1,
                dayMode: dm,
                hour: m ? parseInt(m[1], 10) : 18,
                minute: m ? parseInt(m[2], 10) : 0,
                baseIso: tApi() ? tApi().todayKey() : "",
                /* v8.9.100: an edited task whose date is outside Today..+30 keeps its own date until the
                   user actually picks a day, instead of being silently re-dated to Today on save */
                keepIso: (existing.repeat !== "daily" && existing.repeat !== "weekly" && existing.date && !dayFound) ? existing.date : ""
            };
            return;
        }
        var soon = new Date(Date.now() + 30 * 60000);
        var roundedMin = Math.round(soon.getMinutes() / 5) * 5;
        if (roundedMin >= 60) {
            soon = new Date(soon.getTime() + (60 - soon.getMinutes()) * 60000);
            roundedMin = 0;
        }
        var nowDay = new Date();
        var crossedDay = (soon.getDate() !== nowDay.getDate() || soon.getMonth() !== nowDay.getMonth()) ? 1 : 0;
        draft = {
            editId: null,
            title: "",
            presetIdx: -1,
            dayMode: crossedDay,
            hour: soon.getHours(),
            minute: roundedMin,
            baseIso: tApi() ? tApi().todayKey() : "",
            keepIso: ""
        };
    }

    /* a date that falls on the weekday wd (0 = Sunday), only to name the weekday */
    function weeklyIso(wd) {
        var tk = tApi().todayKey(), i;
        for (i = 0; i < 7; i++) { var di = tApi().dayPlus(i, tk); if (tApi().weekdayOf(di) === wd) return di; }
        return tk;
    }

    function draftDayLabel() {
        if (draft.dayMode === -1) return APL.t("Every day");
        if (draft.dayMode <= -2 && tApi()) return tApi().dayLabel(weeklyIso(-2 - draft.dayMode), "weekly");
        var iso = tApi() ? tApi().dayPlus(draft.dayMode, tApi().todayKey()) : "";
        return tApi() ? tApi().dayLabel(iso, "once") : iso;
    }

    function draftTimeString() {
        return pad(draft.hour) + ":" + pad(draft.minute);
    }

    function draftHourLabel() {
        /* the minutes are part of the time: "9:30 م", never "9 م" */
        if (sys.pref("clockFormat") === "24") return pad(draft.hour) + ":" + pad(draft.minute);
        var ampm = draft.hour < 12 ? (APL.lang === "ar" ? "ص" : "AM") : (APL.lang === "ar" ? "م" : "PM");
        return ((draft.hour % 12) || 12) + ":" + pad(draft.minute) + " " + ampm;
    }

    function card(label, value, note, onClick, badge) {
        var c = el("div", "aplx-card",
            '<div class="aplx-card__label">' + esc(label) + "</div>" +
            '<div class="aplx-card__value">' + esc(value) +
            (badge ? ' <span class="aplx-badge ' + badge.cls + '">' + esc(badge.text) + "</span>" : "") +
            "</div>" +
            (note ? '<div class="aplx-card__note">' + esc(note) + "</div>" : ""));
        tiles.push({ el: c, run: onClick || function () {} });
        return c;
    }

    function nextHeroCard() {
        var nx = tApi() ? tApi().next() : null;
        if (!nx) {
            return el("div", "praynext tasknext",
                '<div>' +
                '<div class="praynext__label">' + esc(APL.t("Next Task")) + "</div>" +
                '<div class="praynext__name tasknext__empty">' + esc(APL.t("No upcoming tasks")) + "</div>" +
                '<div class="praynext__date">' + esc(APL.t("Select Add Task below to schedule your tasks inside the launcher.")) + "</div>" +
                "</div>");
        }
        var dayTxt = tApi().dayLabel(nx.targetDay, nx.repeat);
        return el("div", "praynext tasknext",
            '<div>' +
            '<div class="praynext__label">' + esc(APL.t("Next Task")) + "</div>" +
            '<div class="praynext__name">' + esc(nx.title) + "</div>" +
            '<div class="praynext__date">' + esc(dayTxt) + (nx.repeat === "daily" || nx.repeat === "weekly" ? " · ↻" : "") + "</div>" +
            "</div>" +
            '<div class="praynext__time num">' + esc(tApi().hhmm(nx.time)) + "</div>" +
            '<div class="praynext__left">' + esc(tApi().left(nx.ms)) + "</div>");
    }

    function openTaskActions(item, rowEl) {
        var opts = [
            {
                label: APL.t("Edit Task"),
                icon: "sliders",
                run: function () {
                    initDraft(item.raw);
                    mode = "edit";
                    focusIndex = 0;
                    render();
                }
            },
            {
                label: item.done ? APL.t("Mark as Active") : APL.t("Mark as Done"),
                icon: item.done ? "reset" : "check",
                run: function () {
                    tApi().toggleDone(item.id);
                    render();
                }
            },
            {
                label: APL.t("Snooze 15 min"),
                icon: "timer",
                run: function () {
                    tApi().snooze(item.id, 15);
                    if (APL.toast) APL.toast(APL.t("Snoozed 15 minutes"), true);
                    render();
                }
            },
            {
                label: APL.t("Snooze 1 hour"),
                icon: "timer",
                run: function () {
                    tApi().snooze(item.id, 60);
                    if (APL.toast) APL.toast(APL.t("Snoozed 1 hour"), true);
                    render();
                }
            },
            {
                label: APL.t("Delete Task"),
                icon: "trash",
                destructive: true,
                danger: true,
                run: function () {
                    tApi().remove(item.id);
                    if (APL.toast) APL.toast(APL.t("Task deleted"), true);
                    render();
                }
            }
        ];
        if (APL.contextMenu && typeof APL.contextMenu.open === "function" && rowEl) {
            APL.contextMenu.open(rowEl, opts);
        } else if (typeof APL.alert === "function") {
            APL.alert({
                title: item.title,
                message: tApi().dayLabel(item.targetDay, item.repeat) + " · " + tApi().hhmm(item.time),
                buttons: opts.concat([{ label: APL.t("Cancel") }])
            });
        } else {
            tApi().toggleDone(item.id);
            render();
        }
    }

    /* ---------- the Tasks screen (design v1.13) ----------
       Every number here is read from the record: APL.tasks.stats() counts today's done
       tasks, the completion log of the last seven days, the streak of days with at
       least one completion, and the time of the last schedule sync that really
       succeeded. Nothing on this screen is a constant. */
    function arNum(x) { return String(x); }   /* interface digits are Latin (owner) */
    function syncLine(ts) {
        if (!ts) return APL.t("Not synced yet");
        var d = new Date(ts), now = new Date();
        var tk = tApi().todayKey(), dk = tApi().dayPlus(0, tk);
        var day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        var diff = Math.round((today - day) / 86400000);
        var clock = tApi().clockParts(d.getHours(), d.getMinutes());
        var when = diff === 0 ? APL.t("Today") : diff === 1 ? APL.t("Yesterday") : arNum(d.getDate() + "/" + (d.getMonth() + 1));
        return APL.t("Last sync") + ": " + when + " " + arNum(clock.t) + (clock.s ? " " + clock.s : "");
    }
    function buildMain() {
        bodyEl.innerHTML = "";
        tiles = [];
        titleEl.textContent = APL.t("Tasks");
        subEl.textContent = "";                        /* review: the title alone is enough, no instructional line */
        hintEl.textContent = "";

        var st = tApi() && tApi().stats ? tApi().stats()
            : { doneToday: 0, totalToday: 0, week: 0, streak: 0, lastSync: 0 };
        var items = tApi() ? tApi().list() : [];
        emptyList = !items.length;
        var nextId = "";
        for (var i = 0; i < items.length; i++) { if (items[i].status === "upcoming") { nextId = items[i].id; break; } }

        var grid = el("div", "tsk");

        /* right: the tasks, one row each */
        var listCard = el("div", "ab-card tsk-list");
        items.forEach(function (it) {
            var isNext = it.id === nextId;
            var chip = it.done ? '<span class="tsk-chip tsk-chip--done">' + esc(APL.t("Done")) + "</span>"
                : isNext ? '<span class="tsk-chip tsk-chip--now">' + esc(APL.t("In progress")) + "</span>"
                : '<span class="tsk-chip tsk-chip--idle">' + esc(APL.t("Not started")) + "</span>";
            var meta = tApi().dayLabel(it.targetDay, it.repeat) + " \u00b7 " + tApi().hhmm(it.time) +
                (it.repeat === "daily" ? " \u00b7 " + APL.t("Repeats daily") : it.repeat === "weekly" ? " \u00b7 " + APL.t("Repeats weekly") : "");
            var row = el("div", "tsk-row" + (it.done ? " is-done" : ""),
                '<span class="tsk-row__circle' + (it.done ? " is-done" : "") + '">' + (it.done ? "\u2713" : "") + "</span>" +
                '<div class="tsk-row__main">' +
                '<span class="tsk-row__title">' + esc(it.title) + "</span>" +
                '<span class="tsk-row__meta">' + esc(meta) + "</span>" +
                "</div>" + chip);
            tiles.push({ el: row, run: function () { openTaskActions(it, row); } });
            listCard.appendChild(row);
        });
        if (!items.length) {
            /* 13 Dec 2026 (owner): the empty row said «your task list is empty» and nothing else - it read as
               the end of the screen, not as something to press. It says what to write, like a field does. */
            var empty = el("div", "tsk-row tsk-row--empty",
                '<span class="tsk-row__circle"></span>' +
                '<div class="tsk-row__main"><span class="tsk-row__title">' + esc(APL.t("Write a task…")) + "</span>" +
                '<span class="tsk-row__meta">' + esc(APL.t("Press OK to add your first task")) + "</span></div>");
            tiles.push({ el: empty, run: function () { initDraft(null); mode = "edit"; focusIndex = 0; render(); } });
            listCard.appendChild(empty);
        }
        grid.appendChild(listCard);

        /* left: «اليوم» — the real count, one bar filled from the right, real week and streak */
        var day = el("div", "ab-card tsk-day");
        day.appendChild(el("div", "tsk-day__title", APL.t("Today")));
        var total = st.totalToday, doneN = st.doneToday;
        var pct = total ? Math.round(doneN * 100 / total) : 0;
        day.appendChild(el("div", "tsk-day__count",
            "<b>" + arNum(doneN) + "</b> " + esc(APL.t("of")) + " " + arNum(total) + " " + esc(APL.t("tasks"))));
        var bar = el("div", "tsk-bar");
        var fill = el("i", "");
        fill.style.width = pct + "%";
        bar.appendChild(fill);
        day.appendChild(bar);
        day.appendChild(el("div", "tsk-day__pct", arNum(pct) + "% " + esc(APL.t("of today's tasks"))));
        var stats = el("div", "tsk-stats");
        /* 13 Dec 2026 (owner): three zeros shown as if they were data («٠٪», an empty bar, «٠ يوم»). The
           calculator's own rule: a line that says there is nothing is not information. They come back the
           moment there is one task. */
        if (!st.totalToday && !st.week && !st.streak) {
            try { day.querySelector(".tsk-bar").style.display = "none"; } catch (eB) {}
            try { day.querySelector(".tsk-day__pct").style.display = "none"; } catch (eP) {}
            try { day.querySelector(".tsk-day__count").textContent = APL.t("No tasks yet"); } catch (eC) {}

        }
        stats.appendChild(el("div", "tsk-stat",
            "<span>" + esc(APL.t("This week")) + "</span><b>" + arNum(st.week) + " " + esc(APL.t("tasks")) + "</b>"));
        stats.appendChild(el("div", "tsk-stat",
            "<span>" + esc(APL.t("Best streak")) + "</span><b>" + arNum(st.streak) + " " + esc(APL.t("days")) + "</b>"));
        day.appendChild(stats);
        if (!st.totalToday && !st.week && !st.streak) stats.style.display = "none";   /* three zeros are not data */

        addBtn = el("div", "tsk-add", APL.t("Add Task"));
        var addRun = function () { initDraft(null); mode = "edit"; focusIndex = 0; render(); };
        addBtn.addEventListener("click", addRun);
        tiles.push({ el: addBtn, run: addRun });
        day.appendChild(addBtn);

        /* the launcher's own switches stay reachable, as three quiet buttons */
        var acts = el("div", "tsk-acts");
        function quiet(label, on, run) {
            var b = el("div", "tsk-act", esc(label) + (on === null ? "" : ' <i class="tsk-act__dot' + (on ? " is-on" : "") + '"></i>'));
            b.addEventListener("click", run);
            tiles.push({ el: b, run: run });
            acts.appendChild(b);
            return b;
        }
        quiet(APL.t("Show Next Task Countdown"), sys.pref("showNextTask") !== false, function () {
            sys.setPref("showNextTask", sys.pref("showNextTask") === false);
            render();
        });
        quiet(APL.t("Task Alerts"), sys.pref("taskAlerts") !== false, function () {
            sys.setPref("taskAlerts", sys.pref("taskAlerts") === false);
            render();
        });
        quiet(APL.t("Clear Finished"), null, function () {
            /* v8.9.108 (audit): a bulk delete asks first: the first OK shows how many, a second OK within 6 s clears */
            var cnt = tApi().finishedCount ? tApi().finishedCount() : 0, nowT = Date.now();
            if (!cnt) { if (APL.toast) APL.toast(APL.t("Nothing to clear"), true); return; }
            if (!clearArmedAt || nowT - clearArmedAt > 6000) {
                clearArmedAt = nowT;
                if (APL.toast) APL.toast(APL.t("Press OK again to clear {n} finished tasks", { n: cnt }), true);
                return;
            }
            clearArmedAt = 0;
            var n = tApi().clearFinished();
            if (APL.toast) APL.toast(n ? APL.t("Cleared {n} finished tasks", { n: n }) : APL.t("Nothing to clear"), true);
            render();
        });
        day.appendChild(acts);
        grid.appendChild(day);
        bodyEl.appendChild(grid);

        var foot = el("div", "tsk-foot");
        foot.appendChild(el("div", "tsk-foot__right", APL.t("Tasks reset automatically after midnight")));
        foot.appendChild(el("div", "tsk-foot__left", esc(syncLine(st.lastSync))));
        /* 13 Dec 2026 (measured at 1280x768): the foot sat inside the scrolling body, so the two lines
           («Tasks reset automatically after midnight», «Not synced yet») were under the body's own edge -
           18px below it in Arabic, 45 in English and 108 in French - and only reachable by scrolling.
           It is the page's footer, not list content: it goes on the page, under the body, so it is on
           screen in every language and the body takes the space that is left. */
        root.appendChild(foot);

        /* review: Tasks is a sub-screen — a Back button in the head, and the nav bar stays on Home */
        var head = titleEl && titleEl.parentNode ? titleEl.parentNode.parentNode : null;
        if (head) {
            var old = head.querySelector(".tsk-back");
            if (old) old.parentNode.removeChild(old);
            var back = el("div", "tsk-back", "\u2039 " + esc(APL.t("Back")));
            var backRun = function () { close(); };
            back.addEventListener("click", backRun);
            tiles.push({ el: back, run: backRun });
            head.appendChild(back);
        }
    }

    function stepperRow(label, sub, valueText, onStep, onOk) {
        var row = el("div", "aplx-row task-stepper",
            '<div class="aplx-row__main">' +
            '<span class="aplx-row__label">' + esc(label) + "</span>" +
            (sub ? '<span class="aplx-row__sub">' + esc(sub) + "</span>" : "") +
            "</div>" +
            '<div class="task-stepper__ctrl" dir="ltr">' +
            '<span class="task-stepper__btn" data-dir="-1">◀</span>' +
            '<span class="task-stepper__val num">' + esc(valueText) + "</span>" +
            '<span class="task-stepper__btn" data-dir="1">▶</span>' +
            "</div>");
        row._step = onStep;
        row.addEventListener("mousedown", function (ev) {
            var btn = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-dir");
            if (btn) {
                ev.preventDefault();
                ev.stopPropagation();
                onStep(parseInt(btn, 10));
            }
        });
        tiles.push({
            el: row,
            run: onOk || function () { onStep(1); }
        });
        return row;
    }

    function openInlineTitleInput(cardEl) {
        var existingInput = cardEl.querySelector("input");
        if (existingInput) { existingInput.focus(); return; }
        var host = cardEl.querySelector(".task-title-display");
        if (!host) return;
        var inp = document.createElement("input");
        inp.type = "text";
        inp.className = "task-inline-input";
        inp.maxLength = 80;
        inp.value = draft.title || "";
        inp.placeholder = APL.t("Type task name…");
        host.innerHTML = "";
        host.appendChild(inp);
        inp.focus();
        try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) {}

        var committed = false;
        function finish(keep) {
            if (committed) return;
            committed = true;
            if (keep) draft.title = String(inp.value || "").trim();
            inp.blur();
            render();
        }
        inp.addEventListener("keydown", function (e) {
            e.stopPropagation();
            if (e.keyCode === 13) { e.preventDefault(); finish(true); }
            else if (e.keyCode === 27 || e.keyCode === 10009) { e.preventDefault(); finish(false); }
        });
        inp.addEventListener("blur", function () { finish(true); });
    }

    function saveDraft() {
        var cleanTitle = String(draft.title || "").trim();
        if (!cleanTitle) {
            if (APL.toast) APL.toast(APL.t("Please enter or choose a task name first"));
            focusIndex = 0;
            render();
            return;
        }
        var repeat = draft.dayMode === -1 ? "daily" : draft.dayMode <= -2 ? "weekly" : "once";
        var weekdayNo = draft.dayMode <= -2 ? -2 - draft.dayMode : undefined;
        var todayIso = tApi().todayKey();
        /* v8.9.100: relative day modes are anchored to the day the form was opened. A form left open past
           midnight used to resolve "Tomorrow" against the new day and land a day late */
        var dateIso = repeat !== "once" ? todayIso
            : draft.keepIso ? draft.keepIso
            : tApi().dayPlus(draft.dayMode, draft.baseIso || todayIso);
        var hhmm = draftTimeString();

        /* If the day is relative (Today / Tomorrow) and its time already passed, move it one day forward.
           v8.9.108 (review): it moved silently, so a task saved as "today 8" at 9 was quietly tomorrow's.
           The save toast says so now. */
        var bumped = false;
        if (repeat === "once" && !draft.keepIso && (draft.dayMode === 0 || draft.dayMode === 1)) {
            if (dateIso < todayIso) dateIso = todayIso;
            var parts = dateIso.split("-");
            var check = new Date(+parts[0], +parts[1] - 1, +parts[2], draft.hour, draft.minute, 0, 0);
            if (check.getTime() <= Date.now()) {
                dateIso = tApi().dayPlus(1, dateIso);
                bumped = true;
            }
        }

        if (draft.editId) {
            var keepRel = !!draft.rel && draft.hour === draft.hour0 && draft.minute === draft.minute0;
            tApi().update(draft.editId, {
                title: cleanTitle,
                date: dateIso,
                time: keepRel ? undefined : hhmm,
                repeat: repeat,
                wd: weekdayNo,
                done: false,
                doneDate: ""
            });
        } else {
            tApi().add({
                title: cleanTitle,
                date: dateIso,
                time: hhmm,
                repeat: repeat,
                wd: weekdayNo
            });
        }

        mode = "main";
        focusIndex = 0;
        render();
        var nx = tApi().next();
        if (APL.toast) {
            var saved = bumped ? APL.t("The time had passed, so it is saved for tomorrow") : APL.t("Task saved");
            APL.toast(nx ? (saved + " · " + tApi().left(nx.ms)) : saved, true);
        }
    }

    function buildEdit() {
        bodyEl.innerHTML = "";
        tiles = [];
        titleEl.textContent = draft.editId ? APL.t("Edit Task") : APL.t("Add New Task");
        subEl.textContent = APL.t("Use Up/Down to move, Left/Right to adjust the time & day, and OK to select.");

        var listWrap = el("div", "aplx-list task-form");

        /* 1. Task Title Input Row */
        var titleRow = el("div", "aplx-row task-title-row",
            '<div class="aplx-row__main">' +
            '<span class="aplx-row__label">' + esc(APL.t("Task Name")) + "</span>" +
            '<span class="aplx-row__sub task-title-display">' +
            (draft.title ? '<strong>' + esc(draft.title) + "</strong>" : esc(APL.t("Press OK to type task name…"))) +
            "</span>" +
            "</div>" +
            '<span class="aplx-badge aplx-badge--on">✎ ' + esc(APL.t("Typing")) + "</span>");
        tiles.push({ el: titleRow, run: function () { openInlineTitleInput(titleRow); } });
        listWrap.appendChild(titleRow);

        /* 2. On-Screen Remote Keyboard Row (100% remote-friendly fallback) */
        var kbdRow = el("div", "aplx-row",
            '<div class="aplx-row__main">' +
            '<span class="aplx-row__label">⌨ ' + esc(APL.t("On-Screen Remote Keyboard (Arabic / English)")) + "</span>" +
            '<span class="aplx-row__sub">' + esc(APL.t("Write the task name directly using the remote arrows.")) + "</span>" +
            "</div>" +
            '<span class="aplx-badge aplx-badge--on">AR / EN</span>');
        tiles.push({
            el: kbdRow,
            run: function () {
                kbdLang = APL.lang === "ar" ? "ar" : "en";
                mode = "kbd";
                focusIndex = 0;
                render();
            }
        });
        listWrap.appendChild(kbdRow);

        /* 3. Quick Presets Stepper */
        var presetLabel = draft.presetIdx >= 0 ? APL.t(PRESETS[draft.presetIdx]) : APL.t("Choose a quick template…");
        listWrap.appendChild(stepperRow(
            APL.t("Quick Templates"),
            APL.t("Left / Right or OK to fill a ready task title instantly."),
            presetLabel,
            function (dir) {
                var len = PRESETS.length;
                if (draft.presetIdx < 0) draft.presetIdx = dir > 0 ? 0 : len - 1;
                else draft.presetIdx = (draft.presetIdx + dir + len) % len;
                draft.title = APL.t(PRESETS[draft.presetIdx]);
                render();
            }
        ));

        /* 4. Day / Repeat Stepper */
        listWrap.appendChild(stepperRow(
            APL.t("Day & Repeat"),
            APL.t("Choose Today, Tomorrow, a future date, Every day, or one weekday every week."),
            draftDayLabel(),
            function (dir) {
                var nextMode = draft.dayMode + dir;
                if (nextMode < -8) nextMode = 30;
                if (nextMode > 30) nextMode = -8;
                draft.dayMode = nextMode;
                draft.keepIso = "";
                render();
            }
        ));

        /* 5. Hour Stepper */
        listWrap.appendChild(stepperRow(
            APL.t("Hour"),
            APL.t("Scheduled time: {time}", { time: tApi().hhmm(draftTimeString()) }),
            draftHourLabel(),
            function (dir) {
                draft.hour = (draft.hour + dir + 24) % 24;
                render();
            }
        ));

        /* 6. Minute Stepper */
        listWrap.appendChild(stepperRow(
            APL.t("Minute"),
            APL.t("Left / Right steps 5 min · OK steps 1 min."),
            ":" + pad(draft.minute),
            function (dir) {
                draft.minute = (draft.minute + dir * 5 + 60) % 60;
                render();
            },
            function () {
                draft.minute = (draft.minute + 1) % 60;
                render();
            }
        ));

        /* 7. Save Button */
        var saveRow = el("div", "aplx-row task-save-row",
            '<div class="aplx-row__main">' +
            '<span class="aplx-row__label">✓ ' + esc(APL.t("Save Task")) + "</span>" +
            '<span class="aplx-row__sub">' +
            esc((draft.title || APL.t("Untitled")) + " — " + draftDayLabel() + " · " + tApi().hhmm(draftTimeString())) +
            "</span>" +
            "</div>" +
            '<span class="aplx-badge aplx-badge--on">' + esc(APL.t("Save")) + "</span>");
        tiles.push({ el: saveRow, run: saveDraft });
        listWrap.appendChild(saveRow);

        /* 8. Cancel Button */
        var cancelRow = el("div", "aplx-row",
            '<div class="aplx-row__main">' +
            '<span class="aplx-row__label">' + esc(APL.t("Cancel")) + "</span>" +
            "</div>");
        tiles.push({
            el: cancelRow,
            run: function () { mode = "main"; focusIndex = 0; render(); }
        });
        listWrap.appendChild(cancelRow);

        bodyEl.appendChild(listWrap);
        hintEl.textContent = APL.t("Left / Right to adjust · OK to select · Back to cancel");
    }

    function buildKeyboard() {
        bodyEl.innerHTML = "";
        tiles = [];
        titleEl.textContent = APL.t("Task Name");
        subEl.textContent = APL.t("Select letters with OK · Back when done.");

        var previewBox = el("div", "task-kbd-preview",
            '<span class="task-kbd-preview__text">' +
            (draft.title ? esc(draft.title) : '<span class="task-kbd-preview__ph">' + esc(APL.t("Type task name…")) + "</span>") +
            '<span class="task-kbd-caret">|</span></span>');
        bodyEl.appendChild(previewBox);

        var rows = kbdLang === "ar" ? KBD_AR : KBD_EN;
        var gridWrap = el("div", "task-kbd");
        rows.forEach(function (r) {
            var rEl = el("div", "task-kbd__row");
            r.forEach(function (ch) {
                var k = el("div", "task-kbd__key", esc(ch));
                tiles.push({
                    el: k,
                    run: function () {
                        if (draft.title.length < 80) {
                            draft.title += ch;
                            render();
                        }
                    }
                });
                rEl.appendChild(k);
            });
            gridWrap.appendChild(rEl);
        });

        /* Action bar: Space, Backspace, Clear, Switch AR/EN, Done */
        var ctrlRow = el("div", "task-kbd__row task-kbd__row--actions");
        var actions = [
            { label: APL.t("Space"), cls: "task-kbd__key--wide", run: function () { if (draft.title.length < 80) { draft.title += " "; render(); } } },
            { label: "⌫ " + APL.t("Delete"), cls: "task-kbd__key--act", run: function () { draft.title = draft.title.slice(0, -1); render(); } },
            { label: APL.t("Clear"), cls: "task-kbd__key--act", run: function () { draft.title = ""; render(); } },
            { label: kbdLang === "ar" ? "English" : "العربية", cls: "task-kbd__key--act", run: function () { kbdLang = kbdLang === "ar" ? "en" : "ar"; focusIndex = 0; render(); } },
            { label: "✓ " + APL.t("Done"), cls: "task-kbd__key--done", run: function () { mode = "edit"; focusIndex = 3; render(); } }
        ];
        actions.forEach(function (a) {
            var b = el("div", "task-kbd__key " + a.cls, esc(a.label));
            tiles.push({ el: b, run: a.run });
            ctrlRow.appendChild(b);
        });
        gridWrap.appendChild(ctrlRow);

        bodyEl.appendChild(gridWrap);
        hintEl.textContent = APL.t("OK to type · Back to return to task form");
    }

    function buildDom() {
        root = el("div", "aplpage aplpage--tasks aplpage--glass");
        var head = el("div", "aplpage__head");
        var wrap = el("div", "aplpage__titlewrap");
        titleEl = el("h1", "aplpage__title");
        subEl = el("p", "aplpage__sub");
        wrap.appendChild(titleEl);
        wrap.appendChild(subEl);
        head.appendChild(wrap);
        bodyEl = el("div", "aplpage__body");
        hintEl = el("p", "aplpage__hint");
        root.appendChild(head);
        root.appendChild(bodyEl);
        root.appendChild(hintEl);
        document.body.appendChild(root);

        /* 14 Dec 2026 (owner, measured): this screen built no bottom bar at all - zero references to
           buildNav/attachBars in the file - so the remote had nothing to reach on it. The bar the eye saw
           was the Home screen's, painted behind the page. Same nine items and the same builder as the
           calculators, the radio and the settings screens. */
        if (APL.abrarChrome && APL.abrarChrome.buildNav) {
            /* the bar goes on the body, not inside the page: .ah-nav is position:absolute against the
               1920x1080 canvas (top:924px; right:80px) and the page root is its own scaled box - measured
               inside the page it landed at x=-561. This is where attachBars puts it for the other screens. */
            barEl = APL.abrarChrome.buildNav({
                current: "tasks",
                /* the same class set attachBars gives the other screens: ab-bar--nav carries the scaled-canvas
                   geometry (measured plain: 1232x64 at y=642; with it: 1173x64 at y=616, like the rest). */
                cls: "ah-nav abset__nav ab-bar ab-bar--nav",
                reg: function (node, run) { barTiles.push({ el: node, run: run }); }
            });
            /* .aplpage is z-index 60 and position:fixed, so a bar with no z-index sits under the page and
               takes no hit (measured: elementFromPoint over the bar returned the page). 70 is above the
               page and below the app's dialogs (alert = 125). */
            barEl.style.zIndex = "70";
            document.body.appendChild(barEl);
        }

        nav = new APL.Nav({
            rows: true,     /* v7.0.5: LEFT/RIGHT stay in the row */
            looseRows: true,   /* 14 Dec 2026: the empty row is alone in the second column - it is reachable only
                                  sideways from the first column, so this screen keeps the off-row fallback */
            onFocus: function (i) { focusIndex = i; },
            onSelect: function (i) { var t = allTiles()[i]; if (t && t.run) t.run(); },
            onKey: function (code) {
                var cur = nav.current();
                if (mode === "edit" && cur && cur._step && (code === APL.KEY.LEFT || code === APL.KEY.RIGHT)) {
                    if (APL.sound) APL.sound.tick();
                    cur._step(code === APL.KEY.RIGHT ? 1 : -1);
                    return true;
                }
                return false;
            },
            onBack: function () {
                if (mode === "kbd") { mode = "edit"; focusIndex = 0; render(); return; }
                if (mode === "edit") { mode = "main"; focusIndex = 0; render(); return; }
                close();
            }
        });
    }

    /* the page's own tiles first, the bar's nine after them: one list, so the remote walks off the last
       page tile and into the bar without a special case. */
    function allTiles() { return tiles.concat(barTiles); }
    function render() {
        var keep = Math.max(0, focusIndex);
        if (mode === "kbd") buildKeyboard();
        else if (mode === "edit") buildEdit();
        else buildMain();
        nav.setTiles(allTiles().map(function (t) { return t.el; }), true);
        /* 13 Dec 2026 (owner): the screen opened with the ring on the empty row - «there is nothing here» -
           and no way forward. It opens on «إضافة مهمة» instead, and on the first task once there is one. */
        var startAt = 0;
        if (emptyList) {
            for (var ti = 0; ti < tiles.length; ti++) if (tiles[ti].el === addBtn) { startAt = ti; break; }
        }
        nav.focus(tiles.length ? Math.min(startAt, tiles.length - 1) : 0);
    }

    function open(initialMode) {
        /* v1.46: one screen open at a time - see APL.closeScreens in js/navigation.js */
        if (APL.closeScreens) APL.closeScreens("tasks");
        if (!root) buildDom();
        if (initialMode === "add") {
            initDraft(null);
            mode = "edit";
        } else {
            mode = "main";
        }
        focusIndex = 0;
        openFlag = true;
        render();
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-aplpage");
        APL.pushNav(nav);
        clearInterval(tickTimer);
        tickTimer = setInterval(function () {
            if (openFlag && mode === "main" && !(APL.contextMenu && APL.contextMenu.isOpen())) render();
        }, 20000);
    }

    function close() {
        if (!openFlag) return;
        if (APL.contextMenu && APL.contextMenu.isOpen()) APL.contextMenu.close();
        openFlag = false;
        clearInterval(tickTimer);
        (APL.hideScreen ? APL.hideScreen(root) : root.classList.remove("is-open"));
        document.body.classList.remove("has-aplpage");
        if (barEl && barEl.parentNode) barEl.parentNode.removeChild(barEl);
        APL.popNav(nav);
    }

    APL.tasksPage = {
        open: open,
        close: close,
        isOpen: function () { return openFlag; },
        refresh: function () { if (openFlag && mode === "main") render(); }
    };

    if (tApi()) tApi().onChange(function () { if (openFlag && mode === "main") render(); });
    sys.onPref("clockFormat", function () { if (openFlag) render(); });
    /* v1.46: this screen is in the one-screen register (js/navigation.js) */
    if (APL.registerScreen) APL.registerScreen("tasks", APL.tasksPage);
})(window);
