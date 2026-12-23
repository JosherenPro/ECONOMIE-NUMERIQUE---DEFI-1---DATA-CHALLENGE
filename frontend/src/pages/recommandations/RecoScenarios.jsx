import { Panel } from "../../components/ui";
import { fmt, dec } from "../../format";
import { TERMES } from "../../lexique";

const NOMS = { tendanciel: "Tendanciel", accelere: "Accéléré", ambitieux: "Ambitieux" };

export default function RecoScenarios({ scenarios }) {
  return (
    <Panel
      title="Trois scénarios à l'horizon 2030"
      aide={<><b>De quoi il s'agit</b>La population en zone blanche baisse chaque année d'un pourcentage fixé à l'avance.<b>{TERMES.zoneBlanche.terme}</b>{TERMES.zoneBlanche.def}<b>Attention</b>Les « nouveaux sites » des scénarios ne sont pas les points mobile money du tableau ci-dessus.</>}
      lecture={<>Ces chiffres sont des <b>hypothèses</b>, pas des prévisions : rythmes, budgets, nombres de sites et couvertures visées sont supposés, sans calcul qui les relie entre eux.</>}
    >
      <div className="tblwrap">
        <table className="tbl tbl-compact">
          <thead>
            <tr>
              <th>Scénario</th>
              <th className="n">Baisse par an</th>
              <th className="n">Habitants en zone blanche en 2030</th>
              <th className="n">Budget supposé</th>
              <th className="n">Nouveaux sites supposés</th>
              <th className="n">Couverture visée (supposée)</th>
            </tr>
          </thead>
          <tbody>
            {scenarios.map((s) => (
              <tr key={s.nom}>
                <td className="strong">{NOMS[s.nom] || s.nom}</td>
                <td className="n">{dec((1 - s.facteur_annuel) * 100, 0)} %</td>
                <td className="n">{fmt(s.population_2030)} hab.</td>
                <td className="n">{fmt(s.investissement_musd)} M USD</td>
                <td className="n">{fmt(s.nouveaux_sites)}</td>
                <td className="n">{s.couverture_cible_pct} %</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
