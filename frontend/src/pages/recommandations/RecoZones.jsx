import { useState } from "react";
import { Panel, Pill, ThTri } from "../../components/ui";
import { fmt, pct, dec, levelClass } from "../../format";
import { trier } from "../../lib/agg";
import { exporterCsv } from "../../lib/csv";
import { TERMES } from "../../lexique";

const COLS = [
  ["canton", "Canton", "text"],
  ["prefecture", "Préfecture", "text"],
  ["region", "Région", "text"],
  ["population", "Population", "num"],
  ["couverture_mobile_pct", "Réseau mobile (%)", "num"],
  ["population_sans_reseau", "Habitants à couvrir", "num"],
  ["etape", "Première étape", "text"],
  ["score_priorite", "Score de priorité", "num"],
  ["niveau_priorite", "Niveau de priorité", "text"],
];

export default function RecoZones({ zones }) {
  const [sort, setSort] = useState({ key: "population_sans_reseau", dir: -1 });
  const rows = trier(zones.map((z) => ({ ...z, etape: z.a_verifier ? "Vérifier sur le terrain" : "Couvrir" })), sort);

  return (
    <Panel
      title={`Priorité n° 1 : les ${fmt(zones.length)} cantons en zone blanche`}
      aide={<><b>Mode d'emploi</b>Cliquez un en-tête pour trier. Le fichier CSV reprend cette liste, dans l'ordre affiché.<b>{TERMES.zoneBlanche.terme}</b>{TERMES.zoneBlanche.def}<b>{TERMES.aVerifier.terme}</b>{TERMES.aVerifier.def}<b>Habitants à couvrir</b>{TERMES.sansReseau.def}</>}
      lecture={<><b>{fmt(zones.filter((z) => z.a_verifier).length)} cantons</b> sont à 0 % dans la source officielle : y vérifier le réseau avant d'investir.</>}
      right={<button type="button" className="tbtn" onClick={() => exporterCsv("zones_blanches_togo.csv", COLS.map(([k]) => [k, (z) => z[k]]), rows)}>Exporter en CSV</button>}
    >
      <div className="tblwrap table-scroll">
        <table className="tbl tbl-compact">
          <thead>
            <tr>{COLS.map(([k, l, kind]) => <ThTri key={k} cle={k} label={l} kind={kind} sort={sort} onSort={setSort} />)}</tr>
          </thead>
          <tbody>
            {rows.map((z) => (
              <tr key={z.canton_id}>
                <td className="strong">{z.canton}</td>
                <td>{z.prefecture}</td>
                <td>{z.region}</td>
                <td className="n">{fmt(z.population)}</td>
                <td className="n">{pct(z.couverture_mobile_pct)}</td>
                <td className="n">{fmt(z.population_sans_reseau)}</td>
                <td><Pill tone={z.a_verifier ? "moyenne" : "info"}>{z.etape}</Pill></td>
                <td className="n">{dec(z.score_priorite, 1)}</td>
                <td><Pill tone={levelClass(z.niveau_priorite)}>{z.niveau_priorite}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
