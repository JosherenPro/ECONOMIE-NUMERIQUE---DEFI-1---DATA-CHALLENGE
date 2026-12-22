export const nf = new Intl.NumberFormat("fr-FR");

const nbsp = (s) => s.replace(/\u202f/g, "\u00a0").replace(/\u00a0/g, "\u00a0");

export function fmt(n, d = 0) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  const v = Number(n);
  if (d === 0) return nbsp(nf.format(Math.round(v)));
  return nbsp(v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }));
}

export function dec(n, d = 1) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  return nbsp(Number(n).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }));
}

export function pct(n, d = 1) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  return `${dec(n, d)} %`;
}

export function compact(n) {
  if (n === null || n === undefined) return "—";
  const v = Number(n);
  if (Math.abs(v) >= 1e6) return `${dec(v / 1e6, 2)} M`;
  if (Math.abs(v) >= 1e3) return `${dec(v / 1e3, 1)} k`;
  return fmt(v);
}

export function millions(n) {
  if (n === null || n === undefined) return "—";
  return dec(Number(n) / 1e6, 2);
}

export function levelClass(level) {
  const l = (level || "").toLowerCase();
  if (l.startsWith("haute")) return "haute";
  if (l.startsWith("moy")) return "moyenne";
  return "faible";
}

export function coverageColor(v) {
  // rampe séquentielle sq1 → sq7 (cf. atlas.css)
  const stops = ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"];
  if (v === null || v === undefined) return "#EFF1EF";
  const i = Math.max(0, Math.min(stops.length - 1, Math.floor((Number(v) / 100) * stops.length)));
  return stops[i];
}

export function priorityColor(v) {
  if (v === null || v === undefined) return "#EFF1EF";
  if (v >= 45) return "#d03b3b";
  if (v >= 25) return "#eda100";
  return "#1baf7a";
}

export const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"];
