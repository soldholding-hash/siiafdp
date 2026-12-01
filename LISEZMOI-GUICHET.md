# Guichet de Sûreté — installation

Fichiers créés : `src/guichet/` (GuichetSurete.jsx, logic.js, ui.jsx, hash.js), `appliquer-guichet.mjs`, `guichet-registre.sql`.
Fichiers modifiés : `src/regisseur/logic.js` et `src/regisseur/acces.js` (nouveau type « Prêteur sur gages » + accès au Guichet) ; `src/App.jsx` par le script (import, menu, rendu, accès des comptes cofina, mucodec, conservation, topographie, topographe, tribunal, notaire). Copie de sécurité : `src/App.jsx.avant-guichet`.

## Étapes (dans Termux, depuis ~/sigef)
1. `unzip -o guichet-surete.zip`
2. `node appliquer-guichet.mjs`
3. `npm run build`
4. `git add -A && git commit -m "Guichet de Sûreté" && git push` (sans --force), puis Render > Manual Deploy.
5. (Facultatif, pour partager l'état entre appareils) Supabase > SQL Editor : coller `guichet-registre.sql` > Run.

## Rôles
- Prêteur : cofina (banque), mucodec (microfinance), ou structures créées par le Régisseur (dont « Prêteur sur gages »).
- Techniciens : conservation (Conservation foncière, démo : peut aussi valider côté Cadastre), topographie/topographe (Cadastre).
- Huissier / magistrat : comptes créés par le Régisseur (type Huissier / Juge) ; tribunal = magistrat.
- Pour réinitialiser les données : bouton « Réinitialiser la démo » (compte prêteur).

## Paramètres libres
Durée du crédit, taux, quotité et tolérance avant huissier sont décidés par le prêteur (aucune règle imposée). La plateforme fournit seulement la valeur du bien (3 niveaux), calculée d'après la zone, la superficie, l'usage et, si la parcelle est bâtie, l'emprise, le nombre de niveaux, le standing et l'état. Au moins une photo du bien est obligatoire.

## Réserves
Barème au m², ratios de couverture, délai du commandement (15 j), frais de vente et répartition par tranche sont indicatifs : à valider par le Domaine, la DGID et les juristes (procédure OHADA non certifiée). Droits appliqués côté navigateur uniquement ; l'état partagé Supabase est « dernier écrit gagne ».
Pour que les régisseur-structures existantes voient « Prêteur sur gages » : « Réinitialiser la démo » du Régisseur.
