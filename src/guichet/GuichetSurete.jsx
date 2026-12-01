// Espace « Guichet de Sûreté » — mise en gage de biens fonciers pour banques, microfinances et prêteurs sur gages.
// Autonome : état partagé entre les comptes du même navigateur (localStorage) et, si disponible, via Supabase (table guichet_registre).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileStack, LayoutDashboard, Plus, ShieldCheck, Search } from "lucide-react";
import { Anneau, Barres, Cascade, Circuit, EchelleValeur, SchemaParcelle } from "./Graphiques";
import { Badge, Btn, Card, Empty, Field, INPUT, Kv, Modal, Notice, Stat, THead, fmtDate, fmtMontant, fmtNombre } from "./ui";
import {
  DELAI_COMMANDEMENT_JOURS, ETATS, NIVEAUX, STANDINGS, ETAPES_VENTE, PIECES, PROFILS, ROLES, STATUTS, USAGES, ZONES, addDays, aTraiter, calculAdjudication, can,
  creanceRestante, delaiExpire, estimer, evaluerCouverture, lireTitre, repartition, roleGuichet, run, seedState, stats, verifierChaine, visibles,
} from "./logic";

const KEY = "sigef_guichet_v1";
const valide = (p) => p && p.version === 1 && Array.isArray(p.dossiers) && Array.isArray(p.audit);
function charger() { try { const p = JSON.parse(window.localStorage.getItem(KEY)); if (valide(p)) return p; } catch (e) { /* indisponible */ } return seedState(); }
function sauver(s) { try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* facultatif */ } }
const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

const VIDE = (profil) => ({
  profil, emprunteur: { nom: "", type: "physique", piece: "", telephone: "" }, montant: "", duree: "", taux: "", grace: "",
  titre: { numero: "", zone: "", superficie: "", usage: "residentiel", bati: false, niveaux: "1", emprise: "", standing: "standard", etat: "bon" }, pieces: {}, photos: [],
});

export default function GuichetSurete({ currentUser, supabase }) {
  const actor = useMemo(() => roleGuichet(currentUser), [currentUser]);
  const [state, setState] = useState(charger);
  const ref = useRef(state);
  const [tab, setTab] = useState("tableau");
  const [flash, setFlash] = useState(null);
  const [filtre, setFiltre] = useState({ statut: "", q: "", mine: false });
  const [detail, setDetail] = useState(null);
  const [synchro, setSynchro] = useState(supabase ? "chargement" : "local");
  const charge = useRef(!supabase);

  const adopter = useCallback((s) => { if (valide(s) && (s.rev || 0) > (ref.current.rev || 0)) { ref.current = s; setState(s); sauver(s); } }, []);
  const pousser = useCallback(async (etat) => {
    if (!supabase || !charge.current) return;
    try { const { error } = await supabase.from("guichet_registre").upsert({ id: 1, etat, maj: new Date().toISOString() }); setSynchro(error ? "local" : "serveur"); } catch (e) { setSynchro("local"); }
  }, [supabase]);

  useEffect(() => {
    const lire = () => { try { adopter(JSON.parse(window.localStorage.getItem(KEY))); } catch (e) { /* ignore */ } };
    const id = setInterval(lire, 2000);
    window.addEventListener("storage", lire);
    return () => { clearInterval(id); window.removeEventListener("storage", lire); };
  }, [adopter]);
  useEffect(() => {
    if (!supabase) return undefined;
    let vivant = true;
    const lire = async (premier) => {
      try {
        const { data, error } = await supabase.from("guichet_registre").select("etat").eq("id", 1).maybeSingle();
        if (!vivant) return;
        if (error) { setSynchro("local"); charge.current = false; return; }
        if (data?.etat) adopter(data.etat);
        else if (premier) await supabase.from("guichet_registre").upsert({ id: 1, etat: ref.current, maj: new Date().toISOString() });
        charge.current = true; setSynchro("serveur");
      } catch (e) { if (vivant) setSynchro("local"); }
    };
    lire(true);
    const id = setInterval(() => lire(false), 8000);
    return () => { vivant = false; clearInterval(id); };
  }, [supabase, adopter]);

  const notifier = (ok, msg) => { setFlash({ ok, msg }); setTimeout(() => setFlash(null), 6000); };
  const act = (name, payload, okMsg) => {
    const r = run(ref.current, actor, name, payload);
    if (r.state !== ref.current) { ref.current = r.state; setState(r.state); sauver(r.state); pousser(r.state); }
    if (!r.ok) notifier(false, r.error); else if (okMsg) notifier(true, okMsg);
    return r;
  };

  const st = state, S = stats(st);
  const liste = visibles(st, actor);
  const dossier = detail ? st.dossiers.find((d) => d.id === detail) : null;
  const peutCreer = can(actor.role, "creer");
  const chaine = verifierChaine(st.audit);
  const nbTraiter = aTraiter(st, actor).length;
  const lignes = liste.filter((d) =>
    (!filtre.statut || d.statut === filtre.statut) && (!filtre.mine || aTraiter(st, actor).includes(d)) &&
    (!filtre.q || `${d.id} ${d.emprunteur.nom} ${d.titre.numero} ${d.preteur.nom}`.toLowerCase().includes(filtre.q.toLowerCase())));
  const reinit = () => { const s = seedState(); s.rev = (ref.current.rev || 0) + 1; ref.current = s; setState(s); sauver(s); pousser(s); notifier(true, "Démonstration réinitialisée."); };

  const TABS = [["tableau", "Tableau de bord", LayoutDashboard], ["dossiers", "Dossiers", FileStack], ...(peutCreer ? [["nouveau", "Nouveau dossier", Plus]] : []), ["journal", "Journal d'audit", ShieldCheck]];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-mono text-stone-500 uppercase">Guichet de Sûreté</div>
          <h1 className="text-xl font-semibold">Mise en gage des biens fonciers</h1>
          <div className="text-xs text-stone-500 mt-1">{currentUser.nom} — {ROLES[actor.role]}{actor.profil && actor.role === "preteur" ? ` · profil ${PROFILS[actor.profil].label}` : ""}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={synchro === "serveur" ? "emerald" : "stone"}>{synchro === "serveur" ? "Partagé sur le serveur" : synchro === "chargement" ? "Synchronisation…" : "Partagé dans ce navigateur"}</Badge>
          <Badge tone={chaine.ok ? "emerald" : "red"}>{chaine.ok ? "Journal intègre" : `Journal altéré (n° ${chaine.brokenAt})`}</Badge>
          {actor.role === "preteur" && currentUser.username !== "regisseur" && <Btn kind="outline" onClick={() => { if (window.confirm("Réinitialiser les données de démonstration du Guichet de Sûreté ?")) reinit(); }}>Réinitialiser la démo</Btn>}
        </div>
      </div>

      {flash && <Notice tone={flash.ok ? "emerald" : "red"}>{flash.msg}</Notice>}

      <div className="flex flex-wrap gap-1 border-b border-stone-200">
        {TABS.map(([id, l, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-1.5 text-xs px-3 py-2 border-b-2 ${tab === id ? "border-amber-600 text-amber-700 font-semibold" : "border-transparent text-stone-500 hover:text-stone-800"}`}>
            <Icon size={14} />{l}{id === "dossiers" && nbTraiter > 0 && <span className="bg-amber-600 text-white rounded-full px-1.5 text-[10px]">{nbTraiter}</span>}
          </button>
        ))}
      </div>

      {tab === "tableau" && <Tableau S={S} st={st} actor={actor} liste={liste} nbTraiter={nbTraiter} ouvrir={setDetail} aller={(f) => { setFiltre({ statut: f || "", q: "", mine: f === "mine" }); if (f === "mine") setFiltre({ statut: "", q: "", mine: true }); setTab("dossiers"); }} />}
      {tab === "dossiers" && (
        <Card title="Dossiers de sûreté" subtitle={`${lignes.length} dossier(s) affiché(s)`}>
          <div className="grid sm:grid-cols-4 gap-2 mb-4">
            <div className="sm:col-span-2 relative"><Search size={14} className="absolute left-2.5 top-3 text-stone-400" /><input className={`${INPUT} pl-8`} placeholder="Rechercher (n° dossier, emprunteur, titre, structure)" value={filtre.q} onChange={(e) => setFiltre({ ...filtre, q: e.target.value })} /></div>
            <select className={INPUT} value={filtre.statut} onChange={(e) => setFiltre({ ...filtre, statut: e.target.value })}><option value="">Tous les statuts</option>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select>
            <label className="flex items-center gap-2 text-xs text-stone-600"><input type="checkbox" checked={filtre.mine} onChange={(e) => setFiltre({ ...filtre, mine: e.target.checked })} />À traiter par moi</label>
          </div>
          {lignes.length === 0 ? <Empty>Aucun dossier.</Empty> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <THead cols={["Dossier", "Structure", "Emprunteur", "Titre foncier", "Montant", "Statut", ""]} />
              <tbody>{lignes.map((d) => (
                <tr key={d.id} className="border-b border-stone-100 hover:bg-stone-50 cursor-pointer" onClick={() => setDetail(d.id)}>
                  <td className="py-2 pr-3 font-mono text-xs">{d.id}</td>
                  <td className="py-2 pr-3">{d.preteur.nom}<div className="text-[11px] text-stone-400">{PROFILS[d.profil].label}</div></td>
                  <td className="py-2 pr-3">{d.emprunteur.nom}</td>
                  <td className="py-2 pr-3 font-mono text-xs">{d.titre.numero}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{fmtMontant(d.montant)}</td>
                  <td className="py-2 pr-3"><Badge tone={STATUTS[d.statut].tone}>{STATUTS[d.statut].l}</Badge></td>
                  <td className="py-2 text-xs text-amber-700">Ouvrir</td>
                </tr>))}</tbody>
            </table></div>
          )}
        </Card>
      )}
      {tab === "nouveau" && peutCreer && <Assistant actor={actor} act={act} etat={st} ouvrir={(id) => { setDetail(id); setTab("dossiers"); }} />}
      {tab === "journal" && (
        <Card title="Journal d'audit" subtitle="Chaîné par empreintes — toute modification a posteriori est détectée.">
          <div className="overflow-x-auto"><table className="w-full text-xs">
            <THead cols={["N°", "Horodatage", "Acteur", "Rôle", "Dossier", "Action", "Empreinte"]} />
            <tbody>{st.audit.slice(0, 200).map((e) => (
              <tr key={e.id} className="border-b border-stone-100 align-top"><td className="py-1.5 pr-3 font-mono">{e.id}</td><td className="py-1.5 pr-3 whitespace-nowrap">{e.ts}</td><td className="py-1.5 pr-3">{e.user}</td><td className="py-1.5 pr-3">{ROLES[e.role] ? ROLES[e.role].split(" (")[0] : e.role}</td><td className="py-1.5 pr-3 font-mono">{e.ref}</td><td className="py-1.5 pr-3">{e.action}</td><td className="py-1.5 font-mono text-stone-400">{e.hash}</td></tr>))}</tbody>
          </table></div>
        </Card>
      )}
      {dossier && <Detail d={dossier} actor={actor} act={act} fermer={() => setDetail(null)} />}
    </div>
  );
}

function Tableau({ S, st, actor, liste, nbTraiter, ouvrir, aller }) {
  const rec = liste.slice(0, 6);
  return (
    <div className="space-y-5">
      {nbTraiter > 0 && <Notice tone="amber"><button className="underline" onClick={() => aller("mine")}>{nbTraiter} dossier(s) attendent une action de votre part.</button></Notice>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="En contrôle" value={S.enControle} tone="indigo" sub="Cadastre + Conservation" onClick={() => aller("en_controle")} />
        <Stat label="Compléments" value={S.complements} tone="amber" sub="en attente du prêteur" onClick={() => aller("complement_demande")} />
        <Stat label="Gages actifs" value={S.actifs + S.autorises} tone="purple" sub={`dont ${S.autorises} sceau(x) à apposer`} onClick={() => aller("gage_actif")} />
        <Stat label="Contentieux" value={S.contentieux} tone="red" sub="chez l'huissier" onClick={() => aller("transmis_huissier")} />
        <Stat label="Mainlevées" value={S.mainlevees} tone="emerald" onClick={() => aller("mainlevee")} />
        <Stat label="Faux signalés" value={S.faux} tone="red" onClick={() => aller("rejete_faux")} />
        <Stat label="Encours garanti" value={fmtMontant(S.encours)} sub="gages actifs + contentieux" />
        {(actor.role !== "preteur") ? <Stat label="Réalisés" value={S.realises} tone="stone" sub="vendus aux enchères" onClick={() => aller("realise")} /> : <Stat label="Mes dossiers" value={liste.length} />}
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Répartition des dossiers par étape"><Anneau titre="Dossiers par étape" total={liste.length} parts={[
          { l: "En contrôle", v: liste.filter((d) => d.statut === "en_controle").length, tone: "indigo" },
          { l: "Complément demandé", v: liste.filter((d) => d.statut === "complement_demande").length, tone: "amber" },
          { l: "Gage autorisé / actif", v: liste.filter((d) => ["gage_autorise", "gage_actif"].includes(d.statut)).length, tone: "purple" },
          { l: "Mainlevée", v: liste.filter((d) => d.statut === "mainlevee").length, tone: "emerald" },
          { l: "Contentieux / réalisé", v: liste.filter((d) => ["transmis_huissier", "realise"].includes(d.statut)).length, tone: "red" },
          { l: "Faux / déposé", v: liste.filter((d) => ["rejete_faux", "depose"].includes(d.statut)).length, tone: "stone" }]} /></Card>
        <Card title="Montants des crédits par étape" subtitle="Valeur nominale des crédits des dossiers affichés">
          <Barres lignes={[
            { l: "En instruction", v: liste.filter((d) => ["en_controle", "complement_demande", "gage_autorise"].includes(d.statut)).reduce((t, d) => t + d.montant, 0), tone: "indigo" },
            { l: "Gages actifs", v: liste.filter((d) => d.statut === "gage_actif").reduce((t, d) => t + d.montant, 0), tone: "purple" },
            { l: "En contentieux", v: liste.filter((d) => d.statut === "transmis_huissier").reduce((t, d) => t + d.montant, 0), tone: "red" },
            { l: "Libérés (mainlevée)", v: liste.filter((d) => d.statut === "mainlevee").reduce((t, d) => t + d.montant, 0), tone: "emerald" }]} /></Card>
      </div>
      <Card title="Circuit d'un dossier de sûreté" subtitle="Dépôt → scannage → contrôle Cadastre et Conservation → sceau → gage → mainlevée ou vente aux enchères (huissier)"><Circuit statut="" /></Card>
      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="Profils de structures prêteuses" className="lg:col-span-2">
          <div className="grid sm:grid-cols-3 gap-3">{Object.entries(PROFILS).map(([k, p]) => (
            <div key={k} className="border border-stone-200 rounded-sm p-3 text-xs space-y-1">
              <Badge tone={p.tone}>{p.label}</Badge>
              <div className="text-stone-600 pt-1">{p.regle}</div>
              <div className="text-stone-500">Durée, taux, quotité et tolérance : fixés par la structure</div>
              <div className="text-stone-400">{p.circuit}</div>
            </div>))}</div>
          <div className="text-[11px] text-stone-400 mt-3">Barème, ratios et délais indicatifs de démonstration — à valider avec les autorités compétentes.</div>
        </Card>
        <Card title="Dossiers récents">
          {rec.length === 0 ? <Empty>Aucun dossier.</Empty> : rec.map((d) => (
            <button key={d.id} onClick={() => ouvrir(d.id)} className="w-full text-left py-2 border-b border-stone-100 last:border-0 hover:bg-stone-50">
              <div className="flex justify-between gap-2"><span className="font-mono text-xs">{d.id}</span><Badge tone={STATUTS[d.statut].tone}>{STATUTS[d.statut].l}</Badge></div>
              <div className="text-xs text-stone-500 mt-0.5">{d.emprunteur.nom} · {fmtMontant(d.montant)}</div>
            </button>))}
        </Card>
      </div>
      {(actor.role === "preteur" || actor.role === "lecture" || actor.role === "notaire") && (
        <Card title="Répartition indicative des frais par dossier" subtitle="Base 100 000 FCFA : 20 % Affaires foncières · 20 % DGID / Conservation foncière · 60 % opérateur de la plateforme — ajustée par tranche de crédit.">
          <Bareme />
        </Card>)}
    </div>
  );
}

function Bareme() {
  const lignes = [5000000, 30000000, 120000000, 300000000].map((m) => repartition(m));
  return (
    <div className="overflow-x-auto"><table className="w-full text-xs">
      <THead cols={["Tranche", "Frais du dossier", "Affaires foncières", "DGID / Conservation", "Opérateur"]} />
      <tbody>{lignes.map((r) => <tr key={r.tranche} className="border-b border-stone-100"><td className="py-1.5 pr-3">{r.tranche}</td><td className="py-1.5 pr-3">{fmtMontant(r.total)}</td><td className="py-1.5 pr-3">{fmtMontant(r.affaires)}</td><td className="py-1.5 pr-3">{fmtMontant(r.dgid)}</td><td className="py-1.5">{fmtMontant(r.operateur)}</td></tr>)}</tbody>
    </table></div>
  );
}

// ---------------------------------------------------------------- Assistant de dépôt en 3 étapes
function Assistant({ actor, act, etat, ouvrir }) {
  const [etape, setEtape] = useState(1);
  const [profil, setProfil] = useState(actor.profil || "banque");
  const [f, setF] = useState(() => VIDE(actor.profil || "banque"));
  const [id, setId] = useState(null);
  const [recherche, setRecherche] = useState(null);
  const pr = PROFILS[profil];
  const choisir = (p) => { if (actor.profilFixe) return; setProfil(p); setF(VIDE(p)); };
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setE = (k, v) => setF((x) => ({ ...x, emprunteur: { ...x.emprunteur, [k]: v } }));
  const setT = (k, v) => setF((x) => ({ ...x, titre: { ...x.titre, [k]: v } }));
  const est = estimer(f.titre);
  const cov = est && Number(f.montant) > 0 ? evaluerCouverture(f.montant, est) : null;
  const frais = Number(f.montant) > 0 ? repartition(f.montant) : null;
  const pieces = PIECES(profil);
  const dossier = id ? etat.dossiers.find((d) => d.id === id) : null;

  const chercher = () => {
    const t = lireTitre(f.titre.numero);
    setRecherche(t ? { ok: true, t } : { ok: false });
    if (t) setF((x) => ({ ...x, titre: { ...x.titre, numero: t.numero, superficie: String(t.superficie), zone: t.zone || x.titre.zone } }));
  };
  const deposer = () => {
    const r = act("creer", { ...f, profil, montant: Number(f.montant), duree: Number(f.duree), taux: Number(f.taux) });
    if (r.ok) { setId(r.data.id); setEtape(2); }
  };

  const Etapes = () => (
    <div className="flex items-center gap-2 text-xs font-mono">{["1 · Dépôt & estimation", "2 · Scannage & transmission", "3 · Décision technique"].map((l, i) => (
      <div key={l} className={`flex-1 px-3 py-2 rounded-sm border ${etape === i + 1 ? "border-amber-600 bg-amber-50 text-amber-800" : etape > i + 1 ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-stone-200 text-stone-400"}`}>{l}</div>))}</div>
  );

  return (
    <div className="space-y-4">
      <Etapes />
      {etape === 1 && (
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <Card title="Profil de la structure prêteuse">
              <div className="grid sm:grid-cols-3 gap-2">{Object.entries(PROFILS).map(([k, p]) => (
                <button key={k} disabled={actor.profilFixe && k !== profil} onClick={() => choisir(k)} className={`text-left border rounded-sm p-3 text-xs disabled:opacity-40 ${profil === k ? "border-amber-600 bg-amber-50" : "border-stone-200 hover:border-stone-400"}`}>
                  <div className="font-semibold text-sm">{p.label}</div><div className="text-stone-500 mt-1">{p.regle}</div></button>))}</div>
              <div className="text-[11px] text-stone-500 mt-2">Circuit : {pr.circuit}</div>
            </Card>
            <Card title="Emprunteur et crédit">
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="NOM / RAISON SOCIALE"><input className={INPUT} value={f.emprunteur.nom} onChange={(e) => setE("nom", e.target.value)} /></Field>
                <Field label="PIÈCE D'IDENTITÉ / RCCM"><input className={INPUT} value={f.emprunteur.piece} onChange={(e) => setE("piece", e.target.value)} /></Field>
                <Field label="TÉLÉPHONE"><input className={INPUT} value={f.emprunteur.telephone} onChange={(e) => setE("telephone", e.target.value)} /></Field>
                <Field label="MONTANT DEMANDÉ (FCFA)"><input className={INPUT} inputMode="numeric" value={f.montant} onChange={(e) => set("montant", e.target.value.replace(/\D/g, ""))} /></Field>
                <Field label="DURÉE DU CRÉDIT (MOIS)" hint="Fixée par votre structure."><input className={INPUT} inputMode="numeric" value={f.duree} onChange={(e) => set("duree", e.target.value.replace(/\D/g, ""))} /></Field>
                <Field label="TAUX ANNUEL (%)" hint="Selon vos conditions."><input className={INPUT} inputMode="decimal" value={f.taux} onChange={(e) => set("taux", e.target.value.replace(/[^\d.]/g, ""))} /></Field>
                <Field label="TOLÉRANCE APRÈS ÉCHÉANCE (JOURS)" hint="Délai avant transmission à l'huissier ; 0 si aucun."><input className={INPUT} inputMode="numeric" value={f.grace} onChange={(e) => set("grace", e.target.value.replace(/\D/g, ""))} /></Field>
              </div>
            </Card>
            <Card title="Bien proposé en gage">
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="RÉFÉRENCE DU TITRE FONCIER" hint="Recherche dans les titres de la Conservation foncière (même navigateur).">
                  <div className="flex gap-2"><input className={INPUT} value={f.titre.numero} onChange={(e) => setT("numero", e.target.value)} /><Btn kind="outline" onClick={chercher} disabled={!f.titre.numero.trim()}>Rechercher</Btn></div>
                </Field>
                <Field label="SUPERFICIE (M²)"><input className={INPUT} inputMode="numeric" value={f.titre.superficie} onChange={(e) => setT("superficie", e.target.value.replace(/\D/g, ""))} /></Field>
                <Field label="ZONE"><select className={INPUT} value={f.titre.zone} onChange={(e) => setT("zone", e.target.value)}><option value="">— Choisir —</option>{ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}</select></Field>
                <Field label="USAGE"><select className={INPUT} value={f.titre.usage} onChange={(e) => setT("usage", e.target.value)}>{Object.entries(USAGES).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Field>
                <label className="flex items-center gap-2 text-xs text-stone-600"><input type="checkbox" checked={f.titre.bati} onChange={(e) => setT("bati", e.target.checked)} />Parcelle bâtie (la valeur de la construction s'ajoute à celle du terrain)</label>
                {f.titre.bati && (<>
                  <Field label="EMPRISE AU SOL DU BÂTIMENT (M²)"><input className={INPUT} inputMode="numeric" value={f.titre.emprise} onChange={(e) => setT("emprise", e.target.value.replace(/\D/g, ""))} /></Field>
                  <Field label="NOMBRE DE NIVEAUX"><select className={INPUT} value={f.titre.niveaux} onChange={(e) => setT("niveaux", e.target.value)}>{NIVEAUX.map(([n, l]) => <option key={n} value={n}>{l}</option>)}</select></Field>
                  <Field label="STANDING DE LA CONSTRUCTION"><select className={INPUT} value={f.titre.standing} onChange={(e) => setT("standing", e.target.value)}>{Object.entries(STANDINGS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Field>
                  <Field label="ÉTAT DU BÂTI"><select className={INPUT} value={f.titre.etat} onChange={(e) => setT("etat", e.target.value)}>{Object.entries(ETATS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Field>
                </>)}
              </div>
              {recherche && (recherche.ok
                ? <Notice tone={recherche.t.nbCharges ? "amber" : "emerald"} className="mt-3">Titre trouvé à la Conservation foncière : {recherche.t.titulaire} — {fmtNombre(recherche.t.superficie)} m² — {recherche.t.arrondissement}.{recherche.t.nbCharges ? ` Attention : ${recherche.t.nbCharges} charge(s) active(s) inscrite(s).` : " Aucune charge active."}</Notice>
                : <Notice tone="stone" className="mt-3">Titre non trouvé dans l'espace Conservation de ce navigateur — saisie manuelle.</Notice>)}
            </Card>
            <Card title="Photos du bien" subtitle="Au moins une photo : façade, bâtiment, vue d'ensemble de la parcelle (8 maximum).">
              <Photos photos={f.photos} onChange={(l) => set("photos", l)} />
            </Card>
            <Card title="Pièces du dossier" subtitle="Pièces simulées en démonstration — cochez les pièces jointes." actions={<Btn kind="outline" onClick={() => set("pieces", Object.fromEntries(pieces.map((p) => [p.k, true])))}>Tout joindre (démo)</Btn>}>
              <div className="grid sm:grid-cols-2 gap-2">{pieces.map((p) => (
                <label key={p.k} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!f.pieces[p.k]} onChange={(e) => set("pieces", { ...f.pieces, [p.k]: e.target.checked })} />{p.l}{p.o ? "" : " (facultatif)"}</label>))}</div>
            </Card>
          </div>
          <div className="space-y-4">
            <Card title="Valeur du bien" subtitle={est ? `Terrain à ${fmtNombre(est.prixM2)} FCFA/m² dans la zone${est.bati ? " + construction" : ""} (indicatif)` : "Renseignez zone, superficie et, si bâti, niveaux"}>
              {est ? (
                <div className="space-y-3">
                  <SchemaParcelle titre={f.titre} est={est} />
                  <div className="space-y-2">
                    {[["max", "Prix maximal"], ["moyen", "Prix moyen"], ["rapide", "Prix de vente rapide"]].map(([k, l]) => (
                      <div key={k} className={`flex justify-between items-baseline border rounded-sm px-3 py-2 ${k === "moyen" ? "border-amber-500 bg-amber-50" : "border-stone-200"}`}>
                        <div className="text-xs">{l}</div><div className="font-semibold">{fmtMontant(est[k])}</div></div>))}
                  </div>
                  <EchelleValeur est={est} montant={f.montant} />
                  {cov && <div className="text-xs text-stone-600">Le montant demandé représente {Math.round(cov.ratioMoyen * 100)} % du prix moyen et {Math.round(cov.ratioRapide * 100)} % du prix de vente rapide.</div>}
                  {cov?.surRapide && <Notice tone="amber">À titre d'information : le montant demandé dépasse le prix de vente rapide ({fmtMontant(est.rapide)}). En cas de réalisation rapide, le bien pourrait ne pas couvrir toute la créance. La décision d'octroi vous appartient.</Notice>}
                </div>) : <Empty>Estimation à 3 niveaux en attente.</Empty>}
            </Card>
            <Card title="Frais indicatifs du dossier" subtitle={frais ? frais.tranche : "Selon la tranche de crédit"}>
              {frais ? (
                <div className="text-xs space-y-1">
                  <div className="flex justify-between"><span>Affaires foncières (20 %)</span><span>{fmtMontant(frais.affaires)}</span></div>
                  <div className="flex justify-between"><span>DGID / Conservation foncière (20 %)</span><span>{fmtMontant(frais.dgid)}</span></div>
                  <div className="flex justify-between"><span>Opérateur de la plateforme (60 %)</span><span>{fmtMontant(frais.operateur)}</span></div>
                  <div className="flex justify-between font-semibold border-t border-stone-200 pt-1.5"><span>Total</span><span>{fmtMontant(frais.total)}</span></div>
                </div>) : <Empty>Saisissez le montant.</Empty>}
            </Card>
            <Btn className="w-full py-3" onClick={deposer}>Déposer et lancer le scannage →</Btn>
          </div>
        </div>
      )}
      {etape === 2 && dossier && <Scan d={dossier} pieces={pieces} act={act} fini={() => setEtape(3)} />}
      {etape === 3 && dossier && (
        <div className="space-y-4">
          <Card title={`Décision technique — ${dossier.id}`} subtitle="Les techniciens du Cadastre et de la Conservation foncière examinent le dossier ; cette page se met à jour automatiquement.">
            <Controles d={dossier} />
            <div className="mt-4"><Btn kind="dark" onClick={() => ouvrir(dossier.id)}>Ouvrir le dossier complet</Btn></div>
          </Card>
        </div>
      )}
    </div>
  );
}

function Scan({ d, pieces, act, fini }) {
  const [p, setP] = useState(0);
  const envoye = useRef(false);
  useEffect(() => {
    const id = setInterval(() => setP((x) => Math.min(100, x + 2.5)), 100);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (p >= 100 && !envoye.current) {
      envoye.current = true;
      if (d.statut === "depose") act("soumettre", { id: d.id });
      const t = setTimeout(fini, 900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = pieces.length, seuil = (i) => ((i + 1) / (n + 2)) * 100;
  const phase = p < 100 ? (p < seuil(n - 1) ? "Scannage des pièces du dossier…" : p < seuil(n) ? "Transmission au Cadastre…" : "Transmission à la Conservation foncière…") : "Dossier transmis — accusé de réception émis";
  return (
    <Card title={`Scannage et transmission — ${d.id}`} subtitle="Les pièces sont analysées puis transmises simultanément aux techniciens du Cadastre et de la Conservation foncière.">
      <div className="space-y-3">
        <div className="h-3 bg-stone-200 rounded-sm overflow-hidden"><div className="h-full bg-amber-600 transition-all" style={{ width: `${p}%` }} /></div>
        <div className="flex justify-between text-xs"><span className="text-stone-600">{phase}</span><span className="font-mono">{Math.round(p)} %</span></div>
        <div className="grid sm:grid-cols-2 gap-1.5">{pieces.map((x, i) => (
          <div key={x.k} className="flex items-center gap-2 text-xs"><span className={`w-2 h-2 rounded-full ${p >= seuil(i) ? "bg-emerald-600" : p >= seuil(i) - 8 ? "bg-amber-500 animate-pulse" : "bg-stone-300"}`} /><span className={p >= seuil(i) ? "text-stone-700" : "text-stone-400"}>{x.l}</span></div>))}</div>
        <div className="grid sm:grid-cols-2 gap-2 pt-2">
          {[["Cadastre", seuil(n - 1)], ["Conservation foncière", seuil(n)]].map(([l, s]) => (
            <div key={l} className={`border rounded-sm p-3 text-xs ${p >= s ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-stone-200 text-stone-500"}`}>{l} — {p >= s ? "dossier reçu ✓" : "en attente de transmission"}</div>))}</div>
        {p >= 100 && d.accuse && <Notice tone="emerald">Accusé de réception : <span className="font-mono">{d.accuse}</span></Notice>}
      </div>
    </Card>
  );
}

function Controles({ d }) {
  if (!d.controles) return <Empty>Dossier non encore transmis.</Empty>;
  const L = { en_attente: ["En attente", "stone"], valide: ["Conforme", "emerald"], complement: ["Complément demandé", "amber"], faux: ["Faux signalé", "red"] };
  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">{[["cadastre", "Technicien du Cadastre"], ["conservation", "Technicien de la Conservation foncière"]].map(([k, l]) => {
        const c = d.controles[k], [lib, tone] = L[c.statut];
        return <div key={k} className="border border-stone-200 rounded-sm p-3 text-xs space-y-1"><div className="font-semibold text-sm">{l}</div><Badge tone={tone}>{lib}</Badge>{c.par && <div className="text-stone-500">{c.par} — {c.date}</div>}{c.note && <div className="text-stone-600">{c.note}</div>}</div>;
      })}</div>
      {d.statut === "gage_autorise" && <Notice tone="emerald">✓ Dossier conforme — la mise en gage est autorisée. Le prêteur peut apposer le sceau numérique.</Notice>}
      {d.statut === "rejete_faux" && <Notice tone="red">✗ Faux signalé par {d.signalement.par} : {d.signalement.motif}</Notice>}
      {d.statut === "complement_demande" && <Notice tone="amber">Des compléments sont demandés — voir le dossier pour la liste détaillée.</Notice>}
    </div>
  );
}

// ---------------------------------------------------------------- Fiche dossier
function Detail({ d, actor, act, fermer }) {
  const [sub, setSub] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [v, setV] = useState({});
  const sv = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const ouvrir = (k, init = {}) => { setV(init); setSub(k); };
  const ferme = () => setSub(null);
  const go = (name, payload, msg) => { const r = act(name, { id: d.id, ...payload }, msg); if (r.ok) ferme(); };
  const aujourdhui = today();
  const role = actor.role, pending = (poste) => d.controles?.[poste]?.statut === "en_attente" && d.statut === "en_controle";
  const postes = ["cadastre", "conservation"].filter((p) => pending(p) && ((role === "technicien_cadastre" && p === "cadastre") || (role === "technicien_conservation" && (p === "conservation" || actor.both))));
  const c = d.contentieux;
  const adj = sub === "adjuger" && Number(v.prix) > 0 ? calculAdjudication(d, v.prix) : null;
  const ech = d.gage ? addDays(d.gage.echeance, d.gage.grace) : null;

  const pied = (
    <>
      <Btn kind="outline" onClick={fermer}>Fermer</Btn>
      {role === "preteur" && d.preteur.compteId === actor.compteId && (<>
        {d.statut === "complement_demande" && <Btn onClick={() => ouvrir("repondre")}>Répondre au complément</Btn>}
        {d.statut === "gage_autorise" && <Btn kind="success" onClick={() => go("sceller", {}, "Sceau numérique apposé — le bien est verrouillé.")}>Prendre le gage et apposer le sceau</Btn>}
        {d.statut === "gage_actif" && (<>
          <Btn kind="outline" onClick={() => ouvrir("rembourser", { montant: String(creanceRestante(d)) })}>Enregistrer un remboursement</Btn>
          <Btn kind="success" disabled={creanceRestante(d) > 0} title={creanceRestante(d) > 0 ? "Créance non soldée" : ""} onClick={() => ouvrir("mainlevee")}>Mainlevée</Btn>
          <Btn kind="danger" disabled={!delaiExpire(d, aujourdhui) || creanceRestante(d) <= 0} title={!delaiExpire(d, aujourdhui) ? `Délai de grâce non écoulé (jusqu'au ${fmtDate(ech)})` : ""} onClick={() => ouvrir("defaut", { huissier: "" })}>Constater le défaut → huissier</Btn>
          <Btn kind="ghost" title="Démonstration uniquement" onClick={() => go("avanceDemo", {}, "Simulation : délai de grâce dépassé.")}>Simuler l'échéance (démo)</Btn>
        </>)}
      </>)}
      {postes.map((p) => <Btn key={p} onClick={() => ouvrir("controle", { poste: p, decision: "valide", items: "", motif: "" })}>Instruire — {p === "cadastre" ? "Cadastre" : "Conservation"}</Btn>)}
      {role === "huissier" && d.statut === "transmis_huissier" && !c.suspendu && (<>
        {c.etape === "a_signifier" && <Btn onClick={() => go("signifier", {}, "Commandement signifié.")}>Signifier le commandement</Btn>}
        {c.etape === "commandement_signifie" && <Btn onClick={() => ouvrir("fixer", { dateVente: addDays(c.commandementLe, DELAI_COMMANDEMENT_JOURS), lieu: "", miseAPrix: String(Math.round(d.estimation.rapide)) })}>Fixer la vente aux enchères</Btn>}
        {c.etape === "vente_fixee" && <Btn kind="danger" onClick={() => ouvrir("adjuger", { prix: String(c.vente.miseAPrix), adjudicataire: "" })}>Constater l'adjudication</Btn>}
      </>)}
      {role === "magistrat" && d.statut === "transmis_huissier" && (c.suspendu ? <Btn onClick={() => go("lever", {}, "Suspension levée.")}>Lever la suspension</Btn> : <Btn kind="danger" onClick={() => ouvrir("suspendre", { motif: "" })}>Suspendre la procédure</Btn>)}
    </>
  );

  return (
    <>
      <Modal title={`Dossier ${d.id}`} onClose={fermer} wide footer={pied}>
        <div className="flex flex-wrap items-center gap-2 mb-4"><Badge tone={STATUTS[d.statut].tone}>{STATUTS[d.statut].l}</Badge><Badge tone={PROFILS[d.profil].tone}>{PROFILS[d.profil].label}</Badge>{d.statut === "gage_actif" && <Badge tone="purple">Parcelle verrouillée</Badge>}{c?.suspendu && <Badge tone="amber">Procédure suspendue</Badge>}</div>
        <div className="mb-4"><Circuit statut={d.statut} /></div>
        {d.photos?.length > 0 && <div className="mb-4"><div className="text-xs font-mono text-stone-500 mb-1.5">PHOTOS DU BIEN</div><div className="flex flex-wrap gap-2">{d.photos.map((x, i) => <button key={i} onClick={() => setZoom(x)}><img src={x.data} alt={x.nom} className="h-24 w-32 object-cover border border-stone-200 rounded-sm" /></button>)}</div></div>}
        <div className="grid lg:grid-cols-2 gap-x-8 gap-y-4">
          <div>
            <Kv k="STRUCTURE">{d.preteur.nom}</Kv>
            <Kv k="EMPRUNTEUR">{d.emprunteur.nom} <span className="text-stone-400">({d.emprunteur.piece})</span></Kv>
            <Kv k="CRÉDIT">{fmtMontant(d.montant)} · {d.duree} mois · {d.taux} %/an</Kv>
            <Kv k="TITRE FONCIER"><span className="font-mono">{d.titre.numero}</span></Kv>
            <Kv k="BIEN">{d.titre.localisation} — {fmtNombre(d.titre.superficie)} m² — {USAGES[d.titre.usage]?.[0]}{d.titre.bati ? ` — bâti : ${d.titre.niveaux} niveau(x), ${fmtNombre(d.titre.emprise)} m² d'emprise` : ""}</Kv>
            <Kv k="DÉPOSÉ LE">{fmtDate(d.creeLe)}{d.accuse && <span className="text-stone-400"> · accusé {d.accuse}</span>}</Kv>
            <div className="mt-4"><SchemaParcelle titre={d.titre} est={d.estimation} /></div>
            <div className="mt-2 text-xs font-mono text-stone-500 mb-1.5">ESTIMATION À 3 NIVEAUX</div>
            <div className="grid grid-cols-3 gap-2 text-xs">{[["Maximal", d.estimation.max], ["Moyen", d.estimation.moyen], ["Vente rapide", d.estimation.rapide]].map(([l, x]) => <div key={l} className="border border-stone-200 rounded-sm p-2"><div className="text-stone-500">{l}</div><div className="font-semibold">{fmtMontant(x)}</div></div>)}</div>
            {d.couverture?.surRapide && <Notice tone="amber" className="mt-2">Information : le montant du crédit dépassait le prix de vente rapide du bien au dépôt ({fmtMontant(d.estimation.rapide)}).</Notice>}
            <div className="mt-4 text-xs font-mono text-stone-500 mb-1.5">FRAIS INDICATIFS ({d.frais.tranche})</div>
            <div className="text-xs space-y-0.5"><div className="flex justify-between"><span>Affaires foncières</span><span>{fmtMontant(d.frais.affaires)}</span></div><div className="flex justify-between"><span>DGID / Conservation foncière</span><span>{fmtMontant(d.frais.dgid)}</span></div><div className="flex justify-between"><span>Opérateur</span><span>{fmtMontant(d.frais.operateur)}</span></div><div className="flex justify-between font-semibold border-t border-stone-200 pt-1"><span>Total</span><span>{fmtMontant(d.frais.total)}</span></div></div>
          </div>
          <div className="space-y-4">
            {d.controles && <div><div className="text-xs font-mono text-stone-500 mb-1.5">CONTRÔLE TECHNIQUE</div><Controles d={d} /></div>}
            {d.complements.length > 0 && <div><div className="text-xs font-mono text-stone-500 mb-1.5">DEMANDES DE COMPLÉMENT</div>{d.complements.map((x) => (
              <div key={x.id} className="border border-amber-200 bg-amber-50 rounded-sm p-3 text-xs mb-2"><div className="font-semibold">{x.poste === "cadastre" ? "Cadastre" : "Conservation foncière"} — {x.par} — {x.date}</div><ul className="list-disc ml-4 mt-1">{x.items.map((i) => <li key={i}>{i}</li>)}</ul>{x.motif && <div className="mt-1 text-stone-600">Motif : {x.motif}</div>}{x.reponse && <div className="mt-1 text-emerald-800">Réponse ({x.reponse.date}) : {x.reponse.texte}</div>}</div>))}</div>}
            {d.sceau && <div><div className="text-xs font-mono text-stone-500 mb-1.5">SCEAU NUMÉRIQUE</div><div className="border border-purple-200 bg-purple-50 rounded-sm p-3 text-xs"><div className="font-mono">{d.sceau.numero}</div><div>Apposé le {fmtDate(d.sceau.date)} · empreinte <span className="font-mono">{d.sceau.empreinte}</span></div>{["mainlevee", "realise"].includes(d.statut) ? <div className="text-emerald-800 mt-1">Sceau levé — parcelle libérée.</div> : <div className="mt-1">Parcelle verrouillée : aucune opération foncière n'est possible tant que le gage est actif.</div>}</div></div>}
            {d.gage && <div><div className="text-xs font-mono text-stone-500 mb-1.5">GAGE ET CRÉANCE</div>
              <Kv k="TOTAL DÛ">{fmtMontant(d.gage.totalDu)} <span className="text-stone-400">(capital + intérêts)</span></Kv>
              <Kv k="REMBOURSÉ">{fmtMontant(d.gage.remboursements.reduce((t, r) => t + r.montant, 0))}</Kv>
              <Kv k="RESTANT DÛ"><b>{fmtMontant(creanceRestante(d))}</b></Kv>
              <Kv k="ÉCHÉANCE">{fmtDate(d.gage.echeance)} + {d.gage.grace} j de grâce (jusqu'au {fmtDate(ech)}){d.gage.simule && " — simulée"}</Kv>
              {d.gage.remboursements.map((r, i) => <div key={i} className="text-xs text-stone-500 py-0.5">{fmtDate(r.date)} — {fmtMontant(r.montant)} ({r.ref})</div>)}</div>}
            {c && <div><div className="text-xs font-mono text-stone-500 mb-1.5">CONTENTIEUX — ENCHÈRES (OHADA)</div>
              <div className="border border-red-200 bg-red-50 rounded-sm p-3 text-xs space-y-1">
                <div>Créance transmise : <b>{fmtMontant(c.creance)}</b> — huissier : {c.huissier}</div>
                <div>Étape : <b>{ETAPES_VENTE[c.etape]}</b>{c.commandementLe && ` (commandement du ${fmtDate(c.commandementLe)}, délai ${DELAI_COMMANDEMENT_JOURS} j)`}</div>
                {c.vente && <div>Vente : {fmtDate(c.vente.date)} — {c.vente.lieu} — mise à prix {fmtMontant(c.vente.miseAPrix)}</div>}
                {c.suspendu && <div className="text-amber-800">Suspendue par {c.suspendu.par} : {c.suspendu.motif}</div>}
              </div></div>}
            {d.resultat && <div><div className="text-xs font-mono text-stone-500 mb-1.5">RÉSULTAT DE L'ADJUDICATION</div>
              <div className="border border-stone-300 rounded-sm p-3 text-xs space-y-1">
                <Cascade r={d.resultat} />
                <div className="flex justify-between"><span>Prix d'adjudication ({d.resultat.adjudicataire})</span><span>{fmtMontant(d.resultat.prix)}</span></div>
                <div className="flex justify-between"><span>− Frais de vente</span><span>{fmtMontant(d.resultat.frais)}</span></div>
                <div className="flex justify-between"><span>− Créance du prêteur payée</span><span>{fmtMontant(d.resultat.payeCreancier)}</span></div>
                <div className={`flex justify-between font-semibold border-t border-stone-200 pt-1 ${d.resultat.reliquat > 0 ? "text-emerald-800" : ""}`}><span>Reliquat revenant au propriétaire</span><span>{fmtMontant(d.resultat.reliquat)}</span></div>
                {d.resultat.soldeNonCouvert > 0 && <div className="flex justify-between font-semibold text-red-800"><span>Solde non couvert (reste dû au prêteur)</span><span>{fmtMontant(d.resultat.soldeNonCouvert)}</span></div>}
              </div></div>}
            {d.signalement && <Notice tone="red">Faux signalé le {d.signalement.date} par {d.signalement.par} : {d.signalement.motif}</Notice>}
          </div>
        </div>
        <div className="mt-5"><div className="text-xs font-mono text-stone-500 mb-1.5">HISTORIQUE</div>
          <div className="space-y-1">{[...d.historique].reverse().map((h, i) => <div key={i} className="text-xs flex gap-3"><span className="font-mono text-stone-400 whitespace-nowrap">{h.ts}</span><span className="text-stone-500 w-40 shrink-0">{h.par}</span><span>{h.note}</span></div>)}</div></div>
      </Modal>

      {zoom && <Modal title={zoom.nom} onClose={() => setZoom(null)}><img src={zoom.data} alt={zoom.nom} className="w-full rounded-sm" /></Modal>}
      {sub === "controle" && (
        <Modal title={`Instruction — ${v.poste === "cadastre" ? "Cadastre" : "Conservation foncière"}`} onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind={v.decision === "faux" ? "danger" : "primary"} onClick={() => go("controle", { poste: v.poste, decision: v.decision, motif: v.motif, items: v.decision === "complement" ? String(v.items || "").split("\n") : [] }, "Décision enregistrée.")}>Valider la décision</Btn></>}>
          <div className="space-y-3">
            <Field label="DÉCISION"><select className={INPUT} value={v.decision} onChange={(e) => sv("decision", e.target.value)}><option value="valide">Dossier conforme — autoriser</option><option value="complement">Demander un complément</option><option value="faux">Signaler un faux — rejeter</option></select></Field>
            {v.decision === "complement" && <Field label="DOCUMENTS À COMPLÉTER (UN PAR LIGNE)"><textarea className={INPUT} rows={4} value={v.items} onChange={(e) => sv("items", e.target.value)} placeholder={"Certificat de non-opposition de moins de 3 mois\nPV de bornage signé"} /></Field>}
            <Field label={v.decision === "faux" ? "FAUX CONSTATÉ (OBLIGATOIRE)" : "OBSERVATION / MOTIF"}><textarea className={INPUT} rows={3} value={v.motif} onChange={(e) => sv("motif", e.target.value)} /></Field>
            {v.decision === "faux" && <Notice tone="red">Le dossier sera rejeté et le signalement journalisé. Cette décision est définitive pour ce dossier.</Notice>}
          </div>
        </Modal>)}
      {sub === "repondre" && <Modal title="Répondre à la demande de complément" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn onClick={() => go("repondre", { texte: v.texte }, "Complément transmis.")}>Transmettre</Btn></>}><Field label="PIÈCES FOURNIES / RÉGULARISATIONS"><textarea className={INPUT} rows={4} value={v.texte || ""} onChange={(e) => sv("texte", e.target.value)} /></Field></Modal>}
      {sub === "rembourser" && <Modal title="Enregistrer un remboursement" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn onClick={() => go("rembourser", { montant: Number(v.montant), ref: v.ref }, "Remboursement enregistré.")}>Enregistrer</Btn></>}><div className="space-y-3"><Field label={`MONTANT (RESTANT DÛ : ${fmtMontant(creanceRestante(d))})`}><input className={INPUT} inputMode="numeric" value={v.montant || ""} onChange={(e) => sv("montant", e.target.value.replace(/\D/g, ""))} /></Field><Field label="RÉFÉRENCE DU VIREMENT"><input className={INPUT} value={v.ref || ""} onChange={(e) => sv("ref", e.target.value)} /></Field></div></Modal>}
      {sub === "mainlevee" && <Modal title="Mainlevée du gage" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind="success" onClick={() => go("mainlevee", { ref: v.ref }, "Mainlevée prononcée — la parcelle est libérée.")}>Prononcer la mainlevée</Btn></>}><div className="space-y-3"><Notice tone="emerald">Créance soldée : le sceau sera levé et la parcelle libérée.</Notice><Field label="RÉFÉRENCE DE L'ACTE DE MAINLEVÉE"><input className={INPUT} value={v.ref || ""} onChange={(e) => sv("ref", e.target.value)} /></Field></div></Modal>}
      {sub === "defaut" && <Modal title="Défaut de paiement — transmission à l'huissier" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind="danger" onClick={() => go("constaterDefaut", { huissier: v.huissier }, "Dossier transmis à l'huissier.")}>Transmettre</Btn></>}><div className="space-y-3"><Notice tone="red">Créance restante : {fmtMontant(creanceRestante(d))}. L'huissier procédera à la signification puis à la vente aux enchères conformément à l'OHADA.</Notice><Field label="HUISSIER / ÉTUDE (OPTIONNEL)"><input className={INPUT} value={v.huissier || ""} onChange={(e) => sv("huissier", e.target.value)} /></Field></div></Modal>}
      {sub === "fixer" && <Modal title="Fixer la vente aux enchères" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn onClick={() => go("fixerVente", { dateVente: v.dateVente, lieu: v.lieu, miseAPrix: Number(v.miseAPrix) }, "Vente aux enchères fixée.")}>Fixer</Btn></>}><div className="space-y-3"><Field label="DATE DE LA VENTE" hint={`Au plus tôt à l'expiration du délai du commandement (${DELAI_COMMANDEMENT_JOURS} jours).`}><input type="date" className={INPUT} value={v.dateVente} onChange={(e) => sv("dateVente", e.target.value)} /></Field><Field label="LIEU"><input className={INPUT} value={v.lieu} onChange={(e) => sv("lieu", e.target.value)} /></Field><Field label="MISE À PRIX (FCFA)" hint={`Prix de vente rapide estimé : ${fmtMontant(d.estimation.rapide)}`}><input className={INPUT} inputMode="numeric" value={v.miseAPrix} onChange={(e) => sv("miseAPrix", e.target.value.replace(/\D/g, ""))} /></Field></div></Modal>}
      {sub === "adjuger" && (
        <Modal title="Constater l'adjudication" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind="danger" onClick={() => go("adjuger", { prix: Number(v.prix), adjudicataire: v.adjudicataire }, "Adjudication enregistrée — décompte établi.")}>Enregistrer l'adjudication</Btn></>}>
          <div className="space-y-3">
            <Field label={`PRIX D'ADJUDICATION (MISE À PRIX : ${fmtMontant(c.vente.miseAPrix)})`}><input className={INPUT} inputMode="numeric" value={v.prix} onChange={(e) => sv("prix", e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label="ADJUDICATAIRE"><input className={INPUT} value={v.adjudicataire} onChange={(e) => sv("adjudicataire", e.target.value)} /></Field>
            {adj && (<div className="border border-stone-300 rounded-sm p-3 text-xs space-y-1">
              <div className="font-mono text-stone-500">DÉCOMPTE AUTOMATIQUE</div>
              <div className="flex justify-between"><span>Prix</span><span>{fmtMontant(adj.prix)}</span></div>
              <div className="flex justify-between"><span>− Frais de vente</span><span>{fmtMontant(adj.frais)}</span></div>
              <div className="flex justify-between"><span>− Créance restante due ({fmtMontant(adj.creance)})</span><span>{fmtMontant(adj.payeCreancier)}</span></div>
              <div className={`flex justify-between font-semibold border-t border-stone-200 pt-1 ${adj.reliquat > 0 ? "text-emerald-800" : ""}`}><span>Reliquat au propriétaire</span><span>{fmtMontant(adj.reliquat)}</span></div>
              {adj.soldeNonCouvert > 0 && <div className="flex justify-between font-semibold text-red-800"><span>Solde non couvert</span><span>{fmtMontant(adj.soldeNonCouvert)}</span></div>}</div>)}
          </div>
        </Modal>)}
      {sub === "suspendre" && <Modal title="Suspendre la procédure de vente" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind="danger" onClick={() => go("suspendre", { motif: v.motif }, "Procédure suspendue.")}>Suspendre</Btn></>}><Field label="MOTIF (CONTESTATION, RÉFÉRÉ…)"><textarea className={INPUT} rows={3} value={v.motif} onChange={(e) => sv("motif", e.target.value)} /></Field></Modal>}
    </>
  );
}


function Photos({ photos, onChange }) {
  const [msg, setMsg] = useState(null);
  const lire = (file) => new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        ok({ nom: file.name, data: c.toDataURL("image/jpeg", 0.65) });
      };
      img.onerror = () => ok(null); img.src = r.result;
    };
    r.onerror = () => ok(null); r.readAsDataURL(file);
  });
  const ajouter = async (e) => {
    const fichiers = Array.from(e.target.files || []).filter((x) => x.type.startsWith("image/")).slice(0, 8 - photos.length);
    e.target.value = "";
    const lues = (await Promise.all(fichiers.map(lire))).filter(Boolean);
    setMsg(lues.length < fichiers.length ? "Une image n'a pas pu être lue." : null);
    onChange([...photos, ...lues]);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {photos.map((x, i) => (
          <div key={i} className="relative"><img src={x.data} alt={x.nom} className="h-20 w-28 object-cover border border-stone-200 rounded-sm" />
            <button type="button" onClick={() => onChange(photos.filter((_, j) => j !== i))} className="absolute -top-2 -right-2 bg-red-700 text-white rounded-full w-5 h-5 text-xs leading-5" aria-label="Retirer la photo">×</button></div>))}
        {photos.length < 8 && (
          <label className="h-20 w-28 border border-dashed border-stone-400 rounded-sm flex flex-col items-center justify-center text-xs text-stone-500 hover:border-amber-600 cursor-pointer">
            <span className="text-xl leading-none">+</span>Ajouter
            <input type="file" accept="image/*" multiple className="hidden" onChange={ajouter} /></label>)}
      </div>
      {msg && <Notice tone="red">{msg}</Notice>}
      <div className="text-[11px] text-stone-400">{photos.length} photo(s). Les images sont réduites automatiquement avant l'envoi.</div>
    </div>
  );
}
