// Moteur métier du Guichet de Sûreté — fonctions pures, sans dépendance à l'état de l'ERP.
// Aucune simulation de crédit : ni durée, ni taux, ni échéancier, ni règle de remboursement. L'outil évalue le bien,
// pilote vérification, gel / sceau, mainlevée, réalisation OHADA, et facture le service rendu. Barèmes indicatifs de démonstration.
import { sha256 } from "./hash";
import { ESPACES, PRODUIT, SERVICES, baremeProduit, ligneService, typeGel, FORFAITS } from "./produits";

export { ESPACES, PRODUITS, PRODUIT, TRANCHES, FAMILLES, SERVICES, FORFAITS, baremeProduit, typeGel } from "./produits";

export const ZONES = [
  { id: "bzv_plateau", label: "Brazzaville — Plateau / Centre-ville", prixM2: 120000 },
  { id: "bzv_potopoto", label: "Brazzaville — Poto-Poto", prixM2: 65000 },
  { id: "bzv_bacongo", label: "Brazzaville — Bacongo", prixM2: 55000 },
  { id: "bzv_makelekele", label: "Brazzaville — Makélékélé", prixM2: 35000 },
  { id: "bzv_moungali", label: "Brazzaville — Moungali", prixM2: 50000 },
  { id: "bzv_ouenze", label: "Brazzaville — Ouenzé", prixM2: 40000 },
  { id: "bzv_talangai", label: "Brazzaville — Talangaï", prixM2: 30000 },
  { id: "bzv_mfilou", label: "Brazzaville — Mfilou", prixM2: 20000 },
  { id: "bzv_djiri", label: "Brazzaville — Djiri", prixM2: 18000 },
  { id: "pnr_centre", label: "Pointe-Noire — Centre-ville", prixM2: 90000 },
  { id: "pnr_lumumba", label: "Pointe-Noire — Lumumba", prixM2: 45000 },
  { id: "pnr_mvoumvou", label: "Pointe-Noire — Mvou-Mvou", prixM2: 40000 },
  { id: "pnr_loandjili", label: "Pointe-Noire — Loandjili", prixM2: 28000 },
  { id: "dolisie", label: "Dolisie", prixM2: 18000 },
];
export const USAGES = { residentiel: ["Résidentiel", 1], commercial: ["Commercial / mixte", 1.25], terrain_nu: ["Terrain nu", 0.9], agricole: ["Agricole", 0.35] };
// Coût de construction au m² de plancher (FCFA, indicatif) selon le standing, et coefficient d'état du bâti.
export const STANDINGS = { economique: ["Économique", 150000], standard: ["Standard", 250000], haut: ["Haut standing", 400000] };
export const ETATS = { neuf: ["Neuf / très bon état", 1], bon: ["Bon état", 0.85], moyen: ["État moyen", 0.65], degrade: ["Dégradé", 0.4] };
export const NIVEAUX = [[1, "Un niveau (rez-de-chaussée)"], [2, "Deux niveaux (R+1)"], [3, "Trois niveaux (R+2)"], [4, "Quatre niveaux (R+3)"], [5, "Cinq niveaux (R+4)"], [6, "Six niveaux et plus"]];
export const COEF = { haut: 1.2, rapide: 0.7 };

const arr1000 = (n) => Math.round(n / 1000) * 1000;
export function estimer({ zone, superficie, usage = "residentiel", bati = false, niveaux = 1, emprise, standing = "standard", etat = "bon" }) {
  const z = ZONES.find((x) => x.id === zone);
  const sup = Number(superficie);
  if (!z || !(sup > 0)) return null;
  const terrain = sup * z.prixM2 * (USAGES[usage]?.[1] ?? 1);
  const emp = bati ? Math.min(sup, Number(emprise) || 0) : 0;
  const plancher = emp * Math.max(1, Number(niveaux) || 1);
  const construction = bati ? plancher * (STANDINGS[standing]?.[1] ?? 250000) * (ETATS[etat]?.[1] ?? 0.85) : 0;
  const moyen = arr1000(terrain + construction);
  return { terrain: arr1000(terrain), bati: arr1000(construction), plancher, moyen, max: arr1000(moyen * COEF.haut), rapide: arr1000(moyen * COEF.rapide), prixM2: z.prixM2 };
}
// Information seulement : situe le montant demandé par rapport aux trois valeurs. La décision d'octroi appartient au prêteur.
export function evaluerCouverture(montant, est) {
  if (!est) return null;
  const m = Number(montant) || 0;
  return { ratioMoyen: est.moyen ? m / est.moyen : 0, ratioRapide: est.rapide ? m / est.rapide : 0, surRapide: m > est.rapide, surMoyen: m > est.moyen, surMax: m > est.max, manque: Math.max(0, m - est.rapide) };
}

export const repartition = (m, produit = "credit_classique") => baremeProduit(produit, m);

export const PIECES = (produitId) => {
  const p = PRODUIT(produitId), l = [
    { k: "identite", l: "Pièce d'identité du propriétaire / débiteur (ou RCCM)", o: true },
    { k: "titre", l: "Titre foncier ou attestation de propriété", o: true },
    { k: "plan", l: "Plan cadastral / fiche parcellaire géoréférencée", o: true },
    { k: "pv", l: "Procès-verbal de bornage", o: false },
    { k: "nonop", l: "Certificat de situation juridique / non-opposition", o: true },
  ];
  if (produitId === "saisine_justice") l.push({ k: "decision", l: "Décision de justice (ordonnance, jugement, titre exécutoire ou mesure conservatoire)", o: true });
  else if (produitId === "saisine_volontaire") l.push({ k: "acte_remise", l: "Acte de remise volontaire / constat d'huissier", o: true });
  else { l.push({ k: "contrat", l: "Contrat / convention d'engagement signé(e)", o: true }); if (p && p.famille !== "standard") l.push({ k: "justificatif", l: "Pièce justificative de l'adossement (facture, bon de commande, effet, contrat…)", o: true }); }
  return l;
};

export const STATUTS = {
  depose: { l: "Déposé (non transmis)", tone: "stone" },
  en_controle: { l: "En contrôle technique", tone: "indigo" },
  complement_demande: { l: "Complément demandé", tone: "amber" },
  gage_autorise: { l: "Validé — gel / sceau à apposer", tone: "emerald" },
  rejete_faux: { l: "Rejeté — faux signalé", tone: "red" },
  gage_actif: { l: "Gel / sceau actif — bien verrouillé", tone: "purple" },
  mainlevee: { l: "Mainlevée — bien libéré", tone: "emerald" },
  transmis_huissier: { l: "Contentieux — chez l'huissier", tone: "red" },
  realise: { l: "Réalisé (vente aux enchères)", tone: "stone" },
};
export const TYPES_BIEN_LABEL = { terrain_nu: "Parcelle vide / terrain nu", maison: "Maison", immeuble: "Immeuble" };
export const ETAPES_VENTE = { a_signifier: "Commandement à signifier", commandement_signifie: "Commandement signifié", vente_fixee: "Vente aux enchères fixée" };

export const ROLES = {
  preteur: "Structure financière (banque, microfinance, capitaux, bail, assureur, prêteur sur gages)", technicien_cadastre: "Technicien du Cadastre", technicien_conservation: "Technicien de la Conservation foncière",
  huissier: "Huissier de justice", magistrat: "Magistrat", notaire: "Notaire (consultation)", lecture: "Consultation",
};
export const PERMS = {
  creer: ["preteur", "huissier"], soumettre: ["preteur", "huissier"], repondre: ["preteur", "huissier"], sceller: ["preteur", "huissier"], mainlevee: ["preteur", "huissier"], constaterDefaut: ["preteur", "huissier"], forfait: ["preteur", "huissier"],
  controle: ["technicien_cadastre", "technicien_conservation"],
  signifier: ["huissier"], fixerVente: ["huissier"], adjuger: ["huissier"],
  suspendre: ["magistrat"], lever: ["magistrat"],
  exporter: ["preteur", "huissier", "technicien_cadastre", "technicien_conservation", "magistrat", "notaire", "lecture"],
};
export const can = (role, a) => (PERMS[a] || []).includes(role);

const TYPE_ROLE = { banque: ["preteur", "banque"], microfinance: ["preteur", "microfinance"], societe_capital: ["preteur", "societe_capital"], societe_bail: ["preteur", "societe_bail"], preteur_gages: ["preteur", "preteur_gages"], assurance: ["preteur", "assureur"], huissier: ["huissier", "huissier"], juge: ["magistrat"], notaire: ["notaire"], avocat: ["lecture"] };
export function roleGuichet(u = {}) {
  const compteId = u.compteId || `CPT-${u.username}`;
  const structure = u.banque || u.service || u.nom;
  const base = { compteId, structure, nom: u.nom };
  if (u.readOnly) return { ...base, role: "lecture" };
  if (u.structureType && TYPE_ROLE[u.structureType]) { const [role, espace] = TYPE_ROLE[u.structureType]; return { ...base, role, espace }; }
  switch (u.username) {
    case "conservation": return { ...base, role: "technicien_conservation", both: true };
    case "topographie": case "topographe": return { ...base, role: "technicien_cadastre" };
    case "tribunal": return { ...base, role: "magistrat" };
    case "notaire": return { ...base, role: "notaire" };
    case "mucodec": return { ...base, role: "preteur", espace: "microfinance" };
    case "cofina": return { ...base, role: "preteur", espace: "banque" };
    default: return u.banque ? { ...base, role: "preteur", espace: "banque" } : { ...base, role: "lecture" };
  }
}

// Constantes de procédure (indicatives — à valider par le juridique)
export const DELAI_COMMANDEMENT_JOURS = 15;
export const FRAIS_VENTE = { taux: 0.05, min: 150000 };

const pad = (n) => String(n).padStart(2, "0");
export const horodatage = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const clone = (x) => JSON.parse(JSON.stringify(x));
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const nf = (n) => Number(n).toLocaleString("fr-FR").replace(/[  ]/g, " ");

export function calculAdjudication(d, prix) {
  const p = Number(prix), frais = Math.max(FRAIS_VENTE.min, Math.round(p * FRAIS_VENTE.taux)), net = Math.max(0, p - frais), du = d.contentieux?.sommeDue || 0;
  return { prix: p, frais, net, sommeDue: du, payeCreancier: Math.min(net, du), reliquat: Math.max(0, net - du), soldeNonCouvert: Math.max(0, du - net) };
}

// ---- Facturation du service rendu ----
export const totalFacture = (d) => {
  const l = [d.frais, ...(d.services || [])];
  return l.reduce((t, x) => ({ total: t.total + x.total, affaires: t.affaires + x.affaires, dgid: t.dgid + x.dgid, operateur: t.operateur + x.operateur }), { total: 0, affaires: 0, dgid: 0, operateur: 0 });
};
const facturer = (d, code, ts) => { const l = { ...ligneService(code), date: ts.slice(0, 10) }; d.services.push(l); return ` | Facturation : ${l.libelle} ${nf(l.total)} FCFA (Affaires foncières ${nf(l.affaires)} · DGID ${nf(l.dgid)} · opérateur ${nf(l.operateur)})`; };

function journal(s, actor, type, ref, action, ts, fact = "") {
  const d = s.dossiers.find((x) => x.id === ref);
  const full = `${action}${d ? ` | Cadre : ${d.cadre}` : ""}${fact}`;
  const prev = s.audit[0]?.hash || "0".repeat(16), id = s.audit.length + 1;
  s.audit.unshift({ id, ts, user: actor.nom, role: actor.role, type, ref, produit: d?.produit || null, action: full, prevHash: prev, hash: sha256(`${id}|${ts}|${actor.nom}|${type}|${ref}|${full}|${prev}`).slice(0, 16) });
}
export function verifierChaine(audit) {
  const l = [...audit].reverse();
  for (let i = 0; i < l.length; i++) {
    const e = l[i], prev = i === 0 ? "0".repeat(16) : l[i - 1].hash;
    if (e.prevHash !== prev || e.hash !== sha256(`${e.id}|${e.ts}|${e.user}|${e.type}|${e.ref}|${e.action}|${prev}`).slice(0, 16)) return { ok: false, brokenAt: e.id };
  }
  return { ok: true };
}

const trouver = (s, id) => s.dossiers.find((d) => d.id === id);
const mine = (d, a) => d.preteur.compteId === a.compteId;
const hist = (d, ts, par, note) => d.historique.push({ ts, statut: d.statut, par, note });
const norm = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const ACTIFS_HORS = ["rejete_faux", "mainlevee", "realise"];

export function controlesCoherence(s, d, ctx = {}) {
  const l = [], t = ctx.titre;
  if (!t) l.push({ k: "titre", l: "Référence du titre foncier", s: "info", detail: "Titre non retrouvé dans le registre de la Conservation (ce navigateur) — vérification manuelle par le technicien." });
  else {
    const ecart = Math.abs(Number(t.superficie) - d.titre.superficie) / Math.max(1, Number(t.superficie));
    l.push({ k: "titre", l: "Référence du titre foncier", s: "ok", detail: `Titre ${t.numero} retrouvé (${t.statut}).` });
    l.push({ k: "superficie", l: "Superficie déclarée / titre", s: ecart <= 0.02 ? "ok" : "alerte", detail: ecart <= 0.02 ? "Concordance de la superficie." : `Écart : déclarée ${nf(d.titre.superficie)} m² / titre ${nf(t.superficie)} m².` });
    const nomT = norm(t.titulaire), nomD = norm(d.emprunteur.nom);
    l.push({ k: "identite", l: "Identité du propriétaire / débiteur", s: nomT && (nomT.includes(nomD) || nomD.includes(nomT)) ? "ok" : "alerte", detail: nomT && (nomT.includes(nomD) || nomD.includes(nomT)) ? "Le nom correspond au titulaire inscrit." : `Titulaire inscrit : ${t.titulaire || "—"} ; déclaré : ${d.emprunteur.nom}.` });
    l.push({ k: "charges", l: "Gages actifs / litiges au registre", s: t.nbCharges ? "alerte" : "ok", detail: t.nbCharges ? `${t.nbCharges} charge(s) active(s) inscrite(s) sur le titre.` : "Aucune charge active inscrite." });
  }
  const autres = s.dossiers.filter((x) => x.id !== d.id && x.titre.numero === d.titre.numero && !ACTIFS_HORS.includes(x.statut));
  l.push({ k: "doublon", l: "Doublon / gel concurrent dans le Guichet", s: autres.length ? "alerte" : "ok", detail: autres.length ? `Autre dossier actif sur ce titre : ${autres.map((x) => x.id).join(", ")}.` : "Aucun autre dossier actif sur ce titre." });
  const an = d.analyse;
  if (!an) l.push({ k: "photos", l: "Photos / type de bien", s: "info", detail: "Analyse des photos non réalisée." });
  else {
    const bati = d.titre.bati, ecartNiv = Math.abs((an.niveaux || 0) - (bati ? d.titre.niveaux : 0));
    const ok = (an.type === "terrain_nu") === !bati && ecartNiv <= 1;
    l.push({ k: "photos", l: "Photos / type de bien", s: ok ? "ok" : "alerte", detail: ok ? "Les photos confirment le type de bien déclaré." : `Déclaré : ${bati ? `bâti (${d.titre.niveaux} niv.)` : "terrain nu"} ; photos : ${an.type === "terrain_nu" ? "terrain nu" : an.type === "maison" ? "maison" : "immeuble"}${an.niveaux ? ` (~${an.niveaux} niv.)` : ""}.` });
  }
  l.push({ k: "aml", l: "Conformité AML", s: d.montant >= 100000000 ? "alerte" : "ok", detail: d.montant >= 100000000 ? "Montant supérieur au seuil indicatif de vigilance renforcée (100 M FCFA) : justificatifs d'origine des fonds à vérifier." : "Aucun signal de vigilance sur l'identité ni le montant." });
  return l;
}

const ACTIONS = {
  creer(s, a, p, ts, today) {
    const prod = PRODUIT(p.produit);
    if (!prod) return { error: "Choisissez le produit ou le service concerné." };
    if (!ESPACES[a.espace]?.produits.includes(prod.id)) return { error: "Ce produit n'est pas proposé dans votre espace." };
    const e = p.emprunteur || {}, t = p.titre || {}, refs = p.references || {};
    if (!e.nom?.trim()) return { error: "Le nom du propriétaire / débiteur est obligatoire." };
    if (!e.piece?.trim()) return { error: "Le numéro de la pièce d'identité (ou du RCCM) est obligatoire." };
    const montant = Number(p.montant), sup = Number(t.superficie);
    if (!Number.isInteger(montant) || montant <= 0) return { error: `${prod.montantLabel.replace(" (FCFA)", "")} invalide (entier positif en FCFA).` };
    for (const r of prod.refs) if (!String(refs[r.k] ?? "").trim()) return { error: `Champ de référence obligatoire : ${r.l}.` };
    if (!t.numero?.trim()) return { error: "La référence du titre foncier est obligatoire." };
    if (!(sup > 0)) return { error: "La superficie doit être supérieure à zéro." };
    if (t.bati) {
      if (!(Number(t.emprise) > 0) || Number(t.emprise) > sup) return { error: "Emprise au sol du bâtiment à renseigner (en m², au plus la superficie de la parcelle)." };
      if (!Number.isInteger(Number(t.niveaux)) || Number(t.niveaux) < 1) return { error: "Nombre de niveaux du bâtiment à renseigner." };
    }
    const est = estimer({ zone: t.zone, superficie: sup, usage: t.usage, bati: t.bati, niveaux: t.niveaux, emprise: t.emprise, standing: t.standing, etat: t.etat });
    if (!est) return { error: "Choisissez la zone du bien." };
    const photos = Array.isArray(p.photos) ? p.photos.filter((x) => x && typeof x.data === "string" && x.data.startsWith("data:image/")) : [];
    if (photos.length < 1) return { error: "Ajoutez au moins une photo du bien (façade, vue d'ensemble de la parcelle)." };
    if (photos.length > 8) return { error: "8 photos au maximum par dossier." };
    const num = t.numero.trim().toUpperCase();
    const conflit = s.dossiers.find((d) => d.titre.numero === num && !ACTIFS_HORS.includes(d.statut));
    if (conflit) return { error: `Ce titre foncier fait déjà l'objet d'un dossier de sûreté actif (${conflit.id}).` };
    const manque = PIECES(prod.id).filter((x) => x.o && !p.pieces?.[x.k]);
    if (manque.length) return { error: `Pièces obligatoires manquantes : ${manque.map((x) => x.l).join(" ; ")}.` };
    s.compteur += 1;
    const id = `GS-${today.slice(0, 4)}-${String(s.compteur).padStart(4, "0")}`;
    const zone = ZONES.find((z) => z.id === t.zone);
    const d = {
      id, produit: prod.id, cadre: prod.cadre, espace: a.espace, preteur: { nom: a.structure || a.nom, compteId: a.compteId, role: a.role },
      emprunteur: { nom: e.nom.trim(), type: e.type || "physique", piece: e.piece.trim(), telephone: (e.telephone || "").trim() },
      montant, references: Object.fromEntries(prod.refs.map((r) => [r.k, String(refs[r.k]).trim()])),
      titre: { numero: num, zone: t.zone, localisation: zone.label, superficie: sup, usage: t.usage || "residentiel", bati: !!t.bati, niveaux: t.bati ? Number(t.niveaux) : 0, emprise: t.bati ? Number(t.emprise) : 0, standing: t.standing || "standard", etat: t.etat || "bon" },
      pieces: p.pieces, photos: photos.map((x) => ({ nom: String(x.nom || "photo").slice(0, 60), vue: String(x.vue || "Vue d'ensemble").slice(0, 40), data: x.data })), analyse: p.analyse || null,
      estimation: est, couverture: evaluerCouverture(montant, est), frais: baremeProduit(prod.id, montant), services: [],
      statut: "depose", creeLe: today, controles: null, coherence: [], complements: [], historique: [],
    };
    hist(d, ts, a.nom, `Dossier déposé — cadre : ${prod.cadre} — estimation à 3 niveaux calculée`);
    s.dossiers.unshift(d);
    const f1 = facturer(d, "controle_prealable", ts), f2 = facturer(d, "adossement", ts);
    journal(s, a, "depot", id, `Dépôt du dossier ${id} — ${nf(montant)} FCFA sur ${num}${d.couverture.surRapide ? " — montant supérieur au prix de vente rapide (information)" : ""}`, ts, `${f1}${f2}`);
    return { data: { id } };
  },
  soumettre(s, a, p, ts) {
    const d = trouver(s, p.id);
    if (!d || !mine(d, a)) return { error: "Dossier introuvable." };
    if (d.statut !== "depose") return { error: "Ce dossier a déjà été transmis." };
    d.statut = "en_controle"; d.transmisLe = ts;
    d.accuse = `ACC-${d.id}-${sha256(d.id + ts).slice(0, 6).toUpperCase()}`;
    d.controles = { cadastre: { statut: "en_attente" }, conservation: { statut: "en_attente" } };
    d.coherence = controlesCoherence(s, d, p.ctx || {});
    d.factureLe = ts.slice(0, 10);
    const al = d.coherence.filter((x) => x.s === "alerte").length;
    hist(d, ts, a.nom, `Dossier, pièces et photos transmis aux techniciens du Cadastre et de la Conservation foncière — ${al} alerte(s) de cohérence`);
    journal(s, a, "transmission", d.id, `Transmission du dossier ${d.id} au Cadastre et à la Conservation foncière (accusé ${d.accuse}) — ${al} alerte(s) de cohérence`, ts, ` | Facturation : frais de dossier ${nf(d.frais.total)} FCFA, tranche ${d.frais.tranche} (Affaires foncières ${nf(d.frais.affaires)} · DGID ${nf(d.frais.dgid)} · opérateur ${nf(d.frais.operateur)})`);
    return { data: { accuse: d.accuse } };
  },
  controle(s, a, p, ts) {
    const d = trouver(s, p.id);
    if (!d) return { error: "Dossier introuvable." };
    const poste = p.poste;
    if (!["cadastre", "conservation"].includes(poste)) return { error: "Poste de contrôle inconnu." };
    const propre = a.role === "technicien_cadastre" ? "cadastre" : "conservation";
    if (poste !== propre && !a.both) return { error: `Le contrôle « ${poste} » relève de l'autre service.` };
    if (d.statut !== "en_controle") return { error: "Ce dossier n'est plus en contrôle technique." };
    if (d.controles[poste].statut !== "en_attente") return { error: "Ce contrôle a déjà été rendu." };
    const par = `${a.nom}${poste !== propre ? " (délégation de démonstration)" : ""}`;
    const lib = poste === "cadastre" ? "Cadastre" : "Conservation foncière";
    if (p.decision === "valide") {
      d.controles[poste] = { statut: "valide", par, date: ts, note: (p.motif || "").trim() };
      hist(d, ts, par, `Contrôle ${lib} : conforme`);
      journal(s, a, "controle", d.id, `Contrôle ${lib} conforme sur ${d.id}`, ts);
      if (d.controles.cadastre.statut === "valide" && d.controles.conservation.statut === "valide") {
        d.statut = "gage_autorise"; d.autoriseLe = ts;
        hist(d, ts, "Système", "Validation technique complète — gel / sceau autorisé");
        journal(s, a, "autorisation", d.id, `Gel / sceau autorisé pour ${d.id} (Cadastre + Conservation)`, ts);
      }
    } else if (p.decision === "complement") {
      const items = (p.items || []).map((x) => String(x).trim()).filter(Boolean);
      if (!items.length) return { error: "Listez au moins un document à compléter, produire ou régulariser." };
      d.controles[poste] = { statut: "complement", par, date: ts, note: (p.motif || "").trim() };
      d.complements.push({ id: d.complements.length + 1, poste, par, date: ts, items, motif: (p.motif || "").trim(), reponse: null });
      d.statut = "complement_demande";
      hist(d, ts, par, `Demande de complément ${lib} (${items.length} point${items.length > 1 ? "s" : ""})`);
      journal(s, a, "complement", d.id, `Complément demandé par ${lib} sur ${d.id} : ${items.join(" ; ")}`, ts);
    } else if (p.decision === "faux") {
      if ((p.motif || "").trim().length < 10) return { error: "Décrivez précisément le faux constaté (10 caractères minimum)." };
      d.controles[poste] = { statut: "faux", par, date: ts, note: p.motif.trim() };
      d.statut = "rejete_faux"; d.signalement = { poste, par, date: ts, motif: p.motif.trim() };
      hist(d, ts, par, `Faux signalé — dossier rejeté (${lib})`);
      journal(s, a, "faux", d.id, `FAUX signalé par ${lib} sur ${d.id} : ${p.motif.trim()}`, ts);
    } else return { error: "Décision inconnue." };
    return { data: {} };
  },
  repondre(s, a, p, ts) {
    const d = trouver(s, p.id);
    if (!d || !mine(d, a)) return { error: "Dossier introuvable." };
    if (d.statut !== "complement_demande") return { error: "Aucun complément n'est attendu sur ce dossier." };
    if ((p.texte || "").trim().length < 5) return { error: "Indiquez les pièces fournies ou régularisées." };
    d.complements.filter((c) => !c.reponse).forEach((c) => { c.reponse = { date: ts, texte: p.texte.trim() }; d.controles[c.poste] = { statut: "en_attente" }; });
    d.statut = "en_controle";
    hist(d, ts, a.nom, "Complément transmis — dossier remis en contrôle");
    journal(s, a, "complement", d.id, `Complément transmis sur ${d.id}`, ts);
    return { data: {} };
  },
  sceller(s, a, p, ts, today) {
    const d = trouver(s, p.id);
    if (!d || !mine(d, a)) return { error: "Dossier introuvable." };
    if (d.statut !== "gage_autorise") return { error: "Le gel / sceau n'est pas autorisé pour ce dossier." };
    const type = typeGel(d);
    d.sceau = { numero: `SCEAU-${d.id}`, type, date: today, empreinte: sha256(`${d.id}|${d.titre.numero}|${d.montant}|${ts}`).slice(0, 16).toUpperCase() };
    d.statut = "gage_actif";
    const f = facturer(d, "gel", ts);
    hist(d, ts, a.nom, `${type} posé — sceau numérique ${d.sceau.numero} apposé`);
    journal(s, a, "sceau", d.id, `${type} : sceau ${d.sceau.numero} apposé sur ${d.titre.numero} — bien verrouillé`, ts, f);
    return { data: { sceau: d.sceau } };
  },
  mainlevee(s, a, p, ts, today) {
    const d = trouver(s, p.id);
    if (!d || !mine(d, a)) return { error: "Dossier introuvable." };
    if (d.statut !== "gage_actif") return { error: "Aucun gel / sceau actif à lever sur ce dossier." };
    if (!(p.ref || "").trim()) return { error: "Indiquez la référence de l'acte de mainlevée (engagement réglé)." };
    d.statut = "mainlevee"; d.mainlevee = { date: today, ref: p.ref.trim() };
    const f = facturer(d, "mainlevee", ts);
    hist(d, ts, a.nom, "Mainlevée — engagement réglé, sceau levé, bien libéré");
    journal(s, a, "mainlevee", d.id, `Mainlevée sur ${d.id} (réf. ${p.ref.trim()}) — sceau ${d.sceau.numero} levé`, ts, f);
    return { data: {} };
  },
  constaterDefaut(s, a, p, ts, today) {
    const d = trouver(s, p.id);
    if (!d || !mine(d, a)) return { error: "Dossier introuvable." };
    if (d.statut !== "gage_actif") return { error: "Aucun gel / sceau actif sur ce dossier." };
    const du = Number(p.sommeDue);
    if (!Number.isInteger(du) || du <= 0) return { error: "Indiquez la somme restant due, déclarée par le créancier (FCFA)." };
    d.statut = "transmis_huissier";
    d.contentieux = { date: today, sommeDue: du, etape: "a_signifier", suspendu: false, huissier: a.role === "huissier" ? a.nom : (p.huissier || "").trim() || "Huissier de justice désigné", motif: (p.motif || "").trim() };
    const f = facturer(d, "contentieux", ts);
    hist(d, ts, a.nom, `Défaillance / exécution constatée — dossier transmis à l'huissier (somme due déclarée ${nf(du)} FCFA)`);
    journal(s, a, "defaut", d.id, `Dossier ${d.id} transmis à l'huissier — somme due déclarée ${nf(du)} FCFA`, ts, f);
    return { data: {} };
  },
  signifier(s, a, p, ts, today) {
    const d = trouver(s, p.id), c = d?.contentieux;
    if (!c || d.statut !== "transmis_huissier") return { error: "Dossier introuvable ou non transmis à l'huissier." };
    if (c.suspendu) return { error: "Procédure suspendue par décision d'un magistrat." };
    if (c.etape !== "a_signifier") return { error: "Le commandement a déjà été signifié." };
    c.etape = "commandement_signifie"; c.commandementLe = today; c.huissier = a.nom;
    hist(d, ts, a.nom, "Commandement de payer signifié au débiteur");
    journal(s, a, "commandement", d.id, `Commandement de payer signifié sur ${d.id}`, ts);
    return { data: {} };
  },
  fixerVente(s, a, p, ts, today) {
    const d = trouver(s, p.id), c = d?.contentieux;
    if (!c || d.statut !== "transmis_huissier") return { error: "Dossier introuvable ou non transmis à l'huissier." };
    if (c.suspendu) return { error: "Procédure suspendue par décision d'un magistrat." };
    if (c.etape !== "commandement_signifie") return { error: "Le commandement doit d'abord être signifié." };
    const prix = Number(p.miseAPrix);
    if (!Number.isInteger(prix) || prix <= 0) return { error: "Mise à prix invalide." };
    if (!p.dateVente || p.dateVente < addDays(c.commandementLe, DELAI_COMMANDEMENT_JOURS)) return { error: `La vente ne peut être fixée avant l'expiration du délai du commandement (${DELAI_COMMANDEMENT_JOURS} jours, soit le ${addDays(c.commandementLe, DELAI_COMMANDEMENT_JOURS)}).` };
    if (!(p.lieu || "").trim()) return { error: "Indiquez le lieu de la vente." };
    c.etape = "vente_fixee"; c.vente = { date: p.dateVente, lieu: p.lieu.trim(), miseAPrix: prix, fixeLe: today };
    hist(d, ts, a.nom, `Vente aux enchères (OHADA) fixée au ${p.dateVente} — mise à prix ${nf(prix)} FCFA`);
    journal(s, a, "vente", d.id, `Vente aux enchères fixée (${p.dateVente}, ${p.lieu.trim()}) sur ${d.id} — mise à prix ${nf(prix)} FCFA`, ts);
    return { data: {} };
  },
  adjuger(s, a, p, ts, today) {
    const d = trouver(s, p.id), c = d?.contentieux;
    if (!c || d.statut !== "transmis_huissier") return { error: "Dossier introuvable ou non transmis à l'huissier." };
    if (c.suspendu) return { error: "Procédure suspendue par décision d'un magistrat." };
    if (c.etape !== "vente_fixee") return { error: "La vente aux enchères n'est pas encore fixée." };
    const prix = Number(p.prix);
    if (!Number.isInteger(prix) || prix < c.vente.miseAPrix) return { error: `Le prix d'adjudication ne peut être inférieur à la mise à prix (${nf(c.vente.miseAPrix)} FCFA).` };
    if (!(p.adjudicataire || "").trim()) return { error: "Indiquez l'adjudicataire." };
    const r = calculAdjudication(d, prix);
    d.resultat = { ...r, adjudicataire: p.adjudicataire.trim(), date: today, par: a.nom };
    d.statut = "realise"; d.sceauLeveLe = today;
    hist(d, ts, a.nom, `Adjudication à ${nf(prix)} FCFA — ${r.reliquat > 0 ? `reliquat propriétaire ${nf(r.reliquat)} FCFA` : `solde non couvert ${nf(r.soldeNonCouvert)} FCFA`}`);
    journal(s, a, "adjudication", d.id, `Adjudication de ${d.titre.numero} à ${nf(prix)} FCFA (${p.adjudicataire.trim()}) — frais ${nf(r.frais)}, somme due ${nf(r.sommeDue)}, payé au créancier ${nf(r.payeCreancier)}, reliquat ${nf(r.reliquat)}, solde non couvert ${nf(r.soldeNonCouvert)}`, ts);
    return { data: { resultat: d.resultat } };
  },
  suspendre(s, a, p, ts) {
    const d = trouver(s, p.id), c = d?.contentieux;
    if (!c || d.statut !== "transmis_huissier") return { error: "Aucune procédure de vente en cours sur ce dossier." };
    if (c.suspendu) return { error: "La procédure est déjà suspendue." };
    if ((p.motif || "").trim().length < 5) return { error: "Indiquez le motif de la suspension (contestation, référé…)." };
    c.suspendu = { par: a.nom, date: ts, motif: p.motif.trim() };
    hist(d, ts, a.nom, `Procédure de vente suspendue — ${p.motif.trim()}`);
    journal(s, a, "suspension", d.id, `Suspension de la procédure de vente sur ${d.id} : ${p.motif.trim()}`, ts);
    return { data: {} };
  },
  lever(s, a, p, ts) {
    const d = trouver(s, p.id), c = d?.contentieux;
    if (!c || !c.suspendu) return { error: "Aucune suspension à lever." };
    c.suspendu = false;
    hist(d, ts, a.nom, "Suspension levée — la procédure peut reprendre");
    journal(s, a, "suspension", d.id, `Suspension levée sur ${d.id}`, ts);
    return { data: {} };
  },
  exporter(s, a, p, ts) {
    const d = trouver(s, p.id);
    if (!d) return { error: "Dossier introuvable." };
    const facture = mine(d, a);
    const f = facture ? facturer(d, "rapport", ts) : " | Facturation : export hors compte propriétaire du dossier — non facturé";
    hist(d, ts, a.nom, "Rapport probant horodaté exporté");
    journal(s, a, "export", d.id, `Rapport probant exporté pour ${d.id}`, ts, f);
    return { data: { facture } };
  },
  forfait(s, a, p, ts, today) {
    const f = FORFAITS.find((x) => x.id === p.formule);
    if (!f) return { error: "Formule inconnue." };
    s.forfaits = s.forfaits || {};
    s.forfaits[a.compteId] = { formule: f.id, depuis: today, structure: a.structure || a.nom };
    journal(s, a, "forfait", "—", `Souscription du ${f.l.toLowerCase()} (${nf(f.montant)} FCFA, ${f.incl}) par ${a.structure || a.nom}`, ts);
    return { data: {} };
  },
};

export function run(state, actor, name, payload = {}, now = new Date()) {
  const s = clone(state), ts = horodatage(now), today = ts.slice(0, 10);
  if (!ACTIONS[name]) return { state, ok: false, error: "Action inconnue." };
  if (!can(actor.role, name)) {
    journal(s, actor, "refus", payload.id || "—", `Tentative refusée « ${name} » — rôle ${ROLES[actor.role] || actor.role}`, ts);
    s.rev = (s.rev || 0) + 1;
    return { state: s, ok: false, error: `Action non autorisée pour votre rôle (${ROLES[actor.role] || actor.role}).` };
  }
  const r = ACTIONS[name](s, actor, payload, ts, today, now);
  if (r.error) return { state, ok: false, error: r.error };
  s.rev = (s.rev || 0) + 1;
  return { state: s, ok: true, data: r.data || {} };
}

export function visibles(state, actor) {
  const l = state.dossiers;
  if (actor.role === "preteur") return l.filter((d) => d.preteur.compteId === actor.compteId);
  if (actor.role === "huissier") return l.filter((d) => d.preteur.compteId === actor.compteId || ["transmis_huissier", "realise"].includes(d.statut));
  if (actor.role === "magistrat") return l.filter((d) => ["transmis_huissier", "realise", "rejete_faux"].includes(d.statut));
  return l;
}
export function aTraiter(state, actor) {
  const l = visibles(state, actor), propre = (d) => d.preteur.compteId === actor.compteId;
  switch (actor.role) {
    case "technicien_cadastre": return l.filter((d) => d.statut === "en_controle" && d.controles.cadastre.statut === "en_attente");
    case "technicien_conservation": return l.filter((d) => d.statut === "en_controle" && (d.controles.conservation.statut === "en_attente" || (actor.both && d.controles.cadastre.statut === "en_attente")));
    case "huissier": return l.filter((d) => (d.statut === "transmis_huissier" && !d.contentieux.suspendu) || (propre(d) && ["depose", "complement_demande", "gage_autorise"].includes(d.statut)));
    case "magistrat": return l.filter((d) => d.statut === "transmis_huissier");
    case "preteur": return l.filter((d) => ["complement_demande", "gage_autorise", "depose"].includes(d.statut));
    default: return [];
  }
}
export function stats(state) {
  const l = state.dossiers, n = (st) => l.filter((d) => d.statut === st).length;
  const factures = l.filter((d) => !["depose"].includes(d.statut) || d.services.length).map(totalFacture);
  return {
    total: l.length, enControle: n("en_controle"), complements: n("complement_demande"), autorises: n("gage_autorise"), faux: n("rejete_faux"), actifs: n("gage_actif"),
    mainlevees: n("mainlevee"), contentieux: n("transmis_huissier"), realises: n("realise"),
    engages: l.filter((d) => d.statut === "gage_actif" || d.statut === "transmis_huissier").reduce((t, d) => t + d.montant, 0),
    fraisOperateur: factures.reduce((t, x) => t + x.operateur, 0), fraisTotal: factures.reduce((t, x) => t + x.total, 0),
  };
}

// Lecture seule des titres de l'espace Conservation foncière (même navigateur), pour pré-remplir la référence foncière.
export function lireTitre(numero) {
  try {
    const st = JSON.parse(window.localStorage.getItem("sigef_conservation_v1"));
    const t = st.titres.find((x) => x.numero.toLowerCase() === String(numero).trim().toLowerCase());
    if (!t) return null;
    const norm = (x) => String(x).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const zone = ZONES.find((z) => norm(z.label).includes(norm(t.arrondissement)));
    const charges = (st.charges || []).filter((c) => c.titreId === t.id && c.statut === "active" && c.type !== "servitude");
    return { numero: t.numero, superficie: t.superficie, arrondissement: t.arrondissement, zone: zone?.id, statut: t.statut, titulaire: t.titulaires?.map((x) => x.nom).join(", "), nbCharges: charges.length };
  } catch (e) { return null; }
}

// ---- Données de démonstration, produites par le moteur lui-même (journal chaîné cohérent) ----
export function seedState() {
  let st = { version: 2, rev: 0, compteur: 0, dossiers: [], audit: [], forfaits: {} };
  const go = (actor, name, payload, d) => { const r = run(st, actor, name, payload, new Date(`${d}T09:30:00`)); if (!r.ok) throw new Error(`seed ${name}: ${r.error}`); st = r.state; return r.data; };
  const A = (role, nom, compteId, structure, espace, extra = {}) => ({ role, nom, compteId, structure, espace, ...extra });
  const COF = A("preteur", "Agent COFINA", "CPT-COFINA", "COFINA", "banque"), MUC = A("preteur", "Agent MUCODEC", "CPT-MUCODEC", "MUCODEC", "microfinance");
  const PSG = A("preteur", "Rodrigue Moussavou", "CPT-REG-PSG-001", "Caisse de Prêts sur Gages Express", "preteur_gages"), BEB = A("preteur", "Armand Tchicaya", "CPT-REG-BNQ-002", "Banque d'Épargne du Bassin (BEB)", "banque");
  const CCP = A("preteur", "Hervé Ondongo", "CPT-REG-SCA-001", "Congo Capital Participations SA", "societe_capital"), CLE = A("preteur", "Patrick Ngoma", "CPT-REG-SBA-001", "Congo Leasing & Équipements SA", "societe_bail");
  const AGC = A("preteur", "Frédéric Samba", "CPT-REG-ASS-001", "Assurances Générales du Congo (AGC)", "assureur"), HUI = A("huissier", "Me Gaston Ndinga", "CPT-REG-HUI-001", "Étude Ndinga", "huissier");
  const CAD = A("technicien_cadastre", "Brigade Topographique", "CPT-CADASTRE", "Cadastre"), CON = A("technicien_conservation", "R. Ondongo", "CPT-CONSERVATION", "Conservation foncière");
  const photosDemo = [{ nom: "photo-demo.svg", vue: "Vue d'ensemble", data: "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='200'%3E%3Crect width='320' height='200' fill='%23e7e5e4'/%3E%3Cpath d='M60 150h200v-60l-100-50-100 50z' fill='%23d6a85c'/%3E%3Ctext x='160' y='185' font-size='12' text-anchor='middle' fill='%2357534e'%3EPhoto de d%C3%A9monstration%3C/text%3E%3C/svg%3E" }];
  const refsAuto = (prod) => Object.fromEntries(prod.refs.map((r) => [r.k, r.options ? (r.k === "typeDecision" ? "Titre exécutoire" : r.options[0]) : r.type === "date" ? "2027-01-15" : `${r.l.slice(0, 14)} DEMO-001`]));
  const dossier = (Ac, produit, nom, piece, montant, titre, zone, sup, usage, bati, date) => {
    const prod = PRODUIT(produit);
    return go(Ac, "creer", { produit, references: refsAuto(prod), photos: photosDemo, emprunteur: { nom, type: "physique", piece, telephone: "+242 06 000 00 00" }, montant, titre: { numero: titre, zone, superficie: sup, usage, bati, emprise: bati ? Math.round(sup / 3) : 0, niveaux: bati ? 2 : 0, standing: "standard", etat: "bon" }, pieces: Object.fromEntries(PIECES(produit).map((x) => [x.k, true])) }, date).id;
  };
  const valider = (id, d) => { go(CAD, "controle", { id, poste: "cadastre", decision: "valide" }, d); go(CON, "controle", { id, poste: "conservation", decision: "valide" }, d); };

  let id = dossier(COF, "affacturage", "SCI Les Palmiers", "RCCM CG-BZV-01-2018-B-0412", 80000000, "TF-BZV-2023-00177", "bzv_plateau", 600, "commercial", true, "2026-08-10");
  go(COF, "soumettre", { id }, "2026-08-10"); valider(id, "2026-08-12"); go(COF, "sceller", { id }, "2026-08-13");
  id = dossier(MUC, "microcredit", "Mme Nzaba Judith", "CNI 2015-BZV-77812", 8000000, "TF-BZV-2023-00178", "bzv_talangai", 800, "residentiel", false, "2026-11-24");
  go(MUC, "soumettre", { id }, "2026-11-24"); go(CAD, "controle", { id, poste: "cadastre", decision: "valide" }, "2026-11-26");
  id = dossier(PSG, "pret_gage_rapide", "M. Okemba Fidèle", "CNI 2012-BZV-30145", 3000000, "TF-BZV-2024-00310", "bzv_mfilou", 600, "residentiel", false, "2026-11-25");
  go(PSG, "soumettre", { id }, "2026-11-25");
  go(CON, "controle", { id, poste: "conservation", decision: "complement", items: ["Certificat de non-opposition datant de moins de 3 mois", "Procès-verbal de bornage contradictoire signé des riverains"], motif: "Pièces absentes ou périmées" }, "2026-11-27");
  id = dossier(BEB, "credit_documentaire", "M. Loemba Gaspard", "CNI 2010-PNR-11902", 20000000, "TF-PNR-2021-00555", "pnr_lumumba", 700, "residentiel", false, "2026-11-18");
  go(BEB, "soumettre", { id }, "2026-11-18");
  go(CAD, "controle", { id, poste: "cadastre", decision: "faux", motif: "Le plan présenté ne correspond à aucune parcelle enregistrée ; les coordonnées sont incohérentes avec la zone indiquée." }, "2026-11-20");
  id = dossier(COF, "pret_terme", "Ets. Mpassi & Fils", "RCCM CG-BZV-01-2016-B-0233", 40000000, "TF-BZV-2022-00201", "bzv_makelekele", 2400, "commercial", false, "2026-11-28");
  go(COF, "soumettre", { id }, "2026-11-28"); valider(id, "2026-11-30");
  id = dossier(MUC, "avance_marche_local", "M. Biyoudi Clément", "CNI 2009-BZV-55120", 15000000, "TF-BZV-2024-00098", "bzv_ouenze", 700, "residentiel", true, "2025-09-01");
  go(MUC, "soumettre", { id }, "2025-09-01"); valider(id, "2025-09-03"); go(MUC, "sceller", { id }, "2025-09-04");
  go(MUC, "constaterDefaut", { id, sommeDue: 12700000, motif: "Avance non régularisée à l'issue du marché", huissier: "Étude de Maître Gaston Ndinga" }, "2026-11-12");
  go(HUI, "signifier", { id }, "2026-11-20");
  id = dossier(PSG, "pret_gage_rapide", "Mme Tsiba Rosalie", "CNI 2011-BZV-90021", 5000000, "TF-BZV-2024-00412", "bzv_bacongo", 500, "residentiel", true, "2025-03-03");
  go(PSG, "soumettre", { id }, "2025-03-03"); valider(id, "2025-03-05"); go(PSG, "sceller", { id }, "2025-03-06");
  go(PSG, "constaterDefaut", { id, sommeDue: 6200000 }, "2025-11-20"); go(HUI, "signifier", { id }, "2025-11-25");
  go(HUI, "fixerVente", { id, dateVente: "2025-12-18", lieu: "Salle des ventes du Tribunal de Grande Instance de Brazzaville", miseAPrix: 15000000 }, "2025-11-26");
  go(HUI, "adjuger", { id, prix: 21000000, adjudicataire: "M. Ibara Constant" }, "2025-12-18");
  id = dossier(HUI, "saisine_justice", "M. Bakala Honoré", "CNI 2008-BZV-40233", 30000000, "TF-BZV-2025-00620", "bzv_moungali", 500, "residentiel", false, "2026-10-20");
  go(HUI, "soumettre", { id }, "2026-10-20"); valider(id, "2026-10-23"); go(HUI, "sceller", { id }, "2026-10-24");
  id = dossier(CCP, "lbo", "Société Immobilière du Plateau SA", "RCCM CG-BZV-01-2012-B-0777", 600000000, "TF-BZV-2026-00033", "bzv_plateau", 3000, "commercial", true, "2026-11-26");
  go(CCP, "soumettre", { id }, "2026-11-26");
  id = dossier(CLE, "credit_bail", "Ets. Transports Kouilou", "RCCM CG-PNR-01-2019-B-0455", 90000000, "TF-PNR-2024-00208", "pnr_centre", 800, "commercial", true, "2026-11-10");
  go(CLE, "soumettre", { id }, "2026-11-10"); valider(id, "2026-11-13"); go(CLE, "sceller", { id }, "2026-11-14");
  dossier(AGC, "recours_sinistre", "M. Zonzolo Pascal", "CNI 2013-BZV-88120", 45000000, "TF-BZV-2025-00811", "bzv_potopoto", 500, "residentiel", false, "2026-11-30");
  return st;
}
