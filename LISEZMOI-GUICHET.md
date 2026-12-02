# Guichet de Sûreté — v4 (sécurisation foncière)

Installation (depuis ~/sigef) : voir le message de livraison. `appliquer-guichet.mjs` n'est à lancer qu'à la première installation (déjà fait si le menu « Guichet de Sûreté » existe).

## Principe
Pas de simulation de crédit : ni durée, ni taux, ni échéancier, ni plafond, ni règle de remboursement. L'outil évalue la valeur nette du bien (3 niveaux),
pilote la vérification (Cadastre + Conservation), le gel / sceau, la mainlevée, la réalisation conforme OHADA, et facture le service rendu.

## Contenu
- Cartes de produits cliquables selon l'espace (Banque, Microfinance, Société de capitaux, Société de bail, Prêteur sur gages, Assureur, Huissier) — 32 produits / services.
- Un clic ouvre le dossier pré-configuré : cadre de l'opération (badge partout : listes, journal, registre), champs de référence du produit, frais de service.
- Photos avec légende, analyse automatique (terrain nu / maison / immeuble) : analyse locale de démonstration ; pour brancher une API vision, définir VITE_VISION_URL (POST {photos, declare} → {type, niveaux, etat, amenagement, confiance}).
- Contrôles de cohérence (titre, superficie, identité, charges, doublon, photos vs bien, AML), décision technique : validation / complément / faux.
- Gel / sceau (gage, gel conservatoire, gel exécutoire, gel conventionnel), mainlevée, transmission à l'huissier avec somme due déclarée, enchères OHADA, reliquat ou solde non couvert.
- Huissier : saisine sur décision de justice, saisine conventionnelle (remise volontaire), conduite des enchères.
- Facturation : base 100 000 FCFA (20 % Affaires foncières / 20 % DGID-Conservation / 60 % opérateur) × coefficient du produit, par tranche d'engagement / montant ; services additionnels ; forfaits ; rapport probant exportable.
- Régisseur : nouveau type « Société de bail », accès des assureurs.

## Réserves
Barèmes, coûts de construction, prix au m², coefficients, frais de vente et délai du commandement sont indicatifs : à valider (Domaine, DGID, Affaires foncières, juristes). Droits appliqués côté navigateur ; état partagé « dernier écrit gagne ».
Le registre Sécuri-Gage Foncier existant n'est pas modifié : le Guichet a son propre « Registre des sûretés » qui indique le cadre de chaque gel / sceau.
