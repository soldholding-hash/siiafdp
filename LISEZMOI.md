# Espace Conservation foncière — installation

## 1. Installer (Termux)
```
cd ~/storage/downloads/sigef-deploy
unzip -o ~/storage/downloads/conservation-fonciere.zip
node appliquer-conservation.mjs
npm run build
```
- `unzip` ajoute le dossier `src/conservation/` (16 fichiers, tous nouveaux).
- `appliquer-conservation.mjs` ajoute 5 lignes dans `src/App.jsx` (import, entrée de menu, 2 comptes, rendu de la vue). Aucune ligne existante n'est supprimée ; une copie est gardée dans `src/App.jsx.avant-conservation`. Le script s'arrête sans rien modifier si un point d'ancrage n'est pas trouvé.
- `npm run build` doit se terminer sans erreur avant de publier.

## 2. Publier (sans --force)
```
git add src
git commit -m "Conservation foncière : réception Cadastre, titres, charges, certificats, audit"
git push origin main
```
Ensuite, déploiement manuel sur Render comme d'habitude.

## 3. Comptes
| Compte | Mot de passe | Rôle |
|---|---|---|
| conservation | titres2026 | Conservateur validateur (visa, radiation, signature) |
| instructeur | instruct2026 | Agent instructeur (prépare, soumet au visa) |
| ministre | ministre2026 | Consultation seule |

## 4. Scénario de démonstration (≈ 8 min)
1. **instructeur** → Réception Cadastre → CAD-2026-0409 (en instruction) → *Créer le Titre Foncier* → aperçu officiel en direct → *Soumettre au visa*.
2. Même compte : essayer *Radier* ou *Signer et délivrer* → boutons verrouillés (et refus consigné au journal).
3. **conservation** → Vue d'ensemble → *Visas en attente* → viser le titre. Le QR code et l'empreinte SHA-256 apparaissent.
4. CAD-2026-0412 : valider la réception → instruction → créer le titre (le conservateur émet directement).
5. CAD-2026-0415 : dossier incomplet → *Demander un complément* → *Simuler la réponse du Cadastre*.
6. Titres → TF-BZV-2019-00034 (hypothèque MUCODEC) : mutation / morcellement / fusion **bloqués**. Charges & litiges → *Radier* → le morcellement devient possible.
7. CAD-2026-0418 : morcellement en 3 lots (servitude E2C reportée sur chaque lot). CAD-2026-0420 : fusion de 2 titres.
8. États & certificats : délivrer, télécharger en PDF, vérifier le code. Journal d'audit : intégrité de la chaîne, export CSV.

*Réinitialiser la démo* (compte Conservateur) remet toutes les données à l'état initial.

## 5. À savoir
- Les données de démonstration sont enregistrées dans le navigateur (localStorage), pas dans Supabase. Pour une mise en production : tables dédiées + Supabase Auth.
- Le QR code porte le code de vérification ; le contrôle se fait dans l'onglet « États & certificats ». Il n'existe pas encore de page publique de vérification pour ces documents.
- Si les styles semblent absents, vérifier que `tailwind.config.js` analyse bien `./src/**/*.{js,jsx}`.
- Les mots de passe des comptes sont en clair dans `App.jsx` (démo uniquement).
