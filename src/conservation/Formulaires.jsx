// Formulaires modaux : création de titre, mutation / morcellement / fusion, refus, motif.
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Btn, Field, INPUT, Modal, Notice, TitulairesEditor, fmtNombre } from "./ui";
import { TitreApercu } from "./Apercus";
import { ARRONDISSEMENTS, DROITS, NATURES_ACTE, ORIGINES, nextTitreNumero, situationJuridique } from "./logic";

const sigTit = (t) => t.titulaires.map((x) => `${x.nom.trim().toLowerCase()}:${Number(x.part)}`).sort().join("|");

// ---------- création d'un titre foncier depuis un dossier cadastral ----------
function initForm(state, d) {
  return {
    numero: nextTitreNumero(state),
    arrondissement: d.arrondissement, quartier: d.quartier, lieuDit: d.lieuDit, superficie: d.superficie,
    origine: ORIGINES[0], origineDetail: "", droit: DROITS[0],
    titulaires: [{ nom: d.requerant.nom, type: d.requerant.type, ident: d.requerant.ident, part: 100 }],
  };
}

export function TitreFormModal({ ctx, dossierId, onClose }) {
  const { state, role } = ctx;
  const eligibles = state.dossiers.filter((d) => d.type === "Immatriculation" && d.statut === "en_instruction");
  const [did, setDid] = useState(dossierId || eligibles[0]?.id || "");
  const dossier = state.dossiers.find((d) => d.id === did);
  const [form, setForm] = useState(() => (dossier ? initForm(state, dossier) : null));
  const [err, setErr] = useState(null);
  useEffect(() => { if (dossier) setForm(initForm(state, dossier)); setErr(null); /* eslint-disable-next-line */ }, [did]);

  const direct = role === "conservateur";
  const draft = useMemo(() => (dossier && form ? {
    ...form, parcelleId: dossier.parcelleId, statut: "brouillon", version: 1, superficie: Number(form.superficie) || 0,
    dateCreation: new Date().toISOString().slice(0, 10), registre: null,
  } : null), [dossier, form]);
  const numeroPris = form && state.titres.some((t) => t.numero === form.numero.trim());
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  function submit() {
    const res = ctx.act("creerTitre", { dossierId: did, form });
    if (!res.ok) { setErr(res.error); return; }
    onClose();
    ctx.go("titres", res.data.titre.id);
  }

  if (!eligibles.length && !dossier) {
    return (
      <Modal title="Créer un titre foncier" onClose={onClose} footer={<Btn kind="outline" onClick={onClose}>Fermer</Btn>}>
        <Notice tone="amber">Aucun dossier d'immatriculation n'est actuellement en instruction. Validez la réception d'un dossier du Cadastre, puis mettez-le en instruction depuis l'onglet « Réception Cadastre ».</Notice>
      </Modal>
    );
  }

  return (
    <Modal
      wide title="Créer un Titre Foncier numérique" onClose={onClose}
      footer={<>
        <Btn kind="ghost" onClick={onClose}>Annuler</Btn>
        <Btn kind={direct ? "success" : "primary"} onClick={submit}>{direct ? "Créer et viser le titre foncier" : "Soumettre au visa du Conservateur"}</Btn>
      </>}
    >
      {form && dossier && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <Field label="Dossier cadastral source (validé et en instruction)">
              <select className={INPUT} value={did} onChange={(e) => setDid(e.target.value)}>
                {eligibles.map((d) => <option key={d.id} value={d.id}>{d.id} — {d.parcelleId} — {d.requerant.nom}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="N° unique du titre" hint={numeroPris ? "Déjà attribué" : "Format TF-BZV-AAAA-NNNNN"}>
                <input className={`${INPUT} font-mono ${numeroPris ? "border-red-400" : ""}`} value={form.numero} onChange={(e) => set({ numero: e.target.value })} />
              </Field>
              <Field label="Parcelle cadastrale liée"><input className={`${INPUT} font-mono`} value={dossier.parcelleId} disabled /></Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Arrondissement">
                <select className={INPUT} value={form.arrondissement} onChange={(e) => set({ arrondissement: e.target.value })}>
                  {ARRONDISSEMENTS.map((a) => <option key={a}>{a}</option>)}
                </select>
              </Field>
              <Field label="Quartier"><input className={INPUT} value={form.quartier} onChange={(e) => set({ quartier: e.target.value })} /></Field>
            </div>
            <Field label="Lieu-dit / adresse"><input className={INPUT} value={form.lieuDit} onChange={(e) => set({ lieuDit: e.target.value })} /></Field>
            <Field label="Contenance (m²)" hint={`Levé cadastral : ${fmtNombre(dossier.superficie)} m² (écart toléré : 2 %)`}>
              <input type="number" className={INPUT} value={form.superficie} onChange={(e) => set({ superficie: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Origine de propriété">
                <select className={INPUT} value={form.origine} onChange={(e) => set({ origine: e.target.value })}>{ORIGINES.map((o) => <option key={o}>{o}</option>)}</select>
              </Field>
              <Field label="Nature du droit">
                <select className={INPUT} value={form.droit} onChange={(e) => set({ droit: e.target.value })}>{DROITS.map((o) => <option key={o}>{o}</option>)}</select>
              </Field>
            </div>
            <Field label="Précision sur l'origine (acte, arrêté…)"><input className={INPUT} value={form.origineDetail} onChange={(e) => set({ origineDetail: e.target.value })} /></Field>
            <Field label="Titulaire(s)"><TitulairesEditor value={form.titulaires} onChange={(v) => set({ titulaires: v })} /></Field>
            {!direct && <Notice tone="amber">Votre rôle (Agent instructeur) permet de préparer le titre ; il ne sera émis qu'après le visa du Conservateur.</Notice>}
            {err && <div className="flex gap-2 items-start bg-red-50 border border-red-200 p-3 text-xs text-red-800 rounded-sm"><AlertTriangle size={15} className="shrink-0 mt-0.5" />{err}</div>}
          </div>
          <div>
            <div className="text-xs font-mono text-stone-500 mb-2">APERÇU OFFICIEL (mis à jour en direct)</div>
            <TitreApercu titre={draft} />
          </div>
        </div>
      )}
    </Modal>
  );
}

// ---------- mutation / morcellement / fusion ----------
export function OperationModal({ ctx, type, titre, dossier: dossierProp, onClose }) {
  const { state, role } = ctx;
  const direct = role === "conservateur";
  const dossiersLies = state.dossiers.filter((d) => d.statut === "en_instruction" && (
    (type === "morcellement" && d.type === "Morcellement" && d.titreMereId === titre.id) ||
    (type === "fusion" && d.type === "Fusion" && (d.titresFusion || []).includes(titre.id))));
  const [did, setDid] = useState(dossierProp?.id || dossiersLies[0]?.id || "");
  const dossier = state.dossiers.find((d) => d.id === did);
  const [err, setErr] = useState(null);

  // mutation
  const [m, setM] = useState({ natureActe: NATURES_ACTE[0], refActe: "", dateActe: "", notaire: "", prix: "", titulaires: [{ nom: "", type: "physique", ident: "", part: 100 }] });
  // morcellement
  const lotsInit = () => (dossier?.lots ? dossier.lots.map((l) => ({ ...l })) : [{ ref: `${titre.parcelleId}-A`, superficie: "" }, { ref: `${titre.parcelleId}-B`, superficie: "" }]);
  const [lots, setLots] = useState(lotsInit);
  useEffect(() => { if (type === "morcellement") setLots(lotsInit()); /* eslint-disable-next-line */ }, [did]);
  // fusion
  const candidats = state.titres.filter((t) => t.statut === "valide" && t.id !== titre.id && sigTit(t) === sigTit(titre) && t.arrondissement === titre.arrondissement);
  const [ids, setIds] = useState(() => (dossier?.titresFusion || []).filter((x) => x !== titre.id));
  const [parcelle, setParcelle] = useState(dossier?.nouvelleParcelle || "");
  useEffect(() => { if (type === "fusion" && dossier) { setIds(dossier.titresFusion.filter((x) => x !== titre.id)); setParcelle(dossier.nouvelleParcelle); } /* eslint-disable-next-line */ }, [did]);

  const somme = lots.reduce((a, l) => a + (Number(l.superficie) || 0), 0);
  const titres = type === "fusion" ? [titre.id, ...ids] : [titre.id];
  const supFusion = titres.reduce((a, id) => a + (state.titres.find((t) => t.id === id)?.superficie || 0), 0);

  function submit() {
    let payload;
    if (type === "mutation") payload = { ...m, prix: m.prix === "" ? null : Number(m.prix), titulaires: m.titulaires.map((t) => ({ ...t, part: Number(t.part) })) };
    else if (type === "morcellement") payload = { lots: lots.map((l) => ({ ref: l.ref, superficie: Number(l.superficie) })) };
    else payload = { parcelleId: parcelle };
    const res = ctx.act("operation", { type, titreIds: titres, payload, dossierId: did || undefined });
    if (!res.ok) { setErr(res.error); return; }
    onClose();
    ctx.go(res.data.executee ? "titres" : "titres", res.data.executee && res.data.op.resultat ? res.data.op.resultat[0] : titre.id);
  }

  const titreLabel = { mutation: "Mutation (transfert de propriété)", morcellement: "Morcellement (division du titre)", fusion: "Fusion de titres contigus" }[type];
  return (
    <Modal
      title={`${titreLabel} — ${titre.numero}`} onClose={onClose}
      footer={<><Btn kind="ghost" onClick={onClose}>Annuler</Btn><Btn kind={direct ? "success" : "primary"} onClick={submit}>{direct ? "Exécuter (visa immédiat)" : "Soumettre au visa du Conservateur"}</Btn></>}
    >
      <div className="space-y-3">
        {type !== "mutation" && (
          <Field label="Dossier cadastral lié">
            <select className={INPUT} value={did} onChange={(e) => setDid(e.target.value)}>
              <option value="">— aucun (saisie manuelle) —</option>
              {dossiersLies.map((d) => <option key={d.id} value={d.id}>{d.id} — {d.objet}</option>)}
            </select>
          </Field>
        )}

        {type === "mutation" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Nature de l'acte"><select className={INPUT} value={m.natureActe} onChange={(e) => setM({ ...m, natureActe: e.target.value })}>{NATURES_ACTE.map((n) => <option key={n}>{n}</option>)}</select></Field>
              <Field label="Date de l'acte"><input type="date" className={INPUT} value={m.dateActe} onChange={(e) => setM({ ...m, dateActe: e.target.value })} /></Field>
            </div>
            <Field label="Référence de l'acte"><input className={INPUT} placeholder="Acte notarié n° …" value={m.refActe} onChange={(e) => setM({ ...m, refActe: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Notaire / officier"><input className={INPUT} value={m.notaire} onChange={(e) => setM({ ...m, notaire: e.target.value })} /></Field>
              <Field label="Prix (FCFA, facultatif)"><input type="number" className={INPUT} value={m.prix} onChange={(e) => setM({ ...m, prix: e.target.value })} /></Field>
            </div>
            <Field label="Nouveau(x) titulaire(s)"><TitulairesEditor value={m.titulaires} onChange={(v) => setM({ ...m, titulaires: v })} /></Field>
            <Notice tone="stone">Titulaire actuel : {titre.titulaires.map((t) => t.nom).join(", ")}. Le numéro du titre est conservé ; l'historique et l'empreinte sont mis à jour.</Notice>
          </>
        )}

        {type === "morcellement" && (
          <>
            <div className="space-y-2">
              {lots.map((l, i) => (
                <div key={i} className="grid grid-cols-5 gap-2 items-center">
                  <input className={`${INPUT} col-span-3 font-mono`} placeholder="Référence du lot" value={l.ref} onChange={(e) => setLots(lots.map((x, j) => (j === i ? { ...x, ref: e.target.value } : x)))} />
                  <input type="number" className={`${INPUT} col-span-2`} placeholder="m²" value={l.superficie} onChange={(e) => setLots(lots.map((x, j) => (j === i ? { ...x, superficie: e.target.value } : x)))} />
                </div>
              ))}
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => setLots([...lots, { ref: `${titre.parcelleId}-${String.fromCharCode(65 + lots.length)}`, superficie: "" }])} className="text-xs text-amber-700 hover:underline">+ Ajouter un lot</button>
                {lots.length > 2 && <button type="button" onClick={() => setLots(lots.slice(0, -1))} className="text-xs text-red-700 hover:underline">Retirer le dernier lot</button>}
              </div>
            </div>
            <div className={`text-xs font-mono ${Math.abs(somme - titre.superficie) <= 1 ? "text-emerald-700" : "text-red-700"}`}>Somme des lots : {fmtNombre(somme)} m² / titre mère : {fmtNombre(titre.superficie)} m²</div>
            <Notice tone="stone">Chaque lot recevra un nouveau titre au nom du titulaire actuel ; le titre mère sera annulé et les servitudes en vigueur reportées sur les nouveaux titres.</Notice>
          </>
        )}

        {type === "fusion" && (
          <>
            <Field label="Titres à réunir (mêmes titulaires, même arrondissement)">
              {candidats.length === 0 ? <div className="text-xs text-stone-500">Aucun titre contigu du même titulaire n'est éligible.</div> : (
                <div className="space-y-1">
                  {candidats.map((t) => (
                    <label key={t.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={ids.includes(t.id)} onChange={(e) => setIds(e.target.checked ? [...ids, t.id] : ids.filter((x) => x !== t.id))} />
                      <span className="font-mono text-xs">{t.numero}</span> — {t.parcelleId} — {fmtNombre(t.superficie)} m²
                    </label>
                  ))}
                </div>
              )}
            </Field>
            <Field label="Référence de la nouvelle parcelle"><input className={`${INPUT} font-mono`} value={parcelle} onChange={(e) => setParcelle(e.target.value)} /></Field>
            <div className="text-xs font-mono text-stone-600">Contenance du titre issu de la fusion : {fmtNombre(supFusion)} m²</div>
          </>
        )}

        {!direct && <Notice tone="amber">Agent instructeur : l'opération sera préparée puis soumise au visa du Conservateur ; elle n'aura d'effet qu'après ce visa.</Notice>}
        {err && <div className="flex gap-2 items-start bg-red-50 border border-red-200 p-3 text-xs text-red-800 rounded-sm"><AlertTriangle size={15} className="shrink-0 mt-0.5" />{err}</div>}
      </div>
    </Modal>
  );
}

// ---------- saisie d'un motif (refus, rejet, complément…) ----------
export function MotifModal({ title, label = "Motif", confirmLabel, kind = "danger", extra, onClose, onConfirm }) {
  const [motif, setMotif] = useState("");
  const [err, setErr] = useState(null);
  return (
    <Modal title={title} onClose={onClose} footer={<><Btn kind="ghost" onClick={onClose}>Annuler</Btn><Btn kind={kind} onClick={() => { const e = onConfirm(motif); if (e) setErr(e); }}>{confirmLabel}</Btn></>}>
      <div className="space-y-3">
        {extra}
        <Field label={label}><textarea rows={3} className={INPUT} value={motif} onChange={(e) => setMotif(e.target.value)} /></Field>
        {err && <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-sm p-2.5">{err}</div>}
      </div>
    </Modal>
  );
}

export { situationJuridique };
