import { useEffect, useRef } from "react";
import { Sun, Moon, ChevronLeft } from "lucide-react";
import { NAV, PAGES } from "./pagesMeta";
import logo from "../assets/logo-togo-ai-lab.svg";

export default function Sidebar({ page, setPage, folded, setFolded, dark, toggleTheme }) {
  const navRef = useRef(null);

  useEffect(() => {
    const active = navRef.current?.querySelector('[aria-current="page"]');
    active?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [page]);

  return (
    <aside className="rail">
      <div className="brand">
        <div className="rail-head">
          <div className="brand-mark">
            <img src={logo} width="23" height="36" alt="Togo AI Lab" />
            <div className="brand-text">
              <div className="brand-name">Atlas du numérique</div>
              <div className="brand-sub">Togo · Défi 1</div>
            </div>
          </div>
          <div className="rail-head-actions">
            <button
              className="rail-theme-mini"
              type="button"
              onClick={toggleTheme}
              title={dark ? "Mode clair" : "Mode sombre"}
              aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}
            >
              {dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              className="rail-toggle"
              type="button"
              aria-expanded={!folded}
              onClick={() => setFolded((f) => !f)}
              title="Replier le menu"
            >
              <ChevronLeft size={14} />
            </button>
          </div>
        </div>
      </div>

      <nav className="nav" ref={navRef} aria-label="Navigation principale">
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
        Géoportail national · PRISE 2021/22<br />
        RGPH-5 2022 · WorldPop 2020<br />
        Banque mondiale
      </div>
    </aside>
  );
}
