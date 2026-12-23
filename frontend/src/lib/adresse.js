// L'adresse (#page?region=…&prefecture=…) est la seule source de la page et des filtres.
export function lireAdresse(hash, pages, cantons = []) {
  const [nom, requete] = hash.replace(/^#/, "").split("?");
  const lus = new URLSearchParams(requete);
  const region = cantons.some((c) => c.region === lus.get("region")) ? lus.get("region") : "";
  const connue = cantons.some((c) => c.prefecture === lus.get("prefecture") && (!region || c.region === region));
  return {
    page: Object.hasOwn(pages, nom) ? nom : "overview",
    filters: { region, prefecture: connue ? lus.get("prefecture") : "" },
  };
}

export function ecrireAdresse(page, filters) {
  const requete = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  return requete ? `${page}?${requete}` : page;
}
