# Comptes réels des structures — installation (3 étapes, dans cet ordre)

## 1. Supabase (une seule fois)
SQL Editor → New query → coller tout le contenu de `comptes-structures.sql` → Run.
Résultat attendu : « Success. No rows returned ». Cela crée 3 fonctions réservées au compte `regisseur@siiafdp.cg`.

## 2. Code (depuis ~/sigef)
```
cd ~/sigef
unzip -o ~/storage/downloads/comptes-structures.zip
node appliquer-comptes.mjs
npm run build
git add src
git commit -m "Comptes réels des structures créées par le Régisseur"
git push origin main
```
Puis Render : Manual Deploy → Deploy latest commit.

## 3. Test
1. Connectez-vous avec `regisseur` / `regisseur2026` → Nouvelle structure → type Notaire → identifiant `test.notaire`, mot de passe de 8 caractères minimum → Créer.
2. Déconnexion, puis connexion avec `test.notaire` et le mot de passe saisi : l'espace du notaire s'ouvre.
3. Revenez en Régisseur → Répertoire → Suspendre : le compte ne peut plus se connecter. Activer : l'accès est rétabli.
4. Modifier les droits → l'espace du compte change à sa prochaine connexion.

## À savoir
- Les 16 structures de démonstration restent locales (pas de compte réel) ; seules les structures créées après cette installation ont un vrai compte.
- Si le serveur refuse la création, rien n'est créé dans le module et le message d'erreur s'affiche.
- Les écrans accordés dépendent des habilitations (fichier `src/regisseur/acces.js`, table `VUES_PAR_DROIT`) : à ajuster si besoin.
- Les structures créées n'ont pas encore d'espace de données propre (tenant) : leur portefeuille n'est pas synchronisé dans Supabase. Les agents qu'elles créent peuvent se connecter.
- Supprimer un compte de test : Supabase → Authentication → Users → supprimer la ligne (le profil disparaît avec).
