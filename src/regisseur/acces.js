// Pont entre le registre du Régisseur et la connexion de l'ERP :
// construit l'espace d'un administrateur de structure à partir des habilitations enregistrées dans son compte.
import { TYPES, DROITS } from "./logic";

const VUES_PAR_DROIT = {
  consult_registre: ["portefeuille"],
  gage_pose: ["securigage", "journal_banque", "tableau_bord", "guichet_surete"],
  gage_mainlevee: ["securigage", "journal_banque", "tableau_bord", "guichet_surete"],
  acte_depot: ["guichet_externe", "guichet_surete"],
  acte_suivi: ["guichet_externe"],
  opposition_notif: ["mes_contentieux"],
  saisie_notif: ["mes_contentieux", "guichet_surete"],
  decision_inscription: ["tgi_commandements", "gels_judiciaires", "dossiers_tribunal", "judiciaire", "guichet_surete"],
  verif_certificat: [],
  delegation: ["mes_agents"],
  dossier_client: ["mes_contentieux"],
  gestion_utilisateurs: ["mes_agents"],
};

export function vuesPourDroits(droits = []) {
  const v = new Set(["messagerie"]);
  droits.filter((d) => DROITS[d]).forEach((d) => (VUES_PAR_DROIT[d] || []).forEach((x) => v.add(x)));
  return [...v];
}

export function construireUtilisateurStructure(meta, username, profil) {
  const type = TYPES[meta.type]?.label || "Structure professionnelle";
  return {
    username,
    nom: (profil && profil.nom_complet) || meta.raison || username,
    service: `${meta.raison || username} — ${type}`,
    views: vuesPourDroits(meta.droits),
    banque: meta.raison || username,
    compteId: (profil && profil.compte_id) || meta.compteId,
    banqueRole: "principal",
    tenantId: profil ? profil.tenant_id : undefined,
    structureType: meta.type,
    structureRef: meta.ref,
  };
}
