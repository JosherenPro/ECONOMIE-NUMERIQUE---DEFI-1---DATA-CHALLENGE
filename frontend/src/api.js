const cache = new Map();

export async function api(path) {
  if (cache.has(path)) return cache.get(path);
  const res = await fetch(path);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${path} : ${res.status} ${text.slice(0, 120)}`);
  }
  const data = await res.json();
  cache.set(path, data);
  return data;
}

export function clearApiCache() {
  cache.clear();
}

export async function loadAll() {
  const [summary, cantons, zones, optimisation, recommandations, benchmark, infrastructures, methodologie] =
    await Promise.all([
      api("/api/summary"),
      api("/api/cantons"),
      api("/api/zones-blanches"),
      api("/api/optimisation"),
      api("/api/recommandations"),
      api("/api/benchmark"),
      api("/api/infrastructures"),
      api("/api/methodologie"),
    ]);
  return {
    summary,
    cantons: cantons.cantons,
    zones: zones.zones,
    optimisation,
    recommandations: recommandations.recommandations,
    recoMeta: { count: recommandations.count, piliers: recommandations.piliers },
    benchmark,
    infrastructures,
    methodologie,
  };
}
