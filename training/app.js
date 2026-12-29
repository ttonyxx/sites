import * as P from "./plan.js";
import { initTimer, timerView, startTimer, startRest, pauseTimer, skipStep, addTime, stopTimer, timerRunning, unlockAudio } from "./timer.js";
import { lineChart, columnChart } from "./charts.js";
import { GUIDE } from "./guide.js";
import { stamp } from "./merge.js";
import { initSync, syncState, push, retry, googleButton, leave } from "./sync.js";

// ----------------------------------------------------------------------- state

const KEY = "training_v2";
const fresh = () => ({
  v: 2, setup: false, unit: "lb", bw: null, level: 9, perWeek: 4, rhythm: { type: "alt", days: [1, 3, 5, 6] },
  startDate: P.iso(), pullGoal: 165, theme: "auto", sound: true, round: 1,
  done: {}, logs: [], climbs: [], tests: [], habits: {}, check: null, active: null, pick: null, lastBackup: null,
});
let S = load();
let tab = ["today", "plan", "progress", "guide"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "today";
let planWeek = null;
let strengthKey = null;
let historyShown = 8;
let big = false;

function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); if (!raw) return fresh(); const d = JSON.parse(raw); if (d?.v !== 2) throw 0; return { ...fresh(), ...d }; }
  catch { try { if (raw) localStorage.setItem(KEY + "_unreadable", raw); } catch { /* blocked */ } return fresh(); }
}
function save() {
  const changed = S.sync?.uid ? stamp(S) : [];
  liveId = S.active?.id;
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast("Could not save. Your browser's storage is full or blocked."); }
  push(changed);
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => P.iso();

// --------------------------------------------------------------------- helpers

const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (n, d = 1) => (Number.isFinite(n) ? (+n.toFixed(d)).toLocaleString("en-US").replace("-", "−") : "–");
const out = (lb) => (S.unit === "kg" ? lb * P.KG : lb);
const into = (v) => (S.unit === "kg" ? v / P.KG : v);
const wt = (lb, signed) => (Number.isFinite(lb) ? `${signed && out(lb) > 0.04 ? "+" : ""}${num(out(lb))}` : "–");
const wtu = (lb, signed) => `${wt(lb, signed)} ${S.unit}`;
const day = (d, o = { weekday: "short", day: "numeric", month: "short" }) => P.parse(d).toLocaleDateString("en-US", o);
const shortDay = (d) => day(d, { month: "short", day: "numeric" });
const when = (d) => { const n = P.dayDiff(today(), d); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : n > 1 && n < 7 ? day(d, { weekday: "long" }) : day(d); };
const plural = (n, w) => `${n} ${n === 1 ? w : w === "try" ? "tries" : w + "s"}`;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const restName = (s) => (s % 60 ? mmss(s) : `${s / 60} min`);

const I = {
  today: '<path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="9"/>',
  plan: '<circle cx="5" cy="6" r="1.6"/><circle cx="12" cy="6" r="1.6"/><circle cx="19" cy="6" r="1.6"/><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/><circle cx="5" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="19" cy="18" r="1.6"/>',
  progress: '<path d="M4 17l5-6 4 3 7-9"/><path d="M4 21h16"/>',
  guide: '<path d="M5 4h10a4 4 0 0 1 4 4v12H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', down: '<path d="M6 9l6 6 6-6"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>', skip: '<path d="M6 5l9 7-9 7zM18.5 5v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', out: '<path d="M3 19l6-10 4 6 2-3 6 7z"/>', right: '<path d="M9 6l6 6-6 6"/>',
};
const icon = (n, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

let toastT;
function toast(msg, undo) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ""}`;
  if (undo) $("button", t).onclick = () => { undo(); t.hidden = true; };
  t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), undo ? 7000 : 3500);
}

// ---------------------------------------------------------------- derived facts

const ctx = () => ({ level: S.level, perWeek: S.perWeek, pullTrack: P.pullTrack(S.tests, S.bw, S.pullGoal) });
let memo = {};
function program() {
  const k = JSON.stringify(ctx());
  if (memo.k !== k) memo = { k, p: P.buildProgram(ctx()) };
  return memo.p;
}
const byId = (id) => program().find((s) => s.id === id);
const roundLogs = () => S.logs.filter((l) => l.round === S.round);
const lastDate = () => roundLogs().reduce((m, l) => (l.date > m ? l.date : m), "") || null;
const dates = () => P.project(program(), S.done, { today: today(), startDate: S.startDate, lastDate: lastDate(), rhythm: S.rhythm });
const nextUp = () => (S.pick && !S.done[S.pick] && byId(S.pick)) || program().find((s) => !S.done[s.id]) || null;
const historyOf = (key) => [...S.logs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.start - a.start)).flatMap((l) => Object.values(l.ex || {}).filter((e) => e.key === key && e.sets?.length).map((e) => ({ ...e, date: l.date, bw: l.bw })));
const gradeN = (g) => +String(g).slice(1);

function sessionBlocks(a) {
  const s = byId(a.sid);
  const src = a.outdoor ? P.outdoorSession(ctx(), s) : s;
  return { ...src, blocks: P.adapt(src.blocks, a.check) };
}
function exState(b) {
  const A = S.active;
  if (!A.ex[b.id]) {
    const sug = P.suggestLoad(b, b.key ? historyOf(b.key) : [], S.tests, S.bw, S.unit);
    A.ex[b.id] = { key: b.key || null, name: b.name, load: { l: sug.l ?? null, r: sug.r ?? null, w: sug.w ?? null }, from: sug.source, dir: sug.dir || 0, reps: b.reps || null, sets: [], feel: null };
    if (b.kind === "test") { const t = P.latestTest(S.tests, b.key); A.ex[b.id].load = { l: t?.l ?? null, r: t?.r ?? null, w: t?.w ?? null }; }
  }
  return A.ex[b.id];
}
const setCount = (x) => x.sets.filter(Boolean).length;
const climbsIn = (id) => S.climbs.filter((c) => c.log === id);
function isDone(b) {
  const x = S.active?.ex[b.id];
  if (b.kind === "climb") return !!x?.ok || (b.count && climbsIn(S.active.id).length >= b.count);
  if (!x) return false;
  if (b.kind === "check" || b.kind === "drill") return !!x.ok;
  if (b.kind === "test") return !!x.saved;
  return setCount(x) >= b.sets;
}

function styleStats() {
  return P.STYLES.map((name) => {
    const c = S.climbs.filter((k) => k.style === name), sent = c.filter((k) => k.sent);
    return { name, n: c.length, sent: sent.length, best: sent.length ? Math.max(...sent.map((k) => gradeN(k.grade))) : null };
  });
}
// Weakest = lowest hardest send, then fewest sends. Needs something logged in at least four styles.
function weakStyles() {
  const s = styleStats().filter((x) => x.n);
  if (s.length < 4) return [];
  return s.sort((a, b) => (a.best ?? -1) - (b.best ?? -1) || a.sent - b.sent).slice(0, 2).map((x) => x.name);
}

// ---------------------------------------------------------------------- pieces

const seg = (name, val, opts) => `<div class="seg" role="group" aria-label="${esc(name)}">${opts.map(([v, l, tone]) => `<button type="button" data-act="${esc(name)}" data-v="${v}" id="${esc(name)}-${v}" aria-pressed="${String(val) === String(v)}"${tone ? ` data-tone="${tone}"` : ""}>${l}</button>`).join("")}</div>`;

const stepper = (id, label, val, o = {}) => `
  <div class="stepper">
    <label for="${id}">${label}</label>
    <div class="stepper-row">
      <button type="button" data-step="-1" data-for="${id}" aria-label="${esc(label)}: less">${icon("minus", 20)}</button>
      <input id="${id}" data-bind="${o.bind}" data-inc="${o.inc ?? 1}" inputmode="${o.signed ? "text" : "decimal"}" autocomplete="off" value="${Number.isFinite(val) ? num(val) : ""}" placeholder="Set">
      <button type="button" data-step="1" data-for="${id}" aria-label="${esc(label)}: more">${icon("plus", 20)}</button>
    </div>
    ${o.unit ? `<span class="unit">${o.unit}</span>` : ""}
  </div>`;

function rx(b) {
  const x = S.active?.ex[b.id];
  const sug = x ? x.load : b.kind === "hang" || b.kind === "load" ? P.suggestLoad(b, b.key ? historyOf(b.key) : [], S.tests, S.bw, S.unit) : {};
  const L = b.noLoad ? "" : b.sides ? (Number.isFinite(sug.l) || Number.isFinite(sug.r) ? `, ${wt(sug.l, !b.abs)} left, ${wtu(sug.r, !b.abs)} right` : "") : Number.isFinite(sug.w) ? `, ${wtu(sug.w, true)}` : "";
  switch (b.kind) {
    case "check": case "drill": return `${b.min} minutes`;
    case "climb": return b.count ? `${b.count} boulders, ${b.grade}` : "As much as feels good";
    case "interval": return `${b.sets} rounds, ${b.grade}`;
    case "test": return b.sides ? "Best 7 seconds, each arm" : "Best 2 reps";
    case "hang": return b.easy ? "10 seconds on, 50 off, 10 times" : `${b.sets} × ${b.reps > 1 ? `${b.reps} × ` : ""}${b.on} s${b.sides ? " an arm" : ""}${L}`;
    default: return `${b.sets} × ${b.secs ? `${b.secs} s` : `${b.reps}${b.unit ? " " + b.unit : ""}`}${b.eachSide ? " a side" : b.sides ? " an arm" : ""}${b.grade ? `, ${b.grade}` : L}`;
  }
}

function ledBoard(sel) {
  const prog = program(), nx = nextUp();
  const maxE = Math.max(...prog.map((s) => s.min * s.rpe));
  const cur = nx?.week ?? P.WEEKS;
  const cols = [];
  for (let w = 1; w <= P.WEEKS; w++) {
    const ss = prog.filter((s) => s.week === w);
    const n = ss.filter((s) => S.done[s.id] && !S.done[s.id].skip).length;
    cols.push(`<button type="button" class="col${w === sel ? " sel" : ""}${w === cur ? " cur" : ""}" data-act="week" data-v="${w}" id="led-${w}" aria-pressed="${w === sel}" aria-label="Week ${w}, ${P.phaseOf(w).name}, ${n} of ${ss.length} sessions done">
      ${["a", "b", "c", "d"].map((k) => { const s = ss.find((q) => q.slot === k); if (!s) return '<i class="led none"></i>'; const d = S.done[s.id]; const z = 7 + Math.round(9 * Math.sqrt((s.min * s.rpe) / maxE) ** 2); return `<i class="led ${d ? (d.skip ? "skip" : d.outdoor ? "on out" : "on") : nx?.id === s.id ? "next" : ""}" style="--z:${z}px"></i>`; }).join("")}
      <span>${w}</span></button>`);
  }
  return `<div class="board">
    <div class="board-phases" aria-hidden="true">${P.PHASES.map((p) => `<span style="grid-column:${p.from}/${p.to + 1}" class="${cur >= p.from && cur <= p.to ? "cur" : ""}">${p.name}</span>`).join("")}</div>
    <div class="board-grid">${cols.join("")}</div>
  </div>`;
}

// ----------------------------------------------------------------------- today

function viewSetup() {
  const f = S;
  return `<div class="setup">
    <h1>Set up your plan</h1>
    <p class="lede">18 weeks for the Tension Board and rock. Fill this in once. You can change any of it later.</p>
    <form id="setup-form" novalidate>${settingsFields(f)}
      <button class="btn big" type="submit">Start the plan</button>
    </form>
    ${S.sync?.on ? "" : `<p class="quiet">Already using this on another phone or computer? <button type="button" class="link" data-act="sign-in">Sign in with Google</button> or <button type="button" class="link" data-act="import">open a backup</button>.</p>`}
  </div>`;
}

function settingsFields(f) {
  const D = ["S", "M", "T", "W", "T", "F", "S"], N = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return `
    <div class="field"><label for="f-bw">Bodyweight</label><div class="inline"><input id="f-bw" name="bw" inputmode="decimal" autocomplete="off" value="${f.bw ? num(out(f.bw)) : ""}" placeholder="${S.unit === "kg" ? "72" : "160"}">${seg("unit", f.unit, [["lb", "lb"], ["kg", "kg"]])}</div><p class="hint">Used to work out your hang and pull-up weights.</p></div>
    <div class="field"><label for="f-level">Hardest Tension Board grade you have sent lately</label><select id="f-level" name="level">${[6, 7, 8, 9, 10, 11].map((g) => `<option value="${g}" ${f.level === g ? "selected" : ""}>V${g}</option>`).join("")}</select><p class="hint">Every grade in the plan is set from this one.</p></div>
    <div class="field"><label for="f-start">First day</label><input id="f-start" name="startDate" type="date" value="${f.startDate}"></div>
    <div class="field"><span class="lab">Training days</span>${seg("rhythm", f.rhythm.type, [["alt", "Every other day"], ["days", "Pick days"]])}
      ${f.rhythm.type === "days" ? `<div class="days" role="group" aria-label="Days">${D.map((d, i) => `<button type="button" data-act="dow" data-v="${i}" id="dow-${i}" aria-label="${N[i]}" aria-pressed="${f.rhythm.days.includes(i)}">${d}</button>`).join("")}</div>${f.rhythm.days.length ? "" : '<p class="hint">Pick at least one day.</p>'}` : '<p class="hint">One day on, one day off. It is the rhythm Paradigm Climbing uses.</p>'}</div>
    <div class="field"><span class="lab">Sessions in each week of the plan</span>${seg("perWeek", f.perWeek, [[4, "4"], [3, "3"]])}<p class="hint">With 3, the least important session is left out.</p></div>
    <div class="field"><span class="lab">Pull-up goal, two reps</span>${seg("pullGoal", f.pullGoal, [[165, "165%"], [135, "135%"]])}<p class="hint">Of your bodyweight plus added weight. Lattice Training found the benefit to climbing fades past about 165% for men and 135% for women, so the plan eases off pull-ups there.</p></div>`;
}

function weekStrip() {
  const d = dates(), byDate = {};
  for (const [id, dt] of Object.entries(d)) byDate[dt] ||= id;
  const logs = {}; for (const l of S.logs) logs[l.date] = l;
  const from = P.addDays(today(), -2);
  return `<ol class="strip" aria-label="Your week">${Array.from({ length: 7 }, (_, i) => {
    const x = P.addDays(from, i), l = logs[x], id = byDate[x], s = id && byId(id);
    const label = l ? l.title : s && x >= today() ? s.title : "Rest";
    return `<li class="${x === today() ? "now" : ""} ${l ? "did" : s && x >= today() ? "due" : ""}" title="${esc(label)}"><span>${day(x, { weekday: "short" })}</span><b>${P.parse(x).getDate()}</b><i></i><em class="sr">${esc(label)}</em></li>`;
  }).join("")}</ol>`;
}

function viewToday() {
  if (!S.setup) return viewSetup();
  if (S.active) return viewSession();
  const s = nextUp();
  if (!s) return viewFinished();
  const d = dates()[s.id], didToday = roundLogs().filter((l) => l.date === today());
  const due = d <= today() || S.pick === s.id;
  const main = didToday.length && S.pick !== s.id ? viewDone(didToday[0], s, d) : due ? viewReady(s) : viewRest(s, d);
  return `<div class="cols"><div class="main-col">${weekStrip()}${nudges()}${main}</div><aside class="side-col">${ledBoard(null)}${sideNumbers()}</aside></div>`;
}

function nudges() {
  const y = syncState();
  if (y.is === "error") return `<div class="note"><p>Your log is not syncing. ${esc(y.why)} Everything is still saved on this device.</p><div class="row"><button class="btn small" data-act="sync-retry">Try again</button></div></div>`;
  if (y.is === "out") return `<div class="note"><p>You are signed out, so this device has stopped syncing.</p><div class="row"><button class="btn small" data-act="sign-in">Sign in</button><button class="btn small ghost" data-act="sign-out">Stay signed out</button></div></div>`;
  const up = S.climbs.filter((c) => c.sent && c.where === "TB2" && gradeN(c.grade) >= S.level + 1).length;
  if (up >= 2 && S.level < 11 && S.levelAsked !== S.level) return `<div class="note"><p>You have sent ${plural(up, "climb")} at V${S.level + 1} or harder. Move the plan's grades up to match?</p><div class="row"><button class="btn small" data-act="level-up">Move up</button><button class="btn small ghost" data-act="level-stay">Not yet</button></div></div>`;
  const ref = S.lastBackup || S.logs.at(-1)?.date;
  if (!S.sync?.on && S.logs.length >= 4 && ref && P.dayDiff(ref, today()) >= 28) return `<div class="note"><p>Your log lives only on this device. It has been ${P.dayDiff(ref, today())} days since a backup.</p><div class="row"><button class="btn small" data-act="sign-in">Sign in with Google</button><button class="btn small ghost" data-act="export">Save a backup</button></div></div>`;
  return "";
}

const place = (s) => `Week ${s.week} of ${P.WEEKS}, ${P.phaseOf(s.week).name}${s.light ? " (easier week)" : ""}`;
const effortWord = (r) => (r >= 9 ? "Very hard" : r >= 8 ? "Hard" : r >= 7 ? "Medium" : "Easy");

function checkIn() {
  const c = S.check?.date === today() ? S.check : { fingers: "good", energy: "normal" };
  const msg = c.fingers === "sore" ? "No finger or board work today. If one joint stays sore or swollen for more than a week or two, see a physio." : c.fingers === "stiff" ? "Hangs become easy ones, and boulders go one grade down with open hands." : c.energy === "flat" ? "A little less of everything." : "";
  return `<section class="checkin"><div><span class="lab">Fingers</span>${seg("fingers", c.fingers, [["good", "Good"], ["stiff", "Stiff", "warn"], ["sore", "Sore", "bad"]])}</div>
    <div><span class="lab">Energy</span>${seg("energy", c.energy, [["fresh", "Fresh"], ["normal", "Normal"], ["flat", "Flat", "warn"]])}</div>${msg ? `<p class="hint" role="status">${msg}</p>` : ""}</section>`;
}
const checkNow = () => (S.check?.date === today() ? S.check : { fingers: "good", energy: "normal" });

function viewReady(s) {
  const weak = s.weak ? weakStyles() : [];
  return `<header class="hero"><p class="where">${place(s)}</p><h1>${esc(s.title)}</h1><p class="lede">${esc(s.aim)}${weak.length ? ` Yours are <b>${weak.map((w) => w.toLowerCase()).join("</b> and <b>")}</b>.` : ""}</p>
      <p class="facts"><span>About ${s.min} minutes</span><span>${effortWord(s.rpe)}</span></p></header>
    ${checkIn()}
    <button class="btn big" data-act="start" data-v="${s.id}">Start session</button>
    <ul class="preview">${P.adapt(s.blocks, checkNow()).map((b) => `<li class="${b.dropped ? "dropped" : ""}"><b>${esc(b.name)}</b><span>${b.dropped ? esc(b.dropped) : esc(rx(b))}${b.note ? ` <mark>${esc(b.note)}</mark>` : ""}${b.opt && !b.dropped ? " <small>If you have time</small>" : ""}</span></li>`).join("")}</ul>
    <div class="alts">
      <button class="alt" data-act="start-out">${icon("out")}<span><b>Climbing outside instead</b>Counts as a board session this week</span></button>
      <button class="alt" data-act="choose">${icon("plan")}<span><b>Do a different session</b>Swap the order or skip one</span></button>
    </div>`;
}

function viewRest(s, d) {
  return `<header class="hero"><p class="where">${place(s)}</p><h1>Rest day</h1><p class="lede">Next is <b>${esc(s.title)}</b>, ${/^(Tomorrow|Today)$/.test(when(d)) ? when(d).toLowerCase() : `on ${when(d)}`}.</p></header>
    ${habits()}
    <div class="alts"><button class="alt" data-act="pick" data-v="${s.id}">${icon("right")}<span><b>Train today anyway</b>Opens ${esc(s.title)}</span></button>
    <button class="alt" data-act="extra">${icon("plus")}<span><b>Log something else</b>A session that is not in the plan</span></button></div>`;
}

function habits() {
  const h = S.habits[today()] || {};
  let n = 0; for (let i = 0; i < 7; i++) if (S.habits[P.addDays(today(), -i)]?.hangs) n++;
  return `<section class="habits"><h2>Optional today</h2>
    <div class="habit ${h.hangs ? "ok" : ""}"><button class="tick" data-act="habit" data-v="hangs" id="habit-hangs" aria-pressed="${!!h.hangs}" aria-label="Easy hangs done">${icon("check", 18)}</button><div><b>Easy hangs, 10 minutes</b><p>Feet on the floor, never hard. ${n ? `${n} in the last 7 days.` : ""} Up to 3 a week, and keep at least one day a week with no finger work at all.</p></div><button class="btn small ghost" data-act="easy-timer">${icon("play", 16)} Timer</button></div>
    <div class="habit ${h.hips ? "ok" : ""}"><button class="tick" data-act="habit" data-v="hips" id="habit-hips" aria-pressed="${!!h.hips}" aria-label="Hip mobility done">${icon("check", 18)}</button><div><b>Hip mobility, 10 minutes</b><details><summary>What to do</summary><ul>${P.HIPS.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details></div></div>
  </section>`;
}

function viewDone(l, s, d) {
  const next = Object.values(l.ex || {}).filter((e) => e.feel && e.sets.length).map((e) => ({ n: e.name, t: nextLine(e, historyOf(e.key).slice(1)) }));
  const c = climbsIn(l.id), sent = c.filter((x) => x.sent);
  return `<header class="hero"><p class="where">${esc(place(byId(l.sid) || s))}</p><h1>Done for today</h1><p class="lede">${esc(l.title)}, ${l.minutes} minutes.${c.length ? ` ${sent.length} of ${plural(c.length, "boulder")} sent${sent.length ? `, hardest V${Math.max(...sent.map((x) => gradeN(x.grade)))}` : ""}.` : ""}</p></header>
    ${next.length ? `<section class="plain"><h2>Next time</h2><ul class="lines">${next.map((x) => `<li><span>${esc(x.n)}</span><b>${esc(x.t)}</b></li>`).join("")}</ul></section>` : ""}
    <section class="plain"><h2>Up next</h2><ul class="lines"><li><span>${esc(s.title)}</span><b>${when(d)}</b></li></ul></section>
    <div class="alts"><button class="alt" data-act="log" data-v="${l.id}">${icon("right")}<span><b>Look over today's log</b>Fix or delete it</span></button><button class="alt" data-act="extra">${icon("plus")}<span><b>Log something else</b>A session that is not in the plan</span></button></div>`;
}

function viewFinished() {
  const f = (k) => { const t = S.tests.filter((x) => x.key === k).sort((a, b) => (a.date < b.date ? -1 : 1)); return t.length > 1 ? [t[0], t.at(-1)] : null; };
  const rows = [["hc", "l", "One-arm hang, left"], ["hc", "r", "One-arm hang, right"], ["pull", "w", "Two-rep pull-up"]].map(([k, s, n]) => { const p = f(k); return p && Number.isFinite(p[0][s]) && Number.isFinite(p[1][s]) ? `<li><span>${n}</span><b>${wt(p[0][s], true)} to ${wtu(p[1][s], true)}</b></li>` : ""; }).join("");
  return `<header class="hero"><h1>You finished the plan</h1><p class="lede">${roundLogs().length} sessions. Take a full week off before you start anything hard.</p></header>${rows ? `<section class="plain"><h2>Start to finish</h2><ul class="lines">${rows}</ul></section>` : ""}<button class="btn big" data-act="again">Go again from week 1</button><p class="quiet">Your history stays.</p>${ledBoard(null)}`;
}

function sideNumbers() {
  const hc = P.latestTest(S.tests, "hc"), pu = P.latestTest(S.tests, "pull");
  if (!hc && !pu) return "";
  return `<section class="numbers">${hc ? `<div><span>One-arm hang</span><b>${wt(hc.l, true)} / ${wtu(hc.r, true)}</b><small>left / right, 0 is no help</small></div>` : ""}${pu ? `<div><span>Two-rep pull-up</span><b>${wtu(pu.w, true)}</b><small>${num(P.pctBW(pu.w, pu.bw), 0)}% of bodyweight, goal ${S.pullGoal}%</small></div>` : ""}</section>`;
}

// --------------------------------------------------------------------- session

function viewSession() {
  const A = S.active, s = sessionBlocks(A), live = s.blocks.filter((b) => !b.dropped), n = live.filter(isDone).length;
  return `<div class="session"><header class="hero"><p class="where">${place(byId(A.sid))}</p><h1>${esc(s.title)}</h1>
      <div class="progress" role="img" aria-label="${n} of ${live.length} exercises done">${live.map((b) => `<i class="${isDone(b) ? "on" : A.open === b.id ? "cur" : ""}"></i>`).join("")}</div>
      <p class="facts"><span id="elapsed">${elapsed()}</span><span>${n} of ${live.length} done</span></p></header>
    <div class="exs">${s.blocks.map(exCard).join("")}</div>
    <button class="btn big" data-act="finish">Finish session</button>
    <button class="btn ghost wide" data-act="abandon">Leave without saving</button></div>`;
}
const elapsed = () => { const m = Math.max(0, Math.floor((Date.now() - S.active.start) / 60000)); return m < 1 ? "Just started" : m >= 300 ? "Started a while ago" : `${m} min in`; };

function exCard(b) {
  if (b.dropped) return `<section class="ex dropped"><div class="ex-head"><span class="ring"></span><span class="ex-t"><b>${esc(b.name)}</b><span>${esc(b.dropped)}</span></span></div></section>`;
  const open = S.active.open === b.id, ok = isDone(b), x = S.active.ex[b.id];
  const p = ok ? 1 : b.kind === "climb" ? (b.count ? climbsIn(S.active.id).length / b.count : 0) : x && b.sets ? setCount(x) / b.sets : 0;
  return `<section class="ex${open ? " open" : ""}${ok ? " ok" : ""}" id="ex-${b.id}">
    <button type="button" class="ex-head" data-act="open" data-v="${b.id}" id="head-${b.id}" aria-expanded="${open}"><span class="ring" style="--p:${p}">${ok ? icon("check", 18) : ""}</span><span class="ex-t"><b>${esc(b.name)}</b><span>${esc(rx(b))}${b.opt ? ". If you have time" : ""}</span>${b.note ? `<mark>${esc(b.note)}</mark>` : ""}</span>${icon("down", 20)}</button>
    ${open ? `<div class="ex-body">${exBody(b)}</div>` : ""}</section>`;
}

function exBody(b) {
  const x = exState(b);
  const how = b.how?.length ? `<ul class="how">${b.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : "";
  if (b.kind === "check") return `<ul class="how">${b.steps.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>${b.how?.length ? `<p class="hint">${b.how.map(esc).join(" ")}</p>` : ""}${okButton(b, x)}`;
  if (b.kind === "drill") return `${how}<div class="row">${restBtn(b)}</div>${okButton(b, x)}`;
  if (b.kind === "test") return `${how}${loads(b, x)}<p class="hint">${testLine(b, x)}</p><div class="row">${restBtn(b)}</div><button class="btn wide" data-act="save-test" data-v="${b.id}">${x.saved ? "Saved. Update it" : "Save result"}</button>`;
  if (b.kind === "climb") return climbBody(b, x, how);
  const timed = b.kind === "hang" || b.kind === "interval", n = setCount(x), total = Math.max(b.sets, x.sets.length);
  const hint = b.noLoad || b.kind === "interval" ? "" : x.from === "last" ? (x.dir > 0 ? "Up a step from last time." : x.dir < 0 ? "Down a step from last time." : "Same as last time.") : x.from === "test" ? "Worked out from your test. Adjust it if the first set feels wrong." : b.sides && !b.abs ? "First time: warm up to a weight that fits. Minus means the pulley takes weight off." : "First time: start light and work up to a weight that fits.";
  return `${how}${b.noLoad || b.kind === "interval" ? "" : loads(b, x) + `<p class="hint">${hint}</p>`}
    ${timed ? `<button class="btn wide" data-act="run" data-v="${b.id}">${icon("play", 18)} ${n && n < b.sets ? `Run from set ${n + 1}` : "Run the timer"}</button><p class="hint">It counts you in, times the rests, and ticks off each ${b.kind === "interval" ? "round" : "set"}.</p>` : ""}
    <div class="sets" role="group" aria-label="${b.kind === "interval" ? "Rounds" : "Sets"}">${Array.from({ length: total }, (_, i) => { const d = x.sets[i]; return `<button type="button" class="set${d ? " on" : ""}" data-act="set" data-v="${b.id}" data-i="${i}" id="set-${b.id}-${i}" aria-pressed="${!!d}" aria-label="${b.kind === "interval" ? "Round" : "Set"} ${i + 1}">${d ? icon("check", 20) : i + 1}</button>`; }).join("")}${b.kind === "interval" || b.easy ? "" : `<button type="button" class="set add" data-act="add-set" data-v="${b.id}" id="add-${b.id}" aria-label="Add a set">${icon("plus", 18)}</button>`}</div>
    ${!timed && !n ? `<p class="hint">Tap a set when you finish it. The ${restName(b.rest)} rest starts by itself.</p>` : ""}
    ${!b.noLoad && b.key && n ? `<div class="feel"><span class="lab">How was the last set?</span>${seg(`feel-${b.id}`, x.feel, [["easy", "Too easy"], ["right", "Right"], ["hard", "Too hard"]])}${x.feel ? `<p class="hint" role="status">Next time: ${esc(nextLine({ ...x, sets: x.sets.filter(Boolean) }, historyOf(b.key), b))}</p>` : ""}</div>` : ""}${isDone(b) ? nextButton() : ""}`;
}
function nextButton() {
  const live = sessionBlocks(S.active).blocks.filter((q) => !q.dropped), i = live.findIndex((q) => q.id === S.active.open);
  const n = live.slice(i + 1).find((q) => !isDone(q)) || live.find((q) => !isDone(q));
  return n ? `<button class="btn wide" data-act="next">Next: ${esc(n.name)}</button>` : "";
}

// e: what was just done. prev: the same exercise in earlier sessions, newest first.
function nextLine(e, prev, block) {
  const b = block || program().flatMap((s) => s.blocks).find((q) => q.key === e.key) || {};
  const n = P.suggestLoad(b, [e, ...prev], [], S.bw, S.unit), s = P.stepLb(b.step, S.unit);
  if (![n.l, n.r, n.w].some(Number.isFinite)) return "add a weight above to get a suggestion";
  const v = b.sides ? `${wt(n.l, !b.abs)} / ${wtu(n.r, !b.abs)}` : wtu(n.w, true);
  return n.dir > 0 ? `${v} (${num(out(s))} more)` : n.dir < 0 ? `${v} (${num(out(s))} less)` : `${v} again`;
}

const okButton = (b, x) => `<button class="btn wide${x.ok ? " ghost" : ""}" data-act="ok" data-v="${b.id}">${x.ok ? "Not done after all" : "Done"}</button>`;
const restBtn = (b) => `<button class="btn ghost" data-act="rest" data-v="${b.rest}">${icon("timer", 18)} Rest ${restName(b.rest)}</button>`;

function loads(b, x) {
  const inc = b.kind === "test" ? (S.unit === "kg" ? 1 : 2.5) : out(P.stepLb(b.step, S.unit));
  const one = (k, label) => stepper(`l-${b.id}-${k}`, label, Number.isFinite(x.load[k]) ? out(x.load[k]) : null, { bind: `load|${b.id}|${k}`, inc, signed: !b.abs, unit: S.unit });
  return `<div class="loads">${b.sides ? one("l", "Left") + one("r", "Right") : one("w", b.key === "pull" || /pull/.test(b.key) ? "Added weight" : "Weight")}${b.reps && b.kind === "load" ? stepper(`l-${b.id}-reps`, "Reps", x.reps, { bind: `reps|${b.id}`, inc: 1 }) : ""}</div>`;
}

function testLine(b, x) {
  const bw = S.bw, p = (v) => (Number.isFinite(v) ? `${num(P.pctBW(v, bw), 0)}%` : "–");
  if (!bw) return `Add your bodyweight in settings to see this as a percentage.`;
  const base = `At ${wtu(bw)} bodyweight`;
  const chg = ` <button type="button" class="link" data-act="bw">Change bodyweight</button>`;
  return b.sides ? `Minus means the pulley takes weight off. ${base}: left ${p(x.load.l)}, right ${p(x.load.r)}.${chg}` : `${base}: ${p(x.load.w)} including you.${chg}`;
}

function climbBody(b, x, how) {
  const cs = climbsIn(S.active.id);
  return `${how}${cs.length ? `<ul class="climbs">${cs.map((c) => `<li class="${c.sent ? "sent" : ""}"><button type="button" class="climb-name" data-act="edit-climb" data-v="${c.id}" id="c-${c.id}"><b>${esc(c.grade)}${c.name ? ` ${esc(c.name)}` : ""}</b><span>${esc([c.style, c.sent && c.tries === 1 ? "first try" : plural(c.tries, "try")].filter(Boolean).join(", "))}</span></button>${c.sent ? `<span class="tag">${icon("check", 16)} Sent</span>` : `<button class="btn small ghost" data-act="try" data-v="${c.id}" data-rest="${b.rest}" id="try-${c.id}">+1 try</button><button class="btn small" data-act="sent" data-v="${c.id}" data-rest="${b.rest}" id="sent-${c.id}">Sent</button>`}</li>`).join("")}</ul>` : ""}
    <div class="row"><button class="btn" data-act="add-climb" data-where="${b.where || "TB2"}">${icon("plus", 18)} Add a boulder</button>${restBtn(b)}</div>
    ${b.tries > 1 && !cs.length ? `<p class="hint">Add a boulder when you start on it, then tap +1 try after each go. Your rest starts by itself.</p>` : ""}
    ${b.count && cs.length >= b.count ? "" : `<button class="btn ghost wide" data-act="ok" data-v="${b.id}">${x.ok ? "Not done after all" : "Done climbing"}</button>`}`;
}

function completeSet(id, i, viaTimer) {
  const A = S.active; if (!A) return;
  const b = sessionBlocks(A).blocks.find((q) => q.id === id); if (!b) return;
  const x = exState(b);
  if (!viaTimer && x.sets[i]) x.sets[i] = null;
  else {
    x.sets[i] = { ...(b.sides ? { l: x.load.l, r: x.load.r } : { w: x.load.w }), ...(b.reps && b.kind === "load" ? { reps: x.reps } : {}) };
    if (!viaTimer && b.rest && setCount(x) < b.sets) startRest(b.rest, b.name);
    else if (!viaTimer && setCount(x) >= b.sets) stopTimer();
  }
  while (x.sets.length && !x.sets.at(-1)) x.sets.pop();
  save();
  if (tab === "today") render();
}

function openNext() {
  const live = sessionBlocks(S.active).blocks.filter((b) => !b.dropped), i = live.findIndex((b) => b.id === S.active.open);
  const n = live.slice(i + 1).find((b) => !isDone(b)) || live.find((b) => !isDone(b));
  S.active.open = n ? n.id : null; save(); render();
  if (n) $(`#ex-${CSS.escape(n.id)}`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

function startSession(sid, outdoor) {
  S.active = { id: uid(), sid, outdoor: !!outdoor, start: Date.now(), check: outdoor ? {} : { ...checkNow() }, open: null, ex: {} };
  S.active.open = sessionBlocks(S.active).blocks.find((b) => !b.dropped)?.id;
  unlockAudio(); save(); go("today"); scrollTo(0, 0);
}
function outdoorSlot() {
  const left = program().filter((s) => !S.done[s.id]), wk = left[0]?.week;
  const inWeek = left.filter((s) => s.week === wk && s.type === "board");
  return ["d", "c", "a", "b"].map((k) => inWeek.find((s) => s.slot === k)).find(Boolean) || left.find((s) => s.type === "board") || left[0];
}

// ------------------------------------------------------------------------ plan

function viewPlan() {
  if (!S.setup) return viewSetup();
  const nx = nextUp(), w = planWeek ?? nx?.week ?? P.WEEKS, ph = P.phaseOf(w), d = dates();
  const ss = program().filter((s) => s.week === w), done = program().filter((s) => S.done[s.id] && !S.done[s.id].skip).length;
  const end = Object.values(d).at(-1);
  return `<header class="hero"><h1>The plan</h1><p class="lede">${done} of ${program().length} sessions done.${end ? ` At this pace you finish on ${day(end, { month: "long", day: "numeric" })}.` : ""}</p></header>
    ${ledBoard(w)}
    <p class="key"><span><i class="led on" style="--z:12px"></i>Done</span><span><i class="led on out" style="--z:12px"></i>Outside</span><span><i class="led next" style="--z:12px"></i>Next</span><span><i class="led" style="--z:8px"></i><i class="led" style="--z:14px"></i>Easier to harder</span></p>
    <section class="week"><div class="week-head"><button class="iconbtn" data-act="week" data-v="${Math.max(1, w - 1)}" ${w === 1 ? "disabled" : ""} aria-label="Previous week" id="wk-prev"><span class="flip">${icon("right")}</span></button><h2>Week ${w}<small>${ph.name}${P.LIGHT_WEEKS.includes(w) ? ", easier week" : ""}</small></h2><button class="iconbtn" data-act="week" data-v="${Math.min(P.WEEKS, w + 1)}" ${w === P.WEEKS ? "disabled" : ""} aria-label="Next week" id="wk-next">${icon("right")}</button></div>
      <div class="about"><p><b>What it is for.</b> ${esc(ph.goal)}</p><p><b>How it should feel.</b> ${esc(ph.feel)}</p></div>
      <ul class="sessions">${ss.map((s) => { const q = S.done[s.id], l = q?.log && S.logs.find((k) => k.id === q.log); const st = q ? (q.skip ? "Skipped" : l ? shortDay(l.date) : "Done") : S.active?.sid === s.id ? "In progress" : when(d[s.id]); return `<li><button data-act="peek" data-v="${s.id}" id="pk-${s.id}" class="${q ? (q.skip ? "skip" : "ok") : nx?.id === s.id ? "next" : ""}"><i class="led ${q ? (q.skip ? "skip" : q.outdoor ? "on out" : "on") : nx?.id === s.id ? "next" : ""}" style="--z:16px"></i><span><b>${esc(q?.outdoor ? "Climbed outside" : s.title)}</b><small>${esc(s.aim)}</small></span><em>${st}</em></button></li>`; }).join("")}</ul></section>`;
}

function peekSheet(id) {
  const s = byId(id), q = S.done[id], l = q?.log && S.logs.find((k) => k.id === q.log);
  if (l) return logSheet(l.id);
  sheet(`<h2>${esc(s.title)}</h2><p class="lede">${esc(s.aim)} About ${s.min} minutes, ${effortWord(s.rpe).toLowerCase()}.</p>
    <ul class="preview">${s.blocks.map((b) => `<li><b>${esc(b.name)}</b><span>${esc(rx(b))}${b.opt ? " <small>If you have time</small>" : ""}</span></li>`).join("")}</ul>
    ${q?.skip ? `<button class="btn wide" data-act="unskip" data-v="${id}">Put it back in the plan</button>` : S.active ? "" : `<button class="btn wide" data-act="pick" data-v="${id}">Do this one next</button><button class="btn ghost wide" data-act="skip" data-v="${id}">Skip it</button>`}`);
}

function chooseSheet() {
  const nx = nextUp(), wk = nx.week, ss = program().filter((s) => s.week === wk && !S.done[s.id]);
  sheet(`<h2>What do you want to do?</h2><p class="lede">Left in week ${wk}. If you are short on time this week, do the top one and let the bottom ones go.</p>
    <ul class="sessions">${ss.map((s) => `<li><button data-act="pick" data-v="${s.id}"><span><b>${esc(s.title)}</b><small>${esc(s.aim)}</small></span><em>${s.min} min</em></button></li>`).join("")}</ul>
    <button class="btn ghost wide" data-act="skip" data-v="${nx.id}">Skip ${esc(nx.title)}</button><button class="btn ghost wide" data-act="extra">Log something that is not in the plan</button>`);
}

// -------------------------------------------------------------------- progress

function viewProgress() {
  if (!S.setup) return viewSetup();
  const sents = S.climbs.filter((c) => c.sent), hard = (w) => { const g = sents.filter((c) => c.where === w).map((c) => gradeN(c.grade)); return g.length ? `V${Math.max(...g)}` : "–"; };
  const t = (k) => P.latestTest(S.tests, k), first = (k) => S.tests.filter((x) => x.key === k).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  const diff = (k, s) => { const a = first(k), b = t(k); return a && b && a.id !== b.id && Number.isFinite(a[s]) && Number.isFinite(b[s]) ? `${wt(b[s] - a[s], true)} ${S.unit} since ${shortDay(a.date)}` : ""; };
  const hc = t("hc"), pu = t("pull");
  const arm = (s, n) => `<div class="tile"><span>One-arm hang, ${n}</span><b>${hc && Number.isFinite(hc[s]) ? wtu(hc[s], true) : "–"}</b><small>${hc && Number.isFinite(hc[s]) ? `${hc[s] >= 0 ? "Full bodyweight. Goal reached" : `${num(P.pctBW(hc[s], hc.bw), 0)}% of bodyweight`}${diff("hc", s) ? `. ${diff("hc", s)}` : ""}` : "Goal is 0: no help from the pulley"}</small></div>`;
  return `<header class="hero"><h1>Progress</h1></header>
    <section class="tiles">${arm("l", "left")}${arm("r", "right")}
      <div class="tile"><span>Two-rep pull-up</span><b>${pu ? `${num(P.pctBW(pu.w, pu.bw), 0)}%` : "–"}</b><small>${pu ? `${wtu(pu.w, true)} on you. Goal ${S.pullGoal}%${diff("pull", "w") ? `. ${diff("pull", "w")}` : ""}` : `Goal is ${S.pullGoal}% of bodyweight`}</small></div>
      <div class="tile"><span>Hardest send</span><b>${hard("TB2")}</b><small>On the Tension Board. Outside: ${hard("Outside")}</small></div></section>
    <div class="cards">
      <section class="card"><div class="card-head"><h2>Strength</h2>${strengthSelect()}</div><div id="ch-strength"></div><button class="btn small ghost" data-act="add-test">Add a test result</button></section>
      <section class="card"><div class="card-head"><h2>Sends by grade</h2></div><div id="ch-sends"></div></section>
      <section class="card"><div class="card-head"><h2>Styles</h2></div>${stylesTable()}</section>
      <section class="card"><div class="card-head"><h2>Training load</h2></div><div id="ch-load"></div></section>
      ${projectsCard()}
      <section class="card wide"><div class="card-head"><h2>History</h2><button class="btn small ghost" data-act="extra">Log a session</button></div>${historyList()}</section>
    </div>`;
}

function strengthSeries() {
  const o = {};
  const add = (key, name, sides, pts) => { if (pts.length) o[key] = { name, sides, pts }; };
  add("test-hc", "One-arm hang test", true, S.tests.filter((t) => t.key === "hc")); add("test-open", "Open hand test", true, S.tests.filter((t) => t.key === "open")); add("test-pull", "Pull-up test", false, S.tests.filter((t) => t.key === "pull"));
  const names = { hc: "One-arm hangs, training", open: "Open hand, training", rep: "Repeaters", pull6: "Pull-ups, sets of 6", pull3: "Pull-ups, sets of 3", push8: "Dips or press, sets of 8", push5: "Dips or press, sets of 5", lock: "Lock-offs", pinch: "Pinch lifts", split: "Split squats" };
  for (const [k, n] of Object.entries(names)) {
    const h = historyOf(k).map((e) => { const best = (s) => { const v = e.sets.map((q) => q[s]).filter(Number.isFinite); return v.length ? Math.max(...v) : null; }; return { date: e.date, bw: e.bw, l: best("l"), r: best("r"), w: best("w") }; });
    add(k, n, ["hc", "open", "lock", "pinch"].includes(k), h.filter((p) => Number.isFinite(p.l) || Number.isFinite(p.r) || Number.isFinite(p.w)));
  }
  return o;
}
function strengthPick() {
  const o = strengthSeries(), ks = Object.keys(o);
  if (strengthKey && o[strengthKey]) return strengthKey;
  return ks.find((k) => o[k].pts.length > 1) || ks[0] || null;
}
const strengthSelect = () => { const o = strengthSeries(), p = strengthPick(); return p ? `<select id="strength-key" aria-label="Exercise">${Object.entries(o).map(([k, v]) => `<option value="${k}" ${k === p ? "selected" : ""}>${v.name}</option>`).join("")}</select>` : ""; };

function stylesTable() {
  const s = styleStats(), weak = weakStyles();
  if (!s.some((x) => x.n)) return `<p class="empty">Log boulders with a style and this shows which kinds hold you back.</p>`;
  return `<table class="styles"><thead><tr><th>Style</th><th>Hardest</th><th>Sent</th></tr></thead><tbody>${s.map((x) => `<tr><td>${x.name}${weak.includes(x.name) ? ' <span class="tag warn">Work on this</span>' : ""}</td><td>${x.best === null ? "–" : `V${x.best}`}</td><td>${x.n ? `${x.sent} of ${x.n}` : "–"}</td></tr>`).join("")}</tbody></table>`;
}

function projects() {
  const m = {};
  for (const c of S.climbs) { if (!c.name) continue; const k = c.name.trim().toLowerCase() + c.where; (m[k] ||= { name: c.name, grade: c.grade, where: c.where, style: c.style, tries: 0, days: new Set(), sent: false, last: "", note: "" }); const p = m[k]; p.tries += c.tries; p.days.add(c.date); p.sent ||= c.sent; if (c.date >= p.last) { p.last = c.date; if (c.note) p.note = c.note; } }
  return Object.values(m).sort((a, b) => (a.last < b.last ? 1 : -1));
}
function projectsCard() {
  const p = projects().filter((x) => !x.sent);
  return `<section class="card wide"><div class="card-head"><h2>Projects</h2></div>${p.length ? `<ul class="lines tall">${p.slice(0, 8).map((x) => `<li><span><b>${esc(x.grade)} ${esc(x.name)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ""}</span><em>${plural(x.tries, "try")}, ${plural(x.days.size, "day")}</em></li>`).join("")}</ul>` : '<p class="empty">Boulders you have named and not sent yet show up here, with your notes.</p>'}</section>`;
}

function historyList() {
  const ls = [...S.logs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.start - a.start));
  if (!ls.length) return '<p class="empty">Your sessions will be listed here.</p>';
  return `<ul class="sessions">${ls.slice(0, historyShown).map((l) => { const c = climbsIn(l.id), n = c.filter((x) => x.sent).length; return `<li><button data-act="log" data-v="${l.id}" id="lg-${l.id}"><span><b>${esc(l.title)}</b><small>${l.minutes} min, effort ${l.rpe}${c.length ? `, ${n} of ${c.length} sent` : ""}${l.notes ? `. ${esc(l.notes.slice(0, 80))}` : ""}</small></span><em>${shortDay(l.date)}</em></button></li>`; }).join("")}</ul>${ls.length > historyShown ? '<button class="btn ghost wide" data-act="more">Show more</button>' : ""}`;
}

const cssVar = (n) => `var(${n})`;
function drawCharts() {
  const s = $("#ch-strength");
  if (!s) return;
  const all = strengthSeries(), k = strengthPick();
  if (!k) s.innerHTML = '<p class="empty">Your first test puts a point here.</p>';
  else {
    const d = all[k], o = P.dayDiff.bind(null, "2020-01-01"), f = (v, full) => `${num(out(v), full ? 1 : 0)}${full ? " " + S.unit : ""}`;
    const pts = (sd) => d.pts.filter((p) => Number.isFinite(p[sd])).map((p) => ({ x: o(p.date), v: p[sd], date: p.date })).sort((a, b) => a.x - b.x).filter((p, i, a) => i === a.length - 1 || a[i + 1].x !== p.x);
    const series = d.sides ? [{ name: "Left", color: cssVar("--c1"), points: pts("l") }, { name: "Right", color: cssVar("--c2"), points: pts("r") }] : [{ name: d.name, color: cssVar("--c1"), points: pts("w") }];
    const body = document.createElement("div");
    s.replaceChildren();
    if (d.sides) s.insertAdjacentHTML("beforeend", '<p class="legend"><span><i style="background:var(--c1)"></i>Left</span><span><i style="background:var(--c2)"></i>Right</span></p>');
    s.append(body);
    const goalW = S.bw ? S.bw * (S.pullGoal / 100 - 1) : null;
    const ref = k === "hc" || k === "test-hc" || k === "test-open" || k === "open" ? { v: 0, name: "No help" } : k === "test-pull" && goalW ? { v: goalW, name: `Goal ${S.pullGoal}%` } : null;
    lineChart(body, { series, ref, fmt: f, dateFmt: shortDay, label: `${d.name} over time, in ${S.unit}` });
    if (series[0].points.length < 2) s.insertAdjacentHTML("beforeend", '<p class="hint">One point so far. The line starts with the next one.</p>');
  }
  const sents = S.climbs.filter((c) => c.sent), g = $("#ch-sends");
  if (!sents.length) g.innerHTML = '<p class="empty">Sends you log show up here, board and rock apart.</p>';
  else {
    const ns = sents.map((c) => gradeN(c.grade)), lo = Math.min(...ns), hi = Math.max(...ns, lo + 4), cats = Array.from({ length: hi - lo + 1 }, (_, i) => `V${lo + i}`);
    const cnt = (fn) => cats.map((c) => sents.filter((q) => q.grade === c && fn(q)).length);
    g.innerHTML = '<p class="legend"><span><i style="background:var(--c1)"></i>Board and gym</span><span><i style="background:var(--c2)"></i>Outside</span></p><div></div>';
    columnChart(g.lastElementChild, { cats, series: [{ name: "Board and gym", color: cssVar("--c1"), values: cnt((q) => q.where !== "Outside") }, { name: "Outside", color: cssVar("--c2"), values: cnt((q) => q.where === "Outside") }], fmt: (v) => num(v, 0), label: "Sends by grade", empty: 3 });
  }
  const box = $("#ch-load");
  if (!S.logs.length) box.innerHTML = '<p class="empty">Minutes times effort, added up each week. Useful for spotting a big jump.</p>';
  else {
    const mon = P.addDays(today(), -((P.parse(today()).getDay() + 6) % 7)), W = 10, wk = Array.from({ length: W }, (_, i) => P.addDays(mon, (i - W + 1) * 7));
    const v = wk.map((a) => S.logs.filter((l) => l.date >= a && l.date < P.addDays(a, 7)).reduce((q, l) => q + l.minutes * l.rpe, 0));
    box.innerHTML = "<div></div>";
    columnChart(box.firstElementChild, { cats: wk.map((d, i) => (i === W - 1 ? "Now" : i % 3 === 0 ? shortDay(d) : "")), series: [{ name: "Load", color: cssVar("--c1"), values: v }], fmt: (x) => num(x, 0), label: "Training load by week", tipHead: (i) => `Week of ${shortDay(wk[i])}`, empty: 100 });
    const past = v.slice(-5, -1).filter(Boolean), avg = past.length ? past.reduce((a, b) => a + b, 0) / past.length : 0;
    box.insertAdjacentHTML("beforeend", `<p class="hint">Minutes times effort. ${avg ? `This week ${num(v.at(-1), 0)} so far, against about ${num(avg, 0)} in recent weeks.` : ""} A big jump is worth noticing, but no number here can predict an injury.</p>`);
  }
}

// ---------------------------------------------------------------------- sheets

function sheet(html, keep) {
  const d = $("#sheet"), at = d.scrollTop, focus = document.activeElement?.id;
  $("#sheet-body").innerHTML = html;
  if (!d.open) { d.showModal(); d.focus(); }
  d.scrollTop = keep ? at : 0;
  if (keep && focus) document.getElementById(focus)?.focus({ preventScroll: true });
}
const closeSheet = () => $("#sheet").open && $("#sheet").close();

let draft = null;
function climbSheet(c, keep) {
  draft = c;
  const names = projects().filter((p) => !p.sent && p.where === c.where).slice(0, 5), edit = S.climbs.some((k) => k.id === c.id);
  sheet(`<h2>${edit ? "Edit boulder" : "Add a boulder"}</h2><form id="climb-form">
    ${!edit && names.length ? `<div class="field"><span class="lab">Back to a project</span><div class="chips">${names.map((p, i) => `<button type="button" data-act="use-project" data-v="${i}">${esc(p.grade)} ${esc(p.name)}</button>`).join("")}</div></div>` : ""}
    <div class="field"><span class="lab">Where</span>${seg("c-where", c.where, [["TB2", "Board"], ["Gym", "Gym wall"], ["Outside", "Outside"]])}</div>
    <div class="field"><span class="lab">Grade</span><div class="chips grades" role="group" aria-label="Grade">${P.GRADES.map((g) => `<button type="button" data-act="c-grade" data-v="${g}" id="cg-${g}" aria-pressed="${c.grade === g}">${g}</button>`).join("")}</div></div>
    <div class="field"><span class="lab">Style</span><div class="chips" role="group" aria-label="Style">${P.STYLES.map((g, i) => `<button type="button" data-act="c-style" data-v="${g}" id="cs-${i}" aria-pressed="${c.style === g}">${g}</button>`).join("")}</div></div>
    <div class="field two"><div>${stepper("f-tries", "Tries", c.tries, { bind: "tries", inc: 1 })}</div><div><span class="lab">Sent?</span>${seg("c-sent", c.sent, [["true", "Yes"], ["false", "Not yet"]])}</div></div>
    <div class="field"><label for="f-name">Name</label><input id="f-name" autocomplete="off" value="${esc(c.name)}" placeholder="Name it to track it as a project"></div>
    <div class="field"><label for="f-cnote">Notes</label><textarea id="f-cnote" rows="2" placeholder="Beta, high point, what stopped you">${esc(c.note)}</textarea></div>
    <button class="btn big" type="submit">Save</button>${edit ? `<button type="button" class="btn ghost wide" data-act="del-climb" data-v="${c.id}">Delete</button>` : ""}</form>`, keep);
  $(`#cg-${c.grade}`)?.scrollIntoView({ block: "nearest", inline: "center" });
}
const readDraft = () => { draft.name = $("#f-name")?.value.trim() || ""; draft.note = $("#f-cnote")?.value.trim() || ""; };

let fin = null;
function finishSheet() {
  const A = S.active, s = sessionBlocks(A), mins = Math.round((Date.now() - A.start) / 60000);
  fin = { minutes: mins >= 5 && mins < 300 ? mins : s.min, rpe: null, date: P.iso(new Date(A.start)), kind: "plan" };
  const late = s.blocks.filter((b) => !b.dropped && !b.opt && !isDone(b));
  sheet(`<h2>Finish session</h2>${late.length ? `<p class="hint">Not ticked off: ${late.map((b) => esc(b.name)).join(", ")}. That is fine if you meant it.</p>` : ""}${finFields()}`);
}
function extraSheet() {
  fin = { minutes: 90, rpe: null, date: today(), kind: "extra", title: "Climbed outside" };
  sheet(`<h2>Log a session</h2><p class="lede">This does not count as one of the plan's sessions.</p><div class="field"><span class="lab">What</span>${seg("x-title", fin.title, [["Climbed outside", "Outside"], ["Gym climbing", "Gym"], ["Other training", "Other"]])}</div>${finFields()}`);
}
const RPE = ["", "Nothing", "Very easy", "Easy", "Comfortable", "Some work", "Working", "Tiring", "Hard", "Very hard", "Everything I had"];
const finFields = (notes = "") => `<form id="finish-form"><div class="field"><span class="lab">How hard was the whole session?</span><div class="rpe" role="group" aria-label="Effort from 1 to 10">${RPE.slice(1).map((n, i) => `<button type="button" data-act="rpe" data-v="${i + 1}" id="rpe-${i + 1}" aria-label="${i + 1}, ${n}" aria-pressed="${fin.rpe === i + 1}">${i + 1}</button>`).join("")}</div><p class="hint" id="rpe-word" role="status">${fin.rpe ? RPE[fin.rpe] : "1 is nothing, 10 is everything you had."}</p></div>
  <div class="field two"><div>${stepper("f-min", "Minutes", fin.minutes, { bind: "minutes", inc: 5 })}</div><div><label for="f-date">Date</label><input id="f-date" type="date" max="${today()}" value="${fin.date}"></div></div>
  <div class="field"><label for="f-notes">Notes</label><textarea id="f-notes" rows="3" placeholder="Fingers, skin, what worked">${esc(notes)}</textarea></div>
  <button class="btn big" type="submit">Save</button></form>`;

function saveFinish() {
  const minutes = Math.round(fin.minutes), notes = $("#f-notes").value.trim(), date = $("#f-date").value || today();
  if (!fin.rpe) { $("#rpe-word").textContent = "Pick a number first."; $("#rpe-word").classList.add("err"); return $("#rpe-1").focus(); }
  if (!(minutes > 0)) return $("#f-min").focus();
  if (fin.kind === "edit") Object.assign(S.logs.find((l) => l.id === fin.id), { minutes, notes, date, rpe: fin.rpe });
  else if (fin.kind === "extra") S.logs.push({ id: uid(), sid: null, round: S.round, date, start: Date.now(), title: fin.title, minutes, rpe: fin.rpe, notes, bw: S.bw, ex: {} });
  else {
    const A = S.active, s = sessionBlocks(A), ex = {};
    for (const [k, x] of Object.entries(A.ex)) { const sets = x.sets.filter(Boolean); if (sets.length) ex[k] = { key: x.key, name: x.name, sets, feel: x.feel }; }
    S.logs.push({ id: A.id, sid: A.sid, round: S.round, date, start: A.start, title: A.outdoor ? "Climbed outside" : s.title, outdoor: A.outdoor, minutes, rpe: fin.rpe, notes, bw: S.bw, check: A.check, ex });
    for (const c of S.climbs) if (c.log === A.id) c.date = date;
    for (const t of S.tests) if (t.log === A.id) t.date = date;
    S.done[A.sid] = { log: A.id, ...(A.outdoor ? { outdoor: true } : {}) };
    S.active = null; S.pick = null; planWeek = null; stopTimer();
  }
  save(); closeSheet(); render(); scrollTo(0, 0);
  if (fin.kind !== "plan") toast("Saved");
}

// For a test done late, or outside a test session.
let late = null;
function testSheet(key = "hc", keep) {
  const last = P.latestTest(S.tests, key);
  late = { key, l: last?.l ?? null, r: last?.r ?? null, w: last?.w ?? null };
  const one = (k, label) => stepper(`lt-${k}`, label, Number.isFinite(late[k]) ? out(late[k]) : null, { bind: `late|${k}`, inc: S.unit === "kg" ? 1 : 2.5, signed: true, unit: S.unit });
  sheet(`<h2>Add a test result</h2><form id="test-form"><div class="field"><span class="lab">Test</span>${seg("late-key", key, [["hc", "Half crimp"], ["open", "Open hand"], ["pull", "Pull-up"]])}</div>
    <div class="loads">${key === "pull" ? one("w", "Added weight") : one("l", "Left") + one("r", "Right")}</div><p class="hint">${key === "pull" ? "The most you added for two clean reps." : "One arm, 20 mm edge, 7 seconds. Minus means the pulley takes weight off."}</p>
    <div class="field"><label for="lt-date">Date</label><input id="lt-date" type="date" max="${today()}" value="${today()}"></div>
    <button class="btn big" type="submit">Save</button></form>`, keep);
}

function logSheet(id) {
  const l = S.logs.find((k) => k.id === id), c = climbsIn(id), t = S.tests.filter((k) => k.log === id);
  fin = { kind: "edit", id, minutes: l.minutes, rpe: l.rpe, date: l.date };
  const setText = (e) => { const f = e.sets.map((s) => (Number.isFinite(s.w) ? `${wt(s.w, true)}${s.reps ? ` × ${s.reps}` : ""}` : Number.isFinite(s.l) || Number.isFinite(s.r) ? `${wt(s.l, true)} / ${wt(s.r, true)}` : "")).filter(Boolean); return f.length ? `${plural(e.sets.length, "set")}: ${[...new Set(f)].join(", ")} ${S.unit}` : plural(e.sets.length, e.key ? "set" : "round"); };
  const names = { hc: "One-arm hang, half crimp", open: "One-arm hang, open hand", pull: "Two-rep pull-up" };
  const lines = [...t.map((k) => [names[k.key], Number.isFinite(k.w) ? wtu(k.w, true) : `${wt(k.l, true)} / ${wtu(k.r, true)}`]), ...Object.values(l.ex || {}).map((e) => [e.name, setText(e)]), ...c.map((k) => [`${k.grade} ${k.name || k.style || ""}`, `${k.sent ? "Sent, " : ""}${plural(k.tries, "try")}`])];
  sheet(`<h2>${esc(l.title)}</h2><p class="lede">${day(l.date, { weekday: "long", month: "long", day: "numeric" })}</p>${lines.length ? `<ul class="lines">${lines.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join("")}</ul>` : ""}${finFields(l.notes)}<button class="btn ghost wide danger" data-act="del-log" data-v="${id}">Delete this session</button>`);
}

function settingsSheet(keep) {
  sheet(`<h2>Settings</h2><form id="settings-form">${settingsFields(S)}
    <div class="field"><span class="lab">Look</span>${seg("theme", S.theme, [["auto", "Match device"], ["light", "Light"], ["dark", "Dark"]])}</div>
    <div class="field"><span class="lab">Timer sound and buzz</span>${seg("sound", S.sound, [["true", "On"], ["false", "Off"]])}</div>
    <button class="btn big" type="submit">Done</button></form>
    ${accountBox()}
    <section class="plain"><h2>Backup</h2><p class="hint">A file with your whole log, to keep or to move by hand.${S.lastBackup ? ` Last saved ${shortDay(S.lastBackup)}.` : ""}</p>
      <div class="row"><button class="btn ghost" data-act="export">Save a backup</button><button class="btn ghost" data-act="import">Open a backup</button></div>
      <button class="btn ghost wide danger" data-act="again">Restart the plan from week 1</button></section>`, keep === true);
}

function accountBox() {
  const y = syncState();
  if (y.is === "off") return `<section class="plain"><h2>Phone and computer</h2><p class="hint">Sign in to keep one log on all your devices. Until then everything stays on this one.</p><button type="button" class="btn ghost wide" data-act="sign-in">Sign in with Google</button></section>`;
  return `<section class="plain"><h2>Phone and computer</h2><ul class="lines"><li><span>${esc(y.name || "Signed in")}<small>${esc(y.email)}</small></span><b id="sync-line">${SYNC_WORD[y.is]}</b></li></ul>
    <div class="row">${y.is === "error" ? '<button type="button" class="btn ghost" data-act="sync-retry">Try again</button>' : ""}${y.is === "out" ? '<button type="button" class="btn ghost" data-act="sign-in">Sign in again</button>' : ""}<button type="button" class="btn ghost" data-act="sign-out">Sign out</button></div></section>`;
}
const SYNC_WORD = { ok: "Synced", wait: "Syncing", offline: "Offline, will sync later", error: "Not syncing", out: "Signed out" };

function signInSheet() {
  sheet(`<h2>One log on every device</h2><p class="lede">Sign in with the same Google account on your phone and computer, and both show the same plan and log.</p><div id="gbtn" class="gbtn" role="status">Loading Google sign-in</div><p class="hint">Your log is stored under your account, and nobody else who signs in can see it. The app keeps working without a connection and catches up later.</p>`);
  googleButton($("#gbtn"));
}

// Someone else's log is on this device. Never mix two people's logs.
function otherAccount(u) {
  return new Promise((done) => {
    let yes = false;
    sheet(`<h2>Switch to ${esc(u.email)}?</h2><p class="lede">This device has the log of ${esc(S.sync.email || "another account")}. Switching shows the other account's log here instead.</p><button class="btn big" id="do-switch">Switch account</button><button class="btn ghost wide" data-act="close">Cancel</button>`);
    $("#do-switch").onclick = () => {
      yes = true; stopTimer();
      try { localStorage.setItem(KEY + "_before_switch", JSON.stringify(S)); } catch { /* full */ }
      S = { ...fresh(), theme: S.theme, sound: S.sound }; save(); closeSheet(); render();
    };
    $("#sheet").addEventListener("close", () => done(yes), { once: true });
  });
}

function timerSheet() {
  sheet(`<h2>Timer</h2><div class="field"><span class="lab">Rest</span><div class="chips">${[60, 90, 120, 180, 240, 300, 360].map((s) => `<button type="button" data-act="rest" data-v="${s}">${s % 60 ? mmss(s) : s / 60 + " min"}</button>`).join("")}</div></div>
    <div class="field"><span class="lab">Hangs</span><ul class="sessions">${QUICK.map((q, i) => `<li><button data-act="quick" data-v="${i}"><span><b>${q.name}</b><small>${q.sub}</small></span>${icon("play", 18)}</button></li>`).join("")}</ul></div>`);
}
const QUICK = [
  { name: "Repeaters", sub: "4 sets of 6 × 7 seconds, 3 minutes rest", b: { sets: 4, on: 7, off: 3, reps: 6, rest: 180 } },
  { name: "One-arm hangs", sub: "4 sets of 7 seconds an arm", b: { sets: 4, on: 7, off: 0, reps: 1, rest: 150, sides: true } },
  { name: "Fast finger pulls", sub: "4 sets of 3 × 3 seconds a hand", b: { sets: 4, on: 3, off: 12, reps: 3, rest: 120, sides: true } },
  { name: "Easy hangs", sub: "10 seconds on, 50 off, 10 times", b: P.EASY_HANGS },
  { name: "Board intervals", sub: "A boulder every 2:30, 12 rounds", every: { sets: 12, every: 150 } },
];

// ---------------------------------------------------------------------- render

const VIEWS = { today: viewToday, plan: viewPlan, progress: viewProgress, guide: () => GUIDE };
// One bad record must never lock you out of your log.
const BROKEN = `<header class="hero"><h1>This screen did not open</h1><p class="lede">Something saved on this device could not be shown. Your log is still here. Save a backup first, then try opening an older one in Settings.</p></header><button class="btn big" data-act="export">Save a backup</button><button class="btn ghost wide" data-act="settings">Open settings</button>`;
function render() {
  const v = $("#view"), keep = document.activeElement?.id, inView = v.contains(document.activeElement);
  try { v.innerHTML = VIEWS[tab](); } catch (e) { console.error(e); v.innerHTML = BROKEN; }
  v.dataset.tab = tab;
  if (inView && keep) document.getElementById(keep)?.focus({ preventScroll: true });
  $$("[data-tab-btn]").forEach((b) => (b.dataset.tabBtn === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  const dark = S.theme === "dark" || (S.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $('meta[name="theme-color"]').content = dark ? "#0c1117" : "#eef1f4";
  if (tab === "progress" && S.setup) try { drawCharts(); } catch (e) { console.error(e); }
}
function go(t) {
  const moved = t !== tab;
  tab = t; if (moved) planWeek = null;
  if (location.hash.slice(1) !== t) history.pushState(null, "", "#" + t);
  render(); if (moved) scrollTo(0, 0);
}

function drawTimer(v) {
  const dock = $("#dock"), b = $("#big");
  document.body.classList.toggle("has-dock", !!v);
  if (!v) { dock.hidden = true; b.hidden = true; big = false; return; }
  dock.hidden = big; b.hidden = !big;
  const t = v.over ? (v.single ? `+${mmss(v.late)}` : "Done") : v.left >= 60 ? mmss(v.left) : String(v.left);
  b.classList.toggle("short", t.length < 3);
  const label = v.over ? (v.single ? "Rest is over" : v.title) : v.paused ? "Paused" : v.side ? `${v.label}, ${v.side.toLowerCase()}` : v.label;
  const sub = v.over ? (v.single ? "Go when you are ready" : "All sets finished") : v.sub || (v.title === label ? "" : v.title) || "";
  const mode = v.over ? "over" : v.long ? (v.s - v.left < 1 ? "work" : "rest") : v.t;
  for (const [root, k] of [[dock, "dk"], [b, "bg"]]) { root.dataset.t = mode; $(`#${k}-time`).textContent = t; $(`#${k}-label`).textContent = label; $(`#${k}-sub`).textContent = sub; root.style.setProperty("--f", v.frac); $(`#${k}-pause`).innerHTML = icon(v.paused ? "play" : "pause", 24); $(`#${k}-pause`).setAttribute("aria-label", v.paused ? "Resume" : "Pause"); $(`#${k}-pause`).hidden = v.over; }
  $("#bg-next").textContent = v.over || !v.next ? "" : `Then ${v.next.label.toLowerCase()}${v.next.side ? `, ${v.next.side.toLowerCase()}` : ""}, ${v.next.s >= 60 ? mmss(v.next.s) : `${v.next.s} s`}`;
  $("#bg-skip").hidden = v.over; $("#bg-stop").textContent = v.over ? "Close" : "Stop"; $("#dk-add").hidden = v.over || v.t !== "rest";
  if (v.over && !v.single && v.late > 4) stopTimer();
}

// --------------------------------------------------------------------- actions

const readSettings = () => {
  const bw = parseFloat(String($("#f-bw").value).replace(",", "."));
  // Only when it was really changed, so switching lb and kg back and forth never drifts.
  if (!S.bw || $("#f-bw").value !== num(out(S.bw))) S.bw = bw > 0 ? into(bw) : S.setup ? S.bw : null; // clearing the box later keeps the last weight
  S.level = +$("#f-level").value; S.startDate = $("#f-start").value || today();
};
const reform = () => { readSettings(); save(); if ($("#settings-form")) settingsSheet(true); else render(); };
const arm = (btn, label) => { if (btn.dataset.sure) return true; btn.dataset.sure = 1; btn.textContent = label; setTimeout(() => { delete btn.dataset.sure; }, 5000); return false; };

const ACT = {
  unit: (v) => { readSettings(); S.unit = v; save(); $("#settings-form") ? settingsSheet(true) : render(); },
  rhythm: (v) => { S.rhythm.type = v; reform(); }, dow: (v) => { const d = S.rhythm.days, n = +v; S.rhythm.days = d.includes(n) ? d.filter((x) => x !== n) : [...d, n].sort(); reform(); },
  perWeek: (v) => { S.perWeek = +v; reform(); }, pullGoal: (v) => { S.pullGoal = +v; reform(); },
  theme: (v) => { S.theme = v; reform(); render(); }, sound: (v) => { S.sound = v === "true"; reform(); },
  fingers: (v) => { S.check = { ...checkNow(), date: today(), fingers: v }; save(); render(); }, energy: (v) => { S.check = { ...checkNow(), date: today(), energy: v }; save(); render(); },
  start: (v) => startSession(v), "start-out": () => { closeSheet(); startSession(outdoorSlot().id, true); }, choose: chooseSheet, extra: extraSheet,
  pick: (v) => { S.pick = v; save(); closeSheet(); go("today"); scrollTo(0, 0); },
  skip: (v) => { S.done[v] = { skip: true }; if (S.pick === v) S.pick = null; save(); closeSheet(); render(); toast(`Skipped ${byId(v).title}`, () => { delete S.done[v]; save(); render(); }); },
  unskip: (v) => { delete S.done[v]; save(); closeSheet(); render(); },
  habit: (v) => { const h = (S.habits[today()] ||= {}); h[v] = !h[v]; save(); render(); },
  "easy-timer": () => { big = true; startTimer(P.hangSteps(P.EASY_HANGS), "Easy hangs", { habit: "hangs", date: today() }); },
  open: (v) => { S.active.open = S.active.open === v ? null : v; save(); render(); },
  ok: (v) => { const b = sessionBlocks(S.active).blocks.find((q) => q.id === v), x = exState(b); x.ok = !x.ok; save(); x.ok ? openNext() : render(); },
  set: (v, el) => completeSet(v, +el.dataset.i), next: openNext, "add-set": (v) => { const b = sessionBlocks(S.active).blocks.find((q) => q.id === v), x = exState(b); completeSet(v, Math.max(b.sets, x.sets.length)); },
  run: (v) => { const b = sessionBlocks(S.active).blocks.find((q) => q.id === v), n = setCount(exState(b)), from = n < b.sets ? n : 0; save(); big = true; startTimer(b.kind === "interval" ? P.intervalSteps(b, from) : P.hangSteps(b, from), b.name, { log: S.active.id, b: v }); },
  rest: (v) => { closeSheet(); startRest(+v); }, quick: (v) => { closeSheet(); big = true; const q = QUICK[v]; startTimer(q.every ? P.intervalSteps(q.every) : P.hangSteps(q.b), q.name, null); },
  "save-test": (v) => {
    const b = sessionBlocks(S.active).blocks.find((q) => q.id === v), x = exState(b), has = ["l", "r", "w"].some((k) => Number.isFinite(x.load[k]));
    if (!has) return toast("Enter a weight first. 0 means bodyweight.");
    if (!S.bw) return bwSheet();
    S.tests = S.tests.filter((t) => !(t.log === S.active.id && t.key === b.key));
    S.tests.push({ id: uid(), log: S.active.id, key: b.key, date: today(), at: Date.now(), bw: S.bw, l: x.load.l, r: x.load.r, w: x.load.w });
    x.saved = true; save(); openNext();
  },
  "add-test": () => testSheet(), "late-key": (v) => testSheet(v, true),
  bw: () => bwSheet(),
  "add-climb": (v, el) => { const last = S.climbs.filter((c) => c.where === el.dataset.where).at(-1); climbSheet({ id: uid(), log: S.active.id, date: today(), where: el.dataset.where, grade: last?.grade || `V${S.level - 1}`, style: "", tries: 1, sent: false, name: "", note: "" }); },
  "edit-climb": (v) => climbSheet({ ...S.climbs.find((c) => c.id === v) }), "del-climb": (v) => { S.climbs = S.climbs.filter((c) => c.id !== v); save(); closeSheet(); render(); },
  try: (v, el) => { const c = S.climbs.find((k) => k.id === v); c.tries++; save(); startRest(+el.dataset.rest, `Then ${c.name || "another try"}`); render(); },
  sent: (v, el) => { const c = S.climbs.find((k) => k.id === v); c.sent = true; save(); startRest(+el.dataset.rest); render(); },
  "c-where": (v) => { readDraft(); draft.where = v; climbSheet(draft, true); }, "c-grade": (v) => press("c-grade", (draft.grade = v)), "c-style": (v) => { draft.style = draft.style === v ? "" : v; press("c-style", draft.style); }, "c-sent": (v) => { draft.sent = v === "true"; press("c-sent", v); },
  "use-project": (v) => { const p = projects().filter((q) => !q.sent && q.where === draft.where)[v]; Object.assign(draft, { name: p.name, grade: p.grade, style: p.style, note: p.note }); climbSheet(draft, true); },
  finish: finishSheet, rpe: (v) => { fin.rpe = +v; press("rpe", v); const w = $("#rpe-word"); w.textContent = RPE[v]; w.classList.remove("err"); }, "x-title": (v) => { fin.title = v; press("x-title", v); },
  abandon: (v, el) => { if (!arm(el, "Tap again to throw this session away")) return; const id = S.active.id; S.climbs = S.climbs.filter((c) => c.log !== id); S.tests = S.tests.filter((t) => t.log !== id); S.active = null; stopTimer(); save(); render(); scrollTo(0, 0); },
  week: (v) => { planWeek = +v; tab === "plan" ? render() : (go("plan"), (planWeek = +v), render()); }, peek: peekSheet, log: logSheet, more: () => { historyShown += 20; render(); },
  "del-log": (v, el) => { if (!arm(el, "Tap again to delete it")) return; S.logs = S.logs.filter((l) => l.id !== v); S.climbs = S.climbs.filter((c) => c.log !== v); S.tests = S.tests.filter((t) => t.log !== v); for (const [k, d] of Object.entries(S.done)) if (d.log === v) delete S.done[k]; save(); closeSheet(); render(); },
  "level-up": () => { S.level++; save(); render(); toast(`Grades now set from V${S.level}`); }, "level-stay": () => { S.levelAsked = S.level; save(); render(); },
  again: (v, el) => { if (!arm(el, "Tap again to restart from week 1")) return; S.round++; S.done = {}; S.active = null; S.pick = null; S.startDate = today(); stopTimer(); save(); closeSheet(); go("today"); },
  "sign-in": signInSheet, "sync-retry": () => { retry(); if ($("#settings-form")) settingsSheet(true); },
  "sign-out": async () => { await leave(); save(); closeSheet(); render(); toast("Signed out. Your log stays on this device."); },
  settings: () => settingsSheet(), timers: timerSheet, close: closeSheet, export: exportData, import: () => $("#file").click(),
  "t-pause": pauseTimer, "t-skip": skipStep, "t-stop": stopTimer, "t-add": () => addTime(30), "t-big": () => { big = true; drawTimer(timerView()); }, "t-small": () => { big = false; drawTimer(timerView()); },
};
const press = (act, v) => $$(`[data-act="${act}"]`).forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === String(v)));

function bwSheet() { sheet(`<h2>Bodyweight today</h2><form id="bw-form"><div class="field">${stepper("f-bwq", `Weight in ${S.unit}`, S.bw ? out(S.bw) : null, { bind: "none", inc: 1 })}</div><button class="btn big" type="submit">Save</button></form>`); setTimeout(() => $("#f-bwq")?.select(), 50); }

function exportData() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...S, sync: undefined }, null, 1)], { type: "application/json" })); a.download = `climb-plan-${today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000); S.lastBackup = today(); save(); if (tab === "today") render();
}
let incoming = null;
async function importFile(f) {
  try {
    const d = JSON.parse(await f.text());
    if (d?.v !== 2 || !Array.isArray(d.logs) || !Array.isArray(d.climbs) || !Array.isArray(d.tests)) throw 0;
    incoming = d;
    sheet(`<h2>Open this backup?</h2><p class="lede">It has ${plural(d.logs.length, "session")} and ${plural(d.climbs.length, "boulder")}. It replaces what is ${S.sync?.on ? "on all your signed-in devices" : "on this device"} now${S.logs.length ? `, which has ${plural(S.logs.length, "session")}` : ""}.</p><button class="btn big" id="do-import">Replace with the backup</button><button class="btn ghost wide" data-act="close">Cancel</button>`);
    $("#do-import").onclick = () => { stopTimer(); S = { ...fresh(), ...incoming, sync: S.sync }; save(); closeSheet(); render(); toast("Backup opened"); };
  } catch { toast("That file is not a backup from this app."); }
}

// ---------------------------------------------------------------------- events

let suppress = false;
document.addEventListener("click", (e) => {
  const st = e.target.closest("[data-step]");
  if (st) { if (suppress) { suppress = false; return; } return bump(st); }
  const tb = e.target.closest("[data-tab-btn]");
  if (tb) { e.preventDefault(); return go(tb.dataset.tabBtn); }
  const a = e.target.closest("[data-act]");
  if (a && !a.disabled) { const id = a.dataset.act; if (id.startsWith("feel-")) { const x = S.active.ex[id.slice(5)]; x.feel = a.dataset.v; save(); return render(); } return ACT[id]?.(a.dataset.v, a); }
  if (e.target === $("#sheet")) closeSheet();
});
function bump(btn) {
  const i = document.getElementById(btn.dataset.for), inc = +i.dataset.inc, cur = parseNum(i.value);
  const v = Math.round(((cur ?? 0) + inc * btn.dataset.step) / inc) * inc;
  i.value = num(cur === null && !/^(load|late)/.test(i.dataset.bind) ? inc : v); bindInput(i);
}
const parseNum = (s) => { const v = parseFloat(String(s).replace(/[−–]/g, "-").replace(/,/g, "")); return Number.isFinite(v) ? v : null; };
function bindInput(i) {
  const [kind, id, k] = i.dataset.bind.split("|"); let v = parseNum(i.value);
  if (kind === "load") { S.active.ex[id].load[k] = v === null ? null : into(v); save(); const h = i.closest(".ex-body")?.querySelector("[data-act=save-test]"); if (h) refreshTestLine(i, id); const sub = $(`#head-${CSS.escape(id)} .ex-t > span`); const b = sessionBlocks(S.active).blocks.find((q) => q.id === id); if (sub && b) sub.textContent = rx(b) + (b.opt ? ". If you have time" : ""); }
  else if (kind === "late") late[id] = v === null ? null : into(v);
  else { if (v !== null && v < 1) { v = 1; i.value = "1"; } if (kind === "reps") { S.active.ex[id].reps = v || S.active.ex[id].reps; save(); } else if (kind === "tries") draft.tries = Math.round(v || 1); else if (kind === "minutes") fin.minutes = v || 0; }
}
function refreshTestLine(i, id) { const b = sessionBlocks(S.active).blocks.find((q) => q.id === id), p = i.closest(".ex-body").querySelector(":scope > p.hint"); if (p) p.innerHTML = testLine(b, S.active.ex[id]); }
document.addEventListener("input", (e) => { if (e.target.dataset.bind) bindInput(e.target); });
document.addEventListener("change", (e) => {
  if (e.target.id === "strength-key") { strengthKey = e.target.value; render(); }
  if (e.target.closest("#settings-form") && e.target.name) { readSettings(); save(); }
  if (e.target.id === "file") { const f = e.target.files[0]; if (f) importFile(f); e.target.value = ""; }
});
let hold;
document.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-step]"); if (!b) return; clearInterval(hold); hold = setTimeout(() => { suppress = true; hold = setInterval(() => bump(b), 90); }, 450); });
for (const ev of ["pointerup", "pointercancel", "pointerleave", "scroll"]) document.addEventListener(ev, () => { clearTimeout(hold); clearInterval(hold); setTimeout(() => (suppress = false), 0); }, true);
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "setup-form") { readSettings(); if (!S.bw) { toast("Add your bodyweight so the plan can set your weights."); return $("#f-bw").focus(); } if (S.rhythm.type === "days" && !S.rhythm.days.length) return toast("Pick at least one training day."); S.setup = true; save(); navigator.storage?.persist?.(); render(); scrollTo(0, 0); }
  if (e.target.id === "settings-form") { if (S.rhythm.type === "days" && !S.rhythm.days.length) return toast("Pick at least one training day."); readSettings(); save(); closeSheet(); render(); }
  if (e.target.id === "climb-form") { readDraft(); const i = S.climbs.findIndex((c) => c.id === draft.id); i < 0 ? S.climbs.push(draft) : (S.climbs[i] = draft); save(); closeSheet(); render(); }
  if (e.target.id === "finish-form") saveFinish();
  if (e.target.id === "test-form") {
    if (!["l", "r", "w"].some((k) => Number.isFinite(late[k]))) return toast("Enter a weight first. 0 means bodyweight.");
    if (!S.bw) return bwSheet();
    S.tests.push({ id: uid(), log: null, date: $("#lt-date").value || today(), at: Date.now(), bw: S.bw, ...late });
    strengthKey = `test-${late.key}`; save(); closeSheet(); render(); toast("Saved");
  }
  if (e.target.id === "bw-form") { const v = parseNum($("#f-bwq").value); if (v > 0) { S.bw = into(v); save(); closeSheet(); render(); } }
});
addEventListener("popstate", () => { const t = location.hash.slice(1); if (VIEWS[t]) { tab = t; closeSheet(); render(); } });
let stale = false;
const refresh = () => { if ($("#sheet").open) stale = true; else render(); };
$("#sheet").addEventListener("close", () => { if (stale) { stale = false; render(); } });
addEventListener("storage", (e) => { if (e.key === KEY) { S = load(); refresh(); } });
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => tab === "progress" && drawCharts(), 150); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render);
let lastDay = today();
setInterval(() => { const e = $("#elapsed"); if (e && S.active) e.textContent = elapsed(); if (today() !== lastDay) { lastDay = today(); if (!$("#sheet").open) render(); } }, 20000);

$$("[data-icon]").forEach((e) => (e.innerHTML = icon(e.dataset.icon, +e.dataset.size || 22) + e.innerHTML));
initTimer({
  sound: () => S.sound, onTick: drawTimer,
  onMark: (ex, i) => { if (ex?.habit) { (S.habits[ex.date] ||= {})[ex.habit] = true; save(); render(); } else if (ex?.b && S.active?.id === ex.log) completeSet(ex.b, i, true); },
});
let wasBad = false, liveId = S.active?.id;
initSync({
  get: () => S, toast, other: otherAccount,
  // Records from another device have been merged into S.
  applied: (took, joined) => {
    if (took.includes("active") && liveId && S.active?.id !== liveId && timerRunning()) stopTimer(); // finished elsewhere
    save();
    if (joined) { if ($("#gbtn")) closeSheet(); toast(S.setup ? "Signed in. This device is in sync." : "Signed in. Fill this in to start."); }
    refresh();
  },
  status: () => {
    const y = syncState(), line = $("#sync-line"); if (line) line.textContent = SYNC_WORD[y.is] || "";
    const bad = y.is === "error" || y.is === "out"; if (bad !== wasBad) { wasBad = bad; refresh(); }
    if (y.is === "error" && $("#gbtn")) closeSheet(); // the note on Today says what happened
  },
});
render();
drawTimer(timerRunning() ? timerView() : null);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
