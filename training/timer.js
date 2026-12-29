// Interval timer. Time comes from the clock, not from counting ticks, so it stays right
// when the phone sleeps or the page reloads. The running timer is saved and picked up again.

const KEY = "training_timer";
let T = null; // { steps, title, start, pausedAt, marked, ex }
let audio = null;
let lock = null;
let lastBeep = "";
const handlers = { onTick() {}, onMark() {}, sound: () => true };

const now = () => Date.now();
const save = () => { try { T ? localStorage.setItem(KEY, JSON.stringify(T)) : localStorage.removeItem(KEY); } catch { /* storage full or blocked */ } };

export function initTimer(h) {
  Object.assign(handlers, h);
  try { T = JSON.parse(localStorage.getItem(KEY)); } catch { T = null; }
  if (T && !T.pausedAt && now() - T.start > (total() + 1800) * 1000) T = null; // stale by half an hour
  if (T) wake();
  setInterval(tick, 200);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && T) { wake(); tick(); } });
}

const total = () => T.steps.reduce((a, s) => a + s.s, 0);

export function timerView() {
  if (!T) return null;
  let t = ((T.pausedAt || now()) - T.start) / 1000;
  const all = total();
  if (t >= all) return { over: true, title: T.title, late: Math.floor(t - all), single: T.steps.length === 1, ex: T.ex, frac: 1 };
  let i = 0;
  while (t >= T.steps[i].s) t -= T.steps[i++].s;
  const step = T.steps[i];
  return { ...step, i, title: T.title, ex: T.ex, left: Math.ceil(step.s - t - 1e-6), frac: t / step.s, paused: !!T.pausedAt, single: T.steps.length === 1, next: T.steps.slice(i + 1).find((s) => !s.short) };
}

export function startTimer(steps, title, ex) {
  T = { steps, title, ex, start: now(), pausedAt: null, marked: -1 };
  lastBeep = "";
  unlockAudio(); wake(); save(); tick();
}
export const startRest = (sec, title = "Rest") => startTimer([{ t: "rest", s: sec, label: "Rest" }], title);

export function pauseTimer() {
  if (!T) return;
  if (T.pausedAt) { T.start += now() - T.pausedAt; T.pausedAt = null; unlockAudio(); } else T.pausedAt = now();
  save(); tick();
}
export function skipStep() {
  const v = timerView();
  if (!v) return;
  if (v.over) return stopTimer();
  let end = 0;
  for (let k = 0; k <= v.i; k++) end += T.steps[k].s;
  T.start = (T.pausedAt || now()) - end * 1000;
  save(); tick();
}
export function addTime(sec) {
  const v = timerView();
  if (!v || v.over) return;
  T.steps[v.i].s = Math.max(1, T.steps[v.i].s + sec);
  save(); tick();
}
export function stopTimer() { T = null; save(); unwake(); handlers.onTick(null); }
export const timerRunning = () => !!T;

function tick() {
  if (!T) return;
  const v = timerView();
  // Report every set that has finished since the last look, including while the screen was off.
  const upto = v.over ? T.steps.length : v.i;
  let changed = false;
  for (let k = T.marked + 1; k < upto; k++) { T.marked = k; changed = true; if (T.steps[k].mark !== undefined) handlers.onMark(T.ex, T.steps[k].mark); }
  if (changed) save();
  if (!v.paused) {
    const id = v.over ? "over" : `${v.i}:${v.left}`;
    if (id !== lastBeep) {
      const first = lastBeep === "";
      if (v.over) { if (v.late < 2) { beep(988, 0.16); beep(1319, 0.4, 0.18); buzz([120, 80, 240]); } }
      else if (!first && !lastBeep.startsWith(v.i + ":")) { v.t === "work" ? beep(1175, 0.4) : beep(587, 0.3); buzz(v.t === "work" ? 200 : 90); }
      else if (v.left <= 3 && v.s > 5) beep(784, 0.09);
      lastBeep = id;
    }
  }
  if (v.over && v.late > 1800) return stopTimer();
  handlers.onTick(v);
}

export function unlockAudio() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch { /* no audio on this device */ }
}
function beep(freq, dur, delay = 0) {
  if (!audio || audio.state !== "running" || !handlers.sound()) return;
  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = freq; o.type = "triangle";
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur + 0.02);
}
const buzz = (p) => { if (handlers.sound()) navigator.vibrate?.(p); };

async function wake() {
  try { if (!lock && navigator.wakeLock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); if (!T) unwake(); } } catch { lock = null; }
}
function unwake() { lock?.release?.().catch(() => {}); lock = null; }
