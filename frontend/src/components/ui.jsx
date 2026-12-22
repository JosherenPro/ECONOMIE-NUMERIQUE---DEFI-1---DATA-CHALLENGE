import { fmt, dec, pct } from "../format";

export function Panel({ title, note, source, right, children, className = "" }) {
  return (
    <div className={`panel ${className}`}>
      <div className="panel-head">
        <div>
          <div className="panel-title">{title}</div>
          {note && <div className="panel-note">{note}</div>}
        </div>
        {right && <div className="panel-sel">{right}</div>}
      </div>
      <div className="panel-body">{children}</div>
      {source && <div className="src">{source}</div>}
    </div>
  );
}

export function Kpi({ label, value, unit, note, tag, tagTone = "", spark, icon }) {
  return (
    <div className="kpi">
      <div className="kpi-top">
        <div className="kpi-label">{label}</div>
        {tag && <span className={`kpi-tag ${tagTone}`}>{tag}</span>}
      </div>
      <div className="kpi-val">
        {value}
        {unit && <span className="kpi-unit">{unit}</span>}
      </div>
      {note && (
        <div className="kpi-delta">
          <span className="dot" style={{ background: "var(--accent)" }} />
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{note}</span>
        </div>
      )}
      {spark && (
        <div className="kpi-spark" aria-hidden="true">
          {spark.map((v, i) => (
            <i key={i} style={{ height: `${Math.max(12, Math.min(100, v))}%` }} />
          ))}
        </div>
      )}
      {icon && <span className="kpi-ico haut">{icon}</span>}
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

export function BarList({ items, color = "var(--s1)", format = fmt, unit = "" }) {
  const max = Math.max(...items.map((i) => Number(i.value) || 0), 1);
  return (
    <div className="bar-list">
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

export function Signal({ level, tone, text, value }) {
  return (
    <div className="signal">
      <span className={`sev sev-${tone}`}>{level}</span>
      <div className="txt">{text}</div>
      <div className="num">{value}</div>
    </div>
  );
}

export function Pill({ children, tone = "neutre" }) {
  return <span className={`pill ${tone}`}>{children}</span>;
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
            {formatter ? formatter(p.value) : fmt(p.value)}
          </b>
        </div>
      ))}
    </div>
  );
}
