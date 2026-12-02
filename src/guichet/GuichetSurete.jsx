// Espace « Guichet de Sûreté » — sécurisation foncière par gage, mise de fonds, adossement financier ou gel conservatoire / exécutoire.
// Autonome : état partagé entre les comptes du même navigateur (localStorage) et, si disponible, via Supabase (table guichet_registre).
// Aucune simulation de crédit : l'outil évalue le bien, pilote vérification, gel / sceau, mainlevée, réalisation OHADA, et facture le service rendu.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileStack, LayoutDashboard, Plus, ShieldCheck, Search } from "lucide-react";
import { Anneau, Barres, Cascade, Circuit, EchelleValeur, SchemaParcelle } from "./Graphiques";
import { Badge, Btn, Card, Empty, Field, INPUT, Kv, Modal, Notice, Stat, THead, fmtDate, fmtMontant, fmtNombre } from "./ui";
import {
  DELAI_COMMANDEMENT_JOURS, ESPACES, ETAPES_VENTE, ETATS, FAMILLES, FORFAITS, NIVEAUX, PIECES, PRODUIT, PRODUITS, ROLES, SERVICES, STANDINGS, STATUTS, TRANCHES, TYPES_BIEN_LABEL, USAGES, ZONES,
  addDays, aTraiter, baremeProduit, calculAdjudication, can, estimer, evaluerCouverture, lireTitre, roleGuichet, run, seedState, stats, totalFacture, verifierChaine, visibles,
} from "./logic";
import { VUES, analyserPhotos } from "./vision";
import { rapportHtml, telechargerRapport } from "./rapport";

const KEY = "sigef_guichet_v1";
const valide = (p) => p && p.version === 2 && Array.isArray(p.dossiers) && Array.isArray(p.audit);
function charger() { try { const p = JSON.parse(window.localStorage.getItem(KEY)); if (valide(p)) return p; } catch (e) { /* indisponible */ } return seedState(); }
function sauver(s) { try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* facultatif */ } }
const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const ETIQ = { ok: ["emerald", "Conforme"], alerte: ["red", "Alerte"], info: ["stone", "À vérifier"] };

const VIDE = (produit) => ({
  produit, emprunteur: { nom: "", type: "physique", piece: "", telephone: "" }, montant: "", references: {},
  titre: { numero: "", zone: "", superficie: "", usage: "residentiel", bati: false, niveaux: "1", emprise: "", standing: "standard", etat: "bon" }, pieces: {}, photos: [], analyse: null,
});

export default function GuichetSurete({ currentUser, supabase }) {
  const actor = useMemo(() => roleGuichet(currentUser), [currentUser]);
  const [state, setState] = useState(charger);
  const ref = useRef(state);
  const [tab, setTab] = useState("tableau");
  const [flash, setFlash] = useState(null);
  const [filtre, setFiltre] = useState({ statut: "", q: "", mine: false, cadre: "" });
  const [detail, setDetail] = useState(null);
  const [produit, setProduit] = useState(null);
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
        if (data?.etat && valide(data.etat)) adopter(data.etat);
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
  const peutCreer = can(actor.role, "creer") && !!ESPACES[actor.espace];
  const chaine = verifierChaine(st.audit);
  const traiter = aTraiter(st, actor), nbTraiter = traiter.length;
  const lignes = liste.filter((d) =>
    (!filtre.statut || d.statut === filtre.statut) && (!filtre.mine || traiter.includes(d)) && (!filtre.cadre || d.produit === filtre.cadre) &&
    (!filtre.q || `${d.id} ${d.emprunteur.nom} ${d.titre.numero} ${d.preteur.nom} ${d.cadre}`.toLowerCase().includes(filtre.q.toLowerCase())));
  const reinit = () => { const s = seedState(); s.rev = (ref.current.rev || 0) + 1; ref.current = s; setState(s); sauver(s); pousser(s); notifier(true, "Démonstration réinitialisée."); };
  const aller = (f = {}) => { setFiltre({ statut: "", q: "", mine: false, cadre: "", ...f }); setTab("dossiers"); };
  const ouvrirProduit = (id) => { setProduit(id); setTab("nouveau"); };
  const exporter = (d) => {
    const r = act("exporter", { id: d.id });
    if (!r.ok) return;
    const maj = r.state.dossiers.find((x) => x.id === d.id);
    telechargerRapport(rapportHtml(maj, r.state.audit, verifierChaine(r.state.audit).ok, new Date().toLocaleString("fr-FR")), `rapport-${d.id}.html`);
    notifier(true, r.data.facture ? "Rapport probant exporté — service facturé au compte du dossier." : "Rapport probant exporté.");
  };

  const TABS = [["tableau", "Tableau de bord", LayoutDashboard], ["dossiers", "Dossiers", FileStack], ["registre", "Registre des sûretés", ShieldCheck], ...(peutCreer ? [["nouveau", "Nouveau dossier", Plus]] : []), ["journal", "Journal d'audit", ShieldCheck]];
  const espace = ESPACES[actor.espace];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-mono text-stone-500 uppercase">Guichet de Sûreté — sécurisation foncière</div>
          <h1 className="text-xl font-semibold">{espace ? espace.label : "Guichet de Sûreté"}</h1>
          <div className="text-xs text-stone-500 mt-1">{currentUser.nom} — {espace ? espace.court : ROLES[actor.role]}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={synchro === "serveur" ? "emerald" : "stone"}>{synchro === "serveur" ? "Partagé sur le serveur" : synchro === "chargement" ? "Synchronisation…" : "Partagé dans ce navigateur"}</Badge>
          <Badge tone={chaine.ok ? "emerald" : "red"}>{chaine.ok ? "Journal intègre" : `Journal altéré (n° ${chaine.brokenAt})`}</Badge>
          {(actor.role === "preteur" || actor.role === "huissier") && <Btn kind="outline" onClick={() => { if (window.confirm("Réinitialiser les données de démonstration du Guichet de Sûreté ?")) reinit(); }}>Réinitialiser la démo</Btn>}
        </div>
      </div>

      {flash && <Notice tone={flash.ok ? "emerald" : "red"}>{flash.msg}</Notice>}

      <div className="flex flex-wrap gap-1 border-b border-stone-200">
        {TABS.map(([id, l, Icon]) => (
          <button key={id} onClick={() => { if (id === "nouveau") setProduit(null); setTab(id); }} className={`flex items-center gap-1.5 text-xs px-3 py-2 border-b-2 ${tab === id ? "border-amber-600 text-amber-700 font-semibold" : "border-transparent text-stone-500 hover:text-stone-800"}`}>
            <Icon size={14} />{l}{id === "dossiers" && nbTraiter > 0 && <span className="bg-amber-600 text-white rounded-full px-1.5 text-[10px]">{nbTraiter}</span>}
          </button>
        ))}
      </div>

      {tab === "tableau" && <Tableau S={S} st={st} actor={actor} liste={liste} nbTraiter={nbTraiter} ouvrir={setDetail} aller={aller} ouvrirProduit={ouvrirProduit} act={act} />}
      {tab === "dossiers" && (
        <Card title="Dossiers de sûreté" subtitle={`${lignes.length} dossier(s) affiché(s)`}>
          <div className="grid sm:grid-cols-4 gap-2 mb-4">
            <div className="sm:col-span-2 relative"><Search size={14} className="absolute left-2.5 top-3 text-stone-400" /><input className={`${INPUT} pl-8`} placeholder="Rechercher (n° dossier, propriétaire, titre, structure, cadre)" value={filtre.q} onChange={(e) => setFiltre({ ...filtre, q: e.target.value })} /></div>
            <select className={INPUT} value={filtre.statut} onChange={(e) => setFiltre({ ...filtre, statut: e.target.value })}><option value="">Tous les statuts</option>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select>
            <select className={INPUT} value={filtre.cadre} onChange={(e) => setFiltre({ ...filtre, cadre: e.target.value })}><option value="">Tous les produits</option>{PRODUITS.map((p) => <option key={p.id} value={p.id}>{p.cadre}</option>)}</select>
            <label className="flex items-center gap-2 text-xs text-stone-600"><input type="checkbox" checked={filtre.mine} onChange={(e) => setFiltre({ ...filtre, mine: e.target.checked })} />À traiter par moi</label>
          </div>
          {lignes.length === 0 ? <Empty>Aucun dossier.</Empty> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <THead cols={["Dossier", "Cadre de l'opération", "Structure", "Propriétaire / débiteur", "Titre foncier", "Montant engagé", "Statut"]} />
              <tbody>{lignes.map((d) => (
                <tr key={d.id} className="border-b border-stone-100 hover:bg-stone-50 cursor-pointer" onClick={() => setDetail(d.id)}>
                  <td className="py-2 pr-3 font-mono text-xs">{d.id}</td>
                  <td className="py-2 pr-3"><Badge tone={ESPACES[d.espace]?.tone || "stone"}>{d.cadre}</Badge></td>
                  <td className="py-2 pr-3">{d.preteur.nom}</td>
                  <td className="py-2 pr-3">{d.emprunteur.nom}</td>
                  <td className="py-2 pr-3 font-mono text-xs">{d.titre.numero}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{fmtMontant(d.montant)}</td>
                  <td className="py-2 pr-3"><Badge tone={STATUTS[d.statut].tone}>{STATUTS[d.statut].l}</Badge></td>
                </tr>))}</tbody>
            </table></div>
          )}
        </Card>
      )}
      {tab === "registre" && <Registre st={st} ouvrir={setDetail} />}
      {tab === "nouveau" && peutCreer && <Assistant key={produit || "choix"} actor={actor} act={act} etat={st} produit={produit} choisir={setProduit} ouvrir={(id) => { setDetail(id); setTab("dossiers"); }} />}
      {tab === "journal" && (
        <Card title="Journal d'audit" subtitle="Chaîné par empreintes — chaque entrée mentionne le cadre de l'opération et la facturation du service rendu.">
          <div className="overflow-x-auto"><table className="w-full text-xs">
            <THead cols={["N°", "Horodatage", "Acteur", "Rôle", "Dossier", "Action — cadre — facturation", "Empreinte"]} />
            <tbody>{st.audit.slice(0, 300).map((e) => (
              <tr key={e.id} className="border-b border-stone-100 align-top"><td className="py-1.5 pr-3 font-mono">{e.id}</td><td className="py-1.5 pr-3 whitespace-nowrap">{e.ts}</td><td className="py-1.5 pr-3">{e.user}</td><td className="py-1.5 pr-3">{ROLES[e.role] ? ROLES[e.role].split(" (")[0] : e.role}</td><td className="py-1.5 pr-3 font-mono">{e.ref}</td><td className="py-1.5 pr-3">{e.action}</td><td className="py-1.5 font-mono text-stone-400">{e.hash}</td></tr>))}</tbody>
          </table></div>
        </Card>
      )}
      {dossier && <Detail d={dossier} st={st} actor={actor} act={act} exporter={exporter} fermer={() => setDetail(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------- Tableau de bord + cartes de produits
function CarteProduit({ titre, sous, tone = "amber", badge, onClick }) {
  const c = { amber: "border-amber-300 hover:bg-amber-50", indigo: "border-indigo-300 hover:bg-indigo-50", purple: "border-purple-300 hover:bg-purple-50", emerald: "border-emerald-300 hover:bg-emerald-50", red: "border-red-300 hover:bg-red-50", stone: "border-stone-300 hover:bg-stone-50" }[tone];
  return (
    <button onClick={onClick} className={`text-left bg-white border-l-4 border rounded-sm p-3 transition-colors ${c}`}>
      <div className="flex items-start justify-between gap-2"><div className="text-sm font-semibold leading-snug">{titre}</div>{badge != null && <span className="text-[10px] bg-stone-900 text-white rounded-full px-2 py-0.5">{badge}</span>}</div>
      {sous && <div className="text-[11px] text-stone-500 mt-1">{sous}</div>}
    </button>
  );
}

function Tableau({ S, st, actor, liste, nbTraiter, ouvrir, aller, ouvrirProduit, act }) {
  const rec = liste.slice(0, 6), espace = ESPACES[actor.espace];
  const n = (f) => liste.filter(f).length;
  const cartesAutres = {
    technicien_cadastre: [["Dossiers à contrôler", "Cadastre — cohérence parcelle / photos", "indigo", nbTraiter, { mine: true }], ["Compléments en attente", "Retour du déposant", "amber", n((d) => d.statut === "complement_demande"), { statut: "complement_demande" }], ["Faux signalés", "Alertes et rejets", "red", n((d) => d.statut === "rejete_faux"), { statut: "rejete_faux" }], ["Gels / sceaux actifs", "Registre des sûretés", "purple", n((d) => d.statut === "gage_actif"), { statut: "gage_actif" }]],
    technicien_conservation: [["Dossiers à contrôler", "Conservation foncière — situation juridique", "indigo", nbTraiter, { mine: true }], ["Compléments en attente", "Pièces à régulariser", "amber", n((d) => d.statut === "complement_demande"), { statut: "complement_demande" }], ["Faux signalés", "Alertes et rejets", "red", n((d) => d.statut === "rejete_faux"), { statut: "rejete_faux" }], ["Gels / sceaux actifs", "Parcelles verrouillées", "purple", n((d) => d.statut === "gage_actif"), { statut: "gage_actif" }]],
    magistrat: [["Procédures en cours", "Contentieux chez l'huissier", "red", n((d) => d.statut === "transmis_huissier"), { statut: "transmis_huissier" }], ["Faux signalés", "Dossiers rejetés", "red", n((d) => d.statut === "rejete_faux"), { statut: "rejete_faux" }], ["Ventes réalisées", "Adjudications", "stone", n((d) => d.statut === "realise"), { statut: "realise" }]],
    notaire: [["Gels / sceaux actifs", "Consultation du registre", "purple", n((d) => d.statut === "gage_actif"), { statut: "gage_actif" }], ["Mainlevées", "Parcelles libérées", "emerald", n((d) => d.statut === "mainlevee"), { statut: "mainlevee" }]],
    lecture: [["Tous les dossiers", "Consultation", "stone", liste.length, {}]],
  }[actor.role];
  return (
    <div className="space-y-5">
      {nbTraiter > 0 && <Notice tone="amber"><button className="underline" onClick={() => aller({ mine: true })}>{nbTraiter} dossier(s) attendent une action de votre part.</button></Notice>}
      <Card title={espace ? `Mes produits — ${espace.court}` : "Mes accès"} subtitle={espace && ESPACES[actor.espace] ? "Cliquez sur un produit pour ouvrir un nouveau dossier de sûreté pré-configuré (cadre de l'opération, champs de référence, facturation)." : "Accès rapides selon votre profil."}>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {espace && espace.produits.map((id) => { const p = PRODUIT(id), b = baremeProduit(id, 0); return <CarteProduit key={id} titre={p.label} sous={`${p.cadre} · frais de dossier dès ${fmtMontant(b.total)}`} tone={espace.tone} badge={n((d) => d.produit === id) || null} onClick={() => ouvrirProduit(id)} />; })}
          {actor.role === "huissier" && <CarteProduit titre="Conduite des enchères OHADA" sous="Dossiers contentieux transférés par les structures" tone="red" badge={n((d) => d.statut === "transmis_huissier") || null} onClick={() => aller({ statut: "transmis_huissier" })} />}
          {cartesAutres && cartesAutres.map(([t, s, tone, b, f]) => <CarteProduit key={t} titre={t} sous={s} tone={tone} badge={b} onClick={() => aller(f)} />)}
        </div>
      </Card>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="En contrôle" value={S.enControle} tone="indigo" sub="Cadastre + Conservation" onClick={() => aller({ statut: "en_controle" })} />
        <Stat label="Compléments" value={S.complements} tone="amber" sub="en attente du déposant" onClick={() => aller({ statut: "complement_demande" })} />
        <Stat label="Gels / sceaux actifs" value={S.actifs + S.autorises} tone="purple" sub={`dont ${S.autorises} sceau(x) à apposer`} onClick={() => aller({ statut: "gage_actif" })} />
        <Stat label="Contentieux" value={S.contentieux} tone="red" sub="chez l'huissier" onClick={() => aller({ statut: "transmis_huissier" })} />
        <Stat label="Mainlevées" value={S.mainlevees} tone="emerald" onClick={() => aller({ statut: "mainlevee" })} />
        <Stat label="Faux signalés" value={S.faux} tone="red" onClick={() => aller({ statut: "rejete_faux" })} />
        <Stat label="Engagements sécurisés" value={fmtMontant(S.engages)} sub="sous gel / sceau ou en contentieux" />
        <Stat label="Réalisés" value={S.realises} tone="stone" sub="vendus aux enchères" onClick={() => aller({ statut: "realise" })} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Répartition des dossiers par étape"><Anneau titre="Dossiers par étape" total={liste.length} parts={[
          { l: "En contrôle", v: n((d) => d.statut === "en_controle"), tone: "indigo" },
          { l: "Complément demandé", v: n((d) => d.statut === "complement_demande"), tone: "amber" },
          { l: "Validé / gel actif", v: n((d) => ["gage_autorise", "gage_actif"].includes(d.statut)), tone: "purple" },
          { l: "Mainlevée", v: n((d) => d.statut === "mainlevee"), tone: "emerald" },
          { l: "Contentieux / réalisé", v: n((d) => ["transmis_huissier", "realise"].includes(d.statut)), tone: "red" },
          { l: "Faux / déposé", v: n((d) => ["rejete_faux", "depose"].includes(d.statut)), tone: "stone" }]} /></Card>
        <Card title="Montants engagés par étape" subtitle="Montants déclarés des dossiers affichés">
          <Barres lignes={[
            { l: "En instruction", v: liste.filter((d) => ["en_controle", "complement_demande", "gage_autorise"].includes(d.statut)).reduce((t, d) => t + d.montant, 0), tone: "indigo" },
            { l: "Sous gel / sceau", v: liste.filter((d) => d.statut === "gage_actif").reduce((t, d) => t + d.montant, 0), tone: "purple" },
            { l: "En contentieux", v: liste.filter((d) => d.statut === "transmis_huissier").reduce((t, d) => t + d.montant, 0), tone: "red" },
            { l: "Libérés (mainlevée)", v: liste.filter((d) => d.statut === "mainlevee").reduce((t, d) => t + d.montant, 0), tone: "emerald" }]} /></Card>
      </div>
      <Card title="Circuit d'un dossier de sûreté" subtitle="Dépôt → scannage → contrôle Cadastre et Conservation → gel / sceau → mainlevée ou vente aux enchères (huissier)"><Circuit statut="" /></Card>
      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="Dossiers récents" className="lg:col-span-1">
          {rec.length === 0 ? <Empty>Aucun dossier.</Empty> : rec.map((d) => (
            <button key={d.id} onClick={() => ouvrir(d.id)} className="w-full text-left py-2 border-b border-stone-100 last:border-0 hover:bg-stone-50">
              <div className="flex justify-between gap-2"><span className="font-mono text-xs">{d.id}</span><Badge tone={STATUTS[d.statut].tone}>{STATUTS[d.statut].l}</Badge></div>
              <div className="text-xs text-stone-500 mt-0.5">{d.cadre} · {fmtMontant(d.montant)}</div>
            </button>))}
        </Card>
        <Card title="Facturation du service rendu" subtitle="Ventilation : 20 % Affaires foncières · 20 % DGID / Conservation foncière · 60 % opérateur" className="lg:col-span-2">
          <Facturation S={S} actor={actor} st={st} act={act} />
        </Card>
      </div>
    </div>
  );
}

function Facturation({ S, actor, st, act }) {
  const mesForfait = st.forfaits?.[actor.compteId];
  const peut = can(actor.role, "forfait");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3"><div className="border border-stone-200 rounded-sm p-3"><div className="text-xs font-mono text-stone-500">SERVICES FACTURÉS</div><div className="font-semibold text-lg">{fmtMontant(S.fraisTotal)}</div></div><div className="border border-stone-200 rounded-sm p-3"><div className="text-xs font-mono text-stone-500">DONT OPÉRATEUR</div><div className="font-semibold text-lg">{fmtMontant(S.fraisOperateur)}</div></div></div>
      <div className="overflow-x-auto"><table className="w-full text-xs">
        <THead cols={["Tranche d'engagement / montant", ...Object.values(FAMILLES).map((f) => f.l.split(" (")[0].split(",")[0])]} />
        <tbody>{TRANCHES.map((t) => <tr key={t.label} className="border-b border-stone-100"><td className="py-1.5 pr-3">{t.label}</td>{Object.values(FAMILLES).map((f) => <td key={f.l} className="py-1.5 pr-3 whitespace-nowrap">{fmtNombre(Math.round((t.base * f.coef) / 1000) * 1000)}</td>)}</tr>)}</tbody>
      </table></div>
      <div className="text-[11px] text-stone-400">Frais de dossier en FCFA selon la famille de produit — base 100 000 FCFA pour les opérations standard. Barème indicatif, à valider.</div>
      <div><div className="text-xs font-mono text-stone-500 mb-1.5">SERVICES ADDITIONNELS</div>
        <div className="grid sm:grid-cols-2 gap-x-6 text-xs">{Object.values(SERVICES).map((s) => <div key={s.l} className="flex justify-between gap-3 py-1 border-b border-stone-100"><span>{s.l}</span><span className="whitespace-nowrap">{fmtNombre(s.montant)}</span></div>)}</div></div>
      <div><div className="text-xs font-mono text-stone-500 mb-1.5">FORFAITS RÉCURRENTS (STRUCTURES À FORT VOLUME)</div>
        <div className="grid sm:grid-cols-3 gap-2">{FORFAITS.map((f) => (
          <div key={f.id} className={`border rounded-sm p-3 text-xs ${mesForfait?.formule === f.id ? "border-emerald-400 bg-emerald-50" : "border-stone-200"}`}>
            <div className="font-semibold text-sm">{f.l}</div><div>{fmtMontant(f.montant)}</div><div className="text-stone-500">{f.incl}</div>
            {peut && <Btn kind={mesForfait?.formule === f.id ? "outline" : "dark"} className="mt-2" onClick={() => act("forfait", { formule: f.id }, `${f.l} souscrit.`)}>{mesForfait?.formule === f.id ? "Souscrit ✓" : "Souscrire"}</Btn>}
          </div>))}</div></div>
    </div>
  );
}

function Registre({ st, ouvrir }) {
  const l = st.dossiers.filter((d) => d.sceau);
  return (
    <Card title="Registre des sûretés" subtitle="Gels et sceaux posés — cadre de l'opération pour chaque parcelle (complément du registre Sécuri-Gage Foncier).">
      {l.length === 0 ? <Empty>Aucun gel / sceau posé.</Empty> : (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <THead cols={["Sceau", "Type", "Titre foncier", "Cadre de l'opération", "Créancier / structure", "Montant engagé", "Situation"]} />
          <tbody>{l.map((d) => (
            <tr key={d.id} className="border-b border-stone-100 hover:bg-stone-50 cursor-pointer" onClick={() => ouvrir(d.id)}>
              <td className="py-2 pr-3 font-mono text-xs">{d.sceau.numero}<div className="text-stone-400">{fmtDate(d.sceau.date)}</div></td>
              <td className="py-2 pr-3 text-xs">{d.sceau.type}</td>
              <td className="py-2 pr-3 font-mono text-xs">{d.titre.numero}</td>
              <td className="py-2 pr-3"><Badge tone={ESPACES[d.espace]?.tone || "stone"}>{d.cadre}</Badge></td>
              <td className="py-2 pr-3">{d.preteur.nom}</td>
              <td className="py-2 pr-3 whitespace-nowrap">{fmtMontant(d.montant)}</td>
              <td className="py-2"><Badge tone={STATUTS[d.statut].tone}>{["gage_actif"].includes(d.statut) ? "Parcelle verrouillée" : STATUTS[d.statut].l}</Badge></td>
            </tr>))}</tbody>
        </table></div>)}
    </Card>
  );
}

// ---------------------------------------------------------------- Assistant de dépôt en 3 étapes
function Assistant({ actor, act, etat, produit, choisir, ouvrir }) {
  const espace = ESPACES[actor.espace];
  const [etape, setEtape] = useState(1);
  const [f, setF] = useState(() => VIDE(produit));
  const [id, setId] = useState(null);
  const [recherche, setRecherche] = useState(null);
  const [enAnalyse, setEnAnalyse] = useState(false);
  const manuel = useRef(false);
  const prod = produit ? PRODUIT(produit) : null;

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setE = (k, v) => setF((x) => ({ ...x, emprunteur: { ...x.emprunteur, [k]: v } }));
  const setT = (k, v) => { if (["bati", "niveaux", "emprise", "standing", "etat"].includes(k)) manuel.current = true; setF((x) => ({ ...x, titre: { ...x.titre, [k]: v } })); };
  const setR = (k, v) => setF((x) => ({ ...x, references: { ...x.references, [k]: v } }));
  const est = estimer(f.titre);
  const cov = est && Number(f.montant) > 0 ? evaluerCouverture(f.montant, est) : null;
  const bar = prod && Number(f.montant) > 0 ? baremeProduit(prod.id, f.montant) : null;
  const pieces = prod ? PIECES(prod.id) : [];
  const dossier = id ? etat.dossiers.find((d) => d.id === id) : null;

  // Analyse automatique des photos (locale par défaut ; API vision si configurée)
  const cle = JSON.stringify(f.photos.map((p) => [p.nom, p.vue, (p.data || "").length]));
  useEffect(() => {
    if (!f.photos.length) { setF((x) => (x.analyse ? { ...x, analyse: null } : x)); return undefined; }
    let vivant = true;
    setEnAnalyse(true);
    const t = setTimeout(async () => {
      const an = await analyserPhotos(f.photos, { bati: f.titre.bati, niveaux: f.titre.niveaux });
      if (!vivant) return;
      setEnAnalyse(false);
      setF((x) => {
        const n = { ...x, analyse: an };
        if (!manuel.current) {
          const sup = Number(x.titre.superficie) || 0;
          if (an.type === "terrain_nu") n.titre = { ...x.titre, bati: false };
          else n.titre = { ...x.titre, bati: true, niveaux: String(an.niveaux || 1), etat: an.etat || x.titre.etat, emprise: x.titre.emprise || (sup ? String(Math.round(sup * (an.type === "immeuble" ? 0.45 : 0.3))) : "") };
        }
        return n;
      });
    }, 1300);
    return () => { vivant = false; clearTimeout(t); };
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps

  const chercher = () => {
    const t = lireTitre(f.titre.numero);
    setRecherche(t ? { ok: true, t } : { ok: false });
    if (t) setF((x) => ({ ...x, titre: { ...x.titre, numero: t.numero, superficie: String(t.superficie), zone: t.zone || x.titre.zone } }));
  };
  const deposer = () => {
    const r = act("creer", { ...f, montant: Number(f.montant) });
    if (r.ok) { setId(r.data.id); setEtape(2); }
  };

  if (!prod) {
    return (
      <Card title="Nouveau dossier de sûreté" subtitle="Choisissez le produit ou le service : le cadre de l'opération, les champs de référence et la facturation s'adaptent.">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{espace.produits.map((p) => <CarteProduit key={p} titre={PRODUIT(p).label} sous={PRODUIT(p).cadre} tone={espace.tone} onClick={() => choisir(p)} />)}</div>
      </Card>
    );
  }
  const Etapes = () => (
    <div className="flex items-center gap-2 text-xs font-mono">{["1 · Dossier & estimation", "2 · Scannage & contrôle", "3 · Décision technique"].map((l, i) => (
      <div key={l} className={`flex-1 px-3 py-2 rounded-sm border ${etape === i + 1 ? "border-amber-600 bg-amber-50 text-amber-800" : etape > i + 1 ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-stone-200 text-stone-400"}`}>{l}</div>))}</div>
  );
  return (
    <div className="space-y-4">
      <div className="bg-stone-900 text-white rounded-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div><div className="text-[10px] font-mono text-amber-400 uppercase">Produit sélectionné</div><div className="font-semibold">{prod.label}</div><div className="text-xs text-stone-300 mt-0.5">{prod.desc}</div></div>
        <div className="text-right"><Badge tone="amber">{prod.cadre}</Badge><div className="text-xs text-stone-300 mt-1.5">Frais de service : {bar ? <b className="text-amber-400">{fmtMontant(bar.total)}</b> : "selon le montant"}{bar && <span> — tranche {bar.tranche}</span>}</div></div>
      </div>
      <Etapes />
      {etape === 1 && (
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <Card title="Propriétaire / débiteur et engagement">
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="NOM / RAISON SOCIALE DU PROPRIÉTAIRE"><input className={INPUT} value={f.emprunteur.nom} onChange={(e) => setE("nom", e.target.value)} /></Field>
                <Field label="PIÈCE D'IDENTITÉ / RCCM"><input className={INPUT} value={f.emprunteur.piece} onChange={(e) => setE("piece", e.target.value)} /></Field>
                <Field label="TÉLÉPHONE"><input className={INPUT} value={f.emprunteur.telephone} onChange={(e) => setE("telephone", e.target.value)} /></Field>
                <Field label={prod.montantLabel.toUpperCase()}><input className={INPUT} inputMode="numeric" value={f.montant} onChange={(e) => set("montant", e.target.value.replace(/\D/g, ""))} /></Field>
              </div>
            </Card>
            <Card title="Références propres au produit" subtitle={`Cadre : ${prod.cadre}`}>
              <div className="grid sm:grid-cols-2 gap-3">{prod.refs.map((r) => (
                <Field key={r.k} label={r.l.toUpperCase()}>{r.options
                  ? <select className={INPUT} value={f.references[r.k] || ""} onChange={(e) => setR(r.k, e.target.value)}><option value="">— Choisir —</option>{r.options.map((o) => <option key={o}>{o}</option>)}</select>
                  : <input type={r.type === "date" ? "date" : "text"} className={INPUT} value={f.references[r.k] || ""} onChange={(e) => setR(r.k, e.target.value)} />}</Field>))}</div>
            </Card>
            <Card title="Parcelle">
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="RÉFÉRENCE DU TITRE FONCIER" hint="Recherche dans les titres de la Conservation foncière (même navigateur).">
                  <div className="flex gap-2"><input className={INPUT} value={f.titre.numero} onChange={(e) => setT("numero", e.target.value)} /><Btn kind="outline" onClick={chercher} disabled={!f.titre.numero.trim()}>Rechercher</Btn></div>
                </Field>
                <Field label="SUPERFICIE (M²)"><input className={INPUT} inputMode="numeric" value={f.titre.superficie} onChange={(e) => setT("superficie", e.target.value.replace(/\D/g, ""))} /></Field>
                <Field label="ZONE / LOCALISATION"><select className={INPUT} value={f.titre.zone} onChange={(e) => setT("zone", e.target.value)}><option value="">— Choisir —</option>{ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}</select></Field>
                <Field label="NATURE / STATUT FONCIER DÉCLARÉ"><select className={INPUT} value={f.titre.usage} onChange={(e) => setT("usage", e.target.value)}>{Object.entries(USAGES).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Field>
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
            <Card title="Photos de la parcelle" subtitle="Plusieurs vues : ensemble, façade, bâtiment, clôture, accès… (au moins une, 8 maximum). Elles sont analysées automatiquement.">
              <Photos photos={f.photos} onChange={(l) => set("photos", l)} />
              {f.photos.length > 0 && <Analyse an={f.analyse} enCours={enAnalyse} declare={f.titre} />}
            </Card>
            <Card title="Pièces du dossier" subtitle="Pièces simulées en démonstration — cochez les pièces jointes." actions={<Btn kind="outline" onClick={() => set("pieces", Object.fromEntries(pieces.map((p) => [p.k, true])))}>Tout joindre (démo)</Btn>}>
              <div className="grid sm:grid-cols-2 gap-2">{pieces.map((p) => (
                <label key={p.k} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!f.pieces[p.k]} onChange={(e) => set("pieces", { ...f.pieces, [p.k]: e.target.checked })} />{p.l}{p.o ? "" : " (facultatif)"}</label>))}</div>
            </Card>
          </div>
          <div className="space-y-4">
            <Card title="Valeur nette du bien" subtitle={est ? `Terrain à ${fmtNombre(est.prixM2)} FCFA/m² dans la zone${est.bati ? " + construction" : ""} (indicatif)` : "Renseignez zone et superficie (et la photo)"}>
              {est ? (
                <div className="space-y-3">
                  <SchemaParcelle titre={f.titre} est={est} />
                  <div className="space-y-2">
                    {[["max", "Prix maximal"], ["moyen", "Prix moyen (repère indicatif)"], ["rapide", "Prix maximal pour vendre rapidement"]].map(([k, l]) => (
                      <div key={k} className={`flex justify-between items-baseline border rounded-sm px-3 py-2 ${k === "moyen" ? "border-amber-500 bg-amber-50" : "border-stone-200"}`}>
                        <div className="text-xs">{l}</div><div className="font-semibold">{fmtMontant(est[k])}</div></div>))}
                  </div>
                  <EchelleValeur est={est} montant={f.montant} />
                  {cov && <div className="text-xs text-stone-600">Le montant déclaré représente {Math.round(cov.ratioMoyen * 100)} % du prix moyen et {Math.round(cov.ratioRapide * 100)} % du prix de vente rapide.</div>}
                  {cov?.surRapide && <Notice tone="red">⚠ Le montant déclaré dépasse la valeur de réalisation rapide du bien ({fmtMontant(est.rapide)}) : en cas de réalisation, un solde pourrait rester non couvert. Information — la décision appartient à la structure.</Notice>}
                </div>) : <Empty>Estimation à 3 niveaux en attente.</Empty>}
            </Card>
            <Card title="Facturation du service rendu" subtitle={bar ? `${bar.famille} — tranche ${bar.tranche}` : "Selon la tranche d'engagement / montant"}>
              {bar ? (
                <div className="text-xs space-y-1">
                  <div className="flex justify-between"><span>Affaires foncières (20 %)</span><span>{fmtMontant(bar.affaires)}</span></div>
                  <div className="flex justify-between"><span>DGID / Conservation foncière (20 %)</span><span>{fmtMontant(bar.dgid)}</span></div>
                  <div className="flex justify-between"><span>Opérateur de la plateforme (60 %)</span><span>{fmtMontant(bar.operateur)}</span></div>
                  <div className="flex justify-between font-semibold border-t border-stone-200 pt-1.5"><span>Frais de dossier</span><span>{fmtMontant(bar.total)}</span></div>
                  <div className="text-[11px] text-stone-500 pt-1">+ contrôle préalable ({fmtNombre(SERVICES.controle_prealable.montant)}) et adossement ({fmtNombre(SERVICES.adossement.montant)}) au dépôt ; gel / sceau ({fmtNombre(SERVICES.gel.montant)}), mainlevée ({fmtNombre(SERVICES.mainlevee.montant)}) et contentieux ({fmtNombre(SERVICES.contentieux.montant)}) selon les actes.</div>
                </div>) : <Empty>Saisissez le montant.</Empty>}
            </Card>
            <Btn className="w-full py-3" onClick={deposer}>Déposer et lancer le scannage →</Btn>
          </div>
        </div>
      )}
      {etape === 2 && dossier && <Scan d={dossier} pieces={pieces} act={act} fini={() => setEtape(3)} />}
      {etape === 3 && dossier && (
        <Card title={`Décision technique — ${dossier.id}`} subtitle="Les techniciens du Cadastre et de la Conservation foncière examinent le dossier ; cette page se met à jour automatiquement.">
          <Controles d={dossier} /><Coherence d={dossier} />
          <div className="mt-4"><Btn kind="dark" onClick={() => ouvrir(dossier.id)}>Ouvrir le dossier complet</Btn></div>
        </Card>
      )}
    </div>
  );
}

function Analyse({ an, enCours, declare }) {
  if (enCours || !an) return <div className="mt-3 border border-amber-200 bg-amber-50 rounded-sm p-3 text-xs text-amber-800 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-amber-600 animate-pulse" />Analyse des photos en cours…</div>;
  const A = an.amenagement || {};
  return (
    <div className="mt-3 border border-stone-200 rounded-sm p-3 text-xs space-y-2">
      <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-stone-500">CONSTAT PAR ANALYSE DES IMAGES</span><Badge tone="indigo">{an.source}</Badge><Badge tone="stone">confiance {Math.round((an.confiance || 0) * 100)} %</Badge></div>
      <div className="text-sm"><b>{TYPES_BIEN_LABEL[an.type]}</b>{an.niveaux ? ` — environ ${an.niveaux} niveau(x)` : ""}{an.etat ? ` — ${ETATS[an.etat]?.[0].toLowerCase()}` : ""}</div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {[["Clôture", A.cloture ? "oui" : "non"], ["Voie d'accès", A.voieAcces ? "oui" : "non"], ["Bâtisse", A.batisse ? "oui" : "non"], ["Finition", A.finition], ["Vétusté", A.vetuste]].map(([k, v]) => <div key={k} className="border border-stone-100 bg-stone-50 rounded-sm px-2 py-1"><div className="text-stone-400">{k}</div><div>{v}</div></div>)}
      </div>
      {(an.type === "terrain_nu") === !!declare.bati && <Notice tone="red">Discordance : la parcelle est déclarée {declare.bati ? "bâtie" : "nue"} mais les photos montrent {TYPES_BIEN_LABEL[an.type].toLowerCase()}. Corrigez la déclaration ou ajoutez les bonnes vues.</Notice>}
      <div className="text-stone-400">Les champs « bâtie / niveaux / état » sont pré-remplis d'après ce constat et restent modifiables.</div>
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
      if (d.statut === "depose") act("soumettre", { id: d.id, ctx: { titre: lireTitre(d.titre.numero) } });
      const t = setTimeout(fini, 900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = pieces.length + 1, seuil = (i) => ((i + 1) / (n + 2)) * 100;
  const phase = p < 100 ? (p < seuil(n - 1) ? "Scannage des pièces et des photos…" : p < seuil(n) ? "Transmission au Cadastre…" : "Transmission à la Conservation foncière…") : "Dossier transmis — contrôles de cohérence lancés, accusé de réception émis";
  const lignes = [...pieces.map((x) => x.l), `${d.photos.length} photo(s) de la parcelle`];
  return (
    <Card title={`Scannage et transmission — ${d.id}`} subtitle="Pièces, photos et références sont analysées puis transmises simultanément aux techniciens du Cadastre et de la Conservation foncière.">
      <div className="space-y-3">
        <div className="h-3 bg-stone-200 rounded-sm overflow-hidden"><div className="h-full bg-amber-600 transition-all" style={{ width: `${p}%` }} /></div>
        <div className="flex justify-between text-xs"><span className="text-stone-600">{phase}</span><span className="font-mono">{Math.round(p)} %</span></div>
        <div className="grid sm:grid-cols-2 gap-1.5">{lignes.map((l, i) => (
          <div key={l} className="flex items-center gap-2 text-xs"><span className={`w-2 h-2 rounded-full ${p >= seuil(i) ? "bg-emerald-600" : p >= seuil(i) - 8 ? "bg-amber-500 animate-pulse" : "bg-stone-300"}`} /><span className={p >= seuil(i) ? "text-stone-700" : "text-stone-400"}>{l}</span></div>))}</div>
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
      {d.statut === "gage_autorise" && <Notice tone="emerald">✓ Dossier conforme — le gel / sceau est autorisé et peut être apposé.</Notice>}
      {d.statut === "rejete_faux" && <Notice tone="red">✗ Faux signalé par {d.signalement.par} : {d.signalement.motif}</Notice>}
      {d.statut === "complement_demande" && <Notice tone="amber">Des compléments sont demandés — voir le dossier pour la liste détaillée.</Notice>}
    </div>
  );
}

function Coherence({ d }) {
  if (!d.coherence?.length) return null;
  const al = d.coherence.filter((c) => c.s === "alerte").length;
  return (
    <div className="mt-4"><div className="text-xs font-mono text-stone-500 mb-1.5">CONTRÔLES DE COHÉRENCE ET CONFORMITÉ AML — {al ? `${al} ALERTE(S)` : "AUCUNE ALERTE"}</div>
      <div className="space-y-1">{d.coherence.map((c) => { const [tone, lib] = ETIQ[c.s]; return <div key={c.k} className="flex gap-2 text-xs items-start"><Badge tone={tone} className="shrink-0 w-24 text-center">{lib}</Badge><div><span className="font-semibold">{c.l}</span> — <span className="text-stone-600">{c.detail}</span></div></div>; })}</div></div>
  );
}

// ---------------------------------------------------------------- Photos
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
        ok({ nom: file.name, vue: "Vue d'ensemble", data: c.toDataURL("image/jpeg", 0.65) });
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
      <div className="flex flex-wrap gap-3">
        {photos.map((x, i) => (
          <div key={i} className="relative w-32">
            <img src={x.data} alt={x.nom} className="h-20 w-32 object-cover border border-stone-200 rounded-sm" />
            <button type="button" onClick={() => onChange(photos.filter((_, j) => j !== i))} className="absolute -top-2 -right-2 bg-red-700 text-white rounded-full w-5 h-5 text-xs leading-5" aria-label="Retirer la photo">×</button>
            <select className="w-full mt-1 border border-stone-300 rounded-sm text-[11px] px-1 py-1 bg-white" value={x.vue} onChange={(e) => onChange(photos.map((p, j) => (j === i ? { ...p, vue: e.target.value } : p)))} aria-label="Légende / vue">{VUES.map((v) => <option key={v}>{v}</option>)}</select>
          </div>))}
        {photos.length < 8 && (
          <label className="h-20 w-32 border border-dashed border-stone-400 rounded-sm flex flex-col items-center justify-center text-xs text-stone-500 hover:border-amber-600 cursor-pointer">
            <span className="text-xl leading-none">+</span>Ajouter
            <input type="file" accept="image/*" multiple className="hidden" onChange={ajouter} /></label>)}
      </div>
      {msg && <Notice tone="red">{msg}</Notice>}
      <div className="text-[11px] text-stone-400">{photos.length} photo(s). Les images sont réduites automatiquement avant l'envoi.</div>
    </div>
  );
}

// ---------------------------------------------------------------- Fiche dossier
function Detail({ d, st, actor, act, exporter, fermer }) {
  const [sub, setSub] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [v, setV] = useState({});
  const sv = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const ouvrir = (k, init = {}) => { setV(init); setSub(k); };
  const ferme = () => setSub(null);
  const go = (name, payload, msg) => { const r = act(name, { id: d.id, ...payload }, msg); if (r.ok) ferme(); };
  const role = actor.role, prod = PRODUIT(d.produit), propre = d.preteur.compteId === actor.compteId && (role === "preteur" || role === "huissier");
  const pending = (poste) => d.controles?.[poste]?.statut === "en_attente" && d.statut === "en_controle";
  const postes = ["cadastre", "conservation"].filter((p) => pending(p) && ((role === "technicien_cadastre" && p === "cadastre") || (role === "technicien_conservation" && (p === "conservation" || actor.both))));
  const c = d.contentieux, tf = totalFacture(d);
  const adj = sub === "adjuger" && Number(v.prix) > 0 ? calculAdjudication(d, v.prix) : null;

  const pied = (
    <>
      <Btn kind="outline" onClick={fermer}>Fermer</Btn>
      <Btn kind="outline" onClick={() => exporter(d)}>Exporter le rapport probant</Btn>
      {propre && (<>
        {d.statut === "depose" && <Btn onClick={() => go("soumettre", { ctx: { titre: lireTitre(d.titre.numero) } }, "Dossier transmis aux techniciens.")}>Transmettre aux techniciens</Btn>}
        {d.statut === "complement_demande" && <Btn onClick={() => ouvrir("repondre")}>Répondre au complément</Btn>}
        {d.statut === "gage_autorise" && <Btn kind="success" onClick={() => go("sceller", {}, "Gel / sceau apposé — le bien est verrouillé.")}>Apposer le gel / sceau</Btn>}
        {d.statut === "gage_actif" && (<>
          <Btn kind="success" onClick={() => ouvrir("mainlevee", { ref: "" })}>Mainlevée (engagement réglé)</Btn>
          <Btn kind="danger" onClick={() => ouvrir("defaut", { sommeDue: "", motif: "", huissier: "" })}>Défaillance / exécution → huissier</Btn>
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
        <div className="flex flex-wrap items-center gap-2 mb-4"><Badge tone={STATUTS[d.statut].tone}>{STATUTS[d.statut].l}</Badge><Badge tone={ESPACES[d.espace]?.tone || "stone"}>{d.cadre}</Badge>{d.statut === "gage_actif" && <Badge tone="purple">Parcelle verrouillée</Badge>}{c?.suspendu && <Badge tone="amber">Procédure suspendue</Badge>}</div>
        <div className="mb-4"><Circuit statut={d.statut} /></div>
        {d.photos?.length > 0 && <div className="mb-4"><div className="text-xs font-mono text-stone-500 mb-1.5">PHOTOS DE LA PARCELLE</div><div className="flex flex-wrap gap-2">{d.photos.map((x, i) => <button key={i} onClick={() => setZoom(x)} className="text-left"><img src={x.data} alt={x.nom} className="h-24 w-32 object-cover border border-stone-200 rounded-sm" /><div className="text-[10px] text-stone-500 mt-0.5">{x.vue}</div></button>)}</div></div>}
        <div className="grid lg:grid-cols-2 gap-x-8 gap-y-4">
          <div>
            <Kv k="PRODUIT">{prod?.label}</Kv>
            <Kv k="CADRE">{d.cadre}</Kv>
            <Kv k="STRUCTURE">{d.preteur.nom}</Kv>
            <Kv k="PROPRIÉTAIRE">{d.emprunteur.nom} <span className="text-stone-400">({d.emprunteur.piece})</span></Kv>
            <Kv k={(prod?.montantLabel || "MONTANT").replace(" (FCFA)", "").toUpperCase().slice(0, 22)}>{fmtMontant(d.montant)}</Kv>
            {prod?.refs.map((r) => <Kv key={r.k} k={r.l.toUpperCase().slice(0, 22)}>{d.references?.[r.k] || "—"}</Kv>)}
            <Kv k="TITRE FONCIER"><span className="font-mono">{d.titre.numero}</span></Kv>
            <Kv k="BIEN">{d.titre.localisation} — {fmtNombre(d.titre.superficie)} m² — {USAGES[d.titre.usage]?.[0]}{d.titre.bati ? ` — bâti : ${d.titre.niveaux} niveau(x), ${fmtNombre(d.titre.emprise)} m² d'emprise` : ""}</Kv>
            <Kv k="DÉPOSÉ LE">{fmtDate(d.creeLe)}{d.accuse && <span className="text-stone-400"> · accusé {d.accuse}</span>}</Kv>
            <div className="mt-4"><SchemaParcelle titre={d.titre} est={d.estimation} /></div>
            <div className="mt-2 text-xs font-mono text-stone-500 mb-1.5">VALEUR NETTE DU BIEN — 3 NIVEAUX</div>
            <div className="grid grid-cols-3 gap-2 text-xs">{[["Prix maximal", d.estimation.max], ["Prix moyen", d.estimation.moyen], ["Vente rapide", d.estimation.rapide]].map(([l, x]) => <div key={l} className="border border-stone-200 rounded-sm p-2"><div className="text-stone-500">{l}</div><div className="font-semibold">{fmtMontant(x)}</div></div>)}</div>
            {d.couverture?.surRapide && <Notice tone="red" className="mt-2">⚠ Au dépôt, le montant déclaré dépassait la valeur de réalisation rapide du bien ({fmtMontant(d.estimation.rapide)}).</Notice>}
            {d.analyse && <div className="mt-4 text-xs"><div className="font-mono text-stone-500 mb-1">ANALYSE DES IMAGES ({d.analyse.source})</div><b>{TYPES_BIEN_LABEL[d.analyse.type]}</b>{d.analyse.niveaux ? `, ~${d.analyse.niveaux} niveau(x)` : ""} — confiance {Math.round((d.analyse.confiance || 0) * 100)} %</div>}
            <div className="mt-4 text-xs font-mono text-stone-500 mb-1.5">FACTURATION DU SERVICE RENDU</div>
            <div className="text-xs space-y-0.5">
              <div className="flex justify-between gap-3"><span>Frais de dossier ({d.frais.tranche})</span><span>{fmtMontant(d.frais.total)}</span></div>
              {d.services.map((s, i) => <div key={i} className="flex justify-between gap-3 text-stone-600"><span>{s.libelle}</span><span>{fmtMontant(s.total)}</span></div>)}
              <div className="flex justify-between font-semibold border-t border-stone-200 pt-1"><span>Total</span><span>{fmtMontant(tf.total)}</span></div>
              <div className="text-[11px] text-stone-500">Affaires foncières {fmtMontant(tf.affaires)} · DGID / Conservation {fmtMontant(tf.dgid)} · opérateur {fmtMontant(tf.operateur)}</div>
            </div>
          </div>
          <div className="space-y-4">
            {d.controles && <div><div className="text-xs font-mono text-stone-500 mb-1.5">CONTRÔLE TECHNIQUE</div><Controles d={d} /><Coherence d={d} /></div>}
            {d.complements.length > 0 && <div><div className="text-xs font-mono text-stone-500 mb-1.5">DEMANDES DE COMPLÉMENT</div>{d.complements.map((x) => (
              <div key={x.id} className="border border-amber-200 bg-amber-50 rounded-sm p-3 text-xs mb-2"><div className="font-semibold">{x.poste === "cadastre" ? "Cadastre" : "Conservation foncière"} — {x.par} — {x.date}</div><ul className="list-disc ml-4 mt-1">{x.items.map((i) => <li key={i}>{i}</li>)}</ul>{x.motif && <div className="mt-1 text-stone-600">Motif : {x.motif}</div>}{x.reponse && <div className="mt-1 text-emerald-800">Réponse ({x.reponse.date}) : {x.reponse.texte}</div>}</div>))}</div>}
            {d.sceau && <div><div className="text-xs font-mono text-stone-500 mb-1.5">GEL / SCEAU NUMÉRIQUE</div><div className="border border-purple-200 bg-purple-50 rounded-sm p-3 text-xs"><div><b>{d.sceau.type}</b></div><div className="font-mono">{d.sceau.numero}</div><div>Apposé le {fmtDate(d.sceau.date)} · empreinte <span className="font-mono">{d.sceau.empreinte}</span></div>{["mainlevee", "realise"].includes(d.statut) ? <div className="text-emerald-800 mt-1">Sceau levé — parcelle libérée{d.mainlevee ? ` (mainlevée du ${fmtDate(d.mainlevee.date)}, réf. ${d.mainlevee.ref})` : ""}.</div> : <div className="mt-1">Parcelle verrouillée : toute cession ou prise de garantie concurrente est bloquée tant que le gel n'est pas levé.</div>}</div></div>}
            {c && <div><div className="text-xs font-mono text-stone-500 mb-1.5">CONTENTIEUX — VENTE AUX ENCHÈRES CONFORME OHADA</div>
              <div className="border border-red-200 bg-red-50 rounded-sm p-3 text-xs space-y-1">
                <div>Somme restant due (déclarée) : <b>{fmtMontant(c.sommeDue)}</b> — huissier : {c.huissier}</div>
                {c.motif && <div>Motif : {c.motif}</div>}
                <div>Étape : <b>{ETAPES_VENTE[c.etape]}</b>{c.commandementLe && ` (commandement du ${fmtDate(c.commandementLe)}, délai ${DELAI_COMMANDEMENT_JOURS} j)`}</div>
                {c.vente && <div>Vente : {fmtDate(c.vente.date)} — {c.vente.lieu} — mise à prix {fmtMontant(c.vente.miseAPrix)}</div>}
                {c.suspendu && <div className="text-amber-800">Suspendue par {c.suspendu.par} : {c.suspendu.motif}</div>}
              </div></div>}
            {d.resultat && <div><div className="text-xs font-mono text-stone-500 mb-1.5">RÉSULTAT DE L'ADJUDICATION</div>
              <div className="border border-stone-300 rounded-sm p-3 text-xs space-y-1">
                <Cascade r={d.resultat} />
                <div className="flex justify-between"><span>Prix d'adjudication ({d.resultat.adjudicataire})</span><span>{fmtMontant(d.resultat.prix)}</span></div>
                <div className="flex justify-between"><span>− Frais de vente</span><span>{fmtMontant(d.resultat.frais)}</span></div>
                <div className="flex justify-between"><span>− Somme due payée au créancier</span><span>{fmtMontant(d.resultat.payeCreancier)}</span></div>
                <div className={`flex justify-between font-semibold border-t border-stone-200 pt-1 ${d.resultat.reliquat > 0 ? "text-emerald-800" : ""}`}><span>Reliquat revenant au propriétaire</span><span>{fmtMontant(d.resultat.reliquat)}</span></div>
                {d.resultat.soldeNonCouvert > 0 && <div className="flex justify-between font-semibold text-red-800"><span>Solde non couvert (reste dû au créancier)</span><span>{fmtMontant(d.resultat.soldeNonCouvert)}</span></div>}
              </div></div>}
            {d.signalement && <Notice tone="red">Faux signalé le {d.signalement.date} par {d.signalement.par} : {d.signalement.motif}</Notice>}
          </div>
        </div>
        <div className="mt-5"><div className="text-xs font-mono text-stone-500 mb-1.5">HISTORIQUE</div>
          <div className="space-y-1">{[...d.historique].reverse().map((h, i) => <div key={i} className="text-xs flex gap-3"><span className="font-mono text-stone-400 whitespace-nowrap">{h.ts}</span><span className="text-stone-500 w-40 shrink-0">{h.par}</span><span>{h.note}</span></div>)}</div></div>
      </Modal>

      {zoom && <Modal title={`${zoom.vue} — ${zoom.nom}`} onClose={() => setZoom(null)}><img src={zoom.data} alt={zoom.nom} className="w-full rounded-sm" /></Modal>}
      {sub === "controle" && (
        <Modal title={`Instruction — ${v.poste === "cadastre" ? "Cadastre" : "Conservation foncière"}`} onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind={v.decision === "faux" ? "danger" : "primary"} onClick={() => go("controle", { poste: v.poste, decision: v.decision, motif: v.motif, items: v.decision === "complement" ? String(v.items || "").split("\n") : [] }, "Décision enregistrée.")}>Valider la décision</Btn></>}>
          <div className="space-y-3">
            <Field label="DÉCISION"><select className={INPUT} value={v.decision} onChange={(e) => sv("decision", e.target.value)}><option value="valide">Validation — dossier conforme</option><option value="complement">Demander un complément</option><option value="faux">Alerte — faux document</option></select></Field>
            {v.decision === "complement" && <Field label="DOCUMENTS ATTENDUS AVANT RE-SOUMISSION (UN PAR LIGNE)"><textarea className={INPUT} rows={4} value={v.items} onChange={(e) => sv("items", e.target.value)} placeholder={"Certificat de non-opposition de moins de 3 mois\nPV de bornage signé"} /></Field>}
            <Field label={v.decision === "faux" ? "FAUX CONSTATÉ (OBLIGATOIRE)" : "OBSERVATION / MOTIF PRÉCIS"}><textarea className={INPUT} rows={3} value={v.motif} onChange={(e) => sv("motif", e.target.value)} /></Field>
            {v.decision === "faux" && <Notice tone="red">Le dossier sera rejeté, le compteur « Faux signalés » mis à jour et le signalement journalisé. Décision définitive pour ce dossier.</Notice>}
          </div>
        </Modal>)}
      {sub === "repondre" && <Modal title="Répondre à la demande de complément" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn onClick={() => go("repondre", { texte: v.texte }, "Complément transmis.")}>Re-soumettre</Btn></>}><Field label="PIÈCES FOURNIES / RÉGULARISATIONS"><textarea className={INPUT} rows={4} value={v.texte || ""} onChange={(e) => sv("texte", e.target.value)} /></Field></Modal>}
      {sub === "mainlevee" && <Modal title="Mainlevée / libération" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind="success" onClick={() => go("mainlevee", { ref: v.ref }, "Mainlevée prononcée — la parcelle est libérée.")}>Lever le gel / sceau</Btn></>}><div className="space-y-3"><Notice tone="emerald">L'engagement est réglé entre les parties : le sceau sera levé et la parcelle libérée, avec horodatage et historique. La plateforme ne suit pas le règlement.</Notice><Field label="RÉFÉRENCE DE L'ACTE DE MAINLEVÉE"><input className={INPUT} value={v.ref || ""} onChange={(e) => sv("ref", e.target.value)} /></Field></div></Modal>}
      {sub === "defaut" && <Modal title="Défaillance / exécution — transmission à l'huissier" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind="danger" onClick={() => go("constaterDefaut", { sommeDue: Number(v.sommeDue), motif: v.motif, huissier: v.huissier }, "Dossier transmis à l'huissier.")}>Transmettre</Btn></>}><div className="space-y-3"><Notice tone="red">L'huissier procédera à la signification puis à la vente aux enchères conforme OHADA. Le reliquat ou le solde non couvert sera calculé d'après la somme due que vous déclarez.</Notice><Field label="SOMME RESTANT DUE, DÉCLARÉE (FCFA)"><input className={INPUT} inputMode="numeric" value={v.sommeDue || ""} onChange={(e) => sv("sommeDue", e.target.value.replace(/\D/g, ""))} /></Field><Field label="MOTIF / CIRCONSTANCES"><textarea className={INPUT} rows={2} value={v.motif || ""} onChange={(e) => sv("motif", e.target.value)} /></Field><Field label="HUISSIER / ÉTUDE (OPTIONNEL)"><input className={INPUT} value={v.huissier || ""} onChange={(e) => sv("huissier", e.target.value)} /></Field></div></Modal>}
      {sub === "fixer" && <Modal title="Fixer la vente aux enchères" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn onClick={() => go("fixerVente", { dateVente: v.dateVente, lieu: v.lieu, miseAPrix: Number(v.miseAPrix) }, "Vente aux enchères fixée.")}>Fixer</Btn></>}><div className="space-y-3"><Field label="DATE DE LA VENTE" hint={`Au plus tôt à l'expiration du délai du commandement (${DELAI_COMMANDEMENT_JOURS} jours).`}><input type="date" className={INPUT} value={v.dateVente} onChange={(e) => sv("dateVente", e.target.value)} /></Field><Field label="LIEU"><input className={INPUT} value={v.lieu} onChange={(e) => sv("lieu", e.target.value)} /></Field><Field label="MISE À PRIX (FCFA)" hint={`Prix maximal pour vendre rapidement : ${fmtMontant(d.estimation.rapide)}`}><input className={INPUT} inputMode="numeric" value={v.miseAPrix} onChange={(e) => sv("miseAPrix", e.target.value.replace(/\D/g, ""))} /></Field></div></Modal>}
      {sub === "adjuger" && (
        <Modal title="Constater l'adjudication" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind="danger" onClick={() => go("adjuger", { prix: Number(v.prix), adjudicataire: v.adjudicataire }, "Adjudication enregistrée — décompte établi.")}>Enregistrer l'adjudication</Btn></>}>
          <div className="space-y-3">
            <Field label={`PRIX D'ADJUDICATION (MISE À PRIX : ${fmtMontant(c.vente.miseAPrix)})`}><input className={INPUT} inputMode="numeric" value={v.prix} onChange={(e) => sv("prix", e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label="ADJUDICATAIRE"><input className={INPUT} value={v.adjudicataire} onChange={(e) => sv("adjudicataire", e.target.value)} /></Field>
            {adj && (<div className="border border-stone-300 rounded-sm p-3 text-xs space-y-1">
              <div className="font-mono text-stone-500">DÉCOMPTE AUTOMATIQUE</div>
              <div className="flex justify-between"><span>Prix</span><span>{fmtMontant(adj.prix)}</span></div>
              <div className="flex justify-between"><span>− Frais de vente</span><span>{fmtMontant(adj.frais)}</span></div>
              <div className="flex justify-between"><span>− Somme due au créancier ({fmtMontant(adj.sommeDue)})</span><span>{fmtMontant(adj.payeCreancier)}</span></div>
              <div className={`flex justify-between font-semibold border-t border-stone-200 pt-1 ${adj.reliquat > 0 ? "text-emerald-800" : ""}`}><span>Reliquat au propriétaire</span><span>{fmtMontant(adj.reliquat)}</span></div>
              {adj.soldeNonCouvert > 0 && <div className="flex justify-between font-semibold text-red-800"><span>Solde non couvert</span><span>{fmtMontant(adj.soldeNonCouvert)}</span></div>}</div>)}
          </div>
        </Modal>)}
      {sub === "suspendre" && <Modal title="Suspendre la procédure de vente" onClose={ferme} footer={<><Btn kind="outline" onClick={ferme}>Annuler</Btn><Btn kind="danger" onClick={() => go("suspendre", { motif: v.motif }, "Procédure suspendue.")}>Suspendre</Btn></>}><Field label="MOTIF (CONTESTATION, RÉFÉRÉ…)"><textarea className={INPUT} rows={3} value={v.motif} onChange={(e) => sv("motif", e.target.value)} /></Field></Modal>}
    </>
  );
}
