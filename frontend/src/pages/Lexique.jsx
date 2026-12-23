import { useState } from "react";
import { Panel } from "../components/ui";
import { TERMES, GROUPES, defScore } from "../lexique";

const normaliser = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default function Lexique({ data }) {
  const [q, setQ] = useState("");
  const termes = { ...TERMES, score: { ...TERMES.score, def: defScore(data.summary.score_priorite) } };
  const cherche = normaliser(q.trim());
  const groupes = GROUPES
    .map(([titre, ids]) => [
      titre,
      ids.map((id) => termes[id]).filter((t) => !cherche || normaliser(`${t.terme} ${t.def}`).includes(cherche)),
    ])
    .filter(([, liste]) => liste.length);

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <input
            type="search"
            className="search-input lexique-recherche"
            placeholder="Chercher un terme…"
            aria-label="Chercher un terme"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {groupes.map(([titre, liste]) => (
          <div className="c6" key={titre}>
            <Panel title={titre}>
              <dl className="lexique">
                {liste.map((t) => (
                  <div key={t.terme}>
                    <dt>{t.terme}</dt>
                    <dd>{t.def}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>
        ))}
        {!groupes.length && <div className="c12 muted">Aucun terme ne correspond à « {q} ».</div>}
      </div>
    </div>
  );
}
