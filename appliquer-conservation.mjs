// Branche l'espace « Conservation foncière » dans src/App.jsx (4 insertions, aucune suppression).
// Usage (depuis la racine du projet) :  node appliquer-conservation.mjs
import fs from "node:fs";

const FICHIER = "src/App.jsx";
if (!fs.existsSync(FICHIER)) { console.error("✗ src/App.jsx introuvable : lancez ce script depuis la racine du projet (sigef-deploy)."); process.exit(1); }
if (!fs.existsSync("src/conservation/ConservationFonciere.jsx")) { console.error("✗ src/conservation/ introuvable : décompressez d'abord l'archive à la racine du projet."); process.exit(1); }

let src = fs.readFileSync(FICHIER, "utf8");
if (src.includes("ConservationFonciere")) { console.log("✓ Déjà appliqué — rien à faire."); process.exit(0); }

const UNE_FOIS = (motif, nom) => {
  const n = src.split(motif).length - 1;
  if (n !== 1) { console.error(`✗ Point d'ancrage « ${nom} » trouvé ${n} fois (attendu : 1). App.jsx n'a pas été modifié.`); process.exit(1); }
};

const A1 = 'import ParcellesEnAttente from "./ParcellesEnAttente";';
const A2 = '{ id: "titres", label: "Titres fonciers", icon: FileStack },';
const A3 = 'service: "Conservation foncière", views: ["messagerie", "parcelles_attente", "cartes_page", "cartographie", "titres", "cartes"] },';
const A4 = 'views: ["messagerie", "validation_ministere", "cartographie", "dashboard", "cadastre", "titres",';
const A5 = '{view === "titres" && <Titres parcelles={parcelles} dossiers={dossiers} />}';
[[A1, "import"], [A2, "menu NAV"], [A3, "compte conservation"], [A4, "compte ministre"], [A5, "rendu des vues"]].forEach(([m, n]) => UNE_FOIS(m, n));

fs.copyFileSync(FICHIER, "src/App.jsx.avant-conservation");

src = src.replace(A1, `${A1}\nimport ConservationFonciere from "./conservation/ConservationFonciere";`);
src = src.replace(A2, `{ id: "conservation_fonciere", label: "Conservation foncière", icon: Landmark },\n  ${A2}`);
src = src.replace(A3, 'service: "Conservation foncière", views: ["conservation_fonciere", "messagerie", "parcelles_attente", "cartes_page", "cartographie", "titres", "cartes"] },\n' +
  '  { username: "instructeur", password: "instruct2026", nom: "A. Mavoungou", service: "Conservation foncière — Agent instructeur", views: ["conservation_fonciere", "messagerie"], roleConservation: "instructeur" },');
src = src.replace(A4, 'views: ["messagerie", "conservation_fonciere", "validation_ministere", "cartographie", "dashboard", "cadastre", "titres",');
src = src.replace(A5, `${A5}\n\n          {view === "conservation_fonciere" && currentUser.views.includes("conservation_fonciere") && <ConservationFonciere currentUser={currentUser} />}`);

fs.writeFileSync(FICHIER, src);
console.log("✓ App.jsx mis à jour (copie de sécurité : src/App.jsx.avant-conservation)");
console.log("  Comptes : conservation / titres2026 (Conservateur) · instructeur / instruct2026 (Agent instructeur) · ministre / ministre2026 (lecture seule)");
