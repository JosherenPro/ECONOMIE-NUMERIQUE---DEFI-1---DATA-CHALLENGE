import { useEffect, useMemo, useState } from "react";
import { loadAll } from "../src/api";
import { uniq } from "../src/lib/agg";
import { lireAdresse, ecrireAdresse } from "../src/lib/adresse";
import Methode from "./Methode";
import logo from "../src/assets/logo-togo-ai-lab.svg";
import TableauDeBord from "./TableauDeBord";

const ONGLETS = { overview: "Tableau de bord", methodologie: "Méthode et données" };

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHash);
    loadAll().then(setData).catch((e) => setError(e.message || String(e)));
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const { page, filters } = useMemo(() => lireAdresse(hash, ONGLETS, data?.cantons), [hash, data]);
  const aller = (p, f = filters) => {
    window.location.hash = ecrireAdresse(p, f);
  };

  if (error) {
    return (
      <div className="error-screen">
        <h1>Impossible de charger les données</h1>
        <p className="lead">{error}</p>
      </div>
    );
  }
  if (!data) {
    return <div className="loading-screen"><div className="rouet" /><div>Chargement des données…</div></div>;
  }

  const regions = uniq(data.cantons.map((c) => c.region));
  const prefectures = uniq(data.cantons.filter((c) => !filters.region || c.region === filters.region).map((c) => c.prefecture));

  return (
    <div className={`up ${page === "overview" ? "up-fixe" : ""}`}>
      <header className="up-tete">
        <img src={logo} alt="Togo AI Lab" />
        <div className="up-titre">
          <h1>Économie numérique au Togo</h1>
          <div>Réseau mobile, mobile money et services financiers dans les 396 cantons · Géoportail 2021/2022, recensement 2022</div>
        </div>
        <nav className="up-onglets" aria-label="Onglets">
          {Object.entries(ONGLETS).map(([cle, nom]) => (
            <button type="button" key={cle} aria-current={page === cle ? "page" : undefined} onClick={() => aller(cle)}>{nom}</button>
          ))}
        </nav>
        {page === "overview" && (
          <div className="up-filtres">
            <select className="fs" aria-label="Région" value={filters.region} onChange={(e) => aller(page, { region: e.target.value, prefecture: "" })}>
              <option value="">Toutes les régions</option>
              {regions.map((r) => <option key={r}>{r}</option>)}
            </select>
            <select className="fs" aria-label="Préfecture" value={filters.prefecture} onChange={(e) => aller(page, { ...filters, prefecture: e.target.value })}>
              <option value="">Toutes les préfectures</option>
              {prefectures.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
        )}
      </header>

      {page === "overview"
        ? <TableauDeBord data={data} filters={filters} />
        : <Methode data={data} />}
    </div>
  );
}
