import { useState } from "react";
import { Panel, Pill } from "../../components/ui";
import { aggCantons } from "../../lib/agg";
import { fmt, dec, pct, levelClass } from "../../format";
import { TERMES } from "../../lexique";

const LIGNES = [
  ["Région", (p) => p.region],
  ["Population", (p) => fmt(p.population)],
  ["Couverts par le réseau mobile", (p) => pct(p.couverture_mobile)],
  ["Habitants sans réseau mobile", (p) => fmt(p.population_sans_reseau)],
  ["Cantons en zone blanche", (p) => `${fmt(p.zones_blanches)} sur ${fmt(p.n)}`],
  ["dont à 0 %, à vérifier", (p) => fmt(p.zones_blanches_a_verifier_n)],
  ["Habitants en zone blanche", (p) => fmt(p.pop_zones_blanches)],
  ["Petits cantons peu couverts", (p) => fmt(p.petits_cantons_peu_couverts_n)],
  ["Près d'un service numérique", (p) => pct(p.couverture_combinee)],
  ["Points mobile money pour 10 000 hab.", (p) => dec(p.mm_pour_10k, 1)],
  ["Agences télécom", (p) => fmt(p.n_agences)],
  ["À plus de 10 km d'un service financier", (p) => pct(p.part_gt10km_financier)],
  ["Score de priorité", (p) => dec(p.score_priorite, 1)],
  ["Niveau de priorité", (p) => <Pill tone={levelClass(p.niveau_priorite)}>{p.niveau_priorite}</Pill>],
];

export default function PrefecturesComparer({ prefectures, cantons, choisie }) {
  const parScore = [...prefectures].sort((a, b) => b.score_priorite - a.score_priorite).map((p) => p.prefecture);
  const premiere = choisie || parScore[0];
  const [noms, setNoms] = useState([premiere, parScore.find((n) => n !== premiere)]);
  const colonnes = noms.map((nom) => ({
    ...prefectures.find((p) => p.prefecture === nom),
    ...aggCantons(cantons.filter((c) => c.prefecture === nom)),
  }));

  return (
    <Panel
      title="Comparer deux préfectures"
      aide={<><b>Mode d'emploi</b>Choisissez une préfecture dans chaque liste. Toutes les préfectures du pays sont proposées, quels que soient les filtres.<b>{TERMES.aVerifier.terme}</b>{TERMES.aVerifier.def}<b>{TERMES.service.terme}</b>{TERMES.service.def}</>}
    >
      <div className="tblwrap">
        <table className="tbl tbl-compact tbl-compare">
          <thead>
            <tr>
              <th>Indicateur</th>
              {noms.map((nom, i) => (
                <th className="n" key={i}>
                  <select
                    className="fs"
                    aria-label={i ? "Seconde préfecture" : "Première préfecture"}
                    value={nom}
                    onChange={(e) => setNoms(noms.map((n, j) => (j === i ? e.target.value : n)))}
                  >
                    {prefectures.map((p) => <option key={p.prefecture}>{p.prefecture}</option>)}
                  </select>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {LIGNES.map(([label, lire]) => (
              <tr key={label}>
                <td>{label}</td>
                {colonnes.map((p, i) => <td className="n" key={i}>{lire(p)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
