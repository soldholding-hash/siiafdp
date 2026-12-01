// Relie le Régisseur à la connexion de l'ERP (4 insertions/remplacements ciblés dans src/App.jsx).
// Usage (depuis la racine du projet) :  node appliquer-comptes.mjs
import fs from "node:fs";
const F = "src/App.jsx";
if (!fs.existsSync(F) || !fs.existsSync("src/regisseur/acces.js")) { console.error("✗ Lancez ce script à la racine du projet, après avoir décompressé l'archive."); process.exit(1); }
let s = fs.readFileSync(F, "utf8");
if (s.includes("construireUtilisateurStructure")) { console.log("✓ Déjà appliqué — rien à faire."); process.exit(0); }
const nb = (m) => s.split(m).length - 1;
const A_IMPORT = 'import RegisseurAcces from "./regisseur/RegisseurAcces";';
const A_RENDER = "<RegisseurAcces currentUser={currentUser} />";
const A_NOUSER = '    if (!user) {\n      await supabase.auth.signOut();\n      return "Compte non reconnu. Contactez l\'administrateur.";';
const A_PARENT = "      const parentUser = USERS.find((u) => u.compteId === parent.compte_id);";
const manque = [[A_IMPORT, "import du Régisseur"], [A_RENDER, "rendu du Régisseur"], [A_NOUSER, "compte non reconnu"], [A_PARENT, "compte parent"]].filter(([m]) => nb(m) !== 1).map(([, n]) => n);
if (manque.length) { console.error(`✗ Point(s) d'ancrage introuvable(s) ou ambigu(s) : ${manque.join(", ")}. App.jsx n'a pas été modifié.`); process.exit(1); }
fs.copyFileSync(F, "src/App.jsx.avant-comptes");
s = s.replace(A_IMPORT, `${A_IMPORT}\nimport { construireUtilisateurStructure } from "./regisseur/acces";`);
s = s.replace(A_RENDER, "<RegisseurAcces currentUser={currentUser} supabase={supabase} />");
s = s.replace(A_NOUSER, `    if (!user && data.user.user_metadata && data.user.user_metadata.structure) {\n      user = construireUtilisateurStructure(data.user.user_metadata, username, profil);\n    }\n\n${A_NOUSER}`);
s = s.replace(A_PARENT, '      const parentUser = USERS.find((u) => u.compteId === parent.compte_id) || (String(parent.compte_id || "").startsWith("CPT-REG-") ? { service: "Structure professionnelle", banque: parent.compte_id } : null);');
fs.writeFileSync(F, s);
console.log("✓ App.jsx mis à jour (copie de sécurité : src/App.jsx.avant-comptes)");
