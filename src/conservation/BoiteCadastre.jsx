// Boîte de réception des dossiers transmis numériquement par le Cadastre.
import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Inbox, Send, Plus as FilePlus2, GitBranch as Scissors, Layers as Merge } from "lucide-react";
import { Badge, Btn, Card, Empty, Field, Kv, Notice, THead, fmtDate, fmtNombre } from "./ui";
import { DOSSIER_STATUT, bloqueOperation, can, completude } from "./logic";
import { MotifModal, OperationModal, TitreFormModal } from "./Formulaires";

const FILTRES = [
  ["tous", "Tous"], ["a_traiter", "À traiter"], ["instruction", "En instruction"], ["complement", "Complément"], ["traites", "Traités"],
];
const matchFiltre = (f, d) => ({
  tous: true, a_traiter: ["transmis", "reception_validee"].includes(d.statut), instruction: ["en_instruction", "titre_en_visa"].includes(d.statut),
  complement: d.statut === "complement_demande", traites: ["titre_cree", "rejete"].includes(d.statut),
}[f]);

function PlanBornes({ bornes }) {
  if (!bornes || bornes.length < 3) return <div className="text-xs text-red-700">Géoréférencement insuffisant (moins de 3 bornes).</div>;
  const xs = bornes.map((b) => b.x), ys = bornes.map((b) => b.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = Math.max(maxX - minX, 1), h = Math.max(maxY - minY, 1), k = 150 / Math.max(w, h);
  const pt = (b) => [10 + (b.x - minX) * k, 10 + (maxY - b.y) * k];
  const pts = bornes.map((b) => pt(b).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${20 + w * k} ${20 + h * k}`} className="w-full max-w-[220px] bg-stone-50 border border-stone-200 rounded-sm">
      <polygon points={pts} fill="#fef3c7" stroke="#b45309" strokeWidth="1.5" />
      {bornes.map((b) => { const [x, y] = pt(b); return <g key={b.n}><circle cx={x} cy={y} r="2.5" fill="#44403c" /><text x={x + 4} y={y - 4} fontSize="8" fill="#44403c">{b.n}</text></g>; })}
    </svg>
  );
}

export default function BoiteCadastre({ ctx, focusId }) {
  const { state, role, act, go } = ctx;
  const [filtre, setFiltre] = useState("tous");
  const [sel, setSel] = useState(focusId || null);
  const [modal, setModal] = useState(null);
  useEffect(() => { if (focusId) setSel(focusId); }, [focusId]);

  const liste = state.dossiers.filter((d) => matchFiltre(filtre, d)).sort((a, b) => b.dateTransmission.localeCompare(a.dateTransmission));
  const d = state.dossiers.find((x) => x.id === sel);
  const c = d ? completude(d) : null;
  const titreMere = d?.titreMereId ? state.titres.find((t) => t.id === d.titreMereId) : null;
  const sources = d?.titresFusion ? d.titresFusion.map((id) => state.titres.find((t) => t.id === id)).filter(Boolean) : [];
  const blocage = d?.type === "Morcellement" && titreMere ? bloqueOperation(state, titreMere)
    : d?.type === "Fusion" ? sources.map((t) => bloqueOperation(state, t)).find(Boolean) : null;
  const peut = (p) => can(role, p);
  const raison = (p) => (peut(p) ? undefined : "Habilitation insuffisante pour votre rôle");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <Card className="lg:col-span-3" title="Dossiers transmis par le Cadastre" subtitle="Interconnexion métier : bornage, levés, plans validés, procès-verbaux, dossiers d'immatriculation, de morcellement et de fusion.">
        <div className="flex flex-wrap gap-1 mb-4">
          {FILTRES.map(([k, l]) => (
            <button key={k} onClick={() => setFiltre(k)} className={`text-xs px-3 py-1.5 rounded-sm ${filtre === k ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}>
              {l} <span className="opacity-60">({state.dossiers.filter((x) => matchFiltre(k, x)).length})</span>
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <THead cols={["Dossier", "Type", "Parcelle", "Complétude", "Transmis", "Statut"]} />
            <tbody>
              {liste.map((x) => {
                const cc = completude(x);
                return (
                  <tr key={x.id} onClick={() => setSel(x.id)} className={`border-b border-stone-100 cursor-pointer hover:bg-stone-50 ${sel === x.id ? "bg-stone-50" : ""}`}>
                    <td className="py-2.5 pr-3 font-mono text-xs">{x.id}</td>
                    <td className="pr-3 text-xs">{x.type}</td>
                    <td className="pr-3 font-mono text-xs">{x.parcelleId}</td>
                    <td className="pr-3">
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1.5 bg-stone-200 rounded-full overflow-hidden"><div className={`h-full ${cc.complet ? "bg-emerald-600" : "bg-amber-600"}`} style={{ width: `${cc.pct}%` }} /></div>
                        <span className="text-xs text-stone-600">{cc.pct} %</span>
                      </div>
                    </td>
                    <td className="pr-3 text-xs text-stone-600">{fmtDate(x.dateTransmission)}</td>
                    <td><Badge tone={DOSSIER_STATUT[x.statut].tone}>{DOSSIER_STATUT[x.statut].label}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {liste.length === 0 && <Empty>Aucun dossier dans cette catégorie.</Empty>}
        </div>
      </Card>

      <Card className="lg:col-span-2">
        {!d ? <Empty><Inbox className="mx-auto mb-2 text-stone-300" size={28} />Sélectionnez un dossier pour voir sa complétude et l'instruire.</Empty> : (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-sm font-semibold">{d.id}</div>
                <div className="text-xs text-stone-500">{d.type} — {d.objet}</div>
              </div>
              <Badge tone={DOSSIER_STATUT[d.statut].tone}>{DOSSIER_STATUT[d.statut].label}</Badge>
            </div>

            <div>
              <Kv k="Émetteur">{d.emetteur.service} — {d.emetteur.agent}</Kv>
              <Kv k="Réf. d'émission">{d.emetteur.reference}</Kv>
              <Kv k="Transmis le">{fmtDate(d.dateTransmission)}</Kv>
              <Kv k="Id. parcellaire"><span className="font-mono text-xs">{d.parcelleId}</span></Kv>
              <Kv k="Localisation">{d.lieuDit}, {d.quartier}, {d.arrondissement}</Kv>
              <Kv k="Contenance">{fmtNombre(d.superficie)} m²</Kv>
              <Kv k="Requérant">{d.requerant.nom} <span className="text-xs text-stone-500">({d.requerant.ident})</span></Kv>
              {d.lots && <Kv k="Lots proposés">{d.lots.map((l) => `${l.ref} (${fmtNombre(l.superficie)} m²)`).join(" · ")}</Kv>}
              {titreMere && <Kv k="Titre mère"><button className="text-amber-700 hover:underline font-mono text-xs" onClick={() => go("titres", titreMere.id)}>{titreMere.numero}</button></Kv>}
              {sources.length > 0 && <Kv k="Titres à fusionner">{sources.map((t) => <button key={t.id} className="text-amber-700 hover:underline font-mono text-xs mr-2" onClick={() => go("titres", t.id)}>{t.numero}</button>)}</Kv>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-mono text-stone-500 uppercase">Complétude du dossier</div>
                <div className={`text-sm font-semibold ${c.complet ? "text-emerald-700" : "text-amber-700"}`}>{c.pct} %</div>
              </div>
              <ul className="space-y-1">
                {c.checks.map((k) => (
                  <li key={k.label} className="flex items-start gap-2 text-xs">
                    {k.ok ? <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" /> : <AlertCircle size={14} className="text-red-600 shrink-0 mt-0.5" />}
                    <span className={k.ok ? "text-stone-700" : "text-red-700"}>{k.label}</span>
                  </li>
                ))}
              </ul>
              {d.pieces.some((p) => p.fichier) && <div className="text-[11px] text-stone-400 mt-2 font-mono break-all">{d.pieces.filter((p) => p.fichier).map((p) => p.fichier).join(" · ")}</div>}
            </div>

            <div>
              <div className="text-xs font-mono text-stone-500 uppercase mb-1">Géoréférencement — {d.georef.systeme}</div>
              <PlanBornes bornes={d.georef.bornes} />
              <div className="text-[11px] font-mono text-stone-500 mt-1">{d.georef.bornes.map((b) => `${b.n}: ${b.x} / ${b.y}`).join("  ·  ")}</div>
            </div>

            {d.complement && d.statut === "complement_demande" && <Notice tone="red"><b>Complément demandé le {fmtDate(d.complement.date)} par {d.complement.par} :</b> {d.complement.motif}{d.complement.pieces?.length ? ` — ${d.complement.pieces.join(" ; ")}` : ""}</Notice>}
            {d.complement?.reponse && <Notice tone="emerald">Réponse du Cadastre reçue le {fmtDate(d.complement.reponse.date)}.</Notice>}
            {d.rejet && <Notice tone="stone">Rejeté le {fmtDate(d.rejet.date)} par {d.rejet.par} : {d.rejet.motif}</Notice>}
            {blocage && !["titre_cree", "rejete"].includes(d.statut) && <Notice tone="red">{blocage}</Notice>}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-200">
              {d.statut === "transmis" && <Btn kind="success" disabled={!peut("recevoir")} title={raison("recevoir")} onClick={() => act("recevoir", { id: d.id })}><CheckCircle2 size={14} /> Valider la réception</Btn>}
              {d.statut === "reception_validee" && <Btn kind="dark" disabled={!peut("instruire")} title={raison("instruire") || (!c.complet ? "Dossier incomplet" : undefined)} onClick={() => act("instruire", { id: d.id })}><Send size={14} /> Mettre en instruction</Btn>}
              {d.statut === "en_instruction" && d.type === "Immatriculation" && <Btn kind="success" disabled={!peut("creer_titre")} title={raison("creer_titre")} onClick={() => setModal({ t: "titre" })}><FilePlus2 size={14} /> Créer le Titre Foncier</Btn>}
              {d.statut === "en_instruction" && d.type === "Morcellement" && titreMere && <Btn kind="success" disabled={!peut("operation") || !!blocage} title={raison("operation") || blocage || undefined} onClick={() => setModal({ t: "op", type: "morcellement" })}><Scissors size={14} /> Instruire le morcellement</Btn>}
              {d.statut === "en_instruction" && d.type === "Fusion" && sources[0] && <Btn kind="success" disabled={!peut("operation") || !!blocage} title={raison("operation") || blocage || undefined} onClick={() => setModal({ t: "op", type: "fusion" })}><Merge size={14} /> Instruire la fusion</Btn>}
              {["transmis", "reception_validee", "en_instruction"].includes(d.statut) && <Btn kind="outline" disabled={!peut("complement")} title={raison("complement")} onClick={() => setModal({ t: "complement" })}>Demander un complément</Btn>}
              {d.statut === "complement_demande" && <Btn kind="outline" disabled={!peut("instruire")} title="Simule le renvoi des pièces par le Cadastre (démonstration)" onClick={() => act("retourCadastre", { id: d.id })}>Simuler la réponse du Cadastre</Btn>}
              {["transmis", "reception_validee", "en_instruction", "complement_demande"].includes(d.statut) && <Btn kind="ghost" disabled={!peut("rejeter")} title={raison("rejeter") || "Réservé au Conservateur"} onClick={() => setModal({ t: "rejet" })}>Rejeter</Btn>}
              {d.titreId && <Btn kind="outline" onClick={() => go("titres", d.titreId)}>Voir le titre {d.titreId}</Btn>}
              {d.operationId && <Btn kind="outline" onClick={() => go("titres", d.type === "Morcellement" ? d.titreMereId : d.titresFusion?.[0])}>Voir l'opération {d.operationId}</Btn>}
            </div>
          </div>
        )}
      </Card>

      {modal?.t === "titre" && <TitreFormModal ctx={ctx} dossierId={d.id} onClose={() => setModal(null)} />}
      {modal?.t === "op" && <OperationModal ctx={ctx} type={modal.type} titre={modal.type === "morcellement" ? titreMere : sources[0]} dossier={d} onClose={() => setModal(null)} />}
      {modal?.t === "complement" && (
        <MotifModal
          title={`Demander un complément — ${d.id}`} label="Motif et pièces attendues" confirmLabel="Envoyer la demande au Cadastre" kind="primary"
          extra={c.manquantes.length > 0 ? <Notice tone="amber">Éléments manquants constatés : {c.manquantes.join(" ; ")}</Notice> : null}
          onClose={() => setModal(null)}
          onConfirm={(motif) => { const r = act("complement", { id: d.id, motif, pieces: c.manquantes }); if (!r.ok) return r.error; setModal(null); return null; }}
        />
      )}
      {modal?.t === "rejet" && (
        <MotifModal title={`Rejeter le dossier ${d.id}`} label="Motif du rejet" confirmLabel="Rejeter le dossier" onClose={() => setModal(null)}
          onConfirm={(motif) => { const r = act("rejeter", { id: d.id, motif }); if (!r.ok) return r.error; setModal(null); return null; }} />
      )}
    </div>
  );
}
