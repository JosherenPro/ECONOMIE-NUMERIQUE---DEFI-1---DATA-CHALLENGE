import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, ChartTip, BarList } from "../components/ui";
import { fmt, dec, pct } from "../format";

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

  // Togo en couleur, voisins en gris
  const classement = (cle) =>
    [...comp]
      .sort((a, c) => c[cle] - a[cle])
      .map((c) => ({ label: c.pays, value: c[cle], color: c.iso === "TGO" ? "var(--accent)" : "var(--line-2)" }));
  const rang = classement("internet_users_pct").findIndex((c) => c.color === "var(--accent)") + 1;

  const ecarts = [
    ["Tous les comptes", "Femmes", tgoF.compte_femmes, "Hommes", tgoF.compte_hommes],
    ["Compte mobile money", "Femmes", tgoF.compte_mobile_femmes, "Hommes", tgoF.compte_mobile_hommes],
    ["Compte mobile money", "Rural", tgoF.compte_mobile_rural, "National", tgoF.compte_mobile],
  ];

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c6">
          <Panel
            title="Internautes : le Togo et ses voisins"
            expandable
            aide={<><b>De quoi il s'agit</b>Part des habitants qui utilisent Internet, dernière année disponible.<b>Source</b>Banque mondiale.</>}
            lecture={rang > 0 && <>Le Togo arrive <b>{rang}ᵉ sur {comp.length}</b> pays comparés.</>}
          >
            <BarList max={100} items={classement("internet_users_pct")} format={(v) => pct(v)} />
          </Panel>
        </div>

        <div className="c6">
          <Panel
            title="Haut débit fixe"
            expandable
            aide={<><b>De quoi il s'agit</b>Abonnements au haut débit fixe pour 100 habitants, dernière année disponible.<b>Source</b>Banque mondiale.</>}
            lecture={<>Le haut débit fixe reste <b>marginal</b> au Togo.</>}
          >
            <BarList items={classement("broadband_p100")} format={(v) => dec(v, 2)} />
          </Panel>
        </div>

        <div className="c7">
          <Panel
            title="Le numérique au Togo depuis 2000"
            expandable
            aide={<><b>De quoi il s'agit</b>Internautes en % de la population ; mobile et haut débit en abonnements pour 100 habitants.<b>Source</b>Banque mondiale.</>}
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
              <span className="lg"><span className="key" style={{ background: "var(--s3)" }} />Mobiles (/ 100 hab.)</span>
              <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Haut débit (/ 100 hab.)</span>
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
                  <tr><th>Pays</th><th className="n">Mobiles / 100 hab.</th><th className="n">PIB / hab. (USD)</th><th className="n">Population</th></tr>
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
            aide={<><b>De quoi il s'agit</b>Part des adultes qui ont un compte ou utilisent le service.<b>Source</b>Global Findex 2024.</>}
            lecture={<><b>{pct(tgoF.agents_trop_loin)}</b> des adultes disent qu'un agent mobile money est trop loin.</>}
          >
            <BarList
              className="large"
              max={100}
              color="var(--s3)"
              items={[
                { label: "Ont un compte", value: tgoF.compte_total },
                { label: "Paient par voie numérique", value: tgoF.paiement_numerique },
                { label: "Épargnent par mobile", value: tgoF.epargne_mobile },
              ]}
              format={(v) => pct(v)}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
