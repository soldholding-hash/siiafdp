// Catalogue des produits / services du Guichet de Sûreté, barème de facturation du service rendu et services additionnels.
// L'outil n'est ni un simulateur de crédit ni un logiciel comptable : il qualifie le cadre de l'opération, évalue la valeur du bien,
// pilote la vérification, le gel / sceau, la mainlevée, la réalisation OHADA, et facture le service rendu.
// Barèmes = valeurs indicatives de démonstration, à valider avec les Affaires foncières et la DGID.

const T = (k, l, extra = {}) => ({ k, l, ...extra });
const REF = {
  contrat: T("refContrat", "Référence du contrat d'engagement"),
  objet: T("objet", "Objet de l'engagement"),
  facture: T("refFacture", "Référence facture / bordereau"),
  debiteurCede: T("debiteurCede", "Débiteur cédé"),
  bc: T("refBC", "Référence du bon de commande"),
  emetteurBC: T("emetteurBC", "Émetteur du bon de commande"),
  contratBail: T("refContratBail", "Référence du contrat de bail"),
  operation: T("refOperation", "Référence de l'opération"),
  societeCible: T("societeCible", "Société cible / bénéficiaire"),
  police: T("refPolice", "Référence de la police / garantie"),
};
const sel = (k, l, options) => T(k, l, { options });

const P = (id, label, famille, cadre, refs, extra = {}) => ({ id, label, famille, cadre, refs, montantLabel: "Montant engagé (FCFA)", gel: "gage", ...extra });

export const PRODUITS = [
  // Banque
  P("credit_classique", "Crédit classique / Mise de fonds gagée", "standard", "Mise de fonds gagée", [REF.contrat, REF.objet], { desc: "Mise de fonds accordée contre gage sur la parcelle." }),
  P("affacturage", "Affacturage (avec ou sans recours)", "tresorerie", "Affacturage — créance cédée", [REF.facture, REF.debiteurCede, sel("recours", "Type d'affacturage", ["Avec recours", "Sans recours"])], { montantLabel: "Montant de la créance cédée (FCFA)", desc: "Parcelle gagée en soutien d'une cession de créance." }),
  P("affacturage_inverse", "Affacturage inversé (Supply Chain Finance)", "tresorerie", "Affacturage inversé — chaîne d'approvisionnement", [REF.facture, T("fournisseur", "Fournisseur financé"), T("donneurOrdre", "Donneur d'ordre")], { montantLabel: "Montant des factures financées (FCFA)", desc: "Parcelle gagée en soutien du financement des fournisseurs." }),
  P("avance_bc", "Avance sur bon de commande / Financement pré-expédition", "tresorerie", "Avance sur bon de commande", [REF.bc, REF.emetteurBC], { montantLabel: "Montant de l'avance (FCFA)", desc: "Avance accordée sur un bon de commande, adossée à la parcelle." }),
  P("escompte", "Escompte commercial (effets de commerce)", "tresorerie", "Escompte d'effets de commerce", [T("refEffet", "Référence de l'effet de commerce"), T("tire", "Tiré / débiteur de l'effet"), T("echeanceEffet", "Échéance de l'effet", { type: "date" })], { montantLabel: "Montant des effets escomptés (FCFA)", desc: "Effets mobilisés avec la parcelle en sûreté." }),
  P("billet_tresorerie", "Billets de trésorerie (Commercial Paper)", "tresorerie", "Billet de trésorerie", [T("refBillet", "Référence du billet de trésorerie"), T("emetteurBillet", "Émetteur du billet")], { montantLabel: "Montant du billet (FCFA)", desc: "Billet de trésorerie adossé à la parcelle." }),
  P("ligne_revolving", "Découvert autorisé / Ligne de crédit renouvelable", "tresorerie", "Ligne de trésorerie / découvert", [T("refLigne", "Référence de la ligne / du découvert"), sel("typeLigne", "Nature", ["Découvert autorisé", "Ligne renouvelable (revolving)"])], { montantLabel: "Montant de la ligne autorisée (FCFA)", desc: "Ligne de trésorerie sécurisée par un gel sur la parcelle." }),
  P("financement_stocks", "Financement de stocks (Inventory Financing)", "tresorerie", "Financement de stocks", [T("refStock", "Référence de l'inventaire / entrepôt"), T("natureStock", "Nature des stocks")], { montantLabel: "Montant financé (FCFA)", desc: "Stocks financés, parcelle gagée." }),
  P("credit_documentaire", "Crédit documentaire (Letter of Credit)", "garantie", "Crédit documentaire — L/C", [T("refLC", "Référence de la lettre de crédit"), T("beneficiaireLC", "Bénéficiaire de la L/C")], { montantLabel: "Montant de la L/C (FCFA)", desc: "L/C ouverte avec la parcelle comme sûreté." }),
  P("caution_bancaire", "Caution / garantie bancaire", "garantie", "Caution / garantie bancaire", [T("refCaution", "Référence de la caution"), T("beneficiaireCaution", "Bénéficiaire de la caution")], { montantLabel: "Montant de la garantie (FCFA)", desc: "Garantie émise avec la parcelle en contre-garantie." }),
  P("credit_bail", "Crédit-bail mobilier et immobilier (Leasing)", "equipement", "Crédit-bail", [REF.contratBail, T("objetBail", "Bien loué (équipement / immeuble)")], { montantLabel: "Valeur de l'équipement / du bien loué (FCFA)", desc: "Parcelle gagée en soutien d'un contrat de crédit-bail." }),
  P("loa_lld", "Location avec Option d'Achat (LOA) / Location Longue Durée (LLD)", "equipement", "LOA / LLD", [REF.contratBail, sel("formuleLoc", "Formule", ["LOA", "LLD"]), T("objetBail", "Bien loué")], { montantLabel: "Valeur du bien loué (FCFA)", desc: "Parcelle gagée en soutien d'un contrat de location." }),
  P("pret_terme", "Prêt à terme / Crédit d'investissement", "equipement", "Prêt à terme — investissement", [REF.contrat, REF.objet], { desc: "Investissement financé contre gage sur la parcelle." }),
  P("credit_syndique", "Crédit syndiqué (Syndicated Loan)", "equipement", "Crédit syndiqué", [REF.contrat, T("chefDeFile", "Chef de file"), T("membresSyndicat", "Membres du syndicat")], { desc: "Financement syndiqué, parcelle gagée au profit du pool." }),
  P("financement_projet", "Financement de projet (Project Finance)", "equipement", "Financement de projet", [REF.contrat, T("nomProjet", "Nom du projet")], { desc: "Financement adossé aux flux du projet, parcelle gagée." }),
  // Microfinance
  P("microcredit", "Microcrédit professionnel", "standard", "Microcrédit professionnel", [REF.contrat, REF.objet], { desc: "Microcrédit gagé sur la parcelle." }),
  P("pret_honneur", "Prêt d'honneur (taux zéro, renforcement des fonds propres)", "standard", "Prêt d'honneur", [REF.contrat, REF.objet], { desc: "Prêt d'honneur adossé à la parcelle." }),
  P("credit_solidaire", "Crédit solidaire et épargne-crédit", "standard", "Crédit solidaire / épargne-crédit", [REF.contrat, T("groupe", "Groupe / union / coopérative")], { desc: "Engagement solidaire sécurisé par la parcelle." }),
  P("pret_garanti_fonds", "Prêt garanti par un fonds public ou mutuel", "garantie", "Prêt garanti par un fonds", [REF.contrat, T("fondsGarant", "Fonds de garantie")], { desc: "Engagement couvert par un fonds de garantie, parcelle gagée." }),
  P("financement_factures_ligne", "Financement de factures en ligne (Invoice Financing)", "tresorerie", "Financement de factures", [REF.facture, T("plateforme", "Plateforme / débiteur")], { montantLabel: "Montant des factures financées (FCFA)", desc: "Factures financées avec gel sur la parcelle." }),
  P("revenue_based", "Financement basé sur les revenus (Revenue-Based Financing)", "tresorerie", "Financement basé sur les revenus", [REF.contrat, T("baseRevenus", "Base de revenus de référence")], { desc: "Financement indexé sur les revenus, parcelle gagée." }),
  P("avance_marche_local", "Avance sur bon de commande ou marché local", "tresorerie", "Avance sur marché local", [REF.bc, REF.emetteurBC], { montantLabel: "Montant de l'avance (FCFA)", desc: "Avance sur marché ou bon de commande local." }),
  // Sociétés de capitaux
  P("capital_risque", "Capital-risque (Venture Capital)", "haut_bilan", "Capital-risque", [REF.operation, REF.societeCible, T("instrument", "Instrument")], { montantLabel: "Montant de l'investissement (FCFA)", desc: "Investissement en capital avec sûreté foncière complémentaire." }),
  P("capital_developpement", "Capital-développement (Growth Equity)", "haut_bilan", "Capital-développement", [REF.operation, REF.societeCible, T("instrument", "Instrument")], { montantLabel: "Montant de l'investissement (FCFA)", desc: "Investissement de croissance avec sûreté foncière." }),
  P("lbo", "Capital-transmission / Rachat avec effet de levier (LBO)", "haut_bilan", "Capital-transmission / LBO", [REF.operation, REF.societeCible, T("vehicule", "Véhicule d'acquisition")], { montantLabel: "Montant de l'opération (FCFA)", desc: "Opération de transmission avec parcelle gagée." }),
  P("dette_privee", "Dette privée (Private Debt / Direct Lending)", "haut_bilan", "Dette privée", [REF.operation, REF.contrat], { montantLabel: "Montant de la dette (FCFA)", desc: "Dette privée sécurisée par la parcelle." }),
  P("mezzanine", "Financement mezzanine et obligations convertibles", "haut_bilan", "Mezzanine / obligations convertibles", [REF.operation, T("instrument", "Instrument (mezzanine / obligations convertibles)"), REF.societeCible], { montantLabel: "Montant de l'opération (FCFA)", desc: "Financement hybride avec sûreté foncière." }),
  // Prêteur sur gages
  P("pret_gage_rapide", "Prêt / Mise de fonds rapide sur gage foncier", "standard", "Mise de fonds rapide sur gage foncier", [REF.contrat, REF.objet], { desc: "Mise de fonds rapide contre gage sur la parcelle." }),
  // Assureur
  P("garantie_assurance", "Garantie de caution / assurance-crédit / assurance-marché", "garantie", "Garantie d'assurance adossée au foncier", [REF.police, T("assure", "Assuré / bénéficiaire"), sel("typeGarantie", "Nature", ["Caution", "Assurance-crédit", "Assurance-marché"])], { montantLabel: "Montant de la garantie (FCFA)", desc: "Garantie d'assurance adossée à un bien foncier." }),
  P("recours_sinistre", "Sûreté / recours foncier lié à un sinistre, une subrogation ou une mise en jeu de garantie", "garantie", "Recours foncier — sinistre / subrogation", [T("refSinistre", "Référence du sinistre"), REF.police, sel("typeRecours", "Nature du recours", ["Sinistre", "Subrogation", "Mise en jeu de garantie"])], { montantLabel: "Montant du recours (FCFA)", desc: "Recours de l'assureur sécurisé sur la parcelle du débiteur." }),
  // Huissier
  P("saisine_justice", "Saisine sur décision de justice", "standard", "Saisine sur décision de justice", [T("refDecision", "Référence de la décision"), T("juridiction", "Juridiction"), sel("typeDecision", "Nature de la décision", ["Ordonnance", "Jugement", "Titre exécutoire", "Mesure conservatoire"]), T("creancier", "Créancier requérant")], { montantLabel: "Montant de la créance (FCFA)", gel: "judiciaire", desc: "Gel de la parcelle du débiteur sur décision de justice." }),
  P("saisine_volontaire", "Saisine conventionnelle / Remise volontaire de document", "standard", "Remise volontaire de document — saisine conventionnelle", [T("creancier", "Créancier (particulier ou entreprise)"), T("natureEngagement", "Nature de la dette / de l'engagement"), T("refActe", "Référence de l'acte / du constat")], { montantLabel: "Montant de la dette / de l'engagement (FCFA)", gel: "conventionnel", desc: "Parcelle remise volontairement pour rassurer un créancier ; acte enregistré par l'huissier." }),
];
export const PRODUIT = (id) => PRODUITS.find((x) => x.id === id);
const ids = (...l) => l;
export const ESPACES = {
  banque: { label: "Espace Banque", court: "Banque", tone: "indigo", produits: ids("credit_classique", "affacturage", "affacturage_inverse", "avance_bc", "escompte", "billet_tresorerie", "ligne_revolving", "financement_stocks", "credit_documentaire", "caution_bancaire", "credit_bail", "loa_lld", "pret_terme", "credit_syndique", "financement_projet") },
  microfinance: { label: "Espace Microfinance", court: "Microfinance", tone: "purple", produits: ids("microcredit", "pret_honneur", "credit_solidaire", "pret_garanti_fonds", "financement_factures_ligne", "revenue_based", "avance_marche_local") },
  societe_capital: { label: "Espace Société de capitaux / Investissement", court: "Société de capitaux", tone: "emerald", produits: ids("capital_risque", "capital_developpement", "lbo", "dette_privee", "mezzanine") },
  societe_bail: { label: "Espace Société de bail", court: "Société de bail", tone: "purple", produits: ids("credit_bail", "loa_lld") },
  preteur_gages: { label: "Espace Prêteur sur gages", court: "Prêteur sur gages", tone: "amber", produits: ids("pret_gage_rapide") },
  assureur: { label: "Espace Assureur", court: "Assureur", tone: "emerald", produits: ids("garantie_assurance", "recours_sinistre") },
  huissier: { label: "Espace Huissier de justice", court: "Huissier", tone: "red", produits: ids("saisine_justice", "saisine_volontaire") },
};

// ---- Facturation du service rendu : base × coefficient du produit, selon la tranche d'engagement / montant ----
export const TRANCHES = [
  { max: 10000000, base: 100000, label: "jusqu'à 10 M FCFA" },
  { max: 50000000, base: 150000, label: "10 à 50 M FCFA" },
  { max: 200000000, base: 250000, label: "50 à 200 M FCFA" },
  { max: 1000000000, base: 500000, label: "200 M à 1 Md FCFA" },
  { max: Infinity, base: 1000000, label: "au-delà de 1 Md FCFA" },
];
export const FAMILLES = {
  standard: { l: "Opérations standard / gages / micro-engagements", coef: 1 },
  tresorerie: { l: "Financements de trésorerie / exploitation", coef: 1.2 },
  garantie: { l: "Garanties, cautions, L/C et recours", coef: 1.2 },
  equipement: { l: "Équipements, bail, projets et prêts structurés", coef: 1.5 },
  haut_bilan: { l: "Haut de bilan (capital, dette privée, mezzanine)", coef: 2 },
};
const ventiler = (total) => ({ total, affaires: Math.round(total * 0.2), dgid: Math.round(total * 0.2), operateur: total - 2 * Math.round(total * 0.2) });
export function baremeProduit(produitId, montant) {
  const p = PRODUIT(produitId), m = Number(montant) || 0;
  if (!p) return null;
  const t = TRANCHES.find((x) => m <= x.max), coef = FAMILLES[p.famille].coef;
  return { tranche: t.label, famille: FAMILLES[p.famille].l, coef, ...ventiler(Math.round((t.base * coef) / 1000) * 1000) };
}
export const SERVICES = {
  controle_prealable: { l: "Certificat de contrôle préalable (anti-doublon / anti-fraude)", montant: 25000 },
  adossement: { l: "Frais d'adossement spécifique (références rattachées)", montant: 15000 },
  gel: { l: "Frais d'apposition de gel / sceau", montant: 20000 },
  mainlevee: { l: "Frais de mainlevée / libération", montant: 15000 },
  contentieux: { l: "Frais d'ouverture de dossier contentieux / vente aux enchères OHADA", montant: 50000 },
  rapport: { l: "Export de fiche / rapport probant horodaté", montant: 10000 },
};
export const ligneService = (code) => ({ code, libelle: SERVICES[code].l, ...ventiler(SERVICES[code].montant) });
export const FORFAITS = [
  { id: "mensuel", l: "Forfait mensuel", montant: 150000, incl: "jusqu'à 10 dossiers par mois" },
  { id: "trimestriel", l: "Forfait trimestriel", montant: 400000, incl: "jusqu'à 30 dossiers par trimestre" },
  { id: "annuel", l: "Forfait annuel", montant: 1400000, incl: "dossiers illimités, rapports probants inclus" },
];
export const typeGel = (d) => {
  const g = PRODUIT(d.produit)?.gel;
  if (g === "judiciaire") return ["Titre exécutoire", "Jugement"].includes(d.references?.typeDecision) ? "Gel exécutoire" : "Gel conservatoire";
  if (g === "conventionnel") return "Gel conventionnel";
  return "Gage — sceau numérique";
};
