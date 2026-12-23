// colonnes : [titre, fonction qui lit la valeur dans la ligne]
export function exporterCsv(fichier, colonnes, rows) {
  const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [colonnes.map(([titre]) => titre), ...rows.map((r) => colonnes.map(([, lire]) => cell(lire(r))))];
  const blob = new Blob(["\ufeff" + lines.map((l) => l.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fichier;
  a.click();
  URL.revokeObjectURL(url);
}
