import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, Cell } from "recharts";
import { Panel, Kpi, ChartTip, Gauge, Pill } from "../components/ui";
import { fmt, dec, pct, SERIES } from "../format";

export default function Benchmark({ data }) {
  const b = data.benchmark;
  const comp = b.comparison || [];
  const tgo = comp.find((c) => c.iso === "TGO") || {};
  const findex = b.findex?.comparison || [];
  const tgoF = findex.find((c) => c.iso === "TGO") || {};
  const fr = data.summary.findex_resume || {};
  const series = (b.series_internet?.TGO || []).map((p) => ({ year: p.year, internet: p.value }));
  const mobileMap = Object.fromEntries((b.series_mobile?.TGO || []).map((p) => [p.year, p.value]));
  const bbMap = Object.fromEntries((b.series_broadband?.TGO || []).map((p) => [p.year, p.value]));
  const merged = series.map((p) => ({ ...p, mobile: mobileMap[p.year], broadband: bbMap[p.year] }));

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c3"><Kpi label="Internautes (Togo)" value={dec(tgo.internet_users_pct, 1)} unit="%" tag="WDI 2024" tagTone="ok" note={`${dec(tgo.broadband_p100, 2)} abonnements haut débit / 100 hab.`} /></div>
        <div className="c3"><Kpi label="Abonnements mobiles" value={dec(tgo.mobile_subs_p100, 1)} unit="/ 100 hab." tag="WDI 2024" tagTone="ok" note="Taux de pénétration mobile" /></div>
        <div className="c3"><Kpi label="PIB par habitant" value={fmt(tgo.gdp_pc)} unit="USD" tag="WDI 2024" tagTone="ok" note={`${fmt(tgo.population)} habitants`} /></div>
        <div className="c3"><Kpi label="Compte financier" value={dec(tgoF.compte_total, 1)} unit="%" tag="Findex 2024" tagTone="ok" note={`Mobile : ${dec(tgoF.compte_mobile, 1)} %`} /></div>

        <div className="c7">
          <Panel title="Comparaison régionale — internautes et haut débit" note="Taux d'internautes et abonnements haut débit pour 100 habitants, dernière année disponible." source="Banque mondiale WDI · IT.NET.USER.ZS, IT.NET.BBND.P2">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={comp} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="pays" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                <Tooltip content={<ChartTip formatter={(v) => pct(v)} />} />
                <Bar isAnimationActive={false} dataKey="internet_users_pct" name="Internautes (%)" radius={[2, 2, 0, 0]} barSize={26}>
                  {comp.map((c) => <Cell key={c.iso} fill={c.iso === "TGO" ? "var(--accent)" : "var(--s1)"} fillOpacity={c.iso === "TGO" ? 1 : 0.55} />)}
                </Bar>
                <Bar isAnimationActive={false} dataKey="broadband_p100" name="Haut débit / 100 hab." radius={[2, 2, 0, 0]} barSize={26}>
                  {comp.map((c) => <Cell key={c.iso} fill={c.iso === "TGO" ? "var(--s2)" : "var(--s4)"} fillOpacity={c.iso === "TGO" ? 1 : 0.55} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--accent)" }} />Togo — internautes</span>
              <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Togo — haut débit</span>
              <span className="lg"><span className="key" style={{ background: "var(--s1)", opacity: 0.55 }} />Pays voisins</span>
            </div>
          </Panel>
        </div>

        <div className="c5">
          <Panel title="Trajectoire numérique du Togo" note="Internautes, abonnements mobiles et haut débit (%, 2000–2024)." source="Banque mondiale WDI">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={merged} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} minTickGap={28} />
                <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                <Tooltip content={<ChartTip formatter={(v) => (v === undefined ? "—" : pct(v))} />} />
                <Line isAnimationActive={false} type="monotone" dataKey="internet" name="Internautes" stroke="var(--s1)" strokeWidth={2} dot={false} />
                <Line isAnimationActive={false} type="monotone" dataKey="mobile" name="Abonnements mobiles" stroke="var(--s3)" strokeWidth={2} dot={false} />
                <Line isAnimationActive={false} type="monotone" dataKey="broadband" name="Haut débit" stroke="var(--s2)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Internautes</span>
              <span className="lg"><span className="key" style={{ background: "var(--s3)" }} />Mobiles</span>
              <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Haut débit</span>
            </div>
          </Panel>
        </div>

        <div className="c12">
          <Panel title="Tableau comparatif régional" note="Dernières valeurs WDI disponibles par pays." source="Banque mondiale WDI (API)">
            <div className="tblwrap">
              <table className="tbl tbl-compact">
                <thead>
                  <tr><th>Pays</th><th className="n">Internautes (%)</th><th className="n">Mobiles / 100 hab.</th><th className="n">Haut débit / 100 hab.</th><th className="n">Population</th><th className="n">PIB / hab. (USD)</th></tr>
                </thead>
                <tbody>
                  {comp.map((c) => (
                    <tr key={c.iso} className={c.iso === "TGO" ? "ligne-choisie" : ""}>
                      <td className="strong">{c.pays}</td>
                      <td className="n">{dec(c.internet_users_pct, 1)}</td>
                      <td className="n">{dec(c.mobile_subs_p100, 1)}</td>
                      <td className="n">{dec(c.broadband_p100, 2)}</td>
                      <td className="n">{fmt(c.population)}</td>
                      <td className="n">{fmt(c.gdp_pc)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="c5">
          <Panel title="Inclusion financière — Togo (Findex 2024)" note="Part des adultes disposant d'un compte ou utilisant un service financier." source="Global Findex 2024">
            <div className="gauge-grid">
              <Gauge value={tgoF.compte_total} label="Compte total" color="var(--s1)" />
              <Gauge value={tgoF.compte_mobile} label="Compte mobile money" color="var(--s3)" />
              <Gauge value={tgoF.paiement_numerique} label="Paiement numérique" color="var(--s4)" />
              <Gauge value={tgoF.epargne_mobile} label="Épargne mobile" color="var(--s2)" />
            </div>
          </Panel>
        </div>

        <div className="c7">
          <Panel title="Écarts de genre et de ruralité (Findex 2024)" note="Togo : comparaison femmes / hommes et urbain / rural." source="Global Findex 2024 · Banque mondiale">
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {[
                ["Compte total", tgoF.compte_femmes, tgoF.compte_hommes, "%"],
                ["Compte mobile money", tgoF.compte_mobile_femmes, tgoF.compte_mobile_hommes, "%"],
              ].map(([label, f, h, unit]) => (
                <div key={label}>
                  <div className="flex-between mb3"><span style={{ fontSize: 13 }}>{label}</span><span className="mono muted">Femmes {dec(f, 1)} {unit} · Hommes {dec(h, 1)} {unit}</span></div>
                  <div className="bar-list">
                    <div className="bar-row" style={{ gridTemplateColumns: "54px minmax(0,1fr) 54px" }}>
                      <div className="bl">Femmes</div>
                      <div className="track"><span style={{ width: `${f}%`, background: "var(--s2)" }} /></div>
                      <div className="bv">{dec(f, 1)} %</div>
                    </div>
                    <div className="bar-row" style={{ gridTemplateColumns: "54px minmax(0,1fr) 54px" }}>
                      <div className="bl">Hommes</div>
                      <div className="track"><span style={{ width: `${h}%`, background: "var(--s1)" }} /></div>
                      <div className="bv">{dec(h, 1)} %</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="callout mt4">
              Écart de <b>{dec(fr.ecart_compte, 1)} points</b> entre femmes et hommes pour le compte total, et{" "}
              <b>{dec(fr.ecart_mobile, 1)} points</b> pour le compte mobile money. Le compte mobile rural atteint{" "}
              <b>{dec(tgoF.compte_mobile_rural, 1)} %</b>, contre {dec(tgoF.compte_mobile, 1)} % au niveau national.
            </div>
            <div className="chips-inline mt3">
              <span className="chip-static">{dec(tgoF.agents_trop_loin, 1)} % des adultes trouvent un agent trop loin</span>
              <span className="chip-static on">Paiement numérique : {dec(tgoF.paiement_numerique, 1)} %</span>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
