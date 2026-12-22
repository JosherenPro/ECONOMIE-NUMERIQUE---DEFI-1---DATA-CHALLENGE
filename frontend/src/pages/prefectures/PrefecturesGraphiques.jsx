import { Panel, BarList } from "../../components/ui";
import Donut from "../../components/Donut";
import { fmt, dec, pct } from "../../format";

const NIVEAUX = [
  ["Haute", "var(--crit)"],
  ["Moyenne", "var(--warn)"],
  ["Faible", "var(--s3)"],
];

export default function PrefecturesGraphiques({ prefectures }) {
  const trier = (cle) =>
    prefectures.filter((p) => Number.isFinite(p[cle]) && p[cle] > 0).sort((a, b) => b[cle] - a[cle]).slice(0, 12);
  const prioritaires = trier("score_priorite");
  const couvertes = trier("couverture_combinee_pct");
  const moinsServies = trier("habitants_par_mm");
  const niveaux = NIVEAUX.map(([label, color]) => ({
    label: `Priorité ${label.toLowerCase()}`,
    color,
    value: prefectures.filter((p) => p.niveau_priorite === label).length,
  }));

  return (
    <>
      <div className="c6">
        <Panel
          title="Préfectures les plus prioritaires"
          expandable
          aide={<><b>Score de priorité</b>Moyenne des cantons de la préfecture : population non couverte, densité et écart de service.</>}
          lecture={prioritaires.length > 0 && <><b>{prioritaires[0].prefecture}</b> arrive en tête des préfectures à traiter.</>}
        >
          <BarList color="var(--crit)" items={prioritaires.map((p) => ({ label: p.prefecture, value: p.score_priorite }))} format={(v) => dec(v, 1)} />
        </Panel>
      </div>

      <div className="c6">
        <Panel
          title="Meilleure couverture combinée"
          expandable
          aide={<><b>Couverture combinée</b>Estimation : part des habitants à portée d'une agence, d'un datacenter ou d'un point mobile money.</>}
        >
          <BarList max={100} color="var(--s3)" items={couvertes.map((p) => ({ label: p.prefecture, value: p.couverture_combinee_pct }))} format={(v) => pct(v)} />
        </Panel>
      </div>

      <div className="c5">
        <Panel
          title="Préfectures par niveau de priorité"
          expandable
          aide={<><b>De quoi il s'agit</b>Nombre de préfectures dans chaque niveau de priorité.</>}
        >
          <Donut items={niveaux} />
        </Panel>
      </div>

      <div className="c7">
        <Panel
          title="Le plus d'habitants par point mobile money"
          expandable
          aide={<><b>De quoi il s'agit</b>Population de la préfecture divisée par son nombre de points mobile money. Plus le chiffre est haut, moins l'accès est facile.</>}
          lecture={moinsServies.length > 0 && <>Dans <b>{moinsServies[0].prefecture}</b>, on compte un point pour {fmt(moinsServies[0].habitants_par_mm)} habitants.</>}
        >
          <BarList items={moinsServies.map((p) => ({ label: p.prefecture, value: p.habitants_par_mm }))} format={(v) => `${fmt(v)} hab.`} />
        </Panel>
      </div>
    </>
  );
}
