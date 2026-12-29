// Two small SVG charts with hover, keyboard and table views. Colours come from CSS variables.

const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.append(e);
  return e;
};
const text = (parent, x, y, str, attrs = {}) => { const t = el("text", { x, y, ...attrs }, parent); t.textContent = str; return t; };

function niceTicks(lo, hi, n = 4) {
  const span = hi - lo || 1, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || 10 * mag;
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

function tooltip(box) {
  const tip = document.createElement("div");
  tip.className = "tip"; tip.hidden = true; box.append(tip);
  return {
    show(x, head, rows) {
      tip.replaceChildren();
      const h = document.createElement("div"); h.className = "tip-head"; h.textContent = head; tip.append(h);
      for (const r of rows) {
        const d = document.createElement("div"); d.className = "tip-row";
        if (r.color) { const k = document.createElement("i"); k.style.background = r.color; d.append(k); }
        const b = document.createElement("b"); b.textContent = r.value; d.append(b);
        const s = document.createElement("span"); s.textContent = r.name; d.append(s);
        tip.append(d);
      }
      tip.hidden = false;
      const w = tip.offsetWidth, W = box.clientWidth;
      tip.style.left = `${Math.max(0, Math.min(W - w, x > W / 2 ? x - w - 12 : x + 12))}px`;
    },
    hide() { tip.hidden = true; },
  };
}

function table(box, head, rows) {
  const d = document.createElement("details"); d.className = "as-table";
  const s = document.createElement("summary"); s.textContent = "Show as a table"; d.append(s);
  const t = document.createElement("table");
  const line = (cells, tag) => { const tr = document.createElement("tr"); for (const c of cells) { const x = document.createElement(tag); x.textContent = c; tr.append(x); } return tr; };
  const th = document.createElement("thead"); th.append(line(head, "th"));
  const tb = document.createElement("tbody"); rows.forEach((r) => tb.append(line(r, "td")));
  t.append(th, tb); d.append(t); box.append(d);
}

// series: [{ name, color, points: [{ x: dayNumber, v, date }] }]
export function lineChart(box, { series, ref, fmt, dateFmt, label }) {
  box.replaceChildren(); box.classList.add("chart");
  const W = Math.max(280, box.clientWidth), H = 210, m = { t: 14, r: 14, b: 26, l: 42 };
  const pts = series.flatMap((s) => s.points);
  const xs = [...new Set(pts.map((p) => p.x))].sort((a, b) => a - b);
  let lo = Math.min(...pts.map((p) => p.v), ref ? ref.v : Infinity), hi = Math.max(...pts.map((p) => p.v), ref ? ref.v : -Infinity);
  const pad = Math.max((hi - lo) * 0.15, Math.abs(hi) * 0.02, 1); lo -= pad; hi += pad;
  const x0 = xs[0], x1 = xs.at(-1);
  const X = (x) => (x1 === x0 ? (m.l + W - m.r) / 2 : m.l + ((x - x0) / (x1 - x0)) * (W - m.l - m.r));
  const Y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": label, tabindex: 0 });
  for (const v of niceTicks(lo, hi)) { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "grid" }, svg); text(svg, m.l - 8, Y(v) + 4, fmt(v), { class: "axis", "text-anchor": "end" }); }
  text(svg, X(x0), H - 6, dateFmt(pts.find((p) => p.x === x0).date), { class: "axis", "text-anchor": x1 === x0 ? "middle" : "start" });
  if (x1 !== x0) text(svg, X(x1), H - 6, dateFmt(pts.find((p) => p.x === x1).date), { class: "axis", "text-anchor": "end" });
  if (ref) { el("line", { x1: m.l, x2: W - m.r, y1: Y(ref.v), y2: Y(ref.v), class: "ref" }, svg); text(svg, m.l + 4, Y(ref.v) - 6, ref.name, { class: "ref-label" }); }
  const hair = el("line", { y1: m.t, y2: H - m.b, class: "hair", visibility: "hidden" }, svg);
  for (const s of series) {
    if (!s.points.length) continue;
    el("path", { d: s.points.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(""), fill: "none", stroke: s.color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    const shown = s.points.length > 12 ? [s.points.at(-1)] : s.points;
    for (const p of shown) el("circle", { cx: X(p.x), cy: Y(p.v), r: p === s.points.at(-1) ? 5 : 4, fill: s.color, class: "dot" }, svg);
  }
  box.append(svg);
  const tip = tooltip(box);
  let at = -1;
  const show = (i) => {
    at = Math.max(0, Math.min(xs.length - 1, i));
    const x = xs[at], here = series.flatMap((s) => s.points.filter((p) => p.x === x).map((p) => ({ color: s.color, value: fmt(p.v, true), name: s.name })));
    hair.setAttribute("x1", X(x)); hair.setAttribute("x2", X(x)); hair.setAttribute("visibility", "visible");
    tip.show((X(x) / W) * box.clientWidth, dateFmt(pts.find((p) => p.x === x).date), ref ? [...here, { value: fmt(ref.v, true), name: ref.name }] : here);
  };
  const hide = () => { tip.hide(); hair.setAttribute("visibility", "hidden"); };
  svg.addEventListener("pointermove", (e) => {
    const r = svg.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W;
    show(xs.reduce((b, x, i) => (Math.abs(X(x) - px) < Math.abs(X(xs[b]) - px) ? i : b), 0));
  });
  svg.addEventListener("pointerleave", hide); svg.addEventListener("blur", hide);
  svg.addEventListener("focus", () => show(xs.length - 1));
  svg.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") { show(at - 1); e.preventDefault(); } if (e.key === "ArrowRight") { show(at + 1); e.preventDefault(); } });
  table(box, ["Date", ...series.map((s) => s.name)], xs.map((x) => [dateFmt(pts.find((p) => p.x === x).date), ...series.map((s) => { const p = s.points.find((q) => q.x === x); return p ? fmt(p.v, true) : ""; })]));
}

// cats: [label]; series: [{ name, color, values: [] }], stacked
export function columnChart(box, { cats, series, fmt, label, tipHead = (i) => cats[i], empty = 0 }) {
  box.replaceChildren(); box.classList.add("chart");
  const W = Math.max(280, box.clientWidth), H = 190, m = { t: 20, r: 4, b: 26, l: 42 };
  const sums = cats.map((_, i) => series.reduce((a, s) => a + s.values[i], 0));
  const hi = Math.max(...sums, empty || 1);
  const ticks = niceTicks(0, hi, 3).filter(Number.isInteger);
  const Y = (v) => m.t + (1 - v / hi) * (H - m.t - m.b);
  const slot = (W - m.l - m.r) / cats.length, bw = Math.min(24, slot * 0.66);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "group", "aria-label": label });
  for (const v of ticks) { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "grid" }, svg); text(svg, m.l - 8, Y(v) + 4, fmt(v), { class: "axis", "text-anchor": "end" }); }
  box.append(svg);
  const tip = tooltip(box), peak = sums.indexOf(Math.max(...sums));
  cats.forEach((c, i) => {
    const cx = m.l + slot * (i + 0.5), g = el("g", { class: "col", tabindex: 0, role: "img", "aria-label": `${tipHead(i)}: ${series.map((s) => `${s.name} ${fmt(s.values[i])}`).join(", ")}` }, svg);
    el("rect", { x: cx - slot / 2, y: m.t, width: slot, height: H - m.t - m.b, fill: "transparent" }, g);
    let base = 0;
    const live = series.filter((s) => s.values[i] > 0);
    live.forEach((s, k) => {
      const y1 = Y(base) - (k ? 2 : 0), y0 = Y(base + s.values[i]), h = Math.max(1, y1 - y0), top = k === live.length - 1, r = top ? Math.min(4, h) : 0, x = cx - bw / 2;
      el("path", { d: `M${x} ${y1}V${y0 + r}Q${x} ${y0} ${x + r} ${y0}H${x + bw - r}Q${x + bw} ${y0} ${x + bw} ${y0 + r}V${y1}Z`, fill: s.color }, g);
      base += s.values[i];
    });
    if (i === peak && sums[i] > 0) text(g, cx, Y(sums[i]) - 6, fmt(sums[i]), { class: "cap", "text-anchor": "middle" });
    if (c !== "") text(svg, cx, H - 6, c, { class: "axis", "text-anchor": "middle" });
    const show = () => tip.show((cx / W) * box.clientWidth, tipHead(i), series.map((s) => ({ color: s.color, value: fmt(s.values[i]), name: s.name })));
    g.addEventListener("pointermove", show); g.addEventListener("focus", show);
    g.addEventListener("pointerleave", tip.hide); g.addEventListener("blur", tip.hide);
  });
  el("line", { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), class: "base" }, svg);
  table(box, ["", ...series.map((s) => s.name)], cats.map((_, i) => [tipHead(i), ...series.map((s) => fmt(s.values[i]))]));
}
