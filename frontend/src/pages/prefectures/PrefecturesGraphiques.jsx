import { Panel, BarList } from "../../components/ui";
import Donut from "../../components/Donut";
import { fmt, dec } from "../../format";
import { TERMES } from "../../lexique";

const NIVEAUX = [
  ["Haute", "var(--crit)"],
  ["Moyenne", "var(--warn)"],
  ["Faible", "var(--s3)"],
];

export default function PrefecturesGraphiques({ prefectures }) {
  const trier = (cle) =>
    prefectures.filter((p) => Number.isFinite(p[cle]) && p[cle] > 0).sort((a, b) => b[cle] - a[cle]).slice(0, 12);
  const prioritaires = trier("score_priorite");
  const moinsServies = trier("habitants_par_mm");
  const niveaux = NIVEAUX.map(([label, color]) => ({
    label: `Priorité ${label.toLowerCase()}`,
    color,
    value: prefectures.filter((p) => p.niveau_priorite === label).length,
  }));

  return (
    <>
      <div className="c4">
        <Panel
          title="Préfectures les plus prioritaires"
          expandable
          aide={<><b>{TERMES.score.terme}</b>{TERMES.score.def}<b>Pour une préfecture</b>Moyenne des scores de ses cantons.</>}
          lecture={prioritaires.length > 0 && <><b>{prioritaires[0].prefecture}</b> arrive en tête des préfectures à traiter.</>}
        >
          <BarList color="var(--crit)" items={prioritaires.map((p) => ({ label: p.prefecture, value: p.score_priorite }))} format={(v) => dec(v, 1)} />
        </Panel>
      </div>

      <div className="c4">
        <Panel
          title="Le plus d'habitants par point mobile money"
          expandable
          aide={<><b>De quoi il s'agit</b>Population de la préfecture divisée par son nombre de points mobile money. Plus le chiffre est haut, moins l'accès est facile.</>}
          lecture={moinsServies.length > 0 && <>Dans <b>{moinsServies[0].prefecture}</b>, on compte un point pour {fmt(moinsServies[0].habitants_par_mm)} habitants.</>}
        >
          <BarList items={moinsServies.map((p) => ({ label: p.prefecture, value: p.habitants_par_mm }))} format={(v) => fmt(v)} />
        </Panel>
      </div>

      <div className="c4">
        <Panel
          title="Préfectures par niveau de priorité"
          expandable
          aide={<><b>De quoi il s'agit</b>Nombre de préfectures dans chaque niveau de priorité.</>}
        >
          <Donut items={niveaux} />
        </Panel>
      </div>
    </>
  );
}
