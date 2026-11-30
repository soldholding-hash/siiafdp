// Registre des Titres Fonciers : fiche, aperçu officiel, mutation, morcellement, fusion.
import { useEffect, useState } from "react";
import { Download, Eye, Plus as FilePlus2, GitBranch, GitBranch as Scissors, Layers as Merge, ArrowLeftRight, FileText } from "lucide-react";
import { Badge, Btn, Card, Empty, INPUT, Kv, Modal, Notice, fmtDate, fmtMontant, fmtNombre } from "./ui";
import { CHARGE_TYPES, TITRE_STATUT, bloqueOperation, can, situationJuridique } from "./logic";
import { MotifModal, OperationModal, TitreFormModal } from "./Formulaires";
import { TitreApercu } from "./Apercus";
import { pdfTitre } from "./pdf";

export default function TitresFonciers({ ctx, focusId }) {
  const { state, role, act, go } = ctx;
  const [q, setQ] = useState("");
  const [filtre, setFiltre] = useState("valide");
  const [sel, setSel] = useState(focusId || null);
  const [modal, setModal] = useState(null);
  useEffect(() => { if (focusId) { setSel(focusId); setFiltre("tous"); } }, [focusId]);

  const liste = state.titres.filter((t) => (filtre === "tous" || t.statut === filtre || (filtre === "visa" && t.statut === "en_attente_visa")) &&
    `${t.numero} ${t.parcelleId} ${t.titulaires.map((x) => x.nom).join(" ")} ${t.arrondissement}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.numero.localeCompare(a.numero));
  const t = state.titres.find((x) => x.id === sel);
  const sit = t ? situationJuridique(t, state.charges) : null;
  const blocage = t ? bloqueOperation(state, t) : null;
  const ops = t ? state.operations.filter((o) => o.titreIds.includes(t.id) && o.statut === "en_attente_visa") : [];
  const peut = (p) => can(role, p);
  const chargesTitre = t ? state.charges.filter((c) => c.titreId === t.id) : [];

  const OpBtn = ({ type, icon: Icon, children }) => (
    <Btn kind="outline" disabled={!peut("operation") || !!blocage} title={!peut("operation") ? "Habilitation insuffisante pour votre rôle" : blocage || undefined} onClick={() => setModal({ t: "op", type })}><Icon size={14} /> {children}</Btn>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <Card className="lg:col-span-2" title="Titres fonciers" subtitle={`${state.titres.length} titres au registre`}
        actions={<Btn kind="success" disabled={!peut("creer_titre")} title={!peut("creer_titre") ? "Habilitation insuffisante" : undefined} onClick={() => setModal({ t: "creer" })}><FilePlus2 size={14} /> Créer un titre</Btn>}>
        <input className={`${INPUT} mb-3`} placeholder="Rechercher : n° de titre, parcelle, titulaire…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap gap-1 mb-3">
          {[["valide", "Valides"], ["visa", "En attente de visa"], ["annule", "Annulés"], ["tous", "Tous"]].map(([k, l]) => (
            <button key={k} onClick={() => setFiltre(k)} className={`text-xs px-3 py-1.5 rounded-sm ${filtre === k ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}>{l}</button>
          ))}
        </div>
        <div className="divide-y divide-stone-100 max-h-[560px] overflow-y-auto">
          {liste.map((x) => {
            const s = situationJuridique(x, state.charges);
            return (
              <button key={x.id} onClick={() => setSel(x.id)} className={`w-full text-left py-2.5 px-2 hover:bg-stone-50 ${sel === x.id ? "bg-stone-50" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs">{x.numero}</span>
                  {x.statut === "valide" ? <Badge tone={s.tone}>{s.code === "libre" ? "Libre" : s.code === "servitudes" ? "Servitudes" : s.code === "greve" ? "Grevé" : s.code === "opposition" ? "En opposition" : "Grevé + opposition"}</Badge> : <Badge tone={TITRE_STATUT[x.statut].tone}>{TITRE_STATUT[x.statut].label}</Badge>}
                </div>
                <div className="text-sm mt-0.5">{x.titulaires.map((y) => y.nom).join(", ")}</div>
                <div className="text-xs text-stone-500">{x.parcelleId} — {x.arrondissement} — {fmtNombre(x.superficie)} m²</div>
              </button>
            );
          })}
          {liste.length === 0 && <Empty>Aucun titre ne correspond.</Empty>}
        </div>
      </Card>

      <Card className="lg:col-span-3">
        {!t ? <Empty>Sélectionnez un titre pour consulter sa fiche, son historique et lancer une opération.</Empty> : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-mono text-base font-semibold">{t.numero}</div>
                <div className="text-xs text-stone-500">Registre foncier de Brazzaville — {t.registre} — version {t.version}</div>
              </div>
              <div className="flex gap-2">
                <Badge tone={TITRE_STATUT[t.statut].tone}>{TITRE_STATUT[t.statut].label}</Badge>
                {t.statut === "valide" && <Badge tone={sit.tone}>{sit.label}</Badge>}
              </div>
            </div>

            {t.statut === "en_attente_visa" && (
              <Notice tone="amber">
                <div className="mb-2">Titre préparé par {t.creePar} — il n'est pas encore opposable. Il sera émis après le visa du Conservateur.</div>
                <div className="flex gap-2">
                  <Btn kind="success" disabled={!peut("viser")} title={!peut("viser") ? "Réservé au Conservateur" : undefined} onClick={() => act("viser", { kind: "titre", id: t.id, decision: "accepter" })}>Apposer le visa</Btn>
                  <Btn kind="danger" disabled={!peut("viser")} title={!peut("viser") ? "Réservé au Conservateur" : undefined} onClick={() => setModal({ t: "refus", kind: "titre", id: t.id })}>Refuser le visa</Btn>
                </div>
              </Notice>
            )}
            {ops.map((o) => (
              <Notice key={o.id} tone="amber">
                <div className="mb-2"><b>{o.type[0].toUpperCase() + o.type.slice(1)} {o.id}</b> préparée par {o.par} le {fmtDate(o.date)} — en attente de visa.
                  {o.type === "mutation" && <> {o.payload.natureActe} ({o.payload.refActe}) au profit de <b>{o.payload.titulaires.map((x) => x.nom).join(", ")}</b>{o.payload.prix ? `, prix ${fmtMontant(o.payload.prix)}` : ""}.</>}
                </div>
                <div className="flex gap-2">
                  <Btn kind="success" disabled={!peut("viser")} title={!peut("viser") ? "Réservé au Conservateur" : undefined} onClick={() => act("viser", { kind: "operation", id: o.id, decision: "accepter" })}>Viser et exécuter</Btn>
                  <Btn kind="danger" disabled={!peut("viser")} title={!peut("viser") ? "Réservé au Conservateur" : undefined} onClick={() => setModal({ t: "refus", kind: "operation", id: o.id })}>Refuser</Btn>
                </div>
              </Notice>
            ))}
            {t.statut === "refuse" && <Notice tone="stone">Visa refusé le {fmtDate(t.refus?.date)} par {t.refus?.par} : {t.refus?.motif}</Notice>}
            {t.statut === "annule" && <Notice tone="stone">Titre annulé ({t.annulation.type}) le {fmtDate(t.annulation.date)} — {t.annulation.motif} (opération {t.annulation.ref}).</Notice>}

            <div>
              <Kv k="Parcelle cadastrale"><span className="font-mono text-xs">{t.parcelleId}</span>{t.dossierCadId && <> — dossier <button onClick={() => go("reception", t.dossierCadId)} className="text-amber-700 hover:underline font-mono text-xs">{t.dossierCadId}</button></>}</Kv>
              <Kv k="Localisation">{[t.lieuDit, t.quartier, `Arrondissement de ${t.arrondissement}`, "Brazzaville"].filter(Boolean).join(", ")}</Kv>
              <Kv k="Contenance">{fmtNombre(t.superficie)} m²</Kv>
              <Kv k="Nature du droit">{t.droit}</Kv>
              <Kv k="Origine">{t.origine}{t.origineDetail ? ` — ${t.origineDetail}` : ""}</Kv>
              <Kv k="Titulaire(s)">{t.titulaires.map((x, i) => <div key={i}>{x.nom} <span className="text-xs text-stone-500">({x.ident}) — {x.part} %</span></div>)}</Kv>
              <Kv k="Visa">{t.visa ? `${t.visa.par} — ${t.visa.ts}` : "—"}</Kv>
              {t.codeVerif && <Kv k="Code de vérification"><span className="font-mono text-xs">{t.codeVerif}</span></Kv>}
            </div>

            {t.statut === "valide" && (
              <div>
                <div className="text-xs font-mono text-stone-500 uppercase mb-1">Inscriptions actives ({sit.actives.length})</div>
                {sit.actives.length === 0 ? <div className="text-xs text-emerald-700">Aucune inscription — libre de toute charge.</div> : (
                  <ul className="text-xs space-y-1">
                    {sit.actives.map((c) => <li key={c.id}>• <b>{CHARGE_TYPES[c.type].label}{c.sousType ? ` — ${c.sousType}` : ""}</b> : {c.beneficiaire}{c.montant ? `, ${fmtMontant(c.montant)}` : ""}</li>)}
                  </ul>
                )}
                {chargesTitre.length > 0 && <button onClick={() => go("charges", t.id)} className="text-xs text-amber-700 hover:underline mt-1">Ouvrir le registre des charges →</button>}
              </div>
            )}

            {(t.filiation.mere || t.filiation.fils.length > 0 || t.filiation.fusionDe.length > 0 || t.filiation.absorbePar) && (
              <div className="text-xs">
                <div className="font-mono text-stone-500 uppercase mb-1 flex items-center gap-1"><GitBranch size={12} /> Filiation</div>
                {t.filiation.mere && <div>Issu du titre mère <button className="text-amber-700 hover:underline font-mono" onClick={() => setSel(t.filiation.mere)}>{t.filiation.mere}</button></div>}
                {t.filiation.fils.length > 0 && <div>Divisé en : {t.filiation.fils.map((f) => <button key={f} className="text-amber-700 hover:underline font-mono mr-2" onClick={() => { setFiltre("tous"); setSel(f); }}>{f}</button>)}</div>}
                {t.filiation.fusionDe.length > 0 && <div>Issu de la fusion de : {t.filiation.fusionDe.map((f) => <button key={f} className="text-amber-700 hover:underline font-mono mr-2" onClick={() => { setFiltre("tous"); setSel(f); }}>{f}</button>)}</div>}
                {t.filiation.absorbePar && <div>Fusionné dans <button className="text-amber-700 hover:underline font-mono" onClick={() => { setFiltre("tous"); setSel(t.filiation.absorbePar); }}>{t.filiation.absorbePar}</button></div>}
              </div>
            )}

            <div>
              <div className="text-xs font-mono text-stone-500 uppercase mb-2">Historique du titre</div>
              <ol className="border-l-2 border-stone-200 ml-1 space-y-3">
                {[...t.historique].reverse().map((h, i) => (
                  <li key={i} className="pl-4 relative">
                    <span className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-amber-600" />
                    <div className="text-xs text-stone-500 font-mono">{fmtDate(h.date)} — {h.type} — {h.ref}</div>
                    <div className="text-sm">{h.detail}</div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-wrap gap-2 pt-3 border-t border-stone-200">
              <Btn kind="dark" onClick={() => setModal({ t: "apercu" })}><Eye size={14} /> Aperçu officiel</Btn>
              {t.statut === "valide" && <>
                <OpBtn type="mutation" icon={ArrowLeftRight}>Mutation</OpBtn>
                <OpBtn type="morcellement" icon={Scissors}>Morcellement</OpBtn>
                <OpBtn type="fusion" icon={Merge}>Fusion</OpBtn>
                <Btn kind="outline" onClick={() => go("certificats", t.id)}><FileText size={14} /> Délivrer un état</Btn>
              </>}
            </div>
            {blocage && t.statut === "valide" && <Notice tone="red">{blocage}</Notice>}
          </div>
        )}
      </Card>

      {modal?.t === "creer" && <TitreFormModal ctx={ctx} onClose={() => setModal(null)} />}
      {modal?.t === "op" && t && <OperationModal ctx={ctx} type={modal.type} titre={t} onClose={() => setModal(null)} />}
      {modal?.t === "refus" && (
        <MotifModal title="Refuser le visa" label="Motif du refus (obligatoire)" confirmLabel="Refuser le visa" onClose={() => setModal(null)}
          onConfirm={(motif) => { const r = act("viser", { kind: modal.kind, id: modal.id, decision: "refuser", motif }); if (!r.ok) return r.error; setModal(null); return null; }} />
      )}
      {modal?.t === "apercu" && t && (
        <Modal wide title={`Aperçu officiel — ${t.numero}`} onClose={() => setModal(null)}
          footer={<><Btn kind="outline" onClick={() => pdfTitre(t, sit).catch((e) => alert("Export PDF impossible : " + e.message))}><Download size={14} /> Télécharger en PDF</Btn><Btn kind="ghost" onClick={() => setModal(null)}>Fermer</Btn></>}>
          <div className="max-w-2xl mx-auto"><TitreApercu titre={t} situation={sit} /></div>
        </Modal>
      )}
    </div>
  );
}
