// Espace « Régisseur des Accès Professionnels » — enrôlement et gestion des comptes des structures professionnelles.
// Autonome : persistance de démonstration dans le navigateur (localStorage), réinitialisable.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileStack, LayoutDashboard, Plus, ShieldCheck, Search, X } from "lucide-react";
import { Badge, Btn, Card, Empty, Field, INPUT, Modal, Notice, Stat, THead, fmtDate, fmtNombre, fmtMontant } from "./ui";
import { DROITS, FORMULES, MAX_RECHARGE, PROFILS, STATUTS, TYPES, can, roleFromUser, run, seedState, stats, verifierChaine } from "./logic";

const KEY = "sigef_regisseur_v1";
function charger() {
  try { const p = JSON.parse(window.localStorage.getItem(KEY)); if (p && p.version === 1 && Array.isArray(p.structures) && Array.isArray(p.audit)) return p; } catch (e) { /* stockage indisponible */ }
  return seedState();
}
function sauver(s) { try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* facultatif */ } }

const VIDE = () => ({ type: "", raison: "", agrement: "", ville: "", adresse: "", telephone: "", email: "", admin: { nom: "", prenom: "", fonction: "", email: "", identifiant: "", motDePasse: "" }, formule: "professionnel", solde: FORMULES.professionnel.credits, droits: [], activer: true });
const genMdp = () => { const c = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const a = new Uint32Array(12); (window.crypto || { getRandomValues: (x) => x.map(() => Math.random() * 4e9) }).getRandomValues(a); return Array.from(a, (v) => c[v % c.length]).join("") + "!"; };

export default function RegisseurAcces({ currentUser, supabase }) {
  const role = roleFromUser(currentUser);
  const actor = useMemo(() => ({ nom: currentUser.nom, role }), [currentUser.nom, role]);
  const [state, setState] = useState(charger);
  const ref = useRef(state);
  const [tab, setTab] = useState("tableau");
  const [flash, setFlash] = useState(null);
  const [filtre, setFiltre] = useState({ type: "", statut: "", q: "" });
  const [modal, setModal] = useState(null); // { kind, id }
  const peut = can(role, "ecriture");
  const [synchro, setSynchro] = useState(supabase ? "chargement" : "local");
  const charge = useRef(!supabase);
  const pousser = useCallback(async (etat) => {
    if (!supabase || !charge.current || actor.role !== "regisseur") return;
    try {
      const { error } = await supabase.from("regisseur_registre").upsert({ id: 1, etat, maj: new Date().toISOString() });
      setSynchro(error ? "local" : "serveur");
    } catch (e) { setSynchro("local"); }
  }, [supabase, actor.role]);
  useEffect(() => {
    if (!supabase) return undefined;
    let vivant = true;
    (async () => {
      try {
        const { data, error } = await supabase.from("regisseur_registre").select("etat").eq("id", 1).maybeSingle();
        if (!vivant) return;
        if (error) { charge.current = false; setSynchro("local"); return; }
        if (data && data.etat && data.etat.version === 1 && Array.isArray(data.etat.structures) && Array.isArray(data.etat.audit)) {
          ref.current = data.etat; setState(data.etat); sauver(data.etat); charge.current = true; setSynchro("serveur");
        } else {
          charge.current = true; await pousser(ref.current);
        }
      } catch (e) { if (vivant) { charge.current = false; setSynchro("local"); } }
    })();
    return () => { vivant = false; };
  }, [supabase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!flash) return undefined; const t = setTimeout(() => setFlash(null), 7000); return () => clearTimeout(t); }, [flash]);
  const act = useCallback((name, payload, message) => {
    const res = run(ref.current, actor, name, payload);
    ref.current = res.state; setState(res.state); sauver(res.state); if (res.ok) pousser(res.state);
    setFlash(res.ok ? { ok: true, text: message } : { ok: false, text: res.error });
    return res;
  }, [actor]);
  const [confirmReinit, setConfirmReinit] = useState(false);
  const emailCompte = (st) => `${st.admin.identifiant}@siiafdp.cg`;
  const meta = (st) => ({ structure: true, type: st.type, raison: st.raison, ref: st.ref, droits: st.droits, formule: st.formule, compteId: `CPT-${st.ref}` });
  async function serveur(fn) {
    if (!supabase) return { ok: true };
    try { const { error } = await fn(); return error ? { ok: false, error: error.message } : { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
  }
  const echec = (texte) => { setFlash({ ok: false, text: texte }); return { ok: false, error: texte }; };
  async function creer(f) {
    const essai = run(ref.current, actor, "creer", f);
    if (!essai.ok) return echec(essai.error);
    const st = essai.data.structure;
    if (supabase) {
      let r = await serveur(() => supabase.rpc("regisseur_creer_compte", { p_identifiant: f.admin.identifiant, p_mot_de_passe: f.admin.motDePasse, p_nom: `${f.admin.prenom} ${f.admin.nom}`, p_compte_id: `CPT-${st.ref}`, p_meta: meta(st) }));
      if (!r.ok) return echec(`Compte non créé sur le serveur : ${r.error}`);
      if (f.activer === false) await serveur(() => supabase.rpc("regisseur_statut_compte", { p_identifiant: f.admin.identifiant, p_actif: false }));
    }
    return act("creer", { ...f, serveur: !!supabase }, `Compte « ${f.raison} » créé${f.activer ? " et activé" : " — en attente d'activation"}. Identifiant de connexion : ${f.admin.identifiant}.`);
  }
  async function changerDroits(st, p) {
    const essai = run(ref.current, actor, "droits", { id: st.id, ...p });
    if (!essai.ok) return echec(essai.error);
    if (supabase && st.serveur) {
      const r = await serveur(() => supabase.rpc("regisseur_maj_compte", { p_identifiant: st.admin.identifiant, p_meta: { droits: p.droits, formule: p.formule || st.formule } }));
      if (!r.ok) return echec(`Droits non mis à jour sur le serveur : ${r.error}`);
    }
    return act("droits", { id: st.id, ...p }, "Habilitations mises à jour.");
  }
  async function changerStatut(st, p, message) {
    const essai = run(ref.current, actor, "statut", { id: st.id, ...p });
    if (!essai.ok) return echec(essai.error);
    if (supabase && st.serveur) {
      const r = await serveur(() => supabase.rpc("regisseur_statut_compte", { p_identifiant: st.admin.identifiant, p_actif: p.statut === "actif" }));
      if (!r.ok) return echec(`Accès non modifié sur le serveur : ${r.error}`);
    }
    return act("statut", { id: st.id, ...p }, message || (p.statut === "suspendu" ? "Accès suspendu." : "Accès activé."));
  }
  const reinit = () => {
    const s = seedState(); ref.current = s; setState(s); sauver(s); pousser(s); setTab("tableau"); setFiltre({ type: "", statut: "", q: "" }); setModal(null); setConfirmReinit(false);
    setFlash({ ok: true, text: "Données de démonstration réinitialisées." });
  };

  const liste = state.structures.filter((x) => (!filtre.type || x.type === filtre.type) && (!filtre.statut || x.statut === filtre.statut)
    && `${x.raison} ${x.ref} ${x.agrement} ${x.ville} ${x.admin.nom} ${x.admin.prenom}`.toLowerCase().includes(filtre.q.toLowerCase()));
  const st = stats(state.structures, filtre);
  const cible = modal && state.structures.find((x) => x.id === modal.id);

  const TABS = [
    { id: "tableau", label: "Tableau de bord", icon: LayoutDashboard },
    { id: "repertoire", label: "Répertoire des structures", icon: FileStack, n: state.structures.filter((x) => x.statut === "attente").length },
    { id: "nouvelle", label: "Nouvelle structure", icon: Plus },
  ];

  const Filtres = () => (
    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
      <select className={INPUT} value={filtre.type} onChange={(e) => setFiltre({ ...filtre, type: e.target.value })}>
        <option value="">Tous les types de structure</option>
        {Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
      </select>
      <select className={INPUT} value={filtre.statut} onChange={(e) => setFiltre({ ...filtre, statut: e.target.value })}>
        <option value="">Tous les statuts</option>
        {Object.entries(STATUTS).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
      </select>
      <div className="sm:col-span-2 relative">
        <Search size={14} className="absolute left-3 top-3 text-stone-400" />
        <input className={`${INPUT} pl-9`} placeholder="Rechercher (raison sociale, référence, agrément, ville, administrateur)…" value={filtre.q} onChange={(e) => setFiltre({ ...filtre, q: e.target.value })} />
      </div>
    </div>
  );

  return (
    <div className="space-y-4" style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-base font-semibold">Régisseur des Accès Professionnels</div>
          <div className="text-xs text-stone-500 mt-0.5 flex items-center gap-1"><ShieldCheck size={13} /> Autorité centrale d'enrôlement, d'habilitation et de gestion des comptes des structures professionnelles</div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={peut ? "emerald" : "stone"}>{peut ? "Régisseur — plein accès" : "Lecture seule"}</Badge>
          {supabase && <Badge tone={synchro === "serveur" ? "emerald" : synchro === "chargement" ? "stone" : "amber"} className="font-mono">{synchro === "serveur" ? "Enregistré sur le serveur" : synchro === "chargement" ? "Connexion au serveur…" : "Enregistrement local seulement"}</Badge>}
          {peut && <Btn kind="ghost" onClick={() => setConfirmReinit(true)} title="Remet les données de démonstration à zéro">Réinitialiser la démo</Btn>}
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-stone-200">
        {TABS.map((t) => { const Icon = t.icon; const on = tab === t.id; return (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-4 py-2.5 text-sm -mb-px border-b-2 ${on ? "border-amber-600 text-amber-700 font-medium" : "border-transparent text-stone-500 hover:text-stone-800"}`}>
            <Icon size={15} />{t.label}
            {t.n > 0 && <span className="bg-amber-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center">{t.n}</span>}
          </button>); })}
      </div>

      {flash && (
        <div className={`flex items-start justify-between gap-3 text-sm border rounded-sm p-3 ${flash.ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-800"}`}>
          <div>{flash.text}</div><button onClick={() => setFlash(null)}><X size={16} /></button>
        </div>
      )}

      {tab !== "nouvelle" && <Filtres />}

      {tab === "tableau" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="Structures" value={st.total} sub={filtre.type || filtre.statut ? "selon les filtres" : "tous profils confondus"} />
            <Stat label="Comptes actifs" value={st.actifs} tone="emerald" onClick={() => { setFiltre({ ...filtre, statut: "actif" }); }} />
            <Stat label="Suspendus" value={st.suspendus} tone="red" onClick={() => { setFiltre({ ...filtre, statut: "suspendu" }); }} />
            <Stat label="En attente" value={st.attente} tone="amber" onClick={() => { setFiltre({ ...filtre, statut: "attente" }); }} />
            <Stat label="Crédits en circulation" value={fmtNombre(st.credits)} sub={`${st.abonnements} abonnements en cours`} tone="purple" />
          </div>
          <Card title="Structures par catégorie" subtitle="Cliquer sur une catégorie pour ouvrir le répertoire filtré">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {st.parType.map((c) => (
                <button key={c.type} onClick={() => { setFiltre({ ...filtre, type: c.type }); setTab("repertoire"); }} className="border border-stone-200 rounded-sm p-3 text-left hover:border-amber-500">
                  <div className="text-xs font-mono text-stone-500 uppercase">{TYPES[c.type].pluriel}</div>
                  <div className="text-2xl font-semibold mt-1">{c.total}</div>
                  <div className="text-xs text-stone-500">{c.actifs} actif{c.actifs > 1 ? "s" : ""}</div>
                </button>
              ))}
            </div>
          </Card>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card title="Abonnements en cours par formule" subtitle={`Valeur des licences : ${fmtMontant(st.recettes)}`}>
              <ul className="divide-y divide-stone-100">
                {st.parFormule.map((f) => (
                  <li key={f.formule} className="py-2 flex items-center justify-between text-sm">
                    <span>{FORMULES[f.formule].label}<span className="text-xs text-stone-400"> — {FORMULES[f.formule].utilisateurs} utilisateurs max.</span></span>
                    <span className="font-mono text-xs">{f.n} structure{f.n > 1 ? "s" : ""}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Dossiers à traiter" subtitle="Comptes créés en attente d'activation">
              {state.structures.filter((x) => x.statut === "attente").length === 0 ? <Empty>Aucun compte en attente.</Empty> : (
                <ul className="divide-y divide-stone-100">
                  {state.structures.filter((x) => x.statut === "attente").map((x) => (
                    <li key={x.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div><div className="text-sm">{x.raison}</div><div className="text-xs text-stone-500">{TYPES[x.type].label} — créé le {fmtDate(x.creeLe)}</div></div>
                      <Btn kind="success" disabled={!peut} title={!peut ? "Réservé au Régisseur" : undefined} onClick={() => changerStatut(x, { statut: "actif" }, `Compte « ${x.raison} » activé.`)}>Activer</Btn>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === "repertoire" && (
        <Card title="Répertoire des structures" subtitle={`${liste.length} structure${liste.length > 1 ? "s" : ""} affichée${liste.length > 1 ? "s" : ""} sur ${state.structures.length}`}
          actions={<Btn kind="primary" disabled={!peut} onClick={() => setTab("nouvelle")}><Plus size={14} /> Nouvelle structure</Btn>}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <THead cols={["Structure", "Type", "Administrateur référent", "Formule", "Crédits", "Statut", "Actions"]} />
              <tbody>
                {liste.map((x) => (
                  <tr key={x.id} className="border-b border-stone-100 align-top">
                    <td className="py-2.5 pr-3 max-w-[260px]"><div className="font-medium text-sm">{x.raison}</div><div className="font-mono text-[11px] text-stone-500">{x.ref} — {x.ville}</div></td>
                    <td className="pr-3"><Badge tone={TYPES[x.type].tone}>{TYPES[x.type].label}</Badge></td>
                    <td className="pr-3 text-xs whitespace-nowrap">{x.admin.prenom} {x.admin.nom}<div className="text-[11px] text-stone-500">{x.admin.fonction}</div><div className="font-mono text-[10px] text-stone-400">{x.admin.identifiant}</div></td>
                    <td className="pr-3 text-xs">{FORMULES[x.formule].label}<div className="text-[11px] text-stone-400">{x.droits.length} habilitations</div></td>
                    <td className="pr-3 font-mono text-xs whitespace-nowrap">{fmtNombre(x.solde)}</td>
                    <td className="pr-3"><Badge tone={STATUTS[x.statut].tone}>{STATUTS[x.statut].label}</Badge></td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <Btn kind="outline" disabled={!peut} onClick={() => setModal({ kind: "droits", id: x.id })}>Modifier les droits</Btn>
                        <Btn kind="outline" disabled={!peut || x.statut === "suspendu"} title={x.statut === "suspendu" ? "Compte suspendu" : undefined} onClick={() => setModal({ kind: "recharge", id: x.id })}>Recharger</Btn>
                        <Btn kind={x.statut === "suspendu" ? "success" : x.statut === "attente" ? "success" : "danger"} disabled={!peut} onClick={() => setModal({ kind: "statut", id: x.id })}>{x.statut === "actif" ? "Suspendre" : "Activer"}</Btn>
                        <Btn kind="ghost" onClick={() => setModal({ kind: "audit", id: x.id })}>Journal d'audit</Btn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {liste.length === 0 && <Empty>Aucune structure ne correspond aux critères.</Empty>}
          </div>
        </Card>
      )}

      {tab === "nouvelle" && <FormulaireCreation peut={peut} onCreate={async (f) => { const r = await creer(f); if (r.ok) setTab("repertoire"); return r; }} />}

      {confirmReinit && (
        <Modal title="Réinitialiser la démonstration" onClose={() => setConfirmReinit(false)}
          footer={<><Btn kind="outline" onClick={() => setConfirmReinit(false)}>Annuler</Btn><Btn kind="danger" onClick={reinit}>Réinitialiser</Btn></>}>
          <div className="text-sm">Toutes les données de démonstration du Régisseur des Accès Professionnels (structures créées, recharges, suspensions, journal) seront remises à leur état initial.</div>
        </Modal>
      )}
      {modal?.kind === "droits" && cible && <DroitsModal st={cible} onClose={() => setModal(null)} onSave={async (p) => { const r = await changerDroits(cible, p); if (r.ok) setModal(null); return r; }} />}
      {modal?.kind === "recharge" && cible && <RechargeModal st={cible} onClose={() => setModal(null)} onSave={(p) => { const r = act("recharger", { id: cible.id, ...p }, `Compte rechargé de ${fmtNombre(p.montant)} crédits.`); if (r.ok) setModal(null); return r; }} />}
      {modal?.kind === "statut" && cible && <StatutModal st={cible} onClose={() => setModal(null)} onSave={async (p) => { const r = await changerStatut(cible, p); if (r.ok) setModal(null); return r; }} />}
      {modal?.kind === "audit" && cible && <AuditModal st={cible} audit={state.audit} onClose={() => setModal(null)} />}
    </div>
  );
}

function Erreur({ e }) { return e ? <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-sm p-2.5">{e}</div> : null; }

function ListeDroits({ type, value, onChange }) {
  const permis = PROFILS[type].permis;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
      {permis.map((d) => (
        <label key={d} className="flex items-start gap-2 text-xs border border-stone-200 rounded-sm p-2 cursor-pointer hover:border-amber-400">
          <input type="checkbox" className="mt-0.5" checked={value.includes(d)} onChange={(e) => onChange(e.target.checked ? [...value, d] : value.filter((x) => x !== d))} />
          <span>{DROITS[d]}{PROFILS[type].defaut.includes(d) && <span className="text-stone-400"> — profil</span>}</span>
        </label>
      ))}
    </div>
  );
}

function FormulaireCreation({ peut, onCreate }) {
  const [f, setF] = useState(VIDE);
  const [err, setErr] = useState(null);
  const [voir, setVoir] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const adm = (k, v) => setF((p) => ({ ...p, admin: { ...p.admin, [k]: v } }));
  const choisirType = (t) => setF((p) => ({ ...p, type: t, droits: t ? [...PROFILS[t].defaut] : [] }));
  const choisirFormule = (k) => setF((p) => ({ ...p, formule: k, solde: FORMULES[k].credits }));
  async function envoyer() {
    const r = await onCreate({ ...f, solde: Number(f.solde) });
    if (!r.ok) { setErr(r.error); return; }
    setErr(null); setF(VIDE());
  }
  return (
    <div className="space-y-5">
      {!peut && <Notice tone="amber">Votre compte est en lecture seule : la création de comptes est réservée au Régisseur.</Notice>}
      <Card title="1. Type de structure">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {Object.entries(TYPES).map(([k, t]) => (
            <button key={k} onClick={() => choisirType(k)} className={`border rounded-sm p-3 text-sm text-left ${f.type === k ? "border-amber-600 bg-amber-50 font-medium" : "border-stone-200 hover:border-amber-400"}`}>{t.label}</button>
          ))}
        </div>
      </Card>
      <Card title="2. Identification de la structure">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Raison sociale / nom de l'étude ou de l'institution"><input className={INPUT} value={f.raison} onChange={(e) => set("raison", e.target.value)} /></Field>
          <Field label="N° d'agrément ou référence officielle"><input className={INPUT} value={f.agrement} onChange={(e) => set("agrement", e.target.value)} /></Field>
          <Field label="Ville"><input className={INPUT} value={f.ville} onChange={(e) => set("ville", e.target.value)} /></Field>
          <Field label="Adresse"><input className={INPUT} value={f.adresse} onChange={(e) => set("adresse", e.target.value)} /></Field>
          <Field label="Téléphone"><input className={INPUT} placeholder="+242 06 000 00 00" value={f.telephone} onChange={(e) => set("telephone", e.target.value)} /></Field>
          <Field label="Email de la structure"><input className={INPUT} type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
        </div>
      </Card>
      <Card title="3. Administrateur délégué" subtitle="Il administrera lui-même les utilisateurs internes de sa structure.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Nom"><input className={INPUT} value={f.admin.nom} onChange={(e) => adm("nom", e.target.value)} /></Field>
          <Field label="Prénom"><input className={INPUT} value={f.admin.prenom} onChange={(e) => adm("prenom", e.target.value)} /></Field>
          <Field label="Fonction"><input className={INPUT} value={f.admin.fonction} onChange={(e) => adm("fonction", e.target.value)} /></Field>
          <Field label="Email professionnel"><input className={INPUT} type="email" value={f.admin.email} onChange={(e) => adm("email", e.target.value)} /></Field>
          <Field label="Identifiant d'accès initial"><input className={`${INPUT} font-mono`} value={f.admin.identifiant} onChange={(e) => adm("identifiant", e.target.value.toLowerCase())} /></Field>
          <Field label="Mot de passe initial" hint="Stocké sous forme d'empreinte uniquement ; à changer à la première connexion.">
            <div className="flex gap-2">
              <input className={`${INPUT} font-mono`} type={voir ? "text" : "password"} value={f.admin.motDePasse} onChange={(e) => adm("motDePasse", e.target.value)} />
              <Btn kind="outline" onClick={() => { adm("motDePasse", genMdp()); setVoir(true); }}>Générer</Btn>
            </div>
          </Field>
        </div>
      </Card>
      <Card title="4. Habilitations métiers (RBAC)" subtitle={f.type ? `Droits du profil « ${TYPES[f.type].label} » attribués automatiquement ; ajustables dans la limite du profil.` : "Choisissez d'abord un type de structure."}>
        {f.type ? <ListeDroits type={f.type} value={f.droits} onChange={(v) => set("droits", v)} /> : <Empty>Aucun type sélectionné.</Empty>}
      </Card>
      <Card title="5. Paramétrage commercial">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Formule / licence">
            <select className={INPUT} value={f.formule} onChange={(e) => choisirFormule(e.target.value)}>
              {Object.entries(FORMULES).map(([k, x]) => <option key={k} value={k}>{x.label} — {x.prix ? fmtMontant(x.prix) : "dotation publique"}</option>)}
            </select>
          </Field>
          <Field label="Solde initial de crédits" hint={`Dotation conseillée : ${fmtNombre(FORMULES[f.formule].credits)} crédits`}><input className={INPUT} type="number" min="0" max={MAX_RECHARGE} value={f.solde} onChange={(e) => set("solde", e.target.value)} /></Field>
          <Field label="Activation"><label className="flex items-center gap-2 text-sm mt-2"><input type="checkbox" checked={f.activer} onChange={(e) => set("activer", e.target.checked)} /> Activer immédiatement</label></Field>
        </div>
      </Card>
      <Erreur e={err} />
      <div className="flex justify-end gap-2">
        <Btn kind="outline" onClick={() => { setF(VIDE()); setErr(null); }}>Réinitialiser</Btn>
        <Btn kind="primary" disabled={!peut} onClick={envoyer}>Créer le compte de la structure</Btn>
      </div>
    </div>
  );
}

function DroitsModal({ st, onClose, onSave }) {
  const [droits, setDroits] = useState(st.droits);
  const [formule, setFormule] = useState(st.formule);
  const [err, setErr] = useState(null);
  return (
    <Modal wide title={`Modifier les droits — ${st.raison}`} onClose={onClose}
      footer={<><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={async () => { const r = await onSave({ droits, formule }); if (!r.ok) setErr(r.error); }}>Enregistrer</Btn></>}>
      <div className="space-y-4">
        <Notice tone="amber">Profil {TYPES[st.type].label} : seuls les droits compatibles avec ce profil peuvent être attribués. Chaque modification est consignée au journal d'audit.</Notice>
        <ListeDroits type={st.type} value={droits} onChange={setDroits} />
        <Field label="Formule / licence">
          <select className={INPUT} value={formule} onChange={(e) => setFormule(e.target.value)}>{Object.entries(FORMULES).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</select>
        </Field>
        <Erreur e={err} />
      </div>
    </Modal>
  );
}

function RechargeModal({ st, onClose, onSave }) {
  const [montant, setMontant] = useState("");
  const [motif, setMotif] = useState("");
  const [err, setErr] = useState(null);
  return (
    <Modal title={`Recharger des crédits — ${st.raison}`} onClose={onClose}
      footer={<><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={() => { const r = onSave({ montant: Number(montant), motif }); if (!r.ok) setErr(r.error); }}>Créditer le compte</Btn></>}>
      <div className="space-y-3">
        <div className="text-sm">Solde actuel : <b>{fmtNombre(st.solde)}</b> crédits</div>
        <Field label="Nombre de crédits à ajouter"><input className={INPUT} type="number" min="1" value={montant} onChange={(e) => setMontant(e.target.value)} /></Field>
        <Field label="Référence de paiement / motif"><input className={INPUT} placeholder="Ex. virement, quittance, dotation" value={motif} onChange={(e) => setMotif(e.target.value)} /></Field>
        {Number(montant) > 0 && <div className="text-xs text-stone-500">Nouveau solde : {fmtNombre(st.solde + Number(montant))} crédits</div>}
        <Erreur e={err} />
      </div>
    </Modal>
  );
}

function StatutModal({ st, onClose, onSave }) {
  const susp = st.statut === "actif";
  const [motif, setMotif] = useState("");
  const [err, setErr] = useState(null);
  return (
    <Modal title={susp ? `Suspendre l'accès — ${st.raison}` : `Activer l'accès — ${st.raison}`} onClose={onClose}
      footer={<><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn kind={susp ? "danger" : "success"} onClick={async () => { const r = await onSave({ statut: susp ? "suspendu" : "actif", motif }); if (!r.ok) setErr(r.error); }}>{susp ? "Suspendre" : "Activer"}</Btn></>}>
      <div className="space-y-3">
        {susp ? (<>
          <Notice tone="amber">L'administrateur délégué et tous les utilisateurs internes perdent l'accès tant que le compte reste suspendu. Le solde de crédits est conservé.</Notice>
          <Field label="Motif de la suspension (obligatoire)"><input className={INPUT} value={motif} onChange={(e) => setMotif(e.target.value)} /></Field>
        </>) : <div className="text-sm">Le compte {st.statut === "attente" ? "sera activé" : "sera réactivé"} et l'accès rétabli pour {st.admin.prenom} {st.admin.nom} et les utilisateurs de la structure.</div>}
        <Erreur e={err} />
      </div>
    </Modal>
  );
}

function AuditModal({ st, audit, onClose }) {
  const l = audit.filter((e) => e.ref === st.ref);
  const chaine = verifierChaine(audit);
  return (
    <Modal wide title={`Journal d'audit — ${st.raison}`} onClose={onClose} footer={<Btn kind="outline" onClick={onClose}>Fermer</Btn>}>
      <div className="space-y-4">
        <div className={`flex items-center gap-2 p-3 rounded-sm border text-xs ${chaine.ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-800"}`}>
          <ShieldCheck size={16} />{chaine.ok ? `Intégrité du journal vérifiée (${audit.length} entrées chaînées par empreinte)` : `Rupture de chaîne détectée à l'entrée n° ${chaine.brokenAt}`}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <THead cols={["Horodatage", "Agent", "Nature", "Action", "Empreinte"]} />
            <tbody>
              {l.map((e) => (
                <tr key={e.id + e.hash} className="border-b border-stone-100 align-top">
                  <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">{e.ts}</td>
                  <td className="pr-3 text-xs">{e.user}</td>
                  <td className="pr-3"><Badge tone={e.type === "refus" ? "red" : "stone"}>{e.type}</Badge></td>
                  <td className="pr-3 text-xs">{e.action}</td>
                  <td className="font-mono text-[10px] text-stone-400">{e.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {l.length === 0 && <Empty>Aucune entrée pour cette structure.</Empty>}
        </div>
        {st.recharges.length > 0 && (
          <div>
            <div className="text-xs font-mono text-stone-500 uppercase mb-1">Historique des crédits</div>
            <ul className="text-xs divide-y divide-stone-100">{st.recharges.map((r, i) => <li key={i} className="py-1.5 flex justify-between"><span>{fmtDate(r.date)} — {r.motif}</span><span className="font-mono">+{fmtNombre(r.montant)}</span></li>)}</ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
