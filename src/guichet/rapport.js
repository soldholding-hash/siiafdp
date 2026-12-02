// Rapport probant horodaté d'un dossier de sûreté (fichier HTML autonome, imprimable en PDF depuis le navigateur).
import { sha256 } from "./hash";
import { PRODUIT, STATUTS, USAGES, ETATS, STANDINGS, totalFacture, TYPES_BIEN_LABEL } from "./logic";

const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nf = (n) => Number(n).toLocaleString("fr-FR").replace(/[  ]/g, " ");
const f = (n) => `${nf(n)} FCFA`;

export function rapportHtml(d, audit, chaineOk, ts) {
  const p = PRODUIT(d.produit), tf = totalFacture(d), lignesAudit = audit.filter((e) => e.ref === d.id).reverse();
  const corps = `
<h1>Rapport probant — dossier ${esc(d.id)}</h1>
<p class="m">République du Congo — SIGEF · Guichet de Sûreté · établi le ${esc(ts)}</p>
<h2>Cadre de l'opération</h2>
<table><tr><th>Produit / service</th><td>${esc(p?.label)}</td></tr><tr><th>Cadre</th><td>${esc(d.cadre)}</td></tr><tr><th>Structure</th><td>${esc(d.preteur.nom)}</td></tr><tr><th>Statut</th><td>${esc(STATUTS[d.statut].l)}</td></tr>
<tr><th>Propriétaire / débiteur</th><td>${esc(d.emprunteur.nom)} (${esc(d.emprunteur.piece)})</td></tr><tr><th>${esc(p?.montantLabel || "Montant engagé")}</th><td>${f(d.montant)}</td></tr>
${(p?.refs || []).map((r) => `<tr><th>${esc(r.l)}</th><td>${esc(d.references?.[r.k])}</td></tr>`).join("")}</table>
<h2>Bien foncier</h2>
<table><tr><th>Titre foncier</th><td>${esc(d.titre.numero)}</td></tr><tr><th>Localisation</th><td>${esc(d.titre.localisation)}</td></tr><tr><th>Superficie</th><td>${nf(d.titre.superficie)} m²</td></tr><tr><th>Nature</th><td>${esc(USAGES[d.titre.usage]?.[0])}${d.titre.bati ? ` — bâti : ${d.titre.niveaux} niveau(x), emprise ${nf(d.titre.emprise)} m², ${esc(STANDINGS[d.titre.standing]?.[0])}, ${esc(ETATS[d.titre.etat]?.[0])}` : " — terrain nu"}</td></tr></table>
<h2>Estimation de la valeur nette du bien (3 niveaux)</h2>
<table><tr><th>Prix maximal</th><td>${f(d.estimation.max)}</td></tr><tr><th>Prix moyen (repère indicatif)</th><td>${f(d.estimation.moyen)}</td></tr><tr><th>Prix maximal pour vendre rapidement</th><td>${f(d.estimation.rapide)}</td></tr></table>
${d.analyse ? `<h2>Analyse des photos (${esc(d.analyse.source)})</h2><p>Constat : <b>${esc(TYPES_BIEN_LABEL[d.analyse.type])}</b>${d.analyse.niveaux ? `, environ ${d.analyse.niveaux} niveau(x)` : ""} — confiance ${Math.round((d.analyse.confiance || 0) * 100)} % sur ${d.analyse.photosAnalysees} photo(s).</p>` : ""}
<h2>Contrôles de cohérence</h2>
<table>${(d.coherence || []).map((c) => `<tr><th>${esc(c.l)}</th><td class="${c.s}">${c.s === "alerte" ? "ALERTE — " : c.s === "ok" ? "OK — " : ""}${esc(c.detail)}</td></tr>`).join("") || "<tr><td>Dossier non encore transmis.</td></tr>"}</table>
<h2>Visas techniques</h2>
<table><tr><th>Cadastre</th><td>${esc(d.controles?.cadastre?.statut || "—")} ${esc(d.controles?.cadastre?.par || "")} ${esc(d.controles?.cadastre?.date || "")}</td></tr><tr><th>Conservation foncière</th><td>${esc(d.controles?.conservation?.statut || "—")} ${esc(d.controles?.conservation?.par || "")} ${esc(d.controles?.conservation?.date || "")}</td></tr></table>
${d.sceau ? `<h2>Gel / sceau</h2><table><tr><th>Type</th><td>${esc(d.sceau.type)}</td></tr><tr><th>Sceau</th><td>${esc(d.sceau.numero)} — empreinte ${esc(d.sceau.empreinte)} — posé le ${esc(d.sceau.date)}</td></tr>${d.mainlevee ? `<tr><th>Mainlevée</th><td>${esc(d.mainlevee.date)} — réf. ${esc(d.mainlevee.ref)}</td></tr>` : ""}</table>` : ""}
${d.contentieux ? `<h2>Contentieux — réalisation conforme OHADA</h2><p>Somme due déclarée : ${f(d.contentieux.sommeDue)} — huissier : ${esc(d.contentieux.huissier)} — étape : ${esc(d.contentieux.etape)}</p>` : ""}
${d.resultat ? `<table><tr><th>Prix d'adjudication</th><td>${f(d.resultat.prix)}</td></tr><tr><th>Frais de vente</th><td>${f(d.resultat.frais)}</td></tr><tr><th>Payé au créancier</th><td>${f(d.resultat.payeCreancier)}</td></tr><tr><th>Reliquat au propriétaire</th><td>${f(d.resultat.reliquat)}</td></tr><tr><th>Solde non couvert</th><td>${f(d.resultat.soldeNonCouvert)}</td></tr></table>` : ""}
<h2>Facturation du service rendu</h2>
<table><tr><th>Désignation</th><th>Total</th><th>Affaires foncières</th><th>DGID / Conservation</th><th>Opérateur</th></tr>
<tr><td>Frais de dossier (${esc(d.frais.tranche)})</td><td>${f(d.frais.total)}</td><td>${f(d.frais.affaires)}</td><td>${f(d.frais.dgid)}</td><td>${f(d.frais.operateur)}</td></tr>
${d.services.map((s) => `<tr><td>${esc(s.libelle)} (${esc(s.date)})</td><td>${f(s.total)}</td><td>${f(s.affaires)}</td><td>${f(s.dgid)}</td><td>${f(s.operateur)}</td></tr>`).join("")}
<tr><th>Total</th><th>${f(tf.total)}</th><th>${f(tf.affaires)}</th><th>${f(tf.dgid)}</th><th>${f(tf.operateur)}</th></tr></table>
<h2>Journal d'audit du dossier (${chaineOk ? "chaîne intègre" : "CHAÎNE ALTÉRÉE"})</h2>
<table>${lignesAudit.map((e) => `<tr><td>${esc(e.ts)}</td><td>${esc(e.user)}</td><td>${esc(e.action)}</td><td class="m">${esc(e.hash)}</td></tr>`).join("")}</table>`;
  const empreinte = sha256(corps).slice(0, 32).toUpperCase();
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Rapport ${esc(d.id)}</title><style>body{font-family:Georgia,serif;color:#1c1917;max-width:900px;margin:24px auto;padding:0 16px}h1{border-bottom:3px solid #d97706;padding-bottom:6px}h2{margin-top:22px;font-size:15px;color:#78350f}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #d6d3d1;padding:5px 8px;text-align:left;vertical-align:top}th{background:#f5f5f4;width:34%}.m{color:#78716c;font-family:monospace;font-size:11px}.alerte{color:#b91c1c;font-weight:bold}.ok{color:#047857}</style></head><body>${corps}<p class="m">Empreinte du rapport : ${empreinte} — document généré le ${esc(ts)}. Valeurs et barèmes indicatifs de démonstration.</p></body></html>`;
}

export function telechargerRapport(html, nom) {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
