# Régisseur des Accès Professionnels — installation

Depuis `~/sigef` (dossier dans la mémoire de Termux, pas dans Downloads) :
```
unzip -o ~/storage/downloads/regisseur-acces.zip
node appliquer-regisseur.mjs
npm run build
git add src
git commit -m "Régisseur des Accès Professionnels"
git push origin main
```
Compte : **regisseur / regisseur2026**. Le menu affiche « Régisseur des Accès Professionnels ».

## Démonstration
1. Tableau de bord : compteurs par catégorie, actifs / suspendus / en attente, crédits en circulation ; filtres par type, statut et recherche.
2. Répertoire : 16 structures de démo (2 par profil). Essayer *Recharger*, *Modifier les droits*, *Suspendre / Activer*, *Journal d'audit*.
3. Nouvelle structure : choisir « Notaire » → les droits du profil sont cochés automatiquement ; créer le compte.
4. Le bouton *Réinitialiser la démo* remet les données à zéro.

## À savoir
- Les données sont enregistrées dans le navigateur (localStorage), pas dans Supabase.
- Les identifiants créés sont enregistrés dans le module (mot de passe stocké en empreinte). La connexion réelle de ces comptes à l'ERP demande de brancher l'écran de connexion sur ce registre (ou sur Supabase Auth) : étape à prévoir.
- Les structures de démonstration sont fictives.
