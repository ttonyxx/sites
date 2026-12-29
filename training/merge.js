// Turns the app's state into small dated records, and joins two copies of a log without losing
// anything. No network and no DOM here, so it can be tested on its own.
//
// Each thing you can change is one record: a logged session, a boulder, a test, a ticked-off plan
// session, a day's habits, your settings, the session in progress. S.sync.m remembers when each
// one last changed: { key: [changedAt, hash] }, with hash 0 meaning it was deleted. When two
// devices disagree about a record, the later change wins. Different records never collide.

const SETTINGS = ["setup", "unit", "bw", "level", "levelAsked", "perWeek", "rhythm", "pullGoal"];
const LISTS = { log: "logs", climb: "climbs", test: "tests" };
const SINGLES = ["set", "run", "check", "pick", "active"];

// Key order must not matter, or the same record would look changed after a trip to the server.
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, canon(v[k])])) : v);
export const text = (v) => JSON.stringify(canon(v));
export function hash(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)) || 1;
}

// Everything that is shared between devices. Theme, sound and the last backup stay on each one.
export function records(S) {
  const r = {};
  if (S.setup) {
    r.set = Object.fromEntries(SETTINGS.map((k) => [k, S[k]]));
    r.run = { round: S.round, startDate: S.startDate };
  }
  for (const k of ["check", "pick", "active"]) if (S[k]) r[k] = S[k];
  for (const [p, list] of Object.entries(LISTS)) for (const x of S[list]) r[`${p}:${x.id}`] = x;
  for (const [id, d] of Object.entries(S.done)) r[`done:${S.round}:${id}`] = d;
  for (const [d, h] of Object.entries(S.habits)) r[`hab:${d}`] = h;
  return r;
}

// Dates whatever changed since last time and returns those keys. Call it on every save.
export function stamp(S, now = Date.now()) {
  const m = ((S.sync ||= {}).m ||= {}), r = records(S), changed = [];
  const at = (k) => Math.max(now, (m[k]?.[0] || 0) + 1);
  for (const [k, v] of Object.entries(r)) { const h = hash(text(v)); if (m[k]?.[1] !== h) { m[k] = [at(k), h]; changed.push(k); } }
  for (const k of Object.keys(m)) {
    if (k in r || !m[k][1] || k === "set" || k === "run") continue;
    if (k.startsWith("done:") && !k.startsWith(`done:${S.round}:`)) continue; // an earlier time through the plan
    m[k] = [at(k), 0]; changed.push(k);
  }
  return changed;
}

export const pack = (S, k, r = records(S)) => JSON.stringify([S.sync.m[k][0], S.sync.m[k][1] ? canon(r[k]) : null]);

function unpack(s) {
  try { const [at, v] = JSON.parse(s); return Number.isFinite(at) ? { at, v, h: v === null ? 0 : hash(text(v)) } : null; } catch { return null; }
}

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function valid(k, v) {
  if (v === null) return k !== "set" && k !== "run";
  const [p, id] = k.split(":");
  if (p === "log") return isObj(v) && v.id === id && typeof v.date === "string" && Number.isFinite(v.minutes);
  if (p === "climb") return isObj(v) && v.id === id && typeof v.date === "string" && typeof v.grade === "string";
  if (p === "test") return isObj(v) && v.id === id && typeof v.date === "string" && typeof v.key === "string";
  if (p === "run") return Number.isFinite(v?.round) && typeof v?.startDate === "string";
  if (p === "active") return isObj(v) && isObj(v.ex) && typeof v.sid === "string";
  if (p === "pick") return typeof v === "string";
  return isObj(v);
}

function put(S, k, v) {
  const [p, a, b] = k.split(":");
  if (p === "set") for (const f of SETTINGS) { if (v[f] !== undefined) S[f] = v[f]; else if (f === "levelAsked") delete S[f]; }
  else if (p === "run") { if (v.round !== S.round) S.done = {}; S.round = v.round; S.startDate = v.startDate; }
  else if (SINGLES.includes(p)) S[p] = v;
  else if (p === "hab") { if (v) S.habits[a] = v; else delete S.habits[a]; }
  else if (p === "done") { if (v) S.done[b] = v; else delete S.done[b]; }
  else { const list = LISTS[p], i = S[list].findIndex((x) => x.id === a); if (v === null) { if (i >= 0) S[list].splice(i, 1); } else if (i < 0) S[list].push(v); else S[list][i] = v; }
}

// remote: { key: packed string }. Brings S up to date and returns what to send back.
// joining: the first time this device meets this account. Nothing here has a real date yet, so
// the account's copy of a record wins. Only a session in progress on this device is kept.
export function merge(S, remote, joining = false) {
  stamp(S);
  const m = S.sync.m, send = [], took = [];
  // The round first: which plan sessions count as done depends on it.
  const keys = Object.keys(remote).sort((a, b) => (b === "run") - (a === "run"));
  for (const k of keys) {
    const r = unpack(remote[k]), mine = m[k];
    if (!r || !valid(k, r.v)) continue;
    if (k.startsWith("done:") && !k.startsWith(`done:${S.round}:`)) continue; // another time through the plan
    if (mine && mine[1] === r.h) { m[k] = [r.at, r.h]; continue; }
    const wins = !mine || (joining && k !== "active") || r.at > mine[0] || (r.at === mine[0] && r.h > mine[1]);
    if (!wins) continue;
    if (k === "run" && r.v.round !== S.round) for (const d of Object.keys(m)) if (d.startsWith("done:")) delete m[d];
    put(S, k, r.v); m[k] = [r.at, r.h]; took.push(k);
  }
  // Ids begin with the time they were made, so they settle the order within a day.
  if (took.length) for (const list of Object.values(LISTS)) S[list].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
  const rec = records(S);
  for (const k of Object.keys(m)) {
    const r = remote[k] && unpack(remote[k]);
    if (m[k][1] && !(k in rec)) continue; // an earlier round, already on the server
    if (!m[k][1] && !r) continue; // deleted before the server ever saw it
    if (!r || m[k][0] > r.at) send.push(k);
  }
  return { send, took };
}

// Records are spread over nine small documents, so a tick at the gym sends a tick, not the log.
export const partOf = (k) => (/^(log|climb|test):/.test(k) ? `b${hash(k) % 8}` : "main");
