// Moteur métier de l'espace Conservation foncière.
// Fonctions pures : chaque action reçoit l'état et renvoie { state, ok, error?, data? }.
// Aucune dépendance à React → testable seul, et indépendant du reste de l'ERP.

import { sha256 } from "./hash";
import { DOSSIERS_SEED, TITRES_SEED, CHARGES_SEED, OPERATIONS_SEED, AUDIT_SEED, CERTS_SEED } from "./data";

// ---------- référentiels ----------

export const ROLES = {
  instructeur: { label: "Agent instructeur", short: "Instructeur" },
  conservateur: { label: "Conservateur — validateur", short: "Conservateur" },
  lecture: { label: "Consultation (lecture seule)", short: "Lecture seule" },
  systeme: { label: "Système", short: "Système" },
};

// Matrice d'habilitations (RBAC)
export const PERMS = {
  recevoir: ["instructeur", "conservateur"],
  complement: ["instructeur", "conservateur"],
  instruire: ["instructeur", "conservateur"],
  rejeter: ["conservateur"],
  creer_titre: ["instructeur", "conservateur"], // instructeur → soumis au visa
  operation: ["instructeur", "conservateur"],   // mutation / morcellement / fusion
  inscrire: ["instructeur", "conservateur"],    // instructeur → soumis au visa
  viser: ["conservateur"],
  radier: ["conservateur"],
  delivrer: ["conservateur"],
};
export const can = (role, perm) => (PERMS[perm] || []).includes(role);

export function roleFromUser(u) {
  if (!u) return "lecture";
  if (u.roleConservation) return u.roleConservation;
  if (u.username === "conservation") return "conservateur";
  if (u.username === "instructeur") return "instructeur";
  return "lecture";
}

export const CHARGE_TYPES = {
  hypotheque: { label: "Hypothèque", famille: "Sûretés", effet: "greve", benef: "Créancier", tone: "purple" },
  privilege: { label: "Privilège", famille: "Sûretés", effet: "greve", benef: "Créancier privilégié (Trésor, vendeur, entrepreneur…)", tone: "purple" },
  saisie: { label: "Saisie immobilière / conservatoire", famille: "Mesures et litiges", effet: "opposition", benef: "Saisissant (et huissier instrumentaire)", tone: "red" },
  opposition: { label: "Opposition", famille: "Mesures et litiges", effet: "opposition", benef: "Opposant", tone: "red" },
  prenotation: { label: "Prénotation", famille: "Mesures et litiges", effet: "opposition", benef: "Bénéficiaire de la prénotation", tone: "red" },
  contentieux: { label: "Contentieux pendant", famille: "Mesures et litiges", effet: "opposition", benef: "Juridiction et parties", tone: "red" },
  servitude: { label: "Servitude", famille: "Servitudes", effet: "servitude", benef: "Fonds dominant / bénéficiaire", tone: "amber" },
};
export const SERVITUDE_TYPES = ["Passage", "Réseaux (eau, électricité, télécom)", "Restriction domaniale (emprise, non aedificandi)", "Vue / écoulement des eaux", "Autre servitude"];
export const MOTIFS_RADIATION = [
  "Remboursement intégral — mainlevée amiable", "Mainlevée judiciaire", "Désistement du créancier / requérant",
  "Jugement définitif", "Péremption de l'inscription", "Erreur matérielle",
];
export const DROITS = ["Propriété pleine et entière", "Nue-propriété", "Usufruit", "Emphytéose", "Copropriété indivise"];
export const ORIGINES = ["Immatriculation originaire", "Concession du domaine de l'État", "Attribution par l'État", "Succession", "Acquisition", "Autre"];
export const NATURES_ACTE = ["Vente", "Donation", "Succession", "Partage", "Apport en société", "Échange", "Adjudication"];
export const ARRONDISSEMENTS = ["Makélékélé", "Bacongo", "Poto-Poto", "Moungali", "Ouenzé", "Talangaï", "Mfilou", "Madibou", "Djiri"];

export const DOSSIER_STATUT = {
  transmis: { label: "Reçu — à traiter", tone: "amber" },
  reception_validee: { label: "Réception validée", tone: "indigo" },
  en_instruction: { label: "En instruction", tone: "purple" },
  complement_demande: { label: "Complément demandé", tone: "red" },
  titre_en_visa: { label: "Titre en attente de visa", tone: "amber" },
  titre_cree: { label: "Traité — titre émis", tone: "emerald" },
  rejete: { label: "Rejeté", tone: "stone" },
};
export const TITRE_STATUT = {
  valide: { label: "Valide", tone: "emerald" },
  en_attente_visa: { label: "En attente de visa", tone: "amber" },
  refuse: { label: "Visa refusé", tone: "stone" },
  annule: { label: "Annulé (divisé / fusionné)", tone: "stone" },
};
export const CERT_KINDS = {
  etat_droits_reels: { label: "État des droits réels", prefix: "ED" },
  certificat_situation: { label: "Certificat de situation juridique", prefix: "SJ" },
};

// ---------- utilitaires ----------

const pad = (n, w) => String(n).padStart(w, "0");
const clone = (x) => JSON.parse(JSON.stringify(x));
export const todayIso = () => new Date().toISOString().slice(0, 10);
export function stampNow() {
  const d = new Date();
  return d.toLocaleDateString("fr-FR") + " " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
const stampFromIso = (iso) => {
  const [d, t] = iso.split("T");
  const [y, m, j] = d.split("-");
  return `${j}/${m}/${y} ${(t || "00:00").slice(0, 5)}`;
};
const find = (arr, id) => arr.find((x) => x.id === id);
const okRes = (state, data) => ({ state, ok: true, data });
const failRes = (state, error) => ({ state, ok: false, error });

const auditHash = (prev, iso, user, action) => sha256(`${prev}|${iso}|${user}|${action}`).slice(0, 16).toUpperCase();

function addAudit(s, actor, { type, ref = "", action, iso }) {
  const prev = s.audit[0]?.hash || "GENESIS";
  const when = iso || new Date().toISOString().slice(0, 16);
  const entry = {
    id: s.audit.length + 1, iso: when, ts: iso ? stampFromIso(iso) : stampNow(),
    user: actor.nom, role: actor.role, type, ref, action,
    prevHash: prev, hash: auditHash(prev, when, actor.nom, action),
  };
  s.audit.unshift(entry);
}

export function verifierChaine(audit) {
  for (let i = audit.length - 1; i >= 0; i--) {
    const e = audit[i];
    const prev = i === audit.length - 1 ? "GENESIS" : audit[i + 1].hash;
    if (e.prevHash !== prev || e.hash !== auditHash(prev, e.iso, e.user, e.action)) return { ok: false, brokenAt: e.id };
  }
  return { ok: true };
}

export const formatNumero = (year, n) => `TF-BZV-${year}-${pad(n, 5)}`;
export function nextTitreNumero(state, year = new Date().getFullYear()) {
  const re = new RegExp(`^TF-BZV-${year}-(\\d{5})$`);
  const max = state.titres.reduce((m, t) => {
    const mt = re.exec(t.numero);
    return mt ? Math.max(m, Number(mt[1])) : m;
  }, 0);
  return formatNumero(year, max + 1);
}
const nextId = (s, kind, prefix) => {
  s.seq[kind] = (s.seq[kind] || 0) + 1;
  return `${prefix}-${new Date().getFullYear()}-${pad(s.seq[kind], 4)}`;
};
const registreRef = (s) => {
  const n = s.titres.length + 1;
  return `Vol. ${Math.floor(n / 50) + 1}, Fol. ${(n % 50) + 1}`;
};

// ---------- empreintes des titres ----------

export function empreinteTitre(t) {
  const tit = (t.titulaires || []).map((x) => `${x.nom}:${x.part}`).join(",");
  return sha256([t.numero, t.parcelleId, t.superficie, t.version, tit, t.droit, t.visa?.date || ""].join("|")).toUpperCase();
}
function finaliser(t, actor) {
  t.visa = { par: actor.nom, role: actor.role, date: todayIso(), ts: stampNow() };
  t.empreinte = empreinteTitre(t);
  t.codeVerif = "TF-" + t.empreinte.slice(0, 10);
  t.codes = [...(t.codes || []), t.codeVerif];
}

// ---------- complétude d'un dossier cadastral ----------

export function completude(d) {
  const checks = [
    ...d.pieces.map((p) => ({ label: p.label, ok: !!p.ok })),
    { label: "Références géoréférencées (≥ 3 bornes)", ok: (d.georef?.bornes?.length || 0) >= 3 },
    { label: "Identifiant parcellaire", ok: !!d.parcelleId },
    { label: "Service et agent émetteurs", ok: !!(d.emetteur?.service && d.emetteur?.agent) },
    { label: "Date de transmission", ok: !!d.dateTransmission },
  ];
  const ok = checks.filter((c) => c.ok).length;
  return { pct: Math.round((ok / checks.length) * 100), total: checks.length, ok, checks, manquantes: checks.filter((c) => !c.ok).map((c) => c.label), complet: ok === checks.length };
}

// ---------- situation juridique ----------

const SITUATIONS = {
  libre: { label: "Libre de toute charge", tone: "emerald" },
  servitudes: { label: "Libre de charges — grevé de servitudes", tone: "amber" },
  greve: { label: "Grevé (hypothèque / privilège)", tone: "purple" },
  opposition: { label: "En opposition (saisie / litige)", tone: "red" },
  greve_opposition: { label: "Grevé et en opposition", tone: "red" },
};
export function situationJuridique(titre, charges) {
  const actives = charges.filter((c) => c.titreId === titre.id && c.statut === "active");
  const enAttente = charges.filter((c) => c.titreId === titre.id && c.statut === "en_attente_visa");
  const eff = (e) => actives.filter((c) => CHARGE_TYPES[c.type].effet === e);
  const greves = eff("greve"), oppo = eff("opposition"), serv = eff("servitude");
  let code = "libre";
  if (greves.length && oppo.length) code = "greve_opposition";
  else if (greves.length) code = "greve";
  else if (oppo.length) code = "opposition";
  else if (serv.length) code = "servitudes";
  const montantInscrit = greves.filter((c) => c.type === "hypotheque").reduce((a, c) => a + (c.montant || 0), 0);
  return { code, ...SITUATIONS[code], actives, enAttente, nbGreves: greves.length, nbOppositions: oppo.length, nbServitudes: serv.length, montantInscrit };
}

export function bloqueOperation(state, titre, ignoreOpId) {
  if (!titre) return "Titre introuvable.";
  if (titre.statut !== "valide") return `Le titre ${titre.numero} n'est pas valide (${TITRE_STATUT[titre.statut]?.label || titre.statut}).`;
  if (titre.operationEnCours && titre.operationEnCours !== ignoreOpId) return `Une opération (${titre.operationEnCours}) est déjà en attente de visa sur ${titre.numero}.`;
  const bloq = state.charges.filter((c) => c.titreId === titre.id && ["active", "en_attente_visa"].includes(c.statut) && CHARGE_TYPES[c.type].effet !== "servitude");
  if (bloq.length) {
    const c0 = bloq[0];
    return `Opération interdite : ${titre.numero} est grevé — ${CHARGE_TYPES[c0.type].label} (${c0.beneficiaire})${bloq.length > 1 ? ` et ${bloq.length - 1} autre(s) inscription(s)` : ""}. Une radiation (mainlevée) est requise au préalable.`;
  }
  return null;
}

// ---------- validations ----------

function validerTitulaires(list) {
  if (!Array.isArray(list) || list.length === 0) return "Au moins un titulaire est requis.";
  for (const t of list) {
    if (!t.nom?.trim()) return "Chaque titulaire doit avoir un nom ou une raison sociale.";
    if (!t.ident?.trim()) return `L'identifiant (NIN / RCCM) de « ${t.nom} » est requis.`;
    if (!["physique", "morale"].includes(t.type)) return `Type de personne invalide pour « ${t.nom} ».`;
    if (!(Number(t.part) > 0)) return `La quote-part de « ${t.nom} » doit être supérieure à 0.`;
  }
  const somme = list.reduce((a, t) => a + Number(t.part), 0);
  if (Math.abs(somme - 100) > 0.01) return `Les quotes-parts doivent totaliser 100 % (actuellement ${somme} %).`;
  return null;
}
export const validerTitulairesPublic = validerTitulaires;

function validerFormTitre(s, d, f) {
  const numero = (f.numero || "").trim();
  if (!/^TF-BZV-\d{4}-\d{5}$/.test(numero)) return "Numéro de titre invalide. Format attendu : TF-BZV-AAAA-NNNNN.";
  if (s.titres.some((t) => t.numero === numero)) return `Le numéro ${numero} est déjà attribué.`;
  const deja = s.titres.find((t) => t.parcelleId === d.parcelleId && ["valide", "en_attente_visa"].includes(t.statut));
  if (deja) return `La parcelle ${d.parcelleId} est déjà couverte par le titre ${deja.numero}.`;
  const sup = Number(f.superficie);
  if (!(sup > 0)) return "La contenance doit être supérieure à 0.";
  if (Math.abs(sup - d.superficie) / d.superficie > 0.02) return `La contenance saisie (${sup} m²) s'écarte de plus de 2 % du levé cadastral (${d.superficie} m²).`;
  if (!f.arrondissement?.trim()) return "L'arrondissement est requis.";
  if (!f.origine) return "L'origine de propriété est requise.";
  if (!f.droit) return "La nature du droit est requise.";
  return validerTitulaires(f.titulaires);
}

function validerOperation(type, titres, p) {
  if (type === "mutation") {
    if (titres.length !== 1) return "Une mutation porte sur un seul titre.";
    if (!p.natureActe) return "La nature de l'acte est requise.";
    if (!p.refActe?.trim()) return "La référence de l'acte (notarié, judiciaire…) est requise.";
    if (!p.dateActe) return "La date de l'acte est requise.";
    const e = validerTitulaires(p.titulaires);
    if (e) return e;
    const sig = (l) => l.map((t) => `${t.nom.trim().toLowerCase()}:${Number(t.part)}`).sort().join("|");
    if (sig(p.titulaires) === sig(titres[0].titulaires)) return "Les nouveaux titulaires sont identiques aux titulaires actuels.";
  } else if (type === "morcellement") {
    if (titres.length !== 1) return "Un morcellement porte sur un seul titre mère.";
    const lots = p.lots || [];
    if (lots.length < 2) return "Un morcellement comporte au moins 2 lots.";
    const refs = new Set();
    for (const l of lots) {
      if (!l.ref?.trim()) return "Chaque lot doit avoir une référence parcellaire.";
      if (refs.has(l.ref.trim())) return `La référence de lot ${l.ref} est en double.`;
      refs.add(l.ref.trim());
      if (!(Number(l.superficie) > 0)) return `La contenance du lot ${l.ref} doit être supérieure à 0.`;
    }
    const somme = lots.reduce((a, l) => a + Number(l.superficie), 0);
    if (Math.abs(somme - titres[0].superficie) > 1) return `La somme des lots (${somme} m²) doit égaler la contenance du titre mère (${titres[0].superficie} m²).`;
  } else if (type === "fusion") {
    if (titres.length < 2) return "Une fusion porte sur au moins 2 titres.";
    if (new Set(titres.map((t) => t.id)).size !== titres.length) return "Un même titre est sélectionné plusieurs fois.";
    const sig = (t) => t.titulaires.map((x) => `${x.nom.trim().toLowerCase()}:${Number(x.part)}`).sort().join("|");
    if (new Set(titres.map(sig)).size !== 1) return "Fusion impossible : les titres n'appartiennent pas aux mêmes titulaires (mêmes quotes-parts).";
    if (new Set(titres.map((t) => t.arrondissement)).size !== 1) return "Les parcelles doivent être situées dans le même arrondissement.";
    if (!p.parcelleId?.trim()) return "La référence de la nouvelle parcelle est requise.";
  } else return "Type d'opération inconnu.";
  return null;
}

// ---------- exécution des opérations ----------

function reporterServitudes(s, sources, cibles, actor) {
  const vues = new Set();
  sources.forEach((src) => {
    s.charges.filter((c) => c.titreId === src.id && c.statut === "active" && c.type === "servitude").forEach((c) => {
      c.statut = "reportee"; c.reporteVers = cibles.map((x) => x.id);
      cibles.forEach((cible) => {
        const cle = `${cible.id}|${c.sousType}|${c.beneficiaire}`;
        if (vues.has(cle)) return;
        vues.add(cle);
        s.charges.unshift({ ...clone(c), id: nextId(s, "charge", "CH"), titreId: cible.id, statut: "active", reporteDe: c.id, reporteVers: undefined, dateInscription: todayIso(), par: actor.nom });
      });
    });
  });
}

function executerOperation(s, op, actor) {
  const titres = op.titreIds.map((id) => find(s.titres, id));
  const p = op.payload;
  const today = todayIso();
  let message = "";
  if (op.type === "mutation") {
    const t = titres[0];
    const anciens = t.titulaires.map((x) => x.nom).join(", ");
    t.titulaires = clone(p.titulaires);
    t.version += 1;
    t.historique.push({ date: today, type: "Mutation", detail: `${p.natureActe} — ${anciens} → ${p.titulaires.map((x) => x.nom).join(", ")} (${p.refActe}${p.notaire ? `, ${p.notaire}` : ""})`, ref: op.id, par: actor.nom });
    finaliser(t, actor);
    message = `Mutation du titre ${t.numero} exécutée (${p.natureActe}) — nouveau titulaire : ${p.titulaires.map((x) => x.nom).join(", ")}`;
  } else if (op.type === "morcellement") {
    const mere = titres[0];
    const n = p.lots.length;
    const enfants = p.lots.map((lot, i) => {
      const numero = nextTitreNumero(s);
      const enfant = {
        id: numero, numero, parcelleId: lot.ref.trim(), dossierCadId: op.dossierId, departement: mere.departement, arrondissement: mere.arrondissement,
        quartier: mere.quartier, lieuDit: mere.lieuDit, superficie: Number(lot.superficie), origine: "Morcellement",
        origineDetail: `Lot ${i + 1}/${n} issu du morcellement du titre mère ${mere.numero}`,
        titulaires: clone(mere.titulaires), droit: mere.droit, statut: "valide", dateCreation: today, registre: registreRef(s), version: 1,
        operationEnCours: null, codes: [], filiation: { mere: mere.id, fils: [], fusionDe: [], absorbePar: null },
        historique: [{ date: today, type: "Morcellement", detail: `Titre créé — lot ${i + 1}/${n} du titre mère ${mere.numero}`, ref: op.id, par: actor.nom }],
      };
      finaliser(enfant, actor);
      s.titres.push(enfant);
      return enfant;
    });
    reporterServitudes(s, [mere], enfants, actor);
    mere.statut = "annule";
    mere.version += 1;
    mere.annulation = { type: "Morcellement", date: today, ref: op.id, motif: `Divisé en ${n} lots`, par: actor.nom };
    mere.filiation.fils = enfants.map((e) => e.id);
    mere.historique.push({ date: today, type: "Morcellement", detail: `Titre divisé en ${n} lots : ${enfants.map((e) => e.numero).join(", ")}`, ref: op.id, par: actor.nom });
    op.resultat = enfants.map((e) => e.id);
    message = `Morcellement du titre ${mere.numero} exécuté — ${n} nouveaux titres : ${enfants.map((e) => e.numero).join(", ")}`;
  } else if (op.type === "fusion") {
    const numero = nextTitreNumero(s);
    const premier = titres[0];
    const nouveau = {
      id: numero, numero, parcelleId: p.parcelleId.trim(), dossierCadId: op.dossierId, departement: premier.departement, arrondissement: premier.arrondissement,
      quartier: premier.quartier, lieuDit: premier.lieuDit, superficie: titres.reduce((a, t) => a + t.superficie, 0), origine: "Fusion",
      origineDetail: `Réunion des titres ${titres.map((t) => t.numero).join(" et ")}`,
      titulaires: clone(premier.titulaires), droit: premier.droit, statut: "valide", dateCreation: today, registre: registreRef(s), version: 1,
      operationEnCours: null, codes: [], filiation: { mere: null, fils: [], fusionDe: titres.map((t) => t.id), absorbePar: null },
      historique: [{ date: today, type: "Fusion", detail: `Titre créé par réunion de ${titres.map((t) => t.numero).join(", ")}`, ref: op.id, par: actor.nom }],
    };
    finaliser(nouveau, actor);
    s.titres.push(nouveau);
    reporterServitudes(s, titres, [nouveau], actor);
    titres.forEach((t) => {
      t.statut = "annule"; t.version += 1;
      t.annulation = { type: "Fusion", date: today, ref: op.id, motif: `Fusionné dans ${numero}`, par: actor.nom };
      t.filiation.absorbePar = numero;
      t.historique.push({ date: today, type: "Fusion", detail: `Titre fusionné dans ${numero}`, ref: op.id, par: actor.nom });
    });
    op.resultat = [numero];
    message = `Fusion exécutée — nouveau titre ${numero} (${nouveau.superficie} m²) issu de ${titres.map((t) => t.numero).join(" et ")}`;
  }
  titres.forEach((t) => { t.operationEnCours = null; });
  op.statut = "executee";
  op.visa = { par: actor.nom, date: today, ts: stampNow() };
  if (op.dossierId) {
    const d = find(s.dossiers, op.dossierId);
    if (d) { d.statut = "titre_cree"; d.operationId = op.id; }
  }
  addAudit(s, actor, { type: op.type, ref: op.id, action: message });
  return message;
}

// ---------- certificats ----------

export function buildCertificat(state, titre, kind, meta = {}) {
  const sit = situationJuridique(titre, state.charges);
  const lignes = (c) => ({
    id: c.id, type: c.type, label: CHARGE_TYPES[c.type].label, sousType: c.sousType, beneficiaire: c.beneficiaire, montant: c.montant, devise: c.devise,
    rang: c.rang, dateInscription: c.dateInscription, echeance: c.echeance, reference: c.reference, details: c.details,
  });
  const toutes = state.charges.filter((c) => c.titreId === titre.id);
  const snapshot = {
    titre: {
      numero: titre.numero, parcelleId: titre.parcelleId, arrondissement: titre.arrondissement, quartier: titre.quartier, lieuDit: titre.lieuDit,
      superficie: titre.superficie, droit: titre.droit, origine: titre.origine, titulaires: titre.titulaires, statut: titre.statut, dateCreation: titre.dateCreation,
      registre: titre.registre, version: titre.version, annulation: titre.annulation || null,
    },
    situation: { code: sit.code, label: sit.label, montantInscrit: sit.montantInscrit },
    charges: sit.actives.filter((c) => c.type !== "servitude").map(lignes),
    servitudes: sit.actives.filter((c) => c.type === "servitude").map(lignes),
    radiees: toutes.filter((c) => c.statut === "radiee").map((c) => ({ ...lignes(c), radiation: c.radiation })),
    enAttente: sit.enAttente.length,
  };
  const id = meta.id || "PROJET";
  const date = meta.date || todayIso();
  const empreinte = sha256(JSON.stringify(snapshot) + id + date).toUpperCase();
  return {
    id, kind, titreId: titre.id, titreNumero: titre.numero, date, ts: meta.ts || stampNow(), par: meta.par || null,
    demandeur: meta.demandeur || "", motif: meta.motif || "", snapshot, empreinte,
    code: `${CERT_KINDS[kind].prefix}-${empreinte.slice(0, 10)}`,
  };
}

export function verifierCode(state, brut) {
  const code = String(brut || "").trim().toUpperCase();
  if (!code) return { found: false, message: "Saisissez un code de vérification." };
  const cert = state.certificats.find((c) => c.code.toUpperCase() === code);
  if (cert) {
    const recalc = sha256(JSON.stringify(cert.snapshot) + cert.id + cert.date).toUpperCase();
    const titre = find(state.titres, cert.titreId);
    const intact = recalc === cert.empreinte;
    const modifie = titre && titre.version !== cert.snapshot.titre.version;
    return {
      found: true, type: "certificat", intact, cert, titre,
      message: !intact ? "ATTENTION : l'empreinte ne correspond plus au contenu — document altéré." :
        modifie ? `Document authentique, délivré le ${cert.date}. Des actes sont intervenus sur le titre depuis : demandez un état à jour.` :
          `Document authentique, délivré le ${cert.date}, et conforme à la situation actuelle du titre.`,
    };
  }
  const titre = state.titres.find((t) => (t.codes || []).includes(code));
  if (titre) {
    const courant = titre.codeVerif === code;
    return {
      found: true, type: "titre", intact: true, titre,
      message: courant ? `Titre foncier authentique et à jour (version ${titre.version}).` : "Titre authentique, mais cette version a été remplacée par un acte postérieur (mutation, division ou fusion).",
    };
  }
  return { found: false, message: "Aucun document du registre ne correspond à ce code." };
}

// ---------- statistiques & files ----------

export function pendingVisas(state) {
  return [
    ...state.titres.filter((t) => t.statut === "en_attente_visa").map((t) => ({ kind: "titre", id: t.id, label: `Création du titre ${t.numero} (${t.parcelleId})`, par: t.creePar, date: t.dateCreation })),
    ...state.operations.filter((o) => o.statut === "en_attente_visa").map((o) => ({ kind: "operation", id: o.id, label: `${o.type[0].toUpperCase() + o.type.slice(1)} — ${o.titreIds.join(", ")}`, par: o.par, date: o.date })),
    ...state.charges.filter((c) => c.statut === "en_attente_visa").map((c) => ({ kind: "charge", id: c.id, label: `Inscription : ${CHARGE_TYPES[c.type].label} sur ${c.titreId}`, par: c.par, date: c.dateInscription })),
  ];
}

export function stats(state) {
  const valides = state.titres.filter((t) => t.statut === "valide");
  const sits = valides.map((t) => situationJuridique(t, state.charges));
  const parStatut = (s) => state.dossiers.filter((d) => d.statut === s).length;
  return {
    entrants: parStatut("transmis"), valides: parStatut("reception_validee"), instruction: parStatut("en_instruction"),
    complement: parStatut("complement_demande"), enVisa: parStatut("titre_en_visa"), traites: parStatut("titre_cree"),
    titresValides: valides.length,
    visas: pendingVisas(state).length,
    grevés: sits.filter((x) => ["greve", "greve_opposition"].includes(x.code)).length,
    oppositions: sits.filter((x) => ["opposition", "greve_opposition"].includes(x.code)).length,
    libres: sits.filter((x) => x.code === "libre").length,
    montantHypotheques: sits.reduce((a, x) => a + x.montantInscrit, 0),
    certificats: state.certificats.length,
  };
}

// ---------- état initial ----------

export function seedState() {
  const s = { dossiers: clone(DOSSIERS_SEED), titres: clone(TITRES_SEED), charges: clone(CHARGES_SEED), operations: clone(OPERATIONS_SEED), certificats: [], audit: [], seq: { charge: 38, op: 7, cert: 15 }, version: 1 };
  s.titres.forEach((t) => {
    t.empreinte = empreinteTitre(t);
    t.codeVerif = "TF-" + t.empreinte.slice(0, 10);
    t.codes = [t.codeVerif];
  });
  AUDIT_SEED.forEach((e) => addAudit(s, { nom: e.user, role: e.role }, { type: e.type, ref: e.ref, action: e.action, iso: e.iso }));
  CERTS_SEED.forEach((c) => {
    const titre = find(s.titres, c.titreId);
    s.certificats.unshift(buildCertificat(s, titre, c.kind, { id: c.id, date: c.date, ts: c.ts, par: "R. Ondongo", demandeur: c.demandeur, motif: c.motif }));
  });
  return s;
}

// ---------- actions ----------

const ACTIONS = {
  recevoir: {
    label: "Valider la réception d'un dossier", perm: "recevoir",
    exec(state, actor, { id }) {
      const s = clone(state); const d = find(s.dossiers, id);
      if (!d) return failRes(state, "Dossier introuvable.");
      if (d.statut !== "transmis") return failRes(state, "Seul un dossier « Reçu — à traiter » peut faire l'objet d'une validation de réception.");
      const c = completude(d);
      d.statut = "reception_validee";
      d.reception = { par: actor.nom, date: todayIso(), completude: c.pct };
      addAudit(s, actor, { type: "reception", ref: d.id, action: `Réception du dossier cadastral ${d.id} (${d.type} — ${d.parcelleId}) validée — complétude ${c.pct} %` });
      return okRes(s);
    },
  },
  complement: {
    label: "Demander un complément au Cadastre", perm: "complement",
    exec(state, actor, { id, motif, pieces = [] }) {
      const s = clone(state); const d = find(s.dossiers, id);
      if (!d) return failRes(state, "Dossier introuvable.");
      if (!["transmis", "reception_validee", "en_instruction"].includes(d.statut)) return failRes(state, "Un complément ne peut être demandé que sur un dossier en cours de traitement.");
      if (!motif?.trim()) return failRes(state, "Précisez le motif de la demande de complément.");
      d.statut = "complement_demande";
      d.complement = { motif: motif.trim(), pieces, date: todayIso(), par: actor.nom };
      addAudit(s, actor, { type: "complement", ref: d.id, action: `Complément demandé au Cadastre pour ${d.id} — ${motif.trim()}${pieces.length ? ` (pièces : ${pieces.join(" ; ")})` : ""}` });
      return okRes(s);
    },
  },
  retourCadastre: {
    label: "Enregistrer la réponse du Cadastre (démonstration)", perm: "instruire",
    exec(state, actor, { id }) {
      const s = clone(state); const d = find(s.dossiers, id);
      if (!d) return failRes(state, "Dossier introuvable.");
      if (d.statut !== "complement_demande") return failRes(state, "Ce dossier n'est pas en attente de complément.");
      d.pieces.forEach((p) => { if (!p.ok) { p.ok = true; p.fichier = `${p.code}-complement.pdf`; } });
      d.statut = "transmis";
      d.complement = { ...d.complement, reponse: { date: todayIso(), par: d.emetteur.service } };
      addAudit(s, { nom: "Interconnexion Cadastre", role: "systeme" }, { type: "reception", ref: d.id, action: `Complément transmis par ${d.emetteur.service} pour ${d.id} — dossier de nouveau à traiter (simulation de démonstration)` });
      return okRes(s);
    },
  },
  instruire: {
    label: "Mettre un dossier en instruction", perm: "instruire",
    exec(state, actor, { id }) {
      const s = clone(state); const d = find(s.dossiers, id);
      if (!d) return failRes(state, "Dossier introuvable.");
      if (d.statut !== "reception_validee") return failRes(state, "La réception du dossier doit d'abord être validée.");
      const c = completude(d);
      if (!c.complet) return failRes(state, `Dossier incomplet (${c.pct} %) — demandez un complément au Cadastre : ${c.manquantes.join(" ; ")}.`);
      d.statut = "en_instruction";
      d.instruction = { par: actor.nom, date: todayIso() };
      addAudit(s, actor, { type: "instruction", ref: d.id, action: `Dossier ${d.id} mis en instruction` });
      return okRes(s);
    },
  },
  rejeter: {
    label: "Rejeter un dossier", perm: "rejeter",
    exec(state, actor, { id, motif }) {
      const s = clone(state); const d = find(s.dossiers, id);
      if (!d) return failRes(state, "Dossier introuvable.");
      if (["titre_cree", "titre_en_visa", "rejete"].includes(d.statut)) return failRes(state, "Ce dossier ne peut plus être rejeté.");
      if (!motif?.trim()) return failRes(state, "Le motif du rejet est obligatoire.");
      d.statut = "rejete"; d.rejet = { motif: motif.trim(), par: actor.nom, date: todayIso() };
      addAudit(s, actor, { type: "rejet", ref: d.id, action: `Dossier cadastral ${d.id} rejeté — ${motif.trim()}` });
      return okRes(s);
    },
  },
  creerTitre: {
    label: "Créer un titre foncier", perm: "creer_titre",
    exec(state, actor, { dossierId, form }) {
      const s = clone(state); const d = find(s.dossiers, dossierId);
      if (!d) return failRes(state, "Sélectionnez un dossier cadastral.");
      if (d.type !== "Immatriculation") return failRes(state, "Un titre initial se crée depuis un dossier d'immatriculation. Pour un morcellement ou une fusion, utilisez l'opération correspondante.");
      if (d.statut !== "en_instruction") return failRes(state, "Le dossier doit être validé et mis en instruction avant la création du titre.");
      const err = validerFormTitre(s, d, form);
      if (err) return failRes(state, err);
      const numero = form.numero.trim();
      const direct = actor.role === "conservateur";
      const t = {
        id: numero, numero, parcelleId: d.parcelleId, dossierCadId: d.id, departement: "Brazzaville", arrondissement: form.arrondissement.trim(),
        quartier: (form.quartier || "").trim(), lieuDit: (form.lieuDit || "").trim(), superficie: Number(form.superficie),
        origine: form.origine, origineDetail: (form.origineDetail || "").trim(), titulaires: clone(form.titulaires).map((x) => ({ ...x, part: Number(x.part) })),
        droit: form.droit, statut: direct ? "valide" : "en_attente_visa", dateCreation: todayIso(), registre: registreRef(s), version: 1, operationEnCours: null,
        codes: [], creePar: actor.nom, filiation: { mere: null, fils: [], fusionDe: [], absorbePar: null },
        historique: [{ date: todayIso(), type: "Immatriculation", detail: `Titre créé à partir du dossier cadastral ${d.id}`, ref: d.id, par: actor.nom }],
      };
      d.titreId = numero;
      if (direct) {
        finaliser(t, actor);
        d.statut = "titre_cree";
        addAudit(s, actor, { type: "titre", ref: numero, action: `Création et visa du titre ${numero} (${d.parcelleId}) — ${t.titulaires.map((x) => x.nom).join(", ")}` });
      } else {
        d.statut = "titre_en_visa";
        addAudit(s, actor, { type: "titre", ref: numero, action: `Titre ${numero} (${d.parcelleId}) préparé — soumis au visa du Conservateur` });
      }
      s.titres.push(t);
      return okRes(s, { titre: t, direct });
    },
  },
  operation: {
    label: "Opération sur titre (mutation, morcellement, fusion)", perm: "operation",
    exec(state, actor, { type, titreIds, payload = {}, dossierId }) {
      const s = clone(state);
      const titres = (titreIds || []).map((id) => find(s.titres, id));
      if (!titres.length || titres.some((t) => !t)) return failRes(state, "Titre introuvable.");
      let dossier = null;
      if (dossierId) {
        dossier = find(s.dossiers, dossierId);
        if (!dossier) return failRes(state, "Dossier cadastral introuvable.");
        if (dossier.statut !== "en_instruction") return failRes(state, "Le dossier cadastral doit être en instruction.");
      }
      for (const t of titres) { const m = bloqueOperation(s, t); if (m) return failRes(state, m); }
      const err = validerOperation(type, titres, payload);
      if (err) return failRes(state, err);
      const op = { id: nextId(s, "op", "OP"), type, titreIds: titres.map((t) => t.id), payload: clone(payload), dossierId: dossierId || null, statut: "en_attente_visa", par: actor.nom, date: todayIso(), ts: stampNow() };
      s.operations.unshift(op);
      if (actor.role === "conservateur") {
        const msg = executerOperation(s, op, actor);
        return okRes(s, { op, executee: true, message: msg });
      }
      titres.forEach((t) => { t.operationEnCours = op.id; });
      if (dossier) { dossier.statut = "titre_en_visa"; dossier.operationId = op.id; }
      addAudit(s, actor, { type: type, ref: op.id, action: `${type[0].toUpperCase() + type.slice(1)} sur ${titres.map((t) => t.numero).join(", ")} préparée (${op.id}) — soumise au visa du Conservateur` });
      return okRes(s, { op, executee: false });
    },
  },
  viser: {
    label: "Apposer le visa du Conservateur", perm: "viser",
    exec(state, actor, { kind, id, decision, motif }) {
      const s = clone(state);
      const accepter = decision === "accepter";
      if (!accepter && !motif?.trim()) return failRes(state, "Le motif du refus de visa est obligatoire.");
      if (kind === "titre") {
        const t = find(s.titres, id);
        if (!t || t.statut !== "en_attente_visa") return failRes(state, "Titre introuvable ou non soumis au visa.");
        const d = find(s.dossiers, t.dossierCadId);
        if (accepter) {
          t.statut = "valide"; finaliser(t, actor);
          if (d) d.statut = "titre_cree";
          addAudit(s, actor, { type: "visa", ref: t.id, action: `Visa du Conservateur apposé — titre ${t.numero} émis (préparé par ${t.creePar})` });
        } else {
          t.statut = "refuse"; t.refus = { motif: motif.trim(), par: actor.nom, date: todayIso() };
          if (d) { d.statut = "en_instruction"; d.titreId = null; }
          addAudit(s, actor, { type: "visa", ref: t.id, action: `Visa REFUSÉ pour le titre ${t.numero} — ${motif.trim()}` });
        }
        return okRes(s);
      }
      if (kind === "operation") {
        const op = find(s.operations, id);
        if (!op || op.statut !== "en_attente_visa") return failRes(state, "Opération introuvable ou déjà traitée.");
        const titres = op.titreIds.map((x) => find(s.titres, x));
        if (accepter) {
          for (const t of titres) { const m = bloqueOperation(s, t, op.id); if (m) return failRes(state, m); }
          const msg = executerOperation(s, op, actor);
          return okRes(s, { message: msg });
        }
        op.statut = "refusee"; op.motifRefus = motif.trim();
        titres.forEach((t) => { t.operationEnCours = null; });
        if (op.dossierId) { const d = find(s.dossiers, op.dossierId); if (d) { d.statut = "en_instruction"; d.operationId = null; } }
        addAudit(s, actor, { type: "visa", ref: op.id, action: `Visa REFUSÉ pour l'opération ${op.id} (${op.type}) — ${motif.trim()}` });
        return okRes(s);
      }
      if (kind === "charge") {
        const c = find(s.charges, id);
        if (!c || c.statut !== "en_attente_visa") return failRes(state, "Inscription introuvable ou déjà traitée.");
        if (accepter) {
          c.statut = "active"; c.visa = { par: actor.nom, date: todayIso() };
          if (c.type === "hypotheque") c.rang = s.charges.filter((x) => x.titreId === c.titreId && x.type === "hypotheque" && x.statut === "active" && x.id !== c.id).length + 1;
          addAudit(s, actor, { type: "visa", ref: c.id, action: `Visa de l'inscription ${c.id} (${CHARGE_TYPES[c.type].label}) sur ${c.titreId} — inscription active` });
        } else {
          c.statut = "refusee"; c.motifRefus = motif.trim();
          addAudit(s, actor, { type: "visa", ref: c.id, action: `Visa REFUSÉ pour l'inscription ${c.id} — ${motif.trim()}` });
        }
        return okRes(s);
      }
      return failRes(state, "Type d'élément inconnu.");
    },
  },
  inscrire: {
    label: "Inscrire une charge", perm: "inscrire",
    exec(state, actor, f) {
      const s = clone(state);
      const t = find(s.titres, f.titreId);
      if (!t) return failRes(state, "Sélectionnez un titre foncier.");
      if (t.statut !== "valide") return failRes(state, "Une inscription ne peut être prise que sur un titre valide.");
      const def = CHARGE_TYPES[f.type];
      if (!def) return failRes(state, "Type d'inscription invalide.");
      if (!f.beneficiaire?.trim()) return failRes(state, `${def.benef.split(" (")[0]} : champ obligatoire.`);
      if (!f.reference?.trim()) return failRes(state, "La référence de l'acte, du jugement ou de la requête est obligatoire.");
      if (!f.dateActe) return failRes(state, "La date de l'acte est obligatoire.");
      const montant = f.montant === "" || f.montant == null ? null : Number(f.montant);
      if (["hypotheque", "privilege"].includes(f.type) && !(montant > 0)) return failRes(state, "Le montant garanti est obligatoire pour une hypothèque ou un privilège.");
      if (f.type === "servitude" && !f.sousType) return failRes(state, "Précisez la nature de la servitude.");
      const direct = actor.role === "conservateur";
      const c = {
        id: nextId(s, "charge", "CH"), titreId: t.id, type: f.type, sousType: f.type === "servitude" ? f.sousType : "", beneficiaire: f.beneficiaire.trim(),
        montant, devise: "FCFA", reference: f.reference.trim(), dateActe: f.dateActe, dateInscription: todayIso(), echeance: f.echeance || "",
        rang: null, details: (f.details || "").trim(), statut: direct ? "active" : "en_attente_visa", par: actor.nom,
      };
      if (f.type === "hypotheque" && direct) c.rang = s.charges.filter((x) => x.titreId === t.id && x.type === "hypotheque" && x.statut === "active").length + 1;
      s.charges.unshift(c);
      addAudit(s, actor, {
        type: "charge", ref: c.id,
        action: direct ? `Inscription : ${def.label} (${c.beneficiaire}${montant ? `, ${montant.toLocaleString("fr-FR")} FCFA` : ""}) sur ${t.numero}` :
          `Inscription ${def.label} sur ${t.numero} saisie — soumise au visa du Conservateur`,
      });
      return okRes(s, { charge: c, direct });
    },
  },
  radier: {
    label: "Radier une inscription (mainlevée)", perm: "radier",
    exec(state, actor, { chargeId, motif, reference }) {
      const s = clone(state); const c = find(s.charges, chargeId);
      if (!c) return failRes(state, "Inscription introuvable.");
      if (c.statut !== "active") return failRes(state, "Seule une inscription active peut être radiée.");
      if (!motif) return failRes(state, "Le motif de radiation est obligatoire.");
      if (!reference?.trim()) return failRes(state, "La référence de l'acte de mainlevée / de la décision est obligatoire.");
      c.statut = "radiee"; c.radiation = { date: todayIso(), motif, reference: reference.trim(), par: actor.nom };
      addAudit(s, actor, { type: "radiation", ref: c.id, action: `Radiation de l'inscription ${c.id} (${CHARGE_TYPES[c.type].label} — ${c.beneficiaire}) sur ${c.titreId} — ${motif} (${reference.trim()})` });
      return okRes(s);
    },
  },
  delivrer: {
    label: "Délivrer un état / certificat signé", perm: "delivrer",
    exec(state, actor, { titreId, kind, demandeur, motif }) {
      const s = clone(state); const t = find(s.titres, titreId);
      if (!t) return failRes(state, "Sélectionnez un titre foncier.");
      if (!["valide", "annule"].includes(t.statut)) return failRes(state, "Aucun état ne peut être délivré sur un titre non validé.");
      if (!CERT_KINDS[kind]) return failRes(state, "Type de document invalide.");
      if (!demandeur?.trim()) return failRes(state, "Le demandeur est obligatoire.");
      const id = nextId(s, "cert", "CERT");
      const cert = buildCertificat(s, t, kind, { id, par: actor.nom, demandeur: demandeur.trim(), motif: (motif || "").trim() });
      s.certificats.unshift(cert);
      addAudit(s, actor, { type: "certificat", ref: id, action: `Délivrance de ${CERT_KINDS[kind].label.toLowerCase()} ${id} pour ${t.numero} — situation : ${cert.snapshot.situation.label}` });
      return okRes(s, { cert });
    },
  },
};

export function run(state, actor, name, payload = {}) {
  const a = ACTIONS[name];
  if (!a) return failRes(state, "Action inconnue.");
  if (!can(actor.role, a.perm)) {
    const s = clone(state);
    addAudit(s, actor, { type: "refus", ref: payload.id || payload.titreId || payload.chargeId || "", action: `Action refusée — « ${a.label} » : habilitation insuffisante (${ROLES[actor.role]?.short || actor.role})` });
    const requis = PERMS[a.perm].map((r) => ROLES[r].short).join(" ou ");
    return { state: s, ok: false, error: actor.role === "lecture" ? "Compte en lecture seule : aucune modification n'est autorisée." : `Habilitation insuffisante : « ${a.label} » est réservée au rôle ${requis}.` };
  }
  try {
    return a.exec(state, actor, payload);
  } catch (e) {
    return failRes(state, "Erreur interne : " + e.message);
  }
}
