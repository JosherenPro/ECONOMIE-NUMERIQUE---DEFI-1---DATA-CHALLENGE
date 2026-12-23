import { Panel } from "../../components/ui";
import { fmt, dec } from "../../format";
import { TERMES } from "../../lexique";

const fibreM = (c) => (Number(c.fibre_enterree_m) || 0) + (Number(c.fibre_aerien_m) || 0);

function synthese({ summary, cantons, recommandations, optimisation }) {
  const nat = summary.national;
  const sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0);

  const cibles = recommandations.filter((r) => r.type === "cible_mm");
  const retard = [...cibles].sort((a, b) => b.quantite - a.quantite)[0];
  const premierSite = (optimisation.sites || [])[0];

  const prefsDatacenter = [...new Set(cantons.filter((c) => c.n_datacenters > 0).map((c) => c.prefecture))];
  const partFibreMaritime = (sum(cantons.filter((c) => c.region === "Maritime"), fibreM) / Math.max(1, sum(cantons, fibreM))) * 100;

  const agencesCanal = sum(cantons, (c) => c.n_agences - c.n_agences_togocom - c.n_agences_moov);
  const anneesConnues = sum(summary.agences_anciennete?.par_annee || [], (a) => Number(a.n) || 0);
  const pointsHorsLimites = summary.quality.points_hors_polygones?.agents_mobile_money;

  return [
    {
      domaine: "Mobile money",
      titre: "Ouvrir des points mobile money là où ils manquent, à commencer par les marchés",
      constat: <><b>{fmt(nat.marches_sans_mm)}</b> des {fmt(nat.n_marches)} marchés n'ont aucun point mobile money à moins de 1 km.</>,
      decision: "Ouvrir d'abord les points sur les marchés qui font gagner le plus d'habitants, puis amener chaque canton à la moyenne nationale.",
      preuves: [
        premierSite && [`+${fmt(premierSite.gain_hab)}`, `habitants avec le premier nouveau point, à ${premierSite.canton}`],
        [fmt(sum(cibles, (r) => r.quantite)), "points à ajouter pour que chaque canton atteigne la moyenne"],
        [fmt(nat.population / Math.max(1, nat.n_mobile_money)), "habitants par point, la moyenne nationale"],
        retard && [fmt(retard.quantite), `points manquants à ${retard.territoire}, le plus grand retard`],
      ].filter(Boolean),
    },
    {
      domaine: "Datacenters et fibre",
      titre: "Installer un datacenter hors du Grand Lomé et étendre la fibre",
      constat: <>Les <b>{fmt(nat.n_datacenters)}</b> datacenters du pays sont {prefsDatacenter.length === 1 ? <>tous dans la préfecture {prefsDatacenter[0]}</> : <>répartis dans {prefsDatacenter.join(", ")}</>}.</>,
      decision: "Implanter un second datacenter hors du Grand Lomé et prolonger la fibre vers les chefs-lieux de préfecture hors de la région Maritime.",
      preuves: [
        [`${dec(partFibreMaritime, 0)} %`, "des kilomètres de fibre sont dans la région Maritime"],
        [fmt(cantons.filter((c) => fibreM(c) > 0).length), `cantons sur ${fmt(cantons.length)} ont de la fibre`],
      ],
    },
    {
      domaine: "Données",
      titre: "Publier les données qui manquent pour décider",
      constat: <>La couche des agences CANAL+ est vide et les champs d'enquête détaillés sont en grande partie non renseignés.</>,
      decision: "Compléter et publier ces champs, ainsi que les indicateurs d'équipement des écoles et des centres de santé.",
      preuves: [
        [fmt(agencesCanal), "agence CANAL+ dans les données ouvertes"],
        [`${fmt(anneesConnues)} / ${fmt(nat.n_agences)}`, "agences dont l'année d'ouverture est connue"],
        pointsHorsLimites !== undefined && [fmt(pointsHorsLimites), "points mobile money hors des limites de canton"],
      ].filter(Boolean),
    },
    {
      domaine: "Écoles",
      titre: "Raccorder en priorité les écoles situées en zone blanche",
      constat: <><b>{fmt(nat.ecoles_zone_blanche)}</b> écoles primaires sont dans un canton en zone blanche.</>,
      decision: "Les raccorder en premier et publier la part des élèves connectés à Internet, aujourd'hui absente.",
      preuves: [
        [`${dec((nat.ecoles_zone_blanche / Math.max(1, nat.n_ecoles)) * 100, 1)} %`, "des écoles primaires du pays"],
        [fmt(nat.zones_blanches_n), "cantons en zone blanche"],
        [fmt(nat.zones_blanches_pop), "habitants dans ces cantons"],
      ],
    },
  ];
}

export default function RecoSynthese({ data }) {
  return (
    <Panel
      title="Quatre priorités"
      aide={<><b>De quoi il s'agit</b>Une recommandation par domaine. Les chiffres de droite permettent de la vérifier.<b>{TERMES.zoneBlanche.terme}</b>{TERMES.zoneBlanche.def}</>}
      lecture="Ce sont des recommandations : les chiffres sont vérifiables, les arbitrages se discutent."
    >
      {synthese(data).map((r, i) => (
        <div className="reco" key={r.domaine}>
          <div>
            <div className="reco-tete">
              <span className="reco-rang">{i + 1}</span>
              <span className="reco-titre">{r.titre}</span>
              <span className="reco-dom">{r.domaine}</span>
            </div>
            <p>{r.constat}</p>
            <p><b>Décision.</b> {r.decision}</p>
          </div>
          <div className="reco-preuve">
            {r.preuves.map(([valeur, texte]) => (
              <div key={texte}><b>{valeur}</b>{texte}</div>
            ))}
          </div>
        </div>
      ))}
    </Panel>
  );
}
