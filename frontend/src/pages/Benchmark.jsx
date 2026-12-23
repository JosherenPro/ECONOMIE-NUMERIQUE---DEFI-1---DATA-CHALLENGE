import { ResponsiveContainer, LineChart, Line, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, ChartTip, BarList, Gauge } from "../components/ui";
import { fmt, dec, pct } from "../format";
import { TERMES } from "../lexique";

export default function Benchmark({ data }) {
  const b = data.benchmark;
  const comp = b.comparison || [];
  const tgoF = (b.findex?.comparison || []).find((c) => c.iso === "TGO") || {};
  const fr = data.summary.findex_resume || {};
  const mobile = Object.fromEntries((b.series_mobile?.TGO || []).map((p) => [p.year, p.value]));
  const debit = Object.fromEntries((b.series_broadband?.TGO || []).map((p) => [p.year, p.value]));
  const series = (b.series_internet?.TGO || []).map((p) => ({
    year: p.year, internet: p.value, mobile: mobile[p.year], broadband: debit[p.year],
  }));
  const debut = series[0];

  // Togo en couleur pleine, voisins estompés
  const teinte = (iso, togo, voisin) => (
    <Cell key={iso} fill={iso === "TGO" ? togo : voisin} fillOpacity={iso === "TGO" ? 1 : 0.55} />
  );
  const classement = [...comp].sort((a, c) => c.internet_users_pct - a.internet_users_pct);
  const rang = classement.findIndex((c) => c.iso === "TGO") + 1;

  const ecarts = [
    ["Tous les comptes", "Femmes", tgoF.compte_femmes, "Hommes", tgoF.compte_hommes],
    ["Compte mobile money", "Femmes", tgoF.compte_mobile_femmes, "Hommes", tgoF.compte_mobile_hommes],
    ["Compte mobile money", "Rural", tgoF.compte_mobile_rural, "National", tgoF.compte_mobile],
  ];

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <Panel
            title="Internautes et haut débit : le Togo et ses voisins"
            expandable
            aide={<><b>De quoi il s'agit</b>Internautes en % de la population et abonnements au haut débit fixe pour 100 habitants, dernière année disponible.<b>Source</b>Banque mondiale.</>}
            lecture={rang > 0 && <>Pour la part d'internautes, le Togo arrive <b>{rang}ᵉ sur {comp.length}</b> pays comparés.</>}
          >
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={classement} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="pays" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTip formatter={(v, p) => (p?.dataKey === "internet_users_pct" ? pct(v) : `${dec(v, 2)} / 100 hab.`)} />} />
                <Bar isAnimationActive={false} dataKey="internet_users_pct" name="Internautes" fill="var(--s1)" radius={[2, 2, 0, 0]} maxBarSize={26}>
                  {classement.map((c) => teinte(c.iso, "var(--accent)", "var(--s1)"))}
                </Bar>
                <Bar isAnimationActive={false} dataKey="broadband_p100" name="Haut débit fixe" fill="var(--s4)" radius={[2, 2, 0, 0]} maxBarSize={26}>
                  {classement.map((c) => teinte(c.iso, "var(--s2)", "var(--s4)"))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--accent)" }} />Togo : internautes (%)</span>
              <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Togo : haut débit fixe (abonnements pour 100 hab.)</span>
              <span className="lg"><span className="key" style={{ background: "var(--s1)", opacity: 0.55 }} />Voisins : internautes</span>
              <span className="lg"><span className="key" style={{ background: "var(--s4)", opacity: 0.55 }} />Voisins : haut débit</span>
            </div>
          </Panel>
        </div>

        <div className="c7">
          <Panel
            title="Le numérique au Togo depuis 2000"
            expandable
            aide={<><b>De quoi il s'agit</b>Internautes en % de la population ; mobile et haut débit en abonnements pour 100 habitants.<b>{TERMES.abonnements.terme}</b>{TERMES.abonnements.def}<b>Source</b>Banque mondiale.</>}
            lecture={debut && <>En {debut.year}, la part d'internautes n'était que de <b>{pct(debut.internet)}</b>.</>}
          >
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} minTickGap={28} />
                <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTip formatter={(v, p) => (p?.dataKey === "internet" ? pct(v) : `${dec(v, p?.dataKey === "broadband" ? 2 : 1)} / 100 hab.`)} />} />
                <Line isAnimationActive={false} type="monotone" dataKey="internet" name="Internautes (%)" stroke="var(--s1)" strokeWidth={2} dot={false} />
                <Line isAnimationActive={false} type="monotone" dataKey="mobile" name="Abonnements mobiles" stroke="var(--s3)" strokeWidth={2} dot={false} />
                <Line isAnimationActive={false} type="monotone" dataKey="broadband" name="Haut débit fixe" stroke="var(--s2)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Internautes (%)</span>
              <span className="lg"><span className="key" style={{ background: "var(--s3)" }} />Abonnements mobiles (pour 100 hab.)</span>
              <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Abonnements haut débit fixe (pour 100 hab.)</span>
            </div>
          </Panel>
        </div>

        <div className="c5">
          <Panel
            title="Abonnements mobiles et richesse"
            aide={<><b>Source</b>Banque mondiale, dernières valeurs disponibles par pays.</>}
          >
            <div className="tblwrap">
              <table className="tbl tbl-compact">
                <thead>
                  <tr><th>Pays</th><th className="n">Abonnements mobiles / 100 hab.</th><th className="n">PIB par habitant (USD)</th><th className="n">Population</th></tr>
                </thead>
                <tbody>
                  {comp.map((c) => (
                    <tr key={c.iso} className={c.iso === "TGO" ? "ligne-choisie" : ""}>
                      <td className="strong">{c.pays}</td>
                      <td className="n">{dec(c.mobile_subs_p100, 1)}</td>
                      <td className="n">{fmt(c.gdp_pc)}</td>
                      <td className="n">{fmt(c.population)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="c7">
          <Panel
            title="Écarts entre femmes et hommes, et en zone rurale"
            expandable
            aide={<><b>De quoi il s'agit</b>Part des adultes ayant un compte. Findex n'isole pas le milieu urbain : le rural est comparé à la moyenne nationale.<b>Source</b>Global Findex 2024.</>}
            lecture={<>Entre femmes et hommes, l'écart est de <b>{dec(fr.ecart_mobile, 1)} points</b> pour le compte mobile money et de <b>{dec(fr.ecart_compte, 1)} points</b> pour l'ensemble des comptes.</>}
          >
            {ecarts.map(([titre, l1, v1, l2, v2]) => (
              <div key={titre + l1} className="mb3">
                <div className="mb3" style={{ fontSize: 13 }}>{titre}</div>
                <BarList
                  max={100}
                  items={[{ label: l1, value: v1, color: "var(--s2)" }, { label: l2, value: v2, color: "var(--s1)" }]}
                  format={(v) => pct(v)}
                />
              </div>
            ))}
          </Panel>
        </div>

        <div className="c5">
          <Panel
            title="Comptes et paiements au Togo"
            expandable
            aide={<><b>De quoi il s'agit</b>Part des adultes qui ont un compte ou utilisent le service.<b>{TERMES.compte.terme}</b>{TERMES.compte.def}<b>Source</b>Global Findex 2024.</>}
            lecture={<><b>{pct(tgoF.agents_trop_loin)}</b> des adultes disent qu'un agent mobile money est trop loin.</>}
          >
            <div className="gauge-grid">
              <Gauge value={tgoF.compte_total} label="Ont un compte" color="var(--s1)" />
              <Gauge value={tgoF.compte_mobile} label="Ont un compte mobile money" color="var(--s3)" />
              <Gauge value={tgoF.paiement_numerique} label="Paient par voie numérique" color="var(--s4)" />
              <Gauge value={tgoF.epargne_mobile} label="Épargnent par mobile" color="var(--s2)" />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
