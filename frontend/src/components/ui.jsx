import { useEffect, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { fmt, dec } from "../format";

export function Aide({ children }) {
  return (
    <button type="button" className="aide" aria-label="À propos de cette figure">
      ?
      <span className="aide-bulle" role="tooltip">{children}</span>
    </button>
  );
}

export function Panel({ title, aide, lecture, right, children, className = "", expandable = false }) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return undefined;
    document.body.classList.add("fige");
    const onKey = (e) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    window.dispatchEvent(new Event("resize"));
    return () => {
      document.body.classList.remove("fige");
      window.removeEventListener("keydown", onKey);
      window.dispatchEvent(new Event("resize"));
    };
  }, [expanded]);

  return (
    <>
      {expanded && <div className="voile" onClick={() => setExpanded(false)} aria-hidden="true" />}
      <div className={`panel ${expandable ? "extensible" : ""} ${expanded ? "agrandi" : ""} ${className}`}>
        <div className="panel-head">
          <div>
            <div className="panel-title">
              {aide && <Aide>{aide}</Aide>}
              {title}
            </div>
          </div>
          {right && <div className="panel-sel">{right}</div>}
        </div>
        <div className="panel-body">{children}</div>
        {lecture && <div className="src">{lecture}</div>}
        {expandable && (
          <button
            type="button"
            className="agrandir"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? "Réduire (Échap)" : "Agrandir"}
            aria-label={expanded ? "Réduire la figure" : "Agrandir la figure"}
          >
            {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        )}
      </div>
    </>
  );
}

export function Kpi({ label, value, unit, note }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-val">
        {value}
        {unit && <span className="kpi-unit">{unit}</span>}
      </div>
      {note && <div className="kpi-delta">{note}</div>}
    </div>
  );
}

export function Gauge({ value, max = 100, label, sub, color = "var(--accent)", suffix = "%" }) {
  const size = 108;
  const r = 42;
  const c = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, (Number(value) || 0) / max));
  const offset = c * (1 - ratio);
  return (
    <div className="gauge">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={label}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle className="g-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="8" />
          <circle
            className="g-fill"
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeDasharray={c}
            strokeDashoffset={offset}
          />
        </g>
      </svg>
      <div className="g-val">
        {dec(value, value >= 100 || Number.isInteger(value) ? 0 : 1)}
        <span style={{ fontSize: 11, color: "var(--ink-3)", fontFamily: "var(--f-mono)" }}>{suffix}</span>
      </div>
      <div className="g-lab">
        {label}
        {sub && (
          <>
            <br />
            <span className="mono muted">{sub}</span>
          </>
        )}
      </div>
    </div>
  );
}

export function BarList({ items, color = "var(--s1)", format = fmt, unit = "", max: maxOverride, className = "" }) {
  const max = maxOverride ?? Math.max(...items.map((i) => Number(i.value) || 0), 1);
  return (
    <div className={`bar-list ${className}`}>
      {items.map((it, idx) => (
        <div className="bar-row" key={it.label + idx} title={`${it.label} : ${format(it.value)}${unit}`}>
          <div className="bl">{it.label}</div>
          <div className="track">
            <span
              style={{
                width: `${Math.max(1.5, ((Number(it.value) || 0) / max) * 100)}%`,
                background: it.color || color,
              }}
            />
          </div>
          <div className="bv">
            {format(it.value)}
            {unit}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Pill({ children, tone = "neutre" }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

export function ThTri({ cle, label, kind, sort, onSort }) {
  const actif = sort.key === cle;
  return (
    <th className={kind === "num" ? "n" : ""} aria-sort={actif ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button type="button" className="tri" onClick={() => onSort({ key: cle, dir: actif ? -sort.dir : kind === "num" ? -1 : 1 })}>
        {label}<span aria-hidden="true">{actif ? (sort.dir === 1 ? " ↑" : " ↓") : ""}</span>
      </button>
    </th>
  );
}

export function StatLine({ k, v }) {
  return (
    <div className="detail-kv">
      <span className="k">{k}</span>
      <span className="v">{v}</span>
    </div>
  );
}

export function ChartTip({ active, payload, label, formatter }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="chart-tip">
      <div className="th">{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: p.color || p.fill }} />
          <span style={{ color: "var(--ink-2)" }}>{p.name}</span>
          <b style={{ marginLeft: "auto", fontFamily: "var(--f-mono)", fontSize: 12 }}>
            {formatter ? formatter(p.value, p) : fmt(p.value)}
          </b>
        </div>
      ))}
    </div>
  );
}
