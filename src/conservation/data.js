// Données de démonstration — espace Conservation foncière.
// Toutes les personnes, sociétés et références sont fictives (hors identifiants
// de parcelles déjà présents dans la démo SIGEF : P-04128 à P-04132).

const P = (code, label, ok = true, fichier) => ({ code, label, ok, fichier: ok ? fichier || `${code}.pdf` : null });
const UTM = "UTM 33 Sud (EPSG:32733)";
const rect = (x, y, w, h) => [
  { n: "B1", x, y }, { n: "B2", x: x + w, y }, { n: "B3", x: x + w, y: y - h }, { n: "B4", x, y: y - h },
];

const EMETTEUR = (ref) => ({ service: "Brigade Topographique (Cadastre)", agent: "F. Ngoma", reference: ref });

export const DOSSIERS_SEED = [
  {
    id: "CAD-2026-0412", type: "Immatriculation", objet: "Immatriculation originaire d'une parcelle libre",
    parcelleId: "P-04132", arrondissement: "Ouenzé", quartier: "Quartier 53", lieuDit: "Îlot 112, avenue de l'OUA", superficie: 800,
    requerant: { nom: "M. Ibara Pierre", type: "physique", ident: "NIN CG198511030042" },
    emetteur: EMETTEUR("BT/2026/0412"), dateTransmission: "2026-11-26", statut: "transmis",
    georef: { systeme: UTM, bornes: rect(531240, 9528410, 40, 20) },
    pieces: [
      P("plan", "Plan cadastral validé", true, "PC-2026-0412.pdf"),
      P("pv", "PV de bornage contradictoire", true, "PVB-2026-0412.pdf"),
      P("leve", "Levé topographique (carnet de terrain)", true, "LT-2026-0412.dat"),
      P("identite", "Pièce d'identité du requérant", true, "CNI-IBARA.pdf"),
      P("purge", "Attestation de purge des droits coutumiers", true, "PURGE-0412.pdf"),
    ],
  },
  {
    id: "CAD-2026-0409", type: "Immatriculation", objet: "Immatriculation d'une parcelle issue d'un lotissement",
    parcelleId: "P-04145", arrondissement: "Moungali", quartier: "Quartier 21", lieuDit: "Lotissement Les Flamboyants, lot 14", superficie: 520,
    requerant: { nom: "M. Nzaou Bertrand", type: "physique", ident: "NIN CG197901180026" },
    emetteur: EMETTEUR("BT/2026/0409"), dateTransmission: "2026-11-19", statut: "en_instruction",
    reception: { par: "A. Mavoungou", date: "2026-11-20", completude: 100 },
    instruction: { par: "A. Mavoungou", date: "2026-11-21" },
    georef: { systeme: UTM, bornes: rect(531610, 9528870, 26, 20) },
    pieces: [
      P("plan", "Plan cadastral validé", true, "PC-2026-0409.pdf"),
      P("pv", "PV de bornage contradictoire", true, "PVB-2026-0409.pdf"),
      P("leve", "Levé topographique (carnet de terrain)", true, "LT-2026-0409.dat"),
      P("identite", "Pièce d'identité du requérant", true, "CNI-NZAOU.pdf"),
      P("purge", "Attestation de purge des droits coutumiers", true, "PURGE-0409.pdf"),
    ],
  },
  {
    id: "CAD-2026-0415", type: "Immatriculation", objet: "Immatriculation originaire — dossier à compléter",
    parcelleId: "P-04140", arrondissement: "Talangaï", quartier: "Quartier 76", lieuDit: "Rue Mpoukou, îlot 9", superficie: 450,
    requerant: { nom: "Mme Okemba Clarisse", type: "physique", ident: "NIN CG199003250019" },
    emetteur: EMETTEUR("BT/2026/0415"), dateTransmission: "2026-11-27", statut: "transmis",
    georef: { systeme: UTM, bornes: rect(532120, 9530010, 30, 15) },
    pieces: [
      P("plan", "Plan cadastral validé", true, "PC-2026-0415.pdf"),
      P("pv", "PV de bornage contradictoire", false),
      P("leve", "Levé topographique (carnet de terrain)", true, "LT-2026-0415.dat"),
      P("identite", "Pièce d'identité du requérant", true, "CNI-OKEMBA.pdf"),
      P("purge", "Attestation de purge des droits coutumiers", false),
    ],
  },
  {
    id: "CAD-2026-0418", type: "Morcellement", objet: "Division en 3 lots du titre TF-BZV-2022-00201",
    parcelleId: "P-04150", arrondissement: "Makélékélé", quartier: "Quartier 14", lieuDit: "Route de Linzolo, km 4", superficie: 2400,
    requerant: { nom: "M. Mpassi Gaston", type: "physique", ident: "NIN CG196209150031" },
    emetteur: EMETTEUR("BT/2026/0418"), dateTransmission: "2026-11-23", statut: "reception_validee",
    reception: { par: "A. Mavoungou", date: "2026-11-24", completude: 100 },
    titreMereId: "TF-BZV-2022-00201",
    lots: [{ ref: "P-04150-A", superficie: 800 }, { ref: "P-04150-B", superficie: 800 }, { ref: "P-04150-C", superficie: 800 }],
    georef: { systeme: UTM, bornes: rect(529800, 9526900, 60, 40) },
    pieces: [
      P("plan", "Plan de morcellement approuvé", true, "PM-2026-0418.pdf"),
      P("pv", "PV de bornage des lots", true, "PVB-2026-0418.pdf"),
      P("leve", "Levé topographique (carnet de terrain)", true, "LT-2026-0418.dat"),
      P("mere", "Copie du titre foncier mère", true, "TF-2022-00201.pdf"),
      P("accord", "Accord écrit du titulaire", true, "ACC-MPASSI.pdf"),
    ],
  },
  {
    id: "CAD-2026-0420", type: "Fusion", objet: "Réunion des parcelles contiguës P-04160 et P-04161",
    parcelleId: "P-04160/61", arrondissement: "Mfilou", quartier: "Quartier 62", lieuDit: "Avenue des Palmiers", superficie: 1050,
    requerant: { nom: "SCI Les Palmiers", type: "morale", ident: "RCCM CG-BZV-01-2020-B14-00091" },
    emetteur: EMETTEUR("BT/2026/0420"), dateTransmission: "2026-11-28", statut: "transmis",
    titresFusion: ["TF-BZV-2023-00177", "TF-BZV-2023-00178"], nouvelleParcelle: "P-04160/61",
    georef: { systeme: UTM, bornes: rect(528400, 9529300, 35, 30) },
    pieces: [
      P("plan", "Plan de réunion approuvé", true, "PR-2026-0420.pdf"),
      P("pv", "PV de reconnaissance de contiguïté", true, "PVC-2026-0420.pdf"),
      P("leve", "Levé topographique (carnet de terrain)", true, "LT-2026-0420.dat"),
      P("copies", "Copies des deux titres fonciers", true, "TF-PALMIERS.pdf"),
      P("accord", "Délibération de la société (accord de fusion)", true, "DELIB-PALMIERS.pdf"),
    ],
  },
  {
    id: "CAD-2026-0421", type: "Morcellement", objet: "Division en 2 lots du titre TF-BZV-2019-00034",
    parcelleId: "P-04128", arrondissement: "Bacongo", quartier: "Quartier 8", lieuDit: "Avenue de la Paix", superficie: 1250,
    requerant: { nom: "Ets. Moukala & Fils", type: "morale", ident: "RCCM CG-BZV-01-2015-B12-00237" },
    emetteur: EMETTEUR("BT/2026/0421"), dateTransmission: "2026-11-20", statut: "reception_validee",
    reception: { par: "A. Mavoungou", date: "2026-11-20", completude: 100 },
    titreMereId: "TF-BZV-2019-00034",
    lots: [{ ref: "P-04128-A", superficie: 625 }, { ref: "P-04128-B", superficie: 625 }],
    georef: { systeme: UTM, bornes: rect(529150, 9527700, 50, 25) },
    pieces: [
      P("plan", "Plan de morcellement approuvé", true, "PM-2026-0421.pdf"),
      P("pv", "PV de bornage des lots", true, "PVB-2026-0421.pdf"),
      P("leve", "Levé topographique (carnet de terrain)", true, "LT-2026-0421.dat"),
      P("mere", "Copie du titre foncier mère", true, "TF-2019-00034.pdf"),
      P("accord", "Accord écrit du titulaire", true, "ACC-MOUKALA.pdf"),
    ],
  },
  {
    id: "CAD-2026-0398", type: "Immatriculation", objet: "Immatriculation originaire — parcelle P-04131",
    parcelleId: "P-04131", arrondissement: "Ouenzé", quartier: "Quartier 52", lieuDit: "Rue Mbochi, îlot 31", superficie: 620,
    requerant: { nom: "Mme Nkounkou Antoinette", type: "physique", ident: "NIN CG197804120017" },
    emetteur: EMETTEUR("BT/2026/0398"), dateTransmission: "2026-08-10", statut: "titre_cree", titreId: "TF-BZV-2026-00091",
    reception: { par: "R. Ondongo", date: "2026-08-12", completude: 100 },
    instruction: { par: "R. Ondongo", date: "2026-08-14" },
    georef: { systeme: UTM, bornes: rect(531020, 9528140, 31, 20) },
    pieces: [
      P("plan", "Plan cadastral validé", true, "PC-2026-0398.pdf"),
      P("pv", "PV de bornage contradictoire", true, "PVB-2026-0398.pdf"),
      P("leve", "Levé topographique (carnet de terrain)", true, "LT-2026-0398.dat"),
      P("identite", "Pièce d'identité du requérant", true, "CNI-NKOUNKOU.pdf"),
      P("purge", "Attestation de purge des droits coutumiers", true, "PURGE-0398.pdf"),
    ],
  },
];

const T = (o) => ({
  droit: "Propriété pleine et entière", statut: "valide", version: 1, operationEnCours: null,
  departement: "Brazzaville", quartier: "", lieuDit: "", codes: [], filiation: { mere: null, fils: [], fusionDe: [], absorbePar: null },
  ...o,
});

export const TITRES_SEED = [
  T({
    id: "TF-BZV-2019-00034", numero: "TF-BZV-2019-00034", parcelleId: "P-04128", dossierCadId: "CAD-2019-0233",
    arrondissement: "Bacongo", quartier: "Quartier 8", lieuDit: "Avenue de la Paix", superficie: 1250,
    origine: "Immatriculation originaire", origineDetail: "Titre créé en 2019 au nom de M. Moukala Jean-Pierre, apporté en société en 2022",
    titulaires: [{ nom: "Ets. Moukala & Fils", type: "morale", ident: "RCCM CG-BZV-01-2015-B12-00237", part: 100 }],
    dateCreation: "2019-03-14", registre: "Vol. 1, Fol. 35", version: 2, visa: { par: "R. Ondongo", role: "conservateur", date: "2022-09-06", ts: "06/09/2022 10:05" },
    historique: [
      { date: "2019-03-14", type: "Immatriculation", detail: "Titre créé au nom de M. Moukala Jean-Pierre", ref: "CAD-2019-0233", par: "R. Ondongo" },
      { date: "2022-09-05", type: "Mutation", detail: "Apport en société — Ets. Moukala & Fils (acte notarié Me Kimbembe n° 214/2022)", ref: "OP-2022-0031", par: "R. Ondongo" },
    ],
  }),
  T({
    id: "TF-BZV-2026-00091", numero: "TF-BZV-2026-00091", parcelleId: "P-04131", dossierCadId: "CAD-2026-0398",
    arrondissement: "Ouenzé", quartier: "Quartier 52", lieuDit: "Rue Mbochi, îlot 31", superficie: 620,
    origine: "Immatriculation originaire", origineDetail: "Purge des droits coutumiers attestée le 05/08/2026",
    titulaires: [{ nom: "Mme Nkounkou Antoinette", type: "physique", ident: "NIN CG197804120017", part: 100 }],
    dateCreation: "2026-08-22", registre: "Vol. 2, Fol. 41", operationEnCours: "OP-2026-0007",
    visa: { par: "R. Ondongo", role: "conservateur", date: "2026-08-22", ts: "22/08/2026 08:12" },
    historique: [{ date: "2026-08-22", type: "Immatriculation", detail: "Titre créé à partir du dossier cadastral CAD-2026-0398", ref: "CAD-2026-0398", par: "R. Ondongo" }],
  }),
  T({
    id: "TF-BZV-2025-00132", numero: "TF-BZV-2025-00132", parcelleId: "P-04129", dossierCadId: "CAD-2025-0188",
    arrondissement: "Bacongo", quartier: "Quartier 9", lieuDit: "Rue Matsiona", superficie: 980,
    origine: "Immatriculation originaire", origineDetail: "Titre créé en 2025 au nom de la SCI Malanda",
    titulaires: [{ nom: "SCI Malanda", type: "morale", ident: "RCCM CG-BZV-01-2018-B13-00418", part: 100 }],
    dateCreation: "2025-04-09", registre: "Vol. 3, Fol. 33",
    visa: { par: "R. Ondongo", role: "conservateur", date: "2025-04-09", ts: "09/04/2025 11:30" },
    historique: [{ date: "2025-04-09", type: "Immatriculation", detail: "Titre créé à partir du dossier cadastral CAD-2025-0188", ref: "CAD-2025-0188", par: "R. Ondongo" }],
  }),
  T({
    id: "TF-BZV-2022-00201", numero: "TF-BZV-2022-00201", parcelleId: "P-04150", dossierCadId: "CAD-2022-0301",
    arrondissement: "Makélékélé", quartier: "Quartier 14", lieuDit: "Route de Linzolo, km 4", superficie: 2400,
    origine: "Concession du domaine de l'État", origineDetail: "Arrêté de concession n° 0412/MAF-DGID du 02/03/2022",
    titulaires: [{ nom: "M. Mpassi Gaston", type: "physique", ident: "NIN CG196209150031", part: 100 }],
    dateCreation: "2022-06-17", registre: "Vol. 4, Fol. 2",
    visa: { par: "R. Ondongo", role: "conservateur", date: "2022-06-17", ts: "17/06/2022 09:40" },
    historique: [{ date: "2022-06-17", type: "Immatriculation", detail: "Titre créé suite à la concession du domaine de l'État", ref: "CAD-2022-0301", par: "R. Ondongo" }],
  }),
  T({
    id: "TF-BZV-2023-00177", numero: "TF-BZV-2023-00177", parcelleId: "P-04160", dossierCadId: "CAD-2023-0090",
    arrondissement: "Mfilou", quartier: "Quartier 62", lieuDit: "Avenue des Palmiers", superficie: 600,
    origine: "Acquisition", origineDetail: "Acquisition auprès de la commune de Mfilou (acte n° 018/2023)",
    titulaires: [{ nom: "SCI Les Palmiers", type: "morale", ident: "RCCM CG-BZV-01-2020-B14-00091", part: 100 }],
    dateCreation: "2023-02-13", registre: "Vol. 5, Fol. 28",
    visa: { par: "R. Ondongo", role: "conservateur", date: "2023-02-13", ts: "13/02/2023 10:15" },
    historique: [{ date: "2023-02-13", type: "Immatriculation", detail: "Titre créé à partir du dossier cadastral CAD-2023-0090", ref: "CAD-2023-0090", par: "R. Ondongo" }],
  }),
  T({
    id: "TF-BZV-2023-00178", numero: "TF-BZV-2023-00178", parcelleId: "P-04161", dossierCadId: "CAD-2023-0091",
    arrondissement: "Mfilou", quartier: "Quartier 62", lieuDit: "Avenue des Palmiers", superficie: 450,
    origine: "Acquisition", origineDetail: "Acquisition auprès de M. Bakala Désiré (acte notarié n° 052/2023)",
    titulaires: [{ nom: "SCI Les Palmiers", type: "morale", ident: "RCCM CG-BZV-01-2020-B14-00091", part: 100 }],
    dateCreation: "2023-02-13", registre: "Vol. 5, Fol. 29",
    visa: { par: "R. Ondongo", role: "conservateur", date: "2023-02-13", ts: "13/02/2023 10:18" },
    historique: [{ date: "2023-02-13", type: "Immatriculation", detail: "Titre créé à partir du dossier cadastral CAD-2023-0091", ref: "CAD-2023-0091", par: "R. Ondongo" }],
  }),
  T({
    id: "TF-BZV-2021-00098", numero: "TF-BZV-2021-00098", parcelleId: "P-04170", dossierCadId: "CAD-2021-0144",
    arrondissement: "Talangaï", quartier: "Quartier 75", lieuDit: "Rue Mayama, îlot 3", superficie: 1100,
    origine: "Immatriculation originaire", origineDetail: "Titre créé en 2021 au nom de M. Itoua Fidèle",
    titulaires: [{ nom: "M. Itoua Fidèle", type: "physique", ident: "NIN CG197207220058", part: 100 }],
    dateCreation: "2021-10-04", registre: "Vol. 2, Fol. 49",
    visa: { par: "R. Ondongo", role: "conservateur", date: "2021-10-04", ts: "04/10/2021 15:00" },
    historique: [{ date: "2021-10-04", type: "Immatriculation", detail: "Titre créé à partir du dossier cadastral CAD-2021-0144", ref: "CAD-2021-0144", par: "R. Ondongo" }],
  }),
];

const C = (o) => ({ devise: "FCFA", montant: null, sousType: "", echeance: "", rang: null, details: "", statut: "active", ...o });

export const CHARGES_SEED = [
  C({ id: "CH-2021-0019", titreId: "TF-BZV-2019-00034", type: "hypotheque", beneficiaire: "BGFIBank Congo", montant: 40000000, rang: 1, reference: "Acte notarié n° 112/2021", dateActe: "2021-05-10", dateInscription: "2021-05-12", echeance: "2026-05-12", statut: "radiee", par: "R. Ondongo", radiation: { date: "2024-08-30", motif: "Remboursement intégral — mainlevée amiable", reference: "Acte de mainlevée n° 88/2024", par: "R. Ondongo" } }),
  C({ id: "CH-2023-0011", titreId: "TF-BZV-2019-00034", type: "servitude", sousType: "Passage", beneficiaire: "Parcelle voisine P-04127 (M. Tsiba)", reference: "Acte notarié n° 077/2023", dateActe: "2023-03-02", dateInscription: "2023-03-06", details: "Droit de passage de 3 m de large le long de la limite est", par: "R. Ondongo" }),
  C({ id: "CH-2025-0044", titreId: "TF-BZV-2019-00034", type: "hypotheque", beneficiaire: "MUCODEC", montant: 85000000, rang: 1, reference: "Contrat Sécuri-Gage n° SG-2025-0412", dateActe: "2025-10-30", dateInscription: "2025-11-02", echeance: "2030-11-02", par: "R. Ondongo" }),
  C({ id: "CH-2026-0021", titreId: "TF-BZV-2025-00132", type: "opposition", beneficiaire: "Ets. Moukala & Fils", reference: "Dossier D-2026-0114 (opposition / bornage)", dateActe: "2026-07-13", dateInscription: "2026-07-14", details: "Chevauchement de limites allégué avec la parcelle P-04128", par: "R. Ondongo" }),
  C({ id: "CH-2026-0027", titreId: "TF-BZV-2025-00132", type: "contentieux", beneficiaire: "TGI de Brazzaville — Chambre civile (Ets. Moukala & Fils c/ SCI Malanda)", reference: "RG n° 2026/0457", dateActe: "2026-09-01", dateInscription: "2026-09-03", details: "Action en bornage et en revendication de limites", par: "R. Ondongo" }),
  C({ id: "CH-2024-0016", titreId: "TF-BZV-2021-00098", type: "hypotheque", beneficiaire: "COFINA", montant: 30000000, rang: 1, reference: "Acte notarié n° 031/2024", dateActe: "2024-02-18", dateInscription: "2024-02-20", echeance: "2029-02-20", par: "R. Ondongo" }),
  C({ id: "CH-2026-0033", titreId: "TF-BZV-2021-00098", type: "saisie", beneficiaire: "COFINA, représentée par Me Jean Huissier (Étude 001)", montant: 30000000, reference: "Commandement de payer n° CMD-2026-0087 — saisie immobilière", dateActe: "2026-10-02", dateInscription: "2026-10-05", par: "R. Ondongo" }),
  C({ id: "CH-2022-0009", titreId: "TF-BZV-2022-00201", type: "servitude", sousType: "Réseaux (eau, électricité, télécom)", beneficiaire: "E2C — Énergie Électrique du Congo", reference: "Convention de servitude n° 0145/2022", dateActe: "2022-07-11", dateInscription: "2022-07-19", details: "Passage d'une ligne moyenne tension en limite nord", par: "R. Ondongo" }),
  C({ id: "CH-2026-0038", titreId: "TF-BZV-2025-00132", type: "prenotation", beneficiaire: "M. Bakala Hervé", reference: "Requête en prénotation du 20/11/2026", dateActe: "2026-11-20", dateInscription: "2026-11-26", details: "Prénotation d'une action en revendication partielle", statut: "en_attente_visa", par: "A. Mavoungou" }),
];

export const OPERATIONS_SEED = [
  {
    id: "OP-2026-0007", type: "mutation", titreIds: ["TF-BZV-2026-00091"], dossierId: null, statut: "en_attente_visa",
    par: "A. Mavoungou", date: "2026-11-27", ts: "27/11/2026 16:05",
    payload: {
      natureActe: "Vente", refActe: "Acte notarié n° 231/2026", dateActe: "2026-11-24", notaire: "Me Kimbembe", prix: 18000000,
      titulaires: [{ nom: "M. Kiyindou Rodrigue", type: "physique", ident: "NIN CG198807140035", part: 100 }],
    },
  },
];

// Journal d'audit initial (ordre chronologique — la chaîne d'empreintes est calculée dans logic.js)
export const AUDIT_SEED = [
  { iso: "2025-11-02T14:20", user: "R. Ondongo", role: "conservateur", type: "charge", ref: "CH-2025-0044", action: "Inscription de l'hypothèque MUCODEC (85 000 000 FCFA, rang 1) sur le titre TF-BZV-2019-00034" },
  { iso: "2026-07-14T09:05", user: "A. Mavoungou", role: "instructeur", type: "charge", ref: "CH-2026-0021", action: "Opposition (dossier D-2026-0114) saisie sur TF-BZV-2025-00132 — soumise au visa du Conservateur" },
  { iso: "2026-07-14T15:30", user: "R. Ondongo", role: "conservateur", type: "visa", ref: "CH-2026-0021", action: "Visa de l'inscription CH-2026-0021 — opposition active sur TF-BZV-2025-00132" },
  { iso: "2026-08-22T08:12", user: "R. Ondongo", role: "conservateur", type: "titre", ref: "TF-BZV-2026-00091", action: "Création et visa du titre TF-BZV-2026-00091 (P-04131) — Mme Nkounkou Antoinette" },
  { iso: "2026-09-03T10:40", user: "R. Ondongo", role: "conservateur", type: "charge", ref: "CH-2026-0027", action: "Inscription du contentieux TGI RG n° 2026/0457 sur TF-BZV-2025-00132" },
  { iso: "2026-10-05T11:15", user: "R. Ondongo", role: "conservateur", type: "charge", ref: "CH-2026-0033", action: "Inscription d'une saisie immobilière (CMD-2026-0087) sur TF-BZV-2021-00098" },
  { iso: "2026-11-03T09:50", user: "R. Ondongo", role: "conservateur", type: "certificat", ref: "CERT-2026-0014", action: "Délivrance de l'état des droits réels CERT-2026-0014 pour TF-BZV-2019-00034 — situation : Grevé" },
  { iso: "2026-11-12T10:20", user: "R. Ondongo", role: "conservateur", type: "certificat", ref: "CERT-2026-0015", action: "Délivrance du certificat de situation juridique CERT-2026-0015 pour TF-BZV-2022-00201 — situation : Libre — servitudes" },
  { iso: "2026-11-19T08:30", user: "Interconnexion Cadastre", role: "systeme", type: "reception", ref: "CAD-2026-0409", action: "Transmission numérique du dossier CAD-2026-0409 (Immatriculation, P-04145) par la Brigade Topographique" },
  { iso: "2026-11-20T10:10", user: "A. Mavoungou", role: "instructeur", type: "reception", ref: "CAD-2026-0421", action: "Réception du dossier cadastral CAD-2026-0421 (Morcellement — P-04128) validée — complétude 100 %" },
  { iso: "2026-11-21T09:12", user: "A. Mavoungou", role: "instructeur", type: "instruction", ref: "CAD-2026-0409", action: "Dossier CAD-2026-0409 mis en instruction" },
  { iso: "2026-11-24T09:45", user: "A. Mavoungou", role: "instructeur", type: "reception", ref: "CAD-2026-0418", action: "Réception du dossier cadastral CAD-2026-0418 (Morcellement — P-04150) validée — complétude 100 %" },
  { iso: "2026-11-26T14:02", user: "A. Mavoungou", role: "instructeur", type: "charge", ref: "CH-2026-0038", action: "Prénotation M. Bakala Hervé saisie sur TF-BZV-2025-00132 — soumise au visa du Conservateur" },
  { iso: "2026-11-27T16:05", user: "A. Mavoungou", role: "instructeur", type: "mutation", ref: "OP-2026-0007", action: "Mutation de TF-BZV-2026-00091 (vente, acte n° 231/2026) soumise au visa du Conservateur" },
];

export const CERTS_SEED = [
  { id: "CERT-2026-0014", kind: "etat_droits_reels", titreId: "TF-BZV-2019-00034", date: "2026-11-03", ts: "03/11/2026 09:50", demandeur: "MUCODEC — Agence Bacongo", motif: "Suivi de garantie hypothécaire" },
  { id: "CERT-2026-0015", kind: "certificat_situation", titreId: "TF-BZV-2022-00201", date: "2026-11-12", ts: "12/11/2026 10:20", demandeur: "Me Kimbembe, notaire", motif: "Vérification préalable à une division" },
];
