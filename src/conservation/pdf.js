// Export PDF (jsPDF + qrcode, déjà présents dans le projet) du titre foncier et des certificats.
import { CERT_KINDS } from "./logic";

const sp = (s) => String(s).replace(/[  ]/g, " ");
const nb = (n) => sp(Number(n).toLocaleString("fr-FR"));
const dt = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "-");
const sup = (m2) => `${nb(m2)} m2 (${Math.floor(m2 / 10000)} ha ${String(Math.floor((m2 % 10000) / 100)).padStart(2, "0")} a ${String(Math.round(m2 % 100)).padStart(2, "0")} ca)`;

async function blason() {
  try {
    const r = await fetch("/blason-congo.png");
    if (!r.ok) return null;
    const blob = await r.blob();
    return await new Promise((res) => { const f = new FileReader(); f.onloadend = () => res(f.result); f.onerror = () => res(null); f.readAsDataURL(blob); });
  } catch (e) { return null; }
}

async function base(titre, sousTitre, payload, filigrane) {
  const { default: jsPDF } = await import("jspdf");
  const QR = (await import("qrcode")).default;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = 210;
  doc.setDrawColor(120, 90, 20); doc.setLineWidth(1.5); doc.rect(8, 8, W - 16, 281);
  doc.setLineWidth(0.3); doc.rect(11, 11, W - 22, 275);
  const img = await blason();
  let y = 20;
  if (img) { try { doc.addImage(img, "PNG", W / 2 - 10, y, 20, 20); y += 23; } catch (e) { /* blason facultatif */ } }
  doc.setTextColor(80, 70, 60);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text("REPUBLIQUE DU CONGO", W / 2, y, { align: "center" });
  doc.setFontSize(8);
  doc.text("Unite - Travail - Progres", W / 2, y + 4, { align: "center" });
  doc.text("Ministere des Affaires foncieres", W / 2, y + 9, { align: "center" });
  doc.text("Direction Generale des Impots et des Domaines - Conservation de la propriete fonciere", W / 2, y + 13, { align: "center" });
  doc.setTextColor(20, 20, 20); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
  doc.text(titre, W / 2, y + 24, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text(sousTitre, W / 2, y + 30, { align: "center" });
  if (filigrane) {
    doc.setTextColor(215, 215, 210); doc.setFont("helvetica", "bold"); doc.setFontSize(40);
    doc.text(filigrane, W / 2, 150, { align: "center", angle: 20 });
    doc.setTextColor(20, 20, 20);
  }
  let qr = null;
  if (payload) { try { qr = await QR.toDataURL(payload, { width: 300, margin: 1 }); } catch (e) { qr = null; } }
  return { doc, W, y: y + 40, qr };
}

function ligne(ctx, k, v) {
  const { doc } = ctx;
  doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(110, 100, 90);
  doc.text(k.toUpperCase(), 18, ctx.y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(20, 20, 20);
  const lines = doc.splitTextToSize(String(v || "-"), 120);
  doc.text(lines, 68, ctx.y);
  ctx.y += Math.max(7, lines.length * 5 + 2);
  doc.setDrawColor(220, 215, 205); doc.setLineWidth(0.2); doc.line(18, ctx.y - 4, 192, ctx.y - 4);
}

function pied(ctx, { code, empreinte, visaPar, visaTs, libelle }) {
  const { doc } = ctx;
  const y = Math.max(ctx.y + 6, 235);
  doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(110, 100, 90);
  doc.text(libelle.toUpperCase(), 18, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(20, 20, 20);
  if (visaPar) {
    doc.text(visaPar, 18, y + 6);
    doc.setFontSize(8); doc.text(`Conservateur de la propriete fonciere - vise electroniquement le ${visaTs}`, 18, y + 11);
  } else { doc.setFontSize(9); doc.text("En attente du visa du Conservateur", 18, y + 6); }
  doc.setFontSize(8);
  if (code) doc.text(`Code de verification : ${code}`, 18, y + 18);
  if (empreinte) doc.text(`Empreinte SHA-256 : ${empreinte.slice(0, 48)}`, 18, y + 23), doc.text(empreinte.slice(48), 18, y + 27);
  if (ctx.qr) { try { doc.addImage(ctx.qr, "PNG", 160, y - 2, 32, 32); } catch (e) { /* QR facultatif */ } }
}

export async function pdfTitre(t, situation) {
  const payload = t.codeVerif ? `SIGEF-CF|TF|${t.numero}|${t.codeVerif}|${(t.empreinte || "").slice(0, 16)}` : null;
  const ctx = await base("TITRE FONCIER NUMERIQUE", `N° ${t.numero}`, payload, t.statut === "valide" ? null : "PROJET - NON VISE");
  ligne(ctx, "Registre", `Registre foncier de Brazzaville - ${t.registre || ""}`);
  ligne(ctx, "Parcelle cadastrale", t.parcelleId);
  ligne(ctx, "Localisation", [t.lieuDit, t.quartier, `Arrondissement de ${t.arrondissement}`, "Brazzaville"].filter(Boolean).join(", "));
  ligne(ctx, "Contenance", sup(t.superficie));
  ligne(ctx, "Nature du droit", t.droit);
  ligne(ctx, "Origine de propriete", `${t.origine}${t.origineDetail ? ` - ${t.origineDetail}` : ""}`);
  ligne(ctx, "Titulaire(s)", t.titulaires.map((x) => `${x.nom} (${x.type === "morale" ? "personne morale" : "personne physique"}, ${x.ident}) - ${x.part} %`).join("\n"));
  ligne(ctx, "Date d'immatriculation", `${dt(t.dateCreation)}${t.version > 1 ? ` - version ${t.version}` : ""}`);
  if (situation) ligne(ctx, "Situation juridique", `${situation.label} (a la date d'emission)`);
  pied(ctx, { code: t.codeVerif, empreinte: t.empreinte, visaPar: t.visa?.par, visaTs: t.visa?.ts, libelle: "Visa de validation" });
  ctx.doc.save(`${t.numero}.pdf`);
}

export async function pdfCertificat(c) {
  const s = c.snapshot;
  const projet = c.id === "PROJET";
  const payload = projet ? null : `SIGEF-CF|${c.kind === "etat_droits_reels" ? "ED" : "SJ"}|${c.titreNumero}|${c.code}|${c.empreinte.slice(0, 16)}`;
  const ctx = await base(CERT_KINDS[c.kind].label.toUpperCase().replace(/É/g, "E"), projet ? "Apercu non delivre" : `N° ${c.id} - delivre le ${dt(c.date)}`, payload, projet ? "PROJET - NON SIGNE" : null);
  ligne(ctx, "Titre foncier", `${s.titre.numero}${s.titre.statut === "annule" ? " (titre annule)" : ""}`);
  ligne(ctx, "Parcelle", `${s.titre.parcelleId} - ${sup(s.titre.superficie)}`);
  ligne(ctx, "Titulaire(s)", s.titre.titulaires.map((x) => `${x.nom} (${x.ident}) - ${x.part} %`).join("\n"));
  ligne(ctx, "Demandeur", `${c.demandeur || "-"}${c.motif ? ` - ${c.motif}` : ""}`);
  ligne(ctx, "Situation juridique", s.situation.label);
  const l = (x) => `${x.label}${x.sousType ? ` - ${x.sousType}` : ""} : ${x.beneficiaire}${x.montant ? `, ${nb(x.montant)} FCFA` : ""}${x.rang ? ` (rang ${x.rang})` : ""} - inscrit le ${dt(x.dateInscription)} - ${x.reference}`;
  ligne(ctx, "Inscriptions en vigueur", s.charges.length ? s.charges.map(l).join("\n") : "Aucune hypotheque, privilege, saisie, opposition, prenotation ni contentieux.");
  ligne(ctx, "Servitudes", s.servitudes.length ? s.servitudes.map(l).join("\n") : "Aucune servitude inscrite.");
  if (c.kind === "etat_droits_reels" && s.radiees.length) ligne(ctx, "Radiees (memoire)", s.radiees.map((x) => `${l(x)} - radiee le ${dt(x.radiation?.date)} (${x.radiation?.motif})`).join("\n"));
  pied(ctx, { code: projet ? null : c.code, empreinte: projet ? null : c.empreinte, visaPar: projet ? null : c.par, visaTs: c.ts, libelle: "Signe - Conservateur" });
  ctx.doc.save(`${projet ? "apercu" : c.id}-${c.titreNumero}.pdf`);
}
