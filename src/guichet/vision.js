// Analyse des photos de la parcelle : terrain nu, maison ou immeuble, et état apparent.
// Sans clé API, une analyse locale déterministe est utilisée. Pour brancher une API vision : définir VITE_VISION_URL (ou window.SIGEF_VISION_URL).
// Contrat attendu : POST { photos: [{ nom, vue, data }], declare: {...} } -> { type, niveaux, etat, amenagement: {cloture, voieAcces, batisse, finition, vetuste}, confiance }
import { sha256 } from "./hash";

export const VUES = ["Vue d'ensemble", "Façade", "Bâtiment / immeuble", "Intérieur", "Clôture / portail", "Voie d'accès", "Chantier en cours", "Terrain nu"];
export const TYPES_BIEN = { terrain_nu: "Parcelle vide / terrain nu", maison: "Maison", immeuble: "Immeuble" };

export function analyseLocale(photos, declare = {}) {
  const vues = photos.map((p) => p.vue || "Vue d'ensemble");
  const a = (v) => vues.includes(v);
  const graine = parseInt(sha256(photos.map((p) => `${p.nom}|${(p.data || "").length}`).join(";")).slice(0, 6), 16);
  let type;
  if (a("Bâtiment / immeuble")) type = "immeuble";
  else if (a("Façade") || a("Intérieur") || a("Chantier en cours")) type = "maison";
  else if (a("Terrain nu") && !a("Façade")) type = "terrain_nu";
  else type = declare.bati ? (Number(declare.niveaux) >= 3 ? "immeuble" : "maison") : "terrain_nu";
  const niveaux = type === "terrain_nu" ? 0 : type === "maison" ? 1 + (graine % 2) : 3 + (graine % 3);
  const etats = ["neuf", "bon", "bon", "moyen", "degrade"], etat = type === "terrain_nu" ? null : a("Chantier en cours") ? "moyen" : etats[graine % etats.length];
  const amenagement = {
    cloture: a("Clôture / portail") || (graine % 3 !== 0 && type !== "terrain_nu"),
    voieAcces: a("Voie d'accès") || graine % 4 !== 0,
    batisse: type !== "terrain_nu",
    finition: type === "terrain_nu" ? "sans objet" : a("Chantier en cours") ? "en chantier" : etat === "neuf" ? "finitions soignées" : "finitions courantes",
    vetuste: etat === "degrade" ? "forte" : etat === "moyen" ? "moyenne" : "faible",
  };
  return { type, niveaux, etat, amenagement, confiance: Math.min(0.96, 0.62 + photos.length * 0.07 + (vues.length > 1 ? 0.05 : 0)), source: "analyse locale (démonstration)", photosAnalysees: photos.length };
}

export async function analyserPhotos(photos, declare = {}) {
  let url = null;
  try { url = (typeof window !== "undefined" && window.SIGEF_VISION_URL) || import.meta.env?.VITE_VISION_URL || null; } catch (e) { url = null; }
  if (url) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ photos, declare }) });
      if (r.ok) { const j = await r.json(); if (j && TYPES_BIEN[j.type]) return { ...analyseLocale(photos, declare), ...j, source: "API vision" }; }
    } catch (e) { /* repli local */ }
  }
  return analyseLocale(photos, declare);
}
