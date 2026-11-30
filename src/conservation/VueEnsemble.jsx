// Vue d'ensemble : chaîne de traitement, visas en attente, titres sous contrainte, habilitations.
import { Inbox, CheckCircle2, Send, CheckCircle2 as FileCheck2, Gavel as Stamp, ChevronRight } from "lucide-react";
import { Badge, Btn, Card, Empty, Stat, fmtDate, fmtMontant } from "./ui";
import { PERMS, ROLES, can, pendingVisas, situationJuridique, stats } from "./logic";

const DROITS_ROLE = {
  instructeur: { peut: ["Valider la réception des dossiers du Cadastre", "Mettre en instruction, demander un complément", "Préparer titres, mutations, morcellements, fusions et inscriptions (soumis au visa)"], ne_peut: ["Viser et émettre un titre", "Radier une inscription", "Signer et délivrer un état ou certificat", "Rejeter un dossier"] },
  conservateur: { peut: ["Toutes les actions de l'agent instructeur, avec effet immédiat", "Apposer ou refuser le visa", "Radier une inscription (mainlevée)", "Signer et délivrer états et certificats", "Rejeter un dossier"], ne_peut: [] },
  lecture: { peut: ["Consulter dossiers, titres, charges, journal d'audit", "Prévisualiser un état ou un certificat"], ne_peut: ["Toute modification (compte en lecture seule)"] },
};

export default function VueEnsemble({ ctx }) {
  const { state, role, go, act } = ctx;
  const s = stats(state);
  const visas = pendingVisas(state);
  const contraints = state.titres.filter((t) => t.statut === "valide").map((t) => ({ t, s: situationJuridique(t, state.charges) })).filter((x) => !["libre", "servitudes"].includes(x.s.code));
  const etapes = [
    { l: "Reçus — à traiter", n: s.entrants, icon: Inbox, tone: "text-amber-700" },
    { l: "Réception validée", n: s.valides, icon: CheckCircle2, tone: "text-indigo-700" },
    { l: "En instruction", n: s.instruction, icon: Send, tone: "text-purple-700" },
    { l: "Titre en visa", n: s.enVisa, icon: Stamp, tone: "text-amber-700" },
    { l: "Titres émis", n: s.traites, icon: FileCheck2, tone: "text-emerald-700" },
  ];
  const droits = DROITS_ROLE[role] || DROITS_ROLE.lecture;
  const ouvrir = (v) => go(v.kind === "charge" ? "charges" : "titres", v.kind === "charge" ? state.charges.find((c) => c.id === v.id)?.titreId : v.kind === "titre" ? v.id : state.operations.find((o) => o.id === v.id)?.titreIds[0]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat label="Dossiers entrants" value={s.entrants} sub={`${s.complement} en attente de complément`} tone="amber" onClick={() => go("reception")} />
        <Stat label="Titres valides" value={s.titresValides} sub={`${s.libres} libres de toute charge`} tone="emerald" onClick={() => go("titres")} />
        <Stat label="Visas en attente" value={s.visas} sub="titres, opérations, inscriptions" tone={s.visas ? "amber" : "stone"} />
        <Stat label="Titres grevés" value={s.grevés} sub={`${fmtMontant(s.montantHypotheques)} d'hypothèques`} tone="purple" onClick={() => go("charges")} />
        <Stat label="En opposition" value={s.oppositions} sub="saisies, litiges, prénotations" tone="red" onClick={() => go("charges")} />
      </div>

      <Card title="Chaîne de traitement des dossiers du Cadastre" subtitle="De la transmission numérique à l'émission du Titre Foncier">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {etapes.map((e, i) => {
            const Icon = e.icon;
            return (
              <button key={e.l} onClick={() => go("reception")} className="border border-stone-200 rounded-sm p-3 text-left hover:border-amber-500 relative">
                <Icon size={18} className={e.tone} />
                <div className="text-2xl font-semibold mt-1">{e.n}</div>
                <div className="text-xs text-stone-500">{e.l}</div>
                {i < etapes.length - 1 && <ChevronRight size={14} className="hidden sm:block absolute -right-2.5 top-1/2 -translate-y-1/2 text-stone-300 bg-white z-10" />}
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card title="Visas en attente du Conservateur" subtitle="Documents préparés par les agents instructeurs">
          {visas.length === 0 ? <Empty>Aucun visa en attente.</Empty> : (
            <ul className="divide-y divide-stone-100">
              {visas.map((v) => (
                <li key={v.kind + v.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm">{v.label}</div>
                    <div className="text-xs text-stone-500">Préparé par {v.par} — {fmtDate(v.date)}</div>
                  </div>
                  <div className="flex gap-2">
                    <Btn kind="outline" onClick={() => ouvrir(v)}>Ouvrir</Btn>
                    <Btn kind="success" disabled={!can(role, "viser")} title={!can(role, "viser") ? "Réservé au Conservateur" : undefined} onClick={() => act("viser", { kind: v.kind, id: v.id, decision: "accepter" })}>Viser</Btn>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Titres sous contrainte" subtitle="Mutation, morcellement et fusion interdits tant que les inscriptions ne sont pas radiées">
          {contraints.length === 0 ? <Empty>Aucun titre grevé ou en opposition.</Empty> : (
            <ul className="divide-y divide-stone-100">
              {contraints.map(({ t, s: x }) => (
                <li key={t.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs">{t.numero}</div>
                    <div className="text-sm">{t.titulaires.map((y) => y.nom).join(", ")}</div>
                  </div>
                  <div className="flex items-center gap-2"><Badge tone={x.tone}>{x.label}</Badge><button onClick={() => go("charges", t.id)} className="text-xs text-amber-700 hover:underline">Détail</button></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card title="Dernières actions" actions={<button onClick={() => go("journal")} className="text-xs text-amber-700 hover:underline">Journal complet →</button>}>
          <ul className="divide-y divide-stone-100">
            {state.audit.slice(0, 5).map((e) => (
              <li key={e.id + e.hash} className="py-2 text-xs"><span className="font-mono text-stone-400">{e.ts}</span> — <b>{e.user}</b> : {e.action}</li>
            ))}
          </ul>
        </Card>
        <Card title={`Votre habilitation : ${ROLES[role].label}`} subtitle="Contrôle strict des droits — chaque refus est consigné au journal d'audit">
          <div className="text-xs space-y-3">
            <div><div className="font-mono text-stone-500 uppercase mb-1">Autorisé</div><ul className="space-y-1">{droits.peut.map((x) => <li key={x} className="text-emerald-800">✓ {x}</li>)}</ul></div>
            {droits.ne_peut.length > 0 && <div><div className="font-mono text-stone-500 uppercase mb-1">Réservé au Conservateur</div><ul className="space-y-1">{droits.ne_peut.map((x) => <li key={x} className="text-stone-500">✗ {x}</li>)}</ul></div>}
            <div className="text-stone-400 font-mono">{Object.keys(PERMS).filter((p) => can(role, p)).length} / {Object.keys(PERMS).length} habilitations actives</div>
          </div>
        </Card>
      </div>
    </div>
  );
}
