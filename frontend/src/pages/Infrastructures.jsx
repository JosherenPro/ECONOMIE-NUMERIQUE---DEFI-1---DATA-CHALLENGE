import { useState } from "react";
import InfraOverviewTab from "./infrastructures/InfraOverviewTab";
import { InfraF35Tab, InfraF36Tab, InfraF37Tab } from "./infrastructures/InfraWiredTabs";
import { InfraF38Tab, InfraF39Tab, InfraF40Tab } from "./infrastructures/InfraServicesTabs";

const TABS = [
  ["overview", "Vue d'ensemble"],
  ["F35", "Câbles fibre et cuivre"],
  ["F36", "Écoles"],
  ["F37", "Poste, électricité, eau"],
  ["F38", "Services financiers"],
  ["F39", "Santé"],
  ["F40", "Indice des services publics"],
];

export default function Infrastructures({ data, filters }) {
  const [tab, setTab] = useState("overview");
  const nl = data.infrastructures.new_layers;
  const nat = data.infrastructures.national;

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <div className="tabs-row">
            {TABS.map(([k, l]) => (
              <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
        </div>

        {tab === "overview" && <InfraOverviewTab nl={nl} nat={nat} filters={filters} />}
        {tab === "F35" && <InfraF35Tab nl={nl} filters={filters} />}
        {tab === "F36" && <InfraF36Tab nl={nl} />}
        {tab === "F37" && <InfraF37Tab nl={nl} />}
        {tab === "F38" && <InfraF38Tab nl={nl} nat={nat} cantons={data.cantons} />}
        {tab === "F39" && <InfraF39Tab nl={nl} cantons={data.cantons} />}
        {tab === "F40" && <InfraF40Tab nl={nl} nat={nat} cantons={data.cantons} />}
      </div>
    </div>
  );
}
