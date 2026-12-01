// Branche l'espace « Guichet de Sûreté » dans src/App.jsx (import, menu, rendu, accès des comptes concernés). Aucune suppression.
// Prérequis : les modules Régisseur (appliquer-regisseur) et comptes (appliquer-comptes) déjà appliqués.
// Usage (depuis la racine du projet) :  node appliquer-guichet.mjs
import fs from "node:fs";

const FICHIER = "src/App.jsx";
if (!fs.existsSync(FICHIER)) { console.error("✗ src/App.jsx introuvable : lancez ce script depuis la racine du projet."); process.exit(1); }
if (!fs.existsSync("src/guichet/GuichetSurete.jsx")) { console.error("✗ src/guichet/ introuvable : décompressez d'abord l'archive à la racine du projet."); process.exit(1); }

let src = fs.readFileSync(FICHIER, "utf8");
if (src.includes("GuichetSurete")) { console.log("✓ Déjà appliqué — rien à faire."); process.exit(0); }

const A_IMPORT = 'import RegisseurAcces from "./regisseur/RegisseurAcces";';
const reNav = /^([ \t]*)\{[^\n]*id:\s*"regisseur_acces"[^\n]*\},?[ \t]*$/m;
const reRender = /^([ \t]*)\{view === "regisseur_acces"[^\n]*<RegisseurAcces[^\n]*\/>\}[ \t]*$/m;
const manque = [];
if (!src.includes(A_IMPORT)) manque.push("import du Régisseur");
if (!reNav.test(src)) manque.push("entrée de menu du Régisseur");
if (!reRender.test(src)) manque.push("rendu du Régisseur");
if (manque.length) { console.error(`✗ Point(s) d'ancrage introuvable(s) : ${manque.join(", ")}. Appliquez d'abord appliquer-regisseur.mjs. App.jsx n'a pas été modifié.`); process.exit(1); }

fs.copyFileSync(FICHIER, "src/App.jsx.avant-guichet");

src = src.replace(A_IMPORT, `${A_IMPORT}\nimport GuichetSurete from "./guichet/GuichetSurete";`);
src = src.replace(reNav, (m, ind) => `${m}\n${ind}{ id: "guichet_surete", label: "Guichet de Sûreté", icon: Landmark },`);
src = src.replace(reRender, (m, ind) => `${m}\n\n${ind}{view === "guichet_surete" && currentUser.views.includes("guichet_surete") && <GuichetSurete currentUser={currentUser} supabase={supabase} />}`);

// Accès des comptes de démonstration existants (ajout de la vue, sans toucher aux autres droits)
const COMPTES = ["cofina", "mucodec", "conservation", "topographie", "topographe", "tribunal", "notaire"];
const ok = [], ko = [];
for (const u of COMPTES) {
  const i = src.indexOf(`username: "${u}"`);
  if (i < 0) { ko.push(u); continue; }
  const j = src.indexOf("views: [", i);
  const finEntree = src.indexOf("}", i);
  if (j < 0 || j > i + 700) { ko.push(u); continue; }
  const fin = src.indexOf("]", j);
  if (src.slice(j, fin).includes("guichet_surete")) { ok.push(u); continue; }
  src = src.slice(0, j + 8) + '"guichet_surete", ' + src.slice(j + 8);
  ok.push(u);
}
fs.writeFileSync(FICHIER, src);
console.log("✓ App.jsx mis à jour (copie de sécurité : src/App.jsx.avant-guichet)");
console.log(`  Accès « Guichet de Sûreté » ajouté aux comptes : ${ok.join(", ")}`);
if (ko.length) console.log(`  (comptes non trouvés dans USERS, ignorés : ${ko.join(", ")})`);
console.log("  Huissiers, magistrats et structures prêteuses créés par le Régisseur y ont accès automatiquement selon leurs droits.");
