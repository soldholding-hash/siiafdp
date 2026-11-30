// Registre des charges, sûretés, hypothèques, litiges et servitudes.
import { useEffect, useState } from "react";
import { AlertTriangle, Plus, AlertTriangle as ShieldAlert } from "lucide-react";
import { Badge, Btn, Card, Empty, Field, INPUT, Modal, Notice, fmtDate, fmtMontant, fmtNombre } from "./ui";
import { CHARGE_TYPES, MOTIFS_RADIATION, SERVITUDE_TYPES, can, situationJuridique } from "./logic";
import { MotifModal } from "./Formulaires";

const STATUT_CH = {
  active: { label: "Active", tone: "emerald" }, radiee: { label: "Radiée", tone: "stone" }, en_attente_visa: { label: "En attente de visa", tone: "amber" },
  refusee: { label: "Visa refusé", tone: "stone" }, reportee: { label: "Reportée (division / fusion)", tone: "stone" },
};

function InscriptionModal({ ctx, titreId, onClose }) {
  const { state, role, act } = ctx;
  const valides = state.titres.filter((t) => t.statut === "valide");
  const [f, setF] = useState({ titreId: titreId || valides[0]?.id || "", type: "hypotheque", sousType: SERVITUDE_TYPES[0], beneficiaire: "", montant: "", reference: "", dateActe: "", echeance: "", details: "" });
  const [err, setErr] = useState(null);
  const def = CHARGE_TYPES[f.type];
  const direct = role === "conservateur";
  const set = (p) => setF({ ...f, ...p });
  const groupes = ["Sûretés", "Mesures et litiges", "Servitudes"];
  return (
    <Modal title="Inscrire une charge au registre" onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Annuler</Btn><Btn kind={direct ? "success" : "primary"} onClick={() => { const r = act("inscrire", f); if (!r.ok) setErr(r.error); else onClose(); }}>{direct ? "Inscrire" : "Soumettre au visa du Conservateur"}</Btn></>}>
      <div className="space-y-3">
        <Field label="Titre foncier grevé">
          <select className={INPUT} value={f.titreId} onChange={(e) => set({ titreId: e.target.value })}>
            {valides.map((t) => <option key={t.id} value={t.id}>{t.numero} — {t.titulaires.map((x) => x.nom).join(", ")}</option>)}
          </select>
        </Field>
        <Field label="Nature de l'inscription">
          <select className={INPUT} value={f.type} onChange={(e) => set({ type: e.target.value })}>
            {groupes.map((g) => <optgroup key={g} label={g}>{Object.entries(CHARGE_TYPES).filter(([, d]) => d.famille === g).map(([k, d]) => <option key={k} value={k}>{d.label}</option>)}</optgroup>)}
          </select>
        </Field>
        {f.type === "servitude" && <Field label="Type de servitude"><select className={INPUT} value={f.sousType} onChange={(e) => set({ sousType: e.target.value })}>{SERVITUDE_TYPES.map((s) => <option key={s}>{s}</option>)}</select></Field>}
        <Field label={def.benef}><input className={INPUT} value={f.beneficiaire} onChange={(e) => set({ beneficiaire: e.target.value })} /></Field>
        {["hypotheque", "privilege", "saisie"].includes(f.type) && (
          <Field label={`Montant ${f.type === "saisie" ? "de la créance (facultatif)" : "garanti"} (FCFA)`}><input type="number" className={INPUT} value={f.montant} onChange={(e) => set({ montant: e.target.value })} /></Field>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Field label="Référence de l'acte / décision"><input className={INPUT} placeholder="Acte n°, RG n°…" value={f.reference} onChange={(e) => set({ reference: e.target.value })} /></Field>
          <Field label="Date de l'acte"><input type="date" className={INPUT} value={f.dateActe} onChange={(e) => set({ dateActe: e.target.value })} /></Field>
        </div>
        {["hypotheque", "privilege"].includes(f.type) && <Field label="Échéance (facultatif)"><input type="date" className={INPUT} value={f.echeance} onChange={(e) => set({ echeance: e.target.value })} /></Field>}
        <Field label="Observations"><input className={INPUT} value={f.details} onChange={(e) => set({ details: e.target.value })} /></Field>
        {!direct && <Notice tone="amber">L'inscription ne sera active et opposable qu'après le visa du Conservateur.</Notice>}
        {err && <div className="flex gap-2 items-start bg-red-50 border border-red-200 p-3 text-xs text-red-800 rounded-sm"><AlertTriangle size={15} className="shrink-0 mt-0.5" />{err}</div>}
      </div>
    </Modal>
  );
}

function RadiationModal({ ctx, charge, onClose }) {
  const [motif, setMotif] = useState(MOTIFS_RADIATION[0]);
  const [reference, setReference] = useState("");
  const [err, setErr] = useState(null);
  return (
    <Modal title={`Radiation de l'inscription ${charge.id}`} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Annuler</Btn><Btn kind="success" onClick={() => { const r = ctx.act("radier", { chargeId: charge.id, motif, reference }); if (!r.ok) setErr(r.error); else onClose(); }}>Prononcer la radiation</Btn></>}>
      <div className="space-y-3">
        <Notice tone="stone">{CHARGE_TYPES[charge.type].label} — {charge.beneficiaire}{charge.montant ? ` — ${fmtMontant(charge.montant)}` : ""} sur {charge.titreId}</Notice>
        <Field label="Motif"><select className={INPUT} value={motif} onChange={(e) => setMotif(e.target.value)}>{MOTIFS_RADIATION.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Référence de l'acte de mainlevée / de la décision"><input className={INPUT} value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
        {err && <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-sm p-2.5">{err}</div>}
      </div>
    </Modal>
  );
}

export default function Charges({ ctx, focusId }) {
  const { state, role, act, go } = ctx;
  const [sel, setSel] = useState(focusId || null);
  const [show, setShow] = useState("actives");
  const [modal, setModal] = useState(null);
  useEffect(() => { if (focusId) setSel(focusId); }, [focusId]);

  const titres = state.titres.filter((t) => t.statut === "valide");
  const t = state.titres.find((x) => x.id === sel);
  const sit = t ? situationJuridique(t, state.charges) : null;
  const toutes = state.charges.filter((c) => (!sel || c.titreId === sel));
  const liste = toutes.filter((c) => show === "toutes" || (show === "actives" && ["active", "en_attente_visa"].includes(c.statut)) || (show === "historique" && !["active", "en_attente_visa"].includes(c.statut)));
  const peut = (p) => can(role, p);
  const synth = titres.map((x) => ({ t: x, s: situationJuridique(x, state.charges) }));
  const compte = (codes) => synth.filter((x) => codes.includes(x.s.code)).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <Card className="lg:col-span-2" title="Situation juridique par titre" subtitle="Vue synthétique immédiate">
        <div className="grid grid-cols-3 gap-2 mb-4 text-center">
          <div className="bg-emerald-50 border border-emerald-200 rounded-sm p-2"><div className="text-lg font-semibold text-emerald-800">{compte(["libre", "servitudes"])}</div><div className="text-[11px] text-emerald-800">Libres</div></div>
          <div className="bg-purple-50 border border-purple-200 rounded-sm p-2"><div className="text-lg font-semibold text-purple-800">{compte(["greve", "greve_opposition"])}</div><div className="text-[11px] text-purple-800">Grevés</div></div>
          <div className="bg-red-50 border border-red-200 rounded-sm p-2"><div className="text-lg font-semibold text-red-800">{compte(["opposition", "greve_opposition"])}</div><div className="text-[11px] text-red-800">En opposition</div></div>
        </div>
        <div className="divide-y divide-stone-100 max-h-[520px] overflow-y-auto">
          <button onClick={() => setSel(null)} className={`w-full text-left py-2 px-2 text-xs hover:bg-stone-50 ${!sel ? "bg-stone-50 font-semibold" : ""}`}>Tous les titres — toutes les inscriptions</button>
          {synth.map(({ t: x, s }) => (
            <button key={x.id} onClick={() => setSel(x.id)} className={`w-full text-left py-2.5 px-2 hover:bg-stone-50 ${sel === x.id ? "bg-stone-50" : ""}`}>
              <div className="flex justify-between items-center gap-2"><span className="font-mono text-xs">{x.numero}</span><Badge tone={s.tone}>{s.label}</Badge></div>
              <div className="text-xs text-stone-500 mt-0.5">{x.titulaires.map((y) => y.nom).join(", ")}{s.montantInscrit ? ` — hypothèques : ${fmtMontant(s.montantInscrit)}` : ""}{s.enAttente.length ? ` — ${s.enAttente.length} en attente de visa` : ""}</div>
            </button>
          ))}
        </div>
      </Card>

      <Card className="lg:col-span-3"
        title={t ? `Registre des charges — ${t.numero}` : "Registre des charges — tous titres"}
        subtitle={t ? `${t.titulaires.map((x) => x.nom).join(", ")} — ${t.parcelleId} — ${fmtNombre(t.superficie)} m²` : "Hypothèques, privilèges, saisies, oppositions, prénotations, contentieux et servitudes"}
        actions={<Btn kind="primary" disabled={!peut("inscrire")} title={!peut("inscrire") ? "Habilitation insuffisante pour votre rôle" : undefined} onClick={() => setModal({ t: "inscrire" })}><Plus size={14} /> Inscrire une charge</Btn>}>
        {t && sit && (
          <div className={`mb-4 p-3 rounded-sm flex items-center gap-3 ${{ emerald: "bg-emerald-50 border border-emerald-200", amber: "bg-amber-50 border border-amber-200", purple: "bg-purple-50 border border-purple-200", red: "bg-red-50 border border-red-200" }[sit.tone]}`}>
            <ShieldAlert size={22} className="shrink-0 text-stone-700" />
            <div>
              <div className="text-sm font-semibold">{sit.label}</div>
              <div className="text-xs text-stone-600">{sit.nbGreves} sûreté(s) · {sit.nbOppositions} mesure(s) / litige(s) · {sit.nbServitudes} servitude(s){sit.montantInscrit ? ` · hypothèques inscrites : ${fmtMontant(sit.montantInscrit)}` : ""}</div>
              {(sit.nbGreves + sit.nbOppositions > 0) && <div className="text-xs text-red-700 mt-0.5">Mutation, morcellement et fusion interdits tant que ces inscriptions ne sont pas radiées.</div>}
            </div>
          </div>
        )}
        <div className="flex gap-1 mb-3">
          {[["actives", "En vigueur"], ["historique", "Radiées / historique"], ["toutes", "Toutes"]].map(([k, l]) => (
            <button key={k} onClick={() => setShow(k)} className={`text-xs px-3 py-1.5 rounded-sm ${show === k ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}>{l}</button>
          ))}
        </div>
        <div className="space-y-2">
          {liste.map((c) => {
            const def = CHARGE_TYPES[c.type];
            return (
              <div key={c.id} className="border border-stone-200 rounded-sm p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs">{c.id}</span>
                    <Badge tone={def.tone}>{def.label}{c.sousType ? ` — ${c.sousType}` : ""}</Badge>
                    <Badge tone={STATUT_CH[c.statut].tone}>{STATUT_CH[c.statut].label}</Badge>
                    {c.rang && <span className="text-xs text-stone-500">rang {c.rang}</span>}
                  </div>
                  <div className="flex gap-2">
                    {c.statut === "en_attente_visa" && <>
                      <Btn kind="success" disabled={!peut("viser")} title={!peut("viser") ? "Réservé au Conservateur" : undefined} onClick={() => act("viser", { kind: "charge", id: c.id, decision: "accepter" })}>Viser</Btn>
                      <Btn kind="danger" disabled={!peut("viser")} title={!peut("viser") ? "Réservé au Conservateur" : undefined} onClick={() => setModal({ t: "refus", id: c.id })}>Refuser</Btn>
                    </>}
                    {c.statut === "active" && <Btn kind="outline" disabled={!peut("radier")} title={!peut("radier") ? "La radiation est réservée au Conservateur" : undefined} onClick={() => setModal({ t: "radier", c })}>Radier (mainlevée)</Btn>}
                  </div>
                </div>
                <div className="text-sm mt-1.5">{c.beneficiaire}{c.montant ? <span className="font-semibold"> — {fmtMontant(c.montant)}</span> : null}</div>
                <div className="text-xs text-stone-500 mt-0.5">
                  {!t && <button onClick={() => setSel(c.titreId)} className="text-amber-700 hover:underline font-mono mr-2">{c.titreId}</button>}
                  Inscrite le {fmtDate(c.dateInscription)} — {c.reference}{c.echeance ? ` — échéance ${fmtDate(c.echeance)}` : ""}
                </div>
                {c.details && <div className="text-xs text-stone-600 mt-0.5">{c.details}</div>}
                {c.radiation && <div className="text-xs text-stone-500 mt-1">Radiée le {fmtDate(c.radiation.date)} par {c.radiation.par} — {c.radiation.motif} ({c.radiation.reference})</div>}
                {c.reporteDe && <div className="text-xs text-stone-500 mt-1">Reportée de l'inscription {c.reporteDe}</div>}
                {c.motifRefus && <div className="text-xs text-stone-500 mt-1">Visa refusé : {c.motifRefus}</div>}
              </div>
            );
          })}
          {liste.length === 0 && <Empty>Aucune inscription dans cette catégorie.</Empty>}
        </div>
        {t && <button onClick={() => go("titres", t.id)} className="text-xs text-amber-700 hover:underline mt-3">Ouvrir la fiche du titre →</button>}
      </Card>

      {modal?.t === "inscrire" && <InscriptionModal ctx={ctx} titreId={sel && t?.statut === "valide" ? sel : undefined} onClose={() => setModal(null)} />}
      {modal?.t === "radier" && <RadiationModal ctx={ctx} charge={modal.c} onClose={() => setModal(null)} />}
      {modal?.t === "refus" && (
        <MotifModal title="Refuser le visa de l'inscription" label="Motif du refus (obligatoire)" confirmLabel="Refuser" onClose={() => setModal(null)}
          onConfirm={(motif) => { const r = act("viser", { kind: "charge", id: modal.id, decision: "refuser", motif }); if (!r.ok) return r.error; setModal(null); return null; }} />
      )}
    </div>
  );
}
