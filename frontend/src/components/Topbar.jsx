import { RotateCcw } from "lucide-react";

export default function Topbar({
  meta,
  filtrable,
  filters,
  regions,
  prefectures,
  setRegion,
  setFilters,
  resetFilters,
}) {
  const hasFilter = Boolean(filters.region || filters.prefecture);

  return (
    <>
      <header className="topbar">
        <div className="topbar-main">
          <div>
            <div className="eyebrow">{meta.eyebrow}</div>
            <h1>{meta.title}</h1>
            <div className="sub">{meta.sub}</div>
          </div>
          <div className="topbar-inst">
            <div className="txt">
              <span className="inst">République togolaise · Togo AI Lab / MESPTN</span>
              <span className="prog">Data Challenge Économie numérique</span>
            </div>
            <svg className="armes" width="47" height="65" viewBox="0 0 300 420" role="img" aria-label="Armoiries de la République togolaise">
              <ellipse cx="150" cy="210" rx="143" ry="203" fill="#FFFFFF" stroke="#0A7A3C" strokeWidth="12" />
              <ellipse cx="150" cy="210" rx="128" ry="188" fill="none" stroke="#0A7A3C" strokeWidth="4" />
              <path d="M40 108 A140 140 0 0 1 260 108 L252 134 A118 118 0 0 0 48 134 Z" fill="#FFFFFF" stroke="#1F2A24" strokeWidth="2.5" />
              <path id="devise-togo" d="M52 122 A126 126 0 0 1 248 122" fill="none" />
              <text fontFamily="Archivo, Segoe UI, sans-serif" fontSize="19" fontWeight="600" letterSpacing="0.6" fill="#1F2A24">
                <textPath href="#devise-togo" startOffset="50%" textAnchor="middle">TRAVAIL LIBERTÉ PATRIE</textPath>
              </text>
              <g transform="translate(150,262) rotate(-33)">
                <rect x="-2.5" y="-142" width="5" height="152" rx="2.5" fill="#FFCE00" />
                <circle cx="0" cy="-146" r="5.5" fill="#FFCE00" />
                <g transform="translate(-2.5,-136) scale(-1,1)">
                  <rect width="76" height="47" fill="#0A7A3C" />
                  <rect y="9.4" width="76" height="9.4" fill="#FFCE00" />
                  <rect y="28.2" width="76" height="9.4" fill="#FFCE00" />
                  <rect width="28.2" height="28.2" fill="#D21034" />
                  <polygon fill="#FFFFFF" points="14.1,5.6 16.2,11.6 22.6,11.7 17.4,15.6 19.4,21.7 14.1,17.9 8.8,21.7 10.8,15.6 5.6,11.7 12,11.6" />
                </g>
              </g>
              <g transform="translate(150,262) rotate(33)">
                <rect x="-2.5" y="-142" width="5" height="152" rx="2.5" fill="#FFCE00" />
                <circle cx="0" cy="-146" r="5.5" fill="#FFCE00" />
                <g transform="translate(2.5,-136)">
                  <rect width="76" height="47" fill="#0A7A3C" />
                  <rect y="9.4" width="76" height="9.4" fill="#FFCE00" />
                  <rect y="28.2" width="76" height="9.4" fill="#FFCE00" />
                  <rect width="28.2" height="28.2" fill="#D21034" />
                  <polygon fill="#FFFFFF" points="14.1,5.6 16.2,11.6 22.6,11.7 17.4,15.6 19.4,21.7 14.1,17.9 8.8,21.7 10.8,15.6 5.6,11.7 12,11.6" />
                </g>
              </g>
              <polygon points="150.0,168.0 158.4,185.8 173.0,172.6 173.9,192.2 192.4,185.6 185.8,204.1 205.4,205.0 192.2,219.6 210.0,228.0 192.2,236.4 205.4,251.0 185.8,251.9 192.4,270.4 173.9,263.8 173.0,283.4 158.4,270.2 150.0,288.0 141.6,270.2 127.0,283.4 126.1,263.8 107.6,270.4 114.2,251.9 94.6,251.0 107.8,236.4 90.0,228.0 107.8,219.6 94.6,205.0 114.2,204.1 107.6,185.6 126.1,192.2 127.0,172.6 141.6,185.8" fill="#FFCE00" />
              <circle cx="150" cy="228" r="45" fill="#FFCE00" />
              <text x="150" y="228" textAnchor="middle" dominantBaseline="central" fontFamily="Archivo, Segoe UI, sans-serif" fontSize="50" fontWeight="700" letterSpacing="1" fill="#111111">RT</text>
              <g transform="translate(120,248) scale(-0.95,0.95)">
                <path d="M16 96 C5 93 -2 81 2 68 C6 56 17 51 25 55 C17 57 12 64 14 72 C16 80 23 83 28 80 L26 93 Z" fill="#D21034" />
                <path d="M45 6 C53 6 60 14 60 24 C60 29 58 33 55 36 L61 40 L50 44 C53 49 58 52 62 52 L59 61 C51 61 44 57 40 50 C41 61 38 71 34 80 C29 91 27 101 27 110 C27 119 29 126 33 132 L19 132 C15 124 13 114 14 104 C7 100 2 92 3 82 C4 69 14 61 25 62 C23 49 27 31 35 19 C38 11 41 6 45 6 Z" fill="#D21034" />
                <path d="M4 2 C-7 24 -7 62 4 84" fill="none" stroke="#D21034" strokeWidth="5" strokeLinecap="round" transform="translate(64,26)" />
                <path d="M4 2 L4 86" stroke="#D21034" strokeWidth="2.5" transform="translate(64,26)" />
              </g>
              <g transform="translate(180,248) scale(0.95,0.95)">
                <path d="M16 96 C5 93 -2 81 2 68 C6 56 17 51 25 55 C17 57 12 64 14 72 C16 80 23 83 28 80 L26 93 Z" fill="#D21034" />
                <path d="M45 6 C53 6 60 14 60 24 C60 29 58 33 55 36 L61 40 L50 44 C53 49 58 52 62 52 L59 61 C51 61 44 57 40 50 C41 61 38 71 34 80 C29 91 27 101 27 110 C27 119 29 126 33 132 L19 132 C15 124 13 114 14 104 C7 100 2 92 3 82 C4 69 14 61 25 62 C23 49 27 31 35 19 C38 11 41 6 45 6 Z" fill="#D21034" />
                <path d="M4 2 C-7 24 -7 62 4 84" fill="none" stroke="#D21034" strokeWidth="5" strokeLinecap="round" transform="translate(64,26)" />
                <path d="M4 2 L4 86" stroke="#D21034" strokeWidth="2.5" transform="translate(64,26)" />
              </g>
            </svg>
          </div>
        </div>
      </header>

      {filtrable && (
      <div className="filterbar" role="region" aria-label="Filtres territoriaux">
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
        <div className="chips-inline" aria-label="Périmètre actif">
          <span className={`chip-static ${!hasFilter ? "on" : ""}`}>National</span>
          {filters.region && <span className="chip-static on">{filters.region}</span>}
          {filters.prefecture && <span className="chip-static on">{filters.prefecture}</span>}
        </div>
        <div className="fspacer" />
        {hasFilter && (
          <button className="tbtn" onClick={resetFilters} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <RotateCcw size={12} /> Réinitialiser
          </button>
        )}
      </div>
      )}
    </>
  );
}
