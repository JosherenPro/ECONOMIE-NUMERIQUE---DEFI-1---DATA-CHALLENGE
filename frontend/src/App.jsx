import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Map as MapIcon, Layers, Building2, MapPin, Smartphone,
  RadioTower, BarChart3, Target, BookOpen, Sun, Moon, ChevronLeft, RotateCcw,
} from "lucide-react";
import { loadAll } from "./api";
import { uniq } from "./lib/agg";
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

const PAGES = {
  overview: {
    eyebrow: "Synthèse nationale",
    title: "Vue d'ensemble",
    sub: "Où en est le Togo sur la couverture numérique et le mobile money, et où se concentrent les zones blanches ?",
    group: "Synthèse",
    icon: LayoutDashboard,
  },
  carte: {
    eyebrow: "Territoires",
    title: "Carte interactive",
    sub: "396 cantons, 19 788 points mobile money, agences et services : explorer la couverture à la maille fine.",
    group: "Territoires",
    icon: MapIcon,
  },
  regions: {
    eyebrow: "Territoires",
    title: "Régions",
    sub: "Cinq régions, cinq trajectoires : le Grand Lomé concentre l'essentiel des infrastructures.",
    group: "Territoires",
    icon: Layers,
  },
  prefectures: {
    eyebrow: "Territoires",
    title: "Préfectures",
    sub: "Classement et comparaison des 39 préfectures sur la couverture, le mobile money et la priorité.",
    group: "Territoires",
    icon: Building2,
  },
  cantons: {
    eyebrow: "Territoires",
    title: "Cantons & zones blanches",
    sub: "La table canton complète : classement, filtres, zones blanches prioritaires et export CSV.",
    group: "Territoires",
    icon: MapPin,
  },
  operateurs: {
    eyebrow: "Marché & services",
    title: "Opérateurs & mobile money",
    sub: "Qui fournit le mobile money, où sont les monopoles, et quelles alertes de parité en découlent ?",
    group: "Marché & services",
    icon: Smartphone,
  },
  infrastructures: {
    eyebrow: "Marché & services",
    title: "Infrastructures & proximité",
    sub: "Fibre et cuivre, écoles, électrification, services financiers, santé et services publics de proximité.",
    group: "Marché & services",
    icon: RadioTower,
  },
  benchmark: {
    eyebrow: "Marché & services",
    title: "Benchmark régional",
    sub: "Le Togo comparé au Bénin, Burkina Faso, Côte d'Ivoire, Ghana et Sénégal — WDI et Findex 2024.",
    group: "Marché & services",
    icon: BarChart3,
  },
  recommandations: {
    eyebrow: "Décision",
    title: "Recommandations",
    sub: "Des actions priorisées, localisées et chiffrées : densifier, équilibrer la parité, structurer le réseau.",
    group: "Décision",
    icon: Target,
  },
  methodologie: {
    eyebrow: "Décision",
    title: "Méthodologie & qualité",
    sub: "Sources, pipeline reproductible, contrôles Q1–Q4, statuts des indicateurs et limites.",
    group: "Décision",
    icon: BookOpen,
  },
};

const NAV = [
  ["Synthèse", ["overview"]],
  ["Territoires", ["carte", "regions", "prefectures", "cantons"]],
  ["Marché & services", ["operateurs", "infrastructures", "benchmark"]],
  ["Décision", ["recommandations", "methodologie"]],
];

export default function App() {
  const initial = typeof window !== "undefined" ? window.location.hash.replace("#", "") : "";
  const [page, setPageState] = useState(PAGES[initial] ? initial : "overview");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({ region: "", prefecture: "" });
  const [folded, setFolded] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("is-dark"));

  const setPage = (p) => {
    setPageState(p);
    if (typeof window !== "undefined") window.location.hash = p;
  };

  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace("#", "");
      if (PAGES[h]) setPageState(h);
    };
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
        <p className="muted">Vérifiez que l'API FastAPI est lancée sur le port 8000 et que le pipeline a été exécuté.</p>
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
      <aside className="rail">
        <div className="brand">
          <div className="rail-head">
            <div className="brand-mark">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
                <rect x="0.5" y="0.5" width="21" height="21" rx="2" fill="none" stroke="var(--accent)" />
                <path d="M4 17 L8 8 L11 13 L14 5 L18 17" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
              </svg>
              <div className="brand-text">
                <div className="brand-name">Atlas du numérique</div>
                <div className="brand-sub">Togo · Défi 1</div>
              </div>
            </div>
            <button className="rail-toggle" type="button" aria-expanded={!folded} onClick={() => setFolded((f) => !f)} title="Replier le menu">
              <ChevronLeft size={14} />
            </button>
          </div>
        </div>

        <nav className="nav" aria-label="Navigation principale">
          {NAV.map(([group, keys]) => (
            <div key={group} style={{ display: "contents" }}>
              <div className="nav-group">{group}</div>
              {keys.map((k) => {
                const P = PAGES[k];
                const Icon = P.icon;
                return (
                  <button
                    key={k}
                    className="nav-item"
                    aria-current={page === k ? "page" : undefined}
                    onClick={() => setPage(k)}
                  >
                    <span className="idx" aria-hidden="true"><Icon size={17} strokeWidth={1.5} /></span>
                    <span className="lbl">{P.title}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="rail-tools">
          <button className="rail-btn" id="theme-toggle" type="button" onClick={toggleTheme} title="Changer de thème">
            <span className="ico" aria-hidden="true">
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </span>
            <span className="txt">{dark ? "Mode clair" : "Mode sombre"}</span>
          </button>
        </div>
        <div className="rail-foot">
          396 cantons · 39 préfectures<br />
          5 régions · 19 788 points MM<br />
          RGPH-5 2022 · PRISE 2021/22
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-main">
            <div>
              <div className="eyebrow">{meta.eyebrow}</div>
              <h1>{meta.title}</h1>
              <div className="sub">{meta.sub}</div>
            </div>
            <div className="topbar-inst">
              <div className="txt">
                <span className="inst">République togolaise · Togo AI Lab — MESPTN</span>
                <span className="prog">Data Challenge Économie numérique</span>
              </div>
              <svg width="42" height="28" viewBox="0 0 42 28" role="img" aria-label="Drapeau du Togo">
                <rect width="42" height="28" fill="#FFCE00" />
                <rect width="42" height="5.6" y="0" fill="#0A7A3C" />
                <rect width="42" height="5.6" y="11.2" fill="#0A7A3C" />
                <rect width="42" height="5.6" y="22.4" fill="#0A7A3C" />
                <rect width="16.8" height="16.8" fill="#D21034" />
                <polygon points="8.4,3.2 9.7,6.8 13.5,6.8 10.4,9.1 11.6,12.7 8.4,10.5 5.2,12.7 6.4,9.1 3.3,6.8 7.1,6.8" fill="#FFFFFF" />
              </svg>
            </div>
          </div>
          <div className="filterbar">
            <div className="fgroup">
              <label className="flabel" htmlFor="f-region">Région</label>
              <select id="f-region" className="fs" value={filters.region} onChange={(e) => setRegion(e.target.value)}>
                <option value="">Toutes les régions</option>
                {regions.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="fgroup">
              <label className="flabel" htmlFor="f-pref">Préfecture</label>
              <select
                id="f-pref"
                className="fs"
                value={filters.prefecture}
                onChange={(e) => setFilters((f) => ({ ...f, prefecture: e.target.value }))}
              >
                <option value="">Toutes les préfectures</option>
                {prefectures.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="fgroup">
              <span className="flabel">Périmètre</span>
              <div className="chips-inline">
                <span className={`chip-static ${!filters.region && !filters.prefecture ? "on" : ""}`}>National</span>
                {filters.region && <span className="chip-static on">{filters.region}</span>}
                {filters.prefecture && <span className="chip-static on">{filters.prefecture}</span>}
              </div>
            </div>
            <div className="fspacer" />
            {(filters.region || filters.prefecture) && (
              <button className="tbtn" onClick={resetFilters} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <RotateCcw size={12} /> Réinitialiser
              </button>
            )}
            <div className="fmeta">
              <span>{meta.group}</span>
              <span>·</span>
              <span>{data.summary.meta.counts.cantons} cantons</span>
            </div>
          </div>
        </header>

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

        <footer className="footer-note">
          <span>Atlas du numérique — Togo · Défi 1 Économie numérique · version fusionnée</span>
          <span>Géoportail national · RGPH-5 2022 · WorldPop 2020 · Banque mondiale</span>
        </footer>
      </div>
    </div>
  );
}
