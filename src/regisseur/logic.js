// Moteur métier du Régisseur des Accès Professionnels — fonctions pures, sans dépendance à l'état de l'ERP.
import { sha256 } from "./hash";

export const TYPES = {
  banque: { label: "Banque", pluriel: "Banques", code: "BNQ", tone: "indigo" },
  microfinance: { label: "Microfinance", pluriel: "Microfinances", code: "MFI", tone: "purple" },
  societe_capital: { label: "Société de capital", pluriel: "Sociétés de capital", code: "SCA", tone: "amber" },
  preteur_gages: { label: "Prêteur sur gages", pluriel: "Prêteurs sur gages", code: "PSG", tone: "amber" },
  societe_bail: { label: "Société de bail", pluriel: "Sociétés de bail", code: "SBA", tone: "purple" },
  notaire: { label: "Notaire", pluriel: "Notaires", code: "NOT", tone: "emerald" },
  huissier: { label: "Huissier", pluriel: "Huissiers", code: "HUI", tone: "stone" },
  juge: { label: "Juge", pluriel: "Juges", code: "JUG", tone: "red" },
  avocat: { label: "Avocat", pluriel: "Avocats", code: "AVO", tone: "indigo" },
  assurance: { label: "Assurance", pluriel: "Assurances", code: "ASS", tone: "emerald" },
};

export const DROITS = {
  consult_registre: "Consultation du registre des sûretés et titres",
  gage_pose: "Pose de gages et sûretés",
  gage_mainlevee: "Mainlevée de gages et sûretés",
  acte_depot: "Dépôt d'actes",
  acte_suivi: "Suivi des actes déposés",
  opposition_notif: "Notification d'oppositions",
  saisie_notif: "Notification de saisies",
  decision_inscription: "Inscription de décisions de justice",
  verif_certificat: "Vérification de certificats et d'états",
  delegation: "Délégation de droits à des tiers",
  dossier_client: "Consultation des dossiers de ses clients",
  gestion_utilisateurs: "Administration de ses utilisateurs internes",
};

// Droits accordés d'office à l'ouverture du compte, et droits que le Régisseur peut ajouter pour ce profil.
export const PROFILS = {
  banque: { defaut: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs", "delegation", "dossier_client"] },
  microfinance: { defaut: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs", "delegation", "dossier_client"] },
  societe_bail: { defaut: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs", "delegation"] },
  societe_capital: { defaut: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs", "delegation"] },
  preteur_gages: { defaut: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "gestion_utilisateurs", "delegation"] },
  notaire: { defaut: ["consult_registre", "acte_depot", "acte_suivi", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "acte_depot", "acte_suivi", "verif_certificat", "gestion_utilisateurs", "gage_mainlevee", "dossier_client"] },
  huissier: { defaut: ["consult_registre", "opposition_notif", "saisie_notif", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "opposition_notif", "saisie_notif", "acte_suivi", "verif_certificat", "gestion_utilisateurs"] },
  juge: { defaut: ["consult_registre", "opposition_notif", "saisie_notif", "decision_inscription", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "opposition_notif", "saisie_notif", "decision_inscription", "acte_suivi", "verif_certificat", "gestion_utilisateurs"] },
  avocat: { defaut: ["consult_registre", "dossier_client", "verif_certificat", "gestion_utilisateurs"], permis: ["consult_registre", "dossier_client", "acte_suivi", "verif_certificat", "gestion_utilisateurs", "delegation"] },
  assurance: { defaut: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "delegation", "gestion_utilisateurs"], permis: ["consult_registre", "gage_pose", "gage_mainlevee", "verif_certificat", "delegation", "dossier_client", "gestion_utilisateurs"] },
};

export const FORMULES = {
  essentiel: { label: "Essentiel", prix: 150000, utilisateurs: 5, credits: 100 },
  professionnel: { label: "Professionnel", prix: 450000, utilisateurs: 25, credits: 500 },
  institutionnel: { label: "Institutionnel", prix: 1200000, utilisateurs: 100, credits: 2000 },
  juridictionnel: { label: "Juridictionnel (dotation publique)", prix: 0, utilisateurs: 50, credits: 1000 },
};
export const STATUTS = {
  actif: { label: "Actif", tone: "emerald" },
  suspendu: { label: "Suspendu", tone: "red" },
  attente: { label: "En attente", tone: "amber" },
};
export const MAX_RECHARGE = 10000000;

export const can = (role, a) => role === "regisseur" || (a === "lecture" && role === "lecture");
export function roleFromUser(u) { return u && (u.readOnly ? "lecture" : "regisseur"); }

const pad = (n) => String(n).padStart(2, "0");
export const horodatage = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const clone = (x) => JSON.parse(JSON.stringify(x));
export const hashMdp = (id, mdp) => sha256(`SIGEF-REG|${id}|${mdp}`);

function journal(s, actor, type, ref, action, ts) {
  const prev = s.audit[0]?.hash || "0".repeat(16);
  const id = s.audit.length + 1;
  const body = `${id}|${ts}|${actor.nom}|${type}|${ref}|${action}|${prev}`;
  s.audit.unshift({ id, ts, user: actor.nom, role: actor.role, type, ref, action, prevHash: prev, hash: sha256(body).slice(0, 16) });
}
export function verifierChaine(audit) {
  const l = [...audit].reverse();
  for (let i = 0; i < l.length; i++) {
    const e = l[i];
    const prev = i === 0 ? "0".repeat(16) : l[i - 1].hash;
    if (e.prevHash !== prev || e.hash !== sha256(`${e.id}|${e.ts}|${e.user}|${e.type}|${e.ref}|${e.action}|${prev}`).slice(0, 16)) return { ok: false, brokenAt: e.id };
  }
  return { ok: true };
}

export function nextRef(s, type) {
  const n = s.structures.filter((x) => x.type === type).length + 1;
  return `REG-${TYPES[type].code}-${String(n).padStart(3, "0")}`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function validerCreation(s, f) {
  const e = [];
  if (!TYPES[f.type]) e.push("Choisissez le type de structure.");
  if (!f.raison?.trim()) e.push("La raison sociale (ou nom de l'étude / institution) est obligatoire.");
  if (!f.agrement?.trim()) e.push("Le numéro d'agrément ou la référence officielle est obligatoire.");
  else if (s.structures.some((x) => x.agrement.trim().toLowerCase() === f.agrement.trim().toLowerCase())) e.push("Ce numéro d'agrément est déjà enregistré.");
  if (!f.ville?.trim()) e.push("La ville est obligatoire.");
  if (!f.adresse?.trim()) e.push("L'adresse est obligatoire.");
  if (!f.telephone?.trim() || f.telephone.replace(/\D/g, "").length < 8) e.push("Téléphone invalide (8 chiffres minimum).");
  if (!EMAIL.test(f.email || "")) e.push("Email de la structure invalide.");
  if (!f.admin?.nom?.trim() || !f.admin?.prenom?.trim()) e.push("Nom et prénom de l'administrateur délégué obligatoires.");
  if (!f.admin?.fonction?.trim()) e.push("Fonction de l'administrateur délégué obligatoire.");
  if (!EMAIL.test(f.admin?.email || "")) e.push("Email professionnel de l'administrateur invalide.");
  if (!/^[a-z0-9._-]{4,}$/.test(f.admin?.identifiant || "")) e.push("Identifiant : 4 caractères minimum, minuscules, chiffres, point, tiret ou underscore.");
  else if (s.structures.some((x) => x.admin.identifiant === f.admin.identifiant)) e.push("Cet identifiant est déjà utilisé.");
  if ((f.admin?.motDePasse || "").length < 8) e.push("Mot de passe initial : 8 caractères minimum.");
  if (!FORMULES[f.formule]) e.push("Choisissez une formule.");
  const sol = Number(f.solde);
  if (!Number.isInteger(sol) || sol < 0 || sol > MAX_RECHARGE) e.push(`Solde initial : entier entre 0 et ${MAX_RECHARGE.toLocaleString("fr-FR")}.`);
  if (TYPES[f.type]) {
    const permis = PROFILS[f.type].permis;
    if (!f.droits?.length) e.push("Au moins une habilitation est requise.");
    if ((f.droits || []).some((d) => !permis.includes(d))) e.push("Une habilitation n'est pas autorisée pour ce profil.");
  }
  return e;
}

const ACTIONS = {
  creer(s, a, p, ts) {
    const e = validerCreation(s, p);
    if (e.length) return { error: e.join(" ") };
    const ref = nextRef(s, p.type);
    const st = {
      id: ref, ref, type: p.type, raison: p.raison.trim(), agrement: p.agrement.trim(), ville: p.ville.trim(), adresse: p.adresse.trim(),
      telephone: p.telephone.trim(), email: p.email.trim(),
      admin: { nom: p.admin.nom.trim(), prenom: p.admin.prenom.trim(), fonction: p.admin.fonction.trim(), email: p.admin.email.trim(), identifiant: p.admin.identifiant, mdpHash: hashMdp(p.admin.identifiant, p.admin.motDePasse), changerMdp: true },
      formule: p.formule, solde: Number(p.solde), droits: [...p.droits], statut: p.activer === false ? "attente" : "actif", creeLe: ts.slice(0, 10), serveur: !!p.serveur, recharges: Number(p.solde) > 0 ? [{ date: ts.slice(0, 10), montant: Number(p.solde), motif: "Dotation initiale" }] : [],
    };
    s.structures.push(st);
    journal(s, a, "creation", ref, `Création du compte ${TYPES[p.type].label} « ${st.raison} » — formule ${FORMULES[p.formule].label}, solde initial ${st.solde} crédits, ${st.droits.length} habilitations`, ts);
    return { data: { structure: st } };
  },
  droits(s, a, p, ts) {
    const st = s.structures.find((x) => x.id === p.id);
    if (!st) return { error: "Structure introuvable." };
    const permis = PROFILS[st.type].permis;
    if (!p.droits?.length) return { error: "Au moins une habilitation est requise." };
    if (p.droits.some((d) => !permis.includes(d))) return { error: "Une habilitation n'est pas autorisée pour ce profil." };
    if (p.formule && !FORMULES[p.formule]) return { error: "Formule inconnue." };
    const ajoutes = p.droits.filter((d) => !st.droits.includes(d)), retires = st.droits.filter((d) => !p.droits.includes(d));
    const oldF = st.formule;
    st.droits = [...p.droits]; if (p.formule) st.formule = p.formule;
    if (!ajoutes.length && !retires.length && oldF === st.formule) return { error: "Aucune modification." };
    journal(s, a, "droits", st.ref, `Habilitations de « ${st.raison} » : +${ajoutes.length} / −${retires.length}${ajoutes.length ? " (ajout : " + ajoutes.map((d) => DROITS[d]).join(", ") + ")" : ""}${retires.length ? " (retrait : " + retires.map((d) => DROITS[d]).join(", ") + ")" : ""}${oldF !== st.formule ? ` ; formule ${FORMULES[oldF].label} → ${FORMULES[st.formule].label}` : ""}`, ts);
    return { data: {} };
  },
  recharger(s, a, p, ts) {
    const st = s.structures.find((x) => x.id === p.id);
    if (!st) return { error: "Structure introuvable." };
    const m = Number(p.montant);
    if (!Number.isInteger(m) || m <= 0 || m > MAX_RECHARGE) return { error: `Montant invalide : entier entre 1 et ${MAX_RECHARGE.toLocaleString("fr-FR")} crédits.` };
    if (!p.motif?.trim()) return { error: "Indiquez la référence de paiement ou le motif de la recharge." };
    if (st.statut === "suspendu") return { error: "Compte suspendu : réactivez-le avant toute recharge." };
    st.solde += m; st.recharges.unshift({ date: ts.slice(0, 10), montant: m, motif: p.motif.trim() });
    journal(s, a, "recharge", st.ref, `Recharge de ${m} crédits sur « ${st.raison} » (${p.motif.trim()}) — nouveau solde ${st.solde}`, ts);
    return { data: {} };
  },
  statut(s, a, p, ts) {
    const st = s.structures.find((x) => x.id === p.id);
    if (!st) return { error: "Structure introuvable." };
    if (!["actif", "suspendu"].includes(p.statut)) return { error: "Statut invalide." };
    if (st.statut === p.statut) return { error: "Le compte est déjà dans cet état." };
    if (p.statut === "suspendu" && !p.motif?.trim()) return { error: "Un motif est obligatoire pour suspendre un accès." };
    const avant = st.statut; st.statut = p.statut;
    journal(s, a, p.statut === "suspendu" ? "suspension" : "activation", st.ref, p.statut === "suspendu" ? `Suspension de « ${st.raison} » — motif : ${p.motif.trim()}` : `${avant === "attente" ? "Activation" : "Réactivation"} de « ${st.raison} »`, ts);
    return { data: {} };
  },
};

export function run(state, actor, name, payload, now = new Date()) {
  const s = clone(state), ts = horodatage(now);
  if (!ACTIONS[name]) return { state, ok: false, error: "Action inconnue." };
  if (actor.role !== "regisseur") {
    journal(s, actor, "refus", "—", `Tentative refusée « ${name} » — compte ${actor.role === "lecture" ? "en lecture seule" : "non habilité"}`, ts);
    return { state: s, ok: false, error: "Action réservée au Régisseur des Accès Professionnels." };
  }
  const r = ACTIONS[name](s, actor, payload, ts);
  if (r.error) return { state, ok: false, error: r.error };
  return { state: s, ok: true, data: r.data };
}

export function stats(structures, filtre = {}) {
  const l = structures.filter((x) => (!filtre.type || x.type === filtre.type) && (!filtre.statut || x.statut === filtre.statut));
  const parType = Object.keys(TYPES).map((k) => ({ type: k, total: l.filter((x) => x.type === k).length, actifs: l.filter((x) => x.type === k && x.statut === "actif").length }));
  const parFormule = Object.keys(FORMULES).map((k) => ({ formule: k, n: l.filter((x) => x.formule === k && x.statut !== "suspendu").length }));
  return {
    total: l.length, actifs: l.filter((x) => x.statut === "actif").length, suspendus: l.filter((x) => x.statut === "suspendu").length, attente: l.filter((x) => x.statut === "attente").length,
    credits: l.filter((x) => x.statut === "actif").reduce((t, x) => t + x.solde, 0), abonnements: l.filter((x) => x.statut !== "suspendu").length,
    recettes: l.filter((x) => x.statut !== "suspendu").reduce((t, x) => t + FORMULES[x.formule].prix, 0), parType, parFormule,
  };
}

// ---- Données de démonstration (structures fictives) ----
const mk = (type, n, raison, agrement, ville, adresse, tel, email, adm, formule, solde, statut, creeLe, droits) => ({
  id: `REG-${TYPES[type].code}-${String(n).padStart(3, "0")}`, ref: `REG-${TYPES[type].code}-${String(n).padStart(3, "0")}`, type, raison, agrement, ville, adresse, telephone: tel, email,
  admin: { nom: adm[0], prenom: adm[1], fonction: adm[2], email: adm[3], identifiant: adm[4], mdpHash: hashMdp(adm[4], "demo-2026!"), changerMdp: false },
  formule, solde, droits: droits || [...PROFILS[type].defaut], statut, creeLe, recharges: [{ date: creeLe, montant: solde, motif: "Dotation initiale" }],
});
export const STRUCTURES_SEED = [
  mk("banque", 1, "Banque Continentale du Congo (BCC)", "AGR-BEAC-2011-014", "Brazzaville", "Avenue Amilcar Cabral, Centre-ville", "+242 06 600 11 22", "contact@bcc-demo.cg", ["Mabiala", "Sylvie", "Directrice des Engagements", "s.mabiala@bcc-demo.cg", "bcc.admin"], "institutionnel", 1850, "actif", "2026-06-02", [...PROFILS.banque.defaut, "delegation"]),
  mk("banque", 2, "Banque d'Épargne du Bassin (BEB)", "AGR-BEAC-2015-027", "Pointe-Noire", "Boulevard du Général de Gaulle", "+242 05 540 33 44", "direction@beb-demo.cg", ["Tchicaya", "Armand", "Responsable Juridique", "a.tchicaya@beb-demo.cg", "beb.admin"], "professionnel", 320, "actif", "2026-06-18"),
  mk("microfinance", 1, "Mutuelle d'Épargne et de Crédit du Plateau", "AGR-COBAC-2018-113", "Brazzaville", "Rue Mbochis, Poto-Poto", "+242 06 611 55 66", "info@mecp-demo.cg", ["Nzaba", "Judith", "Directrice Générale", "j.nzaba@mecp-demo.cg", "mecp.admin"], "professionnel", 140, "actif", "2026-07-04"),
  mk("microfinance", 2, "Caisse Rurale du Pool", "AGR-COBAC-2020-201", "Kinkala", "Quartier administratif", "+242 05 522 77 88", "caisse@crpool-demo.cg", ["Loubaki", "Prosper", "Gérant", "p.loubaki@crpool-demo.cg", "crpool.admin"], "essentiel", 12, "suspendu", "2026-07-21"),
  mk("societe_capital", 1, "Congo Capital Participations SA", "RCCM-CG-BZV-2014-B-0871", "Brazzaville", "Immeuble Les Arcades, Plateau", "+242 06 633 99 00", "legal@ccp-demo.cg", ["Ondongo", "Hervé", "Secrétaire Général", "h.ondongo@ccp-demo.cg", "ccp.admin"], "institutionnel", 960, "actif", "2026-08-11"),
  mk("societe_capital", 2, "Société Foncière du Kouilou (SFK)", "RCCM-CG-PNR-2019-B-0245", "Pointe-Noire", "Zone industrielle de la Foire", "+242 05 566 12 34", "contact@sfk-demo.cg", ["Makosso", "Estelle", "Directrice Financière", "e.makosso@sfk-demo.cg", "sfk.admin"], "professionnel", 0, "attente", "2026-11-27"),
  mk("societe_bail", 1, "Congo Leasing & Équipements SA", "RCCM-CG-BZV-2016-B-0318", "Brazzaville", "Avenue de l'Amitié, Plateau", "+242 06 644 21 21", "contact@cle-demo.cg", ["Ngoma", "Patrick", "Directeur Général", "p.ngoma@cle-demo.cg", "cle.admin"], "professionnel", 240, "actif", "2026-09-04"),
  mk("societe_bail", 2, "Atlantique Bail Pointe-Noire", "RCCM-CG-PNR-2020-B-0102", "Pointe-Noire", "Boulevard Marien Ngouabi", "+242 05 577 18 18", "info@abpn-demo.cg", ["Moukala", "Sandrine", "Responsable juridique", "s.moukala@abpn-demo.cg", "abpn.admin"], "professionnel", 180, "actif", "2026-09-22"),
  mk("preteur_gages", 1, "Caisse de Prêts sur Gages Express", "AGR-PSG-2024-003", "Brazzaville", "Marché Total, Bacongo", "+242 06 699 41 41", "contact@gages-express-demo.cg", ["Moussavou", "Rodrigue", "Gérant", "r.moussavou@gages-demo.cg", "gages.express"], "essentiel", 120, "actif", "2026-09-22"),
  mk("preteur_gages", 2, "Crédit Gage Pointe-Noire", "AGR-PSG-2025-011", "Pointe-Noire", "Avenue Lumumba", "+242 05 512 52 52", "info@cgpn-demo.cg", ["Bitsindou", "Carine", "Directrice", "c.bitsindou@cgpn-demo.cg", "cgpn.admin"], "essentiel", 45, "actif", "2026-10-14"),
  mk("notaire", 1, "Étude de Maître Clarisse Bouanga, Notaire", "ONC-2009-031", "Brazzaville", "Rue Bayas, Centre-ville", "+242 06 644 21 21", "etude.bouanga@notaire-demo.cg", ["Bouanga", "Clarisse", "Notaire titulaire", "c.bouanga@notaire-demo.cg", "bouanga.notaire"], "professionnel", 410, "actif", "2026-06-25"),
  mk("notaire", 2, "Étude Notariale Moukoko & Associés", "ONC-2016-078", "Pointe-Noire", "Avenue Charles de Gaulle", "+242 05 577 43 43", "contact@moukoko-demo.cg", ["Moukoko", "Théophile", "Notaire associé", "t.moukoko@notaire-demo.cg", "moukoko.notaire"], "essentiel", 85, "actif", "2026-09-03"),
  mk("huissier", 1, "Étude de Maître Gaston Ndinga, Huissier de justice", "CNHJ-2012-044", "Brazzaville", "Avenue de l'OUA, Moungali", "+242 06 655 65 65", "etude.ndinga@huissier-demo.cg", ["Ndinga", "Gaston", "Huissier de justice", "g.ndinga@huissier-demo.cg", "ndinga.huissier"], "essentiel", 64, "actif", "2026-07-30"),
  mk("huissier", 2, "Étude de Maître Rosalie Kimbembe, Huissier de justice", "CNHJ-2018-097", "Dolisie", "Quartier Dimonika", "+242 05 588 87 87", "etude.kimbembe@huissier-demo.cg", ["Kimbembe", "Rosalie", "Huissier de justice", "r.kimbembe@huissier-demo.cg", "kimbembe.huissier"], "essentiel", 0, "attente", "2026-11-26"),
  mk("juge", 1, "Tribunal de Grande Instance de Brazzaville — Chambre civile et foncière", "JUR-TGI-BZV-CF", "Brazzaville", "Palais de justice, Centre-ville", "+242 06 666 10 10", "greffe.civil@tgi-demo.cg", ["Mpandzou", "Aurélien", "Président de chambre", "a.mpandzou@tgi-demo.cg", "tgi.bzv.civil"], "juridictionnel", 700, "actif", "2026-06-09"),
  mk("juge", 2, "Tribunal de Commerce de Pointe-Noire", "JUR-TC-PNR", "Pointe-Noire", "Avenue Marien Ngouabi", "+242 05 599 20 20", "greffe@tc-pnr-demo.cg", ["Dzon", "Martine", "Juge consulaire", "m.dzon@tc-demo.cg", "tc.pnr"], "juridictionnel", 450, "actif", "2026-08-19"),
  mk("avocat", 1, "Cabinet Itoua & Associés", "BARREAU-BZV-2013-112", "Brazzaville", "Rue Alfassa, Plateau", "+242 06 677 30 30", "cabinet@itoua-demo.cg", ["Itoua", "Bernard", "Avocat associé", "b.itoua@cabinet-demo.cg", "itoua.avocat"], "professionnel", 230, "actif", "2026-09-14"),
  mk("avocat", 2, "Cabinet Kaba — Droit foncier et immobilier", "BARREAU-PNR-2019-058", "Pointe-Noire", "Rue Loango", "+242 05 511 40 40", "kaba@cabinet-demo.cg", ["Kaba", "Nadège", "Avocate", "n.kaba@cabinet-demo.cg", "kaba.avocat"], "essentiel", 40, "suspendu", "2026-10-02"),
  mk("assurance", 1, "Assurances Générales du Congo (AGC)", "CIMA-CG-A-2008-006", "Brazzaville", "Boulevard Denis Sassou Nguesso", "+242 06 688 50 50", "juridique@agc-demo.cg", ["Samba", "Frédéric", "Directeur Technique", "f.samba@agc-demo.cg", "agc.admin"], "institutionnel", 780, "actif", "2026-07-15"),
  mk("assurance", 2, "Mutuelle d'Assurance Foncière du Niari", "CIMA-CG-M-2017-019", "Dolisie", "Avenue du Maréchal Lyautey", "+242 05 533 60 60", "contact@maf-niari-demo.cg", ["Mouanga", "Léa", "Responsable Souscription", "l.mouanga@maf-demo.cg", "maf.niari"], "professionnel", 150, "actif", "2026-10-20"),
];
const SEED_AUDIT = [
  ["2026-06-02 09:10:00", "creation", "REG-BNQ-001", "Création du compte Banque « Banque Continentale du Congo (BCC) » — formule Institutionnel, solde initial 1850 crédits"],
  ["2026-06-09 10:02:00", "creation", "REG-JUG-001", "Création du compte Juge « Tribunal de Grande Instance de Brazzaville — Chambre civile et foncière » — formule Juridictionnel"],
  ["2026-07-21 11:20:00", "creation", "REG-MFI-002", "Création du compte Microfinance « Caisse Rurale du Pool » — formule Essentiel"],
  ["2026-09-30 15:41:00", "suspension", "REG-MFI-002", "Suspension de « Caisse Rurale du Pool » — motif : agrément en cours de renouvellement"],
  ["2026-10-02 08:55:00", "creation", "REG-AVO-002", "Création du compte Avocat « Cabinet Kaba — Droit foncier et immobilier » — formule Essentiel"],
  ["2026-11-12 16:30:00", "suspension", "REG-AVO-002", "Suspension de « Cabinet Kaba — Droit foncier et immobilier » — motif : demande du cabinet (cessation temporaire d'activité)"],
  ["2026-11-20 09:15:00", "recharge", "REG-BNQ-001", "Recharge de 500 crédits sur « Banque Continentale du Congo (BCC) » (Virement VIR-2026-1120) — nouveau solde 1850"],
  ["2026-11-26 14:05:00", "creation", "REG-HUI-002", "Création du compte Huissier « Étude de Maître Rosalie Kimbembe » — en attente de validation de l'agrément"],
  ["2026-11-27 10:48:00", "creation", "REG-SCA-002", "Création du compte Société de capital « Société Foncière du Kouilou (SFK) » — en attente de validation de l'agrément"],
];
export function seedState() {
  const s = { version: 1, structures: clone(STRUCTURES_SEED), audit: [] };
  const a = { nom: "Régisseur des Accès Professionnels", role: "regisseur" };
  SEED_AUDIT.forEach(([ts, t, r, x]) => journal(s, a, t, r, x, ts));
  return s;
}
