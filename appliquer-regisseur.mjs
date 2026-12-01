// Branche l'espace « Régisseur des Accès Professionnels » dans src/App.jsx (4 insertions, aucune suppression).
// Usage (depuis la racine du projet) :  node appliquer-regisseur.mjs
import fs from "node:fs";

const FICHIER = "src/App.jsx";
if (!fs.existsSync(FICHIER)) { console.error("✗ src/App.jsx introuvable : lancez ce script depuis la racine du projet."); process.exit(1); }
if (!fs.existsSync("src/regisseur/RegisseurAcces.jsx")) { console.error("✗ src/regisseur/ introuvable : décompressez d'abord l'archive à la racine du projet."); process.exit(1); }

let src = fs.readFileSync(FICHIER, "utf8");
if (src.includes("RegisseurAcces")) { console.log("✓ Déjà appliqué — rien à faire."); process.exit(0); }

const nb = (m) => src.split(m).length - 1;
const A_IMPORT = 'import ParcellesEnAttente from "./ParcellesEnAttente";';
const A_NAV = '{ id: "titres", label: "Titres fonciers", icon: FileStack },';
const A_RENDER = '{view === "titres" && <Titres parcelles={parcelles} dossiers={dossiers} />}';
const A_USERS = ['{ username: "instructeur", password: "instruct2026",', '{ username: "conservation",'].find((m) => nb(m) === 1);
const manque = [[A_IMPORT, "import"], [A_NAV, "menu NAV"], [A_RENDER, "rendu des vues"]].filter(([m]) => nb(m) !== 1).map(([, n]) => n);
if (!A_USERS) manque.push("liste des comptes");
if (manque.length) { console.error(`✗ Point(s) d'ancrage introuvable(s) ou ambigu(s) : ${manque.join(", ")}. App.jsx n'a pas été modifié.`); process.exit(1); }

fs.copyFileSync(FICHIER, "src/App.jsx.avant-regisseur");

src = src.replace(A_IMPORT, `${A_IMPORT}\nimport RegisseurAcces from "./regisseur/RegisseurAcces";`);
src = src.replace(A_NAV, `{ id: "regisseur_acces", label: "Régisseur des Accès Professionnels", icon: Landmark },\n  ${A_NAV}`);
src = src.replace(A_USERS, `{ username: "regisseur", password: "regisseur2026", nom: "Régisseur des Accès Professionnels", service: "Régie des Accès Professionnels", views: ["regisseur_acces", "messagerie"] },\n  ${A_USERS}`);
src = src.replace(A_RENDER, `${A_RENDER}\n\n          {view === "regisseur_acces" && currentUser.views.includes("regisseur_acces") && <RegisseurAcces currentUser={currentUser} />}`);

fs.writeFileSync(FICHIER, src);
console.log("✓ App.jsx mis à jour (copie de sécurité : src/App.jsx.avant-regisseur)");
console.log("  Compte : regisseur / regisseur2026 (Régisseur des Accès Professionnels)");
