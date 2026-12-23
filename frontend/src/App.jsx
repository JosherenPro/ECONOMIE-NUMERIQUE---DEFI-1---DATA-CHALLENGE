import { useEffect, useMemo, useState } from "react";
import { loadAll } from "./api";
import { uniq } from "./lib/agg";
import { lireAdresse, ecrireAdresse } from "./lib/adresse";
import { PAGES } from "./components/pagesMeta";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import Overview from "./pages/Overview";
import Carte from "./pages/Carte";
import Regions from "./pages/Regions";
import Prefectures from "./pages/Prefectures";
import Cantons from "./pages/Cantons";
import Operateurs from "./pages/Operateurs";
import Infrastructures from "./pages/Infrastructures";
import Benchmark from "./pages/Benchmark";
import Recommandations from "./pages/Recommandations";
import Methodologie from "./pages/Methodologie";
import Lexique from "./pages/Lexique";

const SANS_FILTRE = ["recommandations", "benchmark", "methodologie", "lexique"];

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [folded, setFolded] = useState(() => {
    try {
      return localStorage.getItem("atlas-num:folded") === "1";
    } catch (e) {
      return false;
    }
  });
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("is-dark"));

  const toggleFolded = (next) => {
    setFolded((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      try {
        localStorage.setItem("atlas-num:folded", value ? "1" : "0");
      } catch (e) { /* stockage indisponible */ }
      return value;
    });
  };

  const { page, filters } = useMemo(() => lireAdresse(hash, PAGES, data?.cantons), [hash, data]);
  const setPage = (p) => {
    window.location.hash = ecrireAdresse(p, filters);
  };
  const setFilters = (f) => {
    window.location.hash = ecrireAdresse(page, typeof f === "function" ? f(filters) : f);
  };

  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    let alive = true;
    loadAll()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message || String(e)));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("is-dark", next);
    document.documentElement.setAttribute("data-theme", next ? "dark" : "light");
    document.documentElement.style.background = next ? "#0D1012" : "#F6F8F7";
    try {
      localStorage.setItem("atlas-num:theme", next ? "dark" : "light");
    } catch (e) { /* stockage indisponible */ }
  };

  const regions = useMemo(() => (data ? uniq(data.cantons.map((c) => c.region)) : []), [data]);
  const prefectures = useMemo(() => {
    if (!data) return [];
    const base = filters.region
      ? data.cantons.filter((c) => c.region === filters.region)
      : data.cantons;
    return uniq(base.map((c) => c.prefecture));
  }, [data, filters.region]);

  const meta = PAGES[page];

  const setRegion = (region) => {
    setFilters((f) => ({
      region,
      prefecture: f.prefecture && data.cantons.some((c) => c.region === region && c.prefecture === f.prefecture) ? f.prefecture : "",
    }));
  };

  const resetFilters = () => setFilters({ region: "", prefecture: "" });

  if (error) {
    return (
      <div className="error-screen">
        <h1>Impossible de charger les données</h1>
        <p className="lead">{error}</p>
        <p className="muted">Vérifiez que le serveur est lancé sur le port 8000 et que les données ont été calculées.</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="loading-screen">
        <div className="rouet" />
        <div>Chargement de l'Atlas du numérique…</div>
      </div>
    );
  }

  const pageProps = { data, filters, setFilters, navigate: setPage };

  return (
    <div className={`app ${folded ? "is-folded" : ""}`}>
      <Sidebar
        page={page}
        setPage={setPage}
        folded={folded}
        setFolded={toggleFolded}
        dark={dark}
        toggleTheme={toggleTheme}
      />

      <div className="main">
        <Topbar
          meta={meta}
          filtrable={!SANS_FILTRE.includes(page)}
          filters={filters}
          regions={regions}
          prefectures={prefectures}
          setRegion={setRegion}
          setFilters={setFilters}
          resetFilters={resetFilters}
        />

        {page === "overview" && <Overview {...pageProps} />}
        {page === "carte" && <Carte {...pageProps} />}
        {page === "regions" && <Regions {...pageProps} />}
        {page === "prefectures" && <Prefectures {...pageProps} />}
        {page === "cantons" && <Cantons {...pageProps} />}
        {page === "operateurs" && <Operateurs {...pageProps} />}
        {page === "infrastructures" && <Infrastructures {...pageProps} />}
        {page === "benchmark" && <Benchmark {...pageProps} />}
        {page === "recommandations" && <Recommandations {...pageProps} />}
        {page === "methodologie" && <Methodologie {...pageProps} />}
        {page === "lexique" && <Lexique {...pageProps} />}

        <footer className="footer-note">
          <span>Atlas du numérique — Togo · Défi 1 Économie numérique</span>
          <span>Géoportail national · RGPH-5 2022 · WorldPop 2020 · Banque mondiale</span>
        </footer>
      </div>
    </div>
  );
}
