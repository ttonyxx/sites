// Google sign-in, and one log on every device (Firebase Auth + Cloud Firestore).
//
// Same Firebase project and Google client as Boulder Atlas (see boulder-atlas/README.md). The
// config is public by design; the rules in boulder-atlas/firestore.rules let each person reach only
// their own log. The app works without any of this: the copy on the device is always the one in
// use, and this file only trades records with the server. Nothing from Google loads until you ask
// to sign in, or already have.
import { merge, pack, partOf, records } from "./merge.js";

const CFG = {
  apiKey: "AIzaSyDFygf5DGvxVenyAQ3itGFsowMmYMVxHT8",
  authDomain: "tonyxin-8bae2.firebaseapp.com",
  projectId: "tonyxin-8bae2",
  storageBucket: "tonyxin-8bae2.firebasestorage.app",
  messagingSenderId: "1060771553706",
  appId: "1:1060771553706:web:13792a7fad2e01c28e8bd3",
};
const CLIENT = "1060771553706-92hlkj11mm4v9n3ps5u6m20h1h6vrjab.apps.googleusercontent.com";
const SDK = "https://www.gstatic.com/firebasejs/13.1.0/";

let host = null; // what the app lends us: get, set, applied, status, other, toast
let A, F, auth, db, loading = null, gis = null;
let user = null, stop = null, live = false, waiting = new Set(), timer = 0, inFlight = 0, fault = "", known = false;

export function initSync(h) {
  host = h;
  if (on()) connect().catch(() => {});
  addEventListener("online", () => { if (on()) connect().catch(() => {}); tell(); });
  addEventListener("offline", tell);
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
}
const on = () => !!host.get().sync?.on;
const tell = () => host.status();

// "off", "out" (should be signed in, is not), "wait", "offline", "error" or "ok"
export function syncState() {
  if (!on() && !user) return { is: "off" };
  const who = host.get().sync || {};
  const base = { name: user?.displayName || who.name || "", email: user?.email || who.email || "" };
  if (fault) return { ...base, is: "error", why: fault };
  if (!navigator.onLine) return { ...base, is: "offline" };
  if (known && !user) return { ...base, is: "out" };
  return { ...base, is: live && !inFlight && !waiting.size ? "ok" : "wait" };
}

function connect() {
  return (loading ||= (async () => {
    const [app, a, f] = await Promise.all(["app", "auth", "firestore"].map((m) => import(`${SDK}firebase-${m}.js`)));
    A = a; F = f;
    // Its own name, so signing out here leaves Boulder Atlas signed in.
    const fb = app.initializeApp(CFG, "climb-plan");
    auth = A.getAuth(fb);
    db = F.getFirestore(fb);
    A.onAuthStateChanged(auth, onUser);
  })().catch((e) => { loading = null; throw e; }));
}

async function onUser(u) {
  known = true; end();
  user = u; fault = "";
  if (!u) return tell();
  const S = host.get(), before = S.sync?.uid;
  if (before && before !== u.uid && !(await host.other(u))) { user = null; await A.signOut(auth); return tell(); }
  if (user === u) listen(u);
}

function end() { stop?.(); stop = null; live = false; waiting.clear(); clearTimeout(timer); inFlight = 0; }

function listen(u) {
  end(); fault = ""; tell();
  stop = F.onSnapshot(F.collection(db, "training", u.uid, "parts"), { includeMetadataChanges: true }, (snap) => {
    if (snap.metadata.fromCache) return; // only ever compare with what the server really has
    const S = host.get(), remote = {}, first = !live, joining = S.sync?.uid !== u.uid;
    snap.forEach((d) => Object.assign(remote, d.data().r || {}));
    const { send, took } = merge(S, remote, joining);
    Object.assign(S.sync, { uid: u.uid, on: true, name: u.displayName || "", email: u.email || "" });
    live = true;
    if (first || took.length) host.applied(took, joining); // saves on this device, redraws
    if (send.length) push(send);
    tell();
  }, failed);
}

function failed(e) {
  console.warn("sync", e);
  end();
  fault = e?.code === "permission-denied" ? "The server refused this log." : "Could not reach the server.";
  tell();
}

// Called on every save with the keys that changed. Small waits join up quick taps.
export function push(keys) {
  if (!live || !keys.length) return;
  for (const k of keys) waiting.add(k);
  clearTimeout(timer); timer = setTimeout(flush, 700);
}
function flush() {
  clearTimeout(timer);
  if (!live || !waiting.size) return;
  const S = host.get(), rec = records(S), parts = {}, batch = F.writeBatch(db);
  for (const k of waiting) if (S.sync.m[k] && (!S.sync.m[k][1] || k in rec)) (parts[partOf(k)] ||= {})[k] = pack(S, k, rec);
  waiting.clear();
  if (!Object.keys(parts).length) return tell();
  const mine = stop;
  for (const [p, r] of Object.entries(parts)) batch.set(F.doc(db, "training", user.uid, "parts", p), { r, at: F.serverTimestamp() }, { merge: true });
  inFlight++; tell();
  return batch.commit().then(() => { if (mine === stop) { inFlight--; tell(); } }, (e) => { if (mine === stop) failed(e); });
}

export function retry() { fault = ""; if (user) listen(user); else { tell(); connect().catch(() => { fault = "Could not reach the server."; tell(); }); } }

// Draws Google's own sign-in button into el.
export async function googleButton(el) {
  try {
    await Promise.all([connect(), (gis ||= script("https://accounts.google.com/gsi/client").catch((e) => { gis = null; throw e; }))]);
  } catch { el.textContent = "Could not reach Google. Check your connection and try again."; return; }
  if (!el.isConnected) return;
  google.accounts.id.initialize({
    client_id: CLIENT, callback: withToken, auto_select: false, cancel_on_tap_outside: true, itp_support: true, use_fedcm_for_button: true, context: "signin",
  });
  el.textContent = "";
  google.accounts.id.renderButton(el, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill", logo_alignment: "left", width: 280 });
}
async function withToken({ credential }) {
  try { await A.signInWithCredential(auth, A.GoogleAuthProvider.credential(credential)); } catch (e) { console.warn(e); host.toast("Could not finish signing in. Try again."); }
}
const script = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = ok; s.onerror = no; document.head.append(s); });

export async function leave() {
  await Promise.race([flush(), new Promise((r) => setTimeout(r, 4000))]); // let the last change out first
  end();
  const S = host.get(); if (S.sync) S.sync.on = false;
  user = null; fault = "";
  try { if (auth) await A.signOut(auth); window.google?.accounts?.id?.disableAutoSelect(); } catch (e) { console.warn(e); }
  tell();
}
