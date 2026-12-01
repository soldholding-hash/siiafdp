// Espace « Conservation foncière » — point d'entrée du module.
// Autonome : n'utilise ni l'état de l'ERP ni l'application grand public CADASTRA CG.
// Persistance de démonstration dans le navigateur (localStorage), réinitialisable.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileText as BookMarked, FileStack, Gavel, Inbox, LayoutDashboard, ShieldCheck as ScrollText, ShieldCheck, X } from "lucide-react";
import { Badge, Btn, Modal } from "./ui";
import { ROLES, pendingVisas, roleFromUser, run, seedState, stats } from "./logic";
import VueEnsemble from "./VueEnsemble";
import BoiteCadastre from "./BoiteCadastre";
import TitresFonciers from "./TitresFonciers";
import Charges from "./Charges";
import Certificats from "./Certificats";
import JournalAudit from "./JournalAudit";

const KEY = "sigef_conservation_v1";
function charger() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) { const p = JSON.parse(raw); if (p && p.version === 1 && Array.isArray(p.titres) && Array.isArray(p.audit)) return p; }
  } catch (e) { /* stockage indisponible : on repart des données de démonstration */ }
  return seedState();
}
function sauver(s) { try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* facultatif */ } }

const OK_MSG = {
  recevoir: "Réception du dossier validée.", complement: "Demande de complément transmise au Cadastre.", retourCadastre: "Complément reçu du Cadastre.",
  instruire: "Dossier mis en instruction.", rejeter: "Dossier rejeté.", viser: "Décision de visa enregistrée.", inscrire: "Inscription enregistrée.",
  radier: "Inscription radiée.", delivrer: "Document signé et délivré.",
};

export default function ConservationFonciere({ currentUser }) {
  const role = roleFromUser(currentUser);
  const actor = useMemo(() => ({ nom: currentUser.nom, role: currentUser.readOnly && role !== "lecture" ? "lecture" : role }), [currentUser.nom, role, currentUser.readOnly]);
  const [state, setState] = useState(charger);
  const ref = useRef(state);
  const [flash, setFlash] = useState(null);
  const [nav, setNav] = useState({ tab: "ensemble", id: null });

  useEffect(() => { if (!flash) return undefined; const t = setTimeout(() => setFlash(null), 7000); return () => clearTimeout(t); }, [flash]);

  const act = useCallback((name, payload) => {
    const res = run(ref.current, actor, name, payload);
    ref.current = res.state; setState(res.state); sauver(res.state);
    setFlash(res.ok ? { ok: true, text: res.data?.message || (name === "creerTitre" ? (res.data.direct ? "Titre foncier créé et visé." : "Titre préparé — soumis au visa du Conservateur.") : name === "operation" ? (res.data.executee ? res.data.message : "Opération préparée — soumise au visa du Conservateur.") : name === "inscrire" ? (res.data.direct ? "Inscription enregistrée." : "Inscription saisie — soumise au visa du Conservateur.") : OK_MSG[name]) } : { ok: false, text: res.error });
    return res;
  }, [actor]);

  const go = useCallback((tab, id = null) => setNav({ tab, id }), []);
  const [confirmReinit, setConfirmReinit] = useState(false);
  const reinit = () => {
    const s = seedState(); ref.current = s; setState(s); sauver(s); setNav({ tab: "ensemble", id: null }); setConfirmReinit(false);
    setFlash({ ok: true, text: "Données de démonstration réinitialisées." });
  };

  const ctx = { state, role: actor.role, actor, act, go };
  const st = stats(state);
  const TABS = [
    { id: "ensemble", label: "Vue d'ensemble", icon: LayoutDashboard },
    { id: "reception", label: "Réception Cadastre", icon: Inbox, n: st.entrants + st.valides },
    { id: "titres", label: "Titres fonciers", icon: FileStack, n: state.titres.filter((t) => t.statut === "en_attente_visa").length + state.operations.filter((o) => o.statut === "en_attente_visa").length },
    { id: "charges", label: "Charges & litiges", icon: Gavel, n: state.charges.filter((c) => c.statut === "en_attente_visa").length },
    { id: "certificats", label: "États & certificats", icon: BookMarked },
    { id: "journal", label: "Journal d'audit", icon: ScrollText },
  ];
  const focus = (t) => (nav.tab === t ? nav.id : null);

  return (
    <div className="space-y-4" style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-base font-semibold">Conservation de la propriété foncière — Registre des Titres Fonciers</div>
          <div className="text-xs text-stone-500 mt-0.5 flex items-center gap-1"><ShieldCheck size={13} /> Espace distinct du Cadastre et de l'application CADASTRA CG — interconnexion par transmission de dossiers uniquement</div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={actor.role === "conservateur" ? "emerald" : actor.role === "instructeur" ? "amber" : "stone"}>{ROLES[actor.role].label}</Badge>
          {actor.role === "conservateur" && <Btn kind="ghost" onClick={() => setConfirmReinit(true)} title="Remet les données de démonstration à zéro">Réinitialiser la démo</Btn>}
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-stone-200">
        {TABS.map((t) => {
          const Icon = t.icon; const on = nav.tab === t.id;
          return (
            <button key={t.id} onClick={() => go(t.id)} className={`flex items-center gap-2 px-4 py-2.5 text-sm -mb-px border-b-2 ${on ? "border-amber-600 text-amber-700 font-medium" : "border-transparent text-stone-500 hover:text-stone-800"}`}>
              <Icon size={15} />{t.label}
              {t.n > 0 && <span className="bg-amber-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center">{t.n}</span>}
            </button>
          );
        })}
      </div>

      {flash && (
        <div className={`flex items-start justify-between gap-3 text-sm border rounded-sm p-3 ${flash.ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-800"}`}>
          <div>{flash.text}</div>
          <button onClick={() => setFlash(null)}><X size={16} /></button>
        </div>
      )}

      {confirmReinit && (
        <Modal title="Réinitialiser la démonstration" onClose={() => setConfirmReinit(false)}
          footer={<><Btn kind="outline" onClick={() => setConfirmReinit(false)}>Annuler</Btn><Btn kind="danger" onClick={reinit}>Réinitialiser</Btn></>}>
          <div className="text-sm">Toutes les données de démonstration de la Conservation foncière (dossiers, titres, charges, certificats, journal d'audit) seront remises à leur état initial.</div>
        </Modal>
      )}

      {nav.tab === "ensemble" && <VueEnsemble ctx={ctx} />}
      {nav.tab === "reception" && <BoiteCadastre ctx={ctx} focusId={focus("reception")} />}
      {nav.tab === "titres" && <TitresFonciers ctx={ctx} focusId={focus("titres")} />}
      {nav.tab === "charges" && <Charges ctx={ctx} focusId={focus("charges")} />}
      {nav.tab === "certificats" && <Certificats ctx={ctx} focusId={focus("certificats")} />}
      {nav.tab === "journal" && <JournalAudit ctx={ctx} />}
    </div>
  );
}
