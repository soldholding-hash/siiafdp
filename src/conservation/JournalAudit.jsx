// Journal d'audit horodaté et chaîné de l'espace Conservation foncière.
import { useState } from "react";
import { Download, ShieldCheck, AlertTriangle as ShieldX } from "lucide-react";
import { Badge, Btn, Card, Empty, INPUT, THead } from "./ui";
import { ROLES, verifierChaine } from "./logic";

const TYPES = {
  reception: ["Réception Cadastre", "indigo"], instruction: ["Instruction", "indigo"], complement: ["Complément", "amber"], rejet: ["Rejet", "stone"],
  titre: ["Titre", "emerald"], visa: ["Visa", "emerald"], mutation: ["Mutation", "purple"], morcellement: ["Morcellement", "purple"], fusion: ["Fusion", "purple"],
  charge: ["Inscription", "amber"], radiation: ["Radiation", "stone"], certificat: ["Certificat", "emerald"], refus: ["Refus (habilitation)", "red"],
};

export default function JournalAudit({ ctx }) {
  const { state } = ctx;
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const chaine = verifierChaine(state.audit);
  const liste = state.audit.filter((e) => (!type || e.type === type) && `${e.user} ${e.action} ${e.ref}`.toLowerCase().includes(q.toLowerCase()));

  function exporter() {
    const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const rows = [["Horodatage", "Utilisateur", "Rôle", "Type", "Référence", "Action", "Empreinte", "Empreinte précédente"], ...state.audit.map((e) => [e.ts, e.user, ROLES[e.role]?.short || e.role, e.type, e.ref, e.action, e.hash, e.prevHash])];
    const blob = new Blob(["﻿" + rows.map((r) => r.map(esc).join(";")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `journal-audit-conservation-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div className="space-y-4">
      <div className={`flex items-center gap-3 p-3 rounded-sm border text-sm ${chaine.ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-800"}`}>
        {chaine.ok ? <ShieldCheck size={20} /> : <ShieldX size={20} />}
        <div>
          <div className="font-semibold">{chaine.ok ? "Intégrité du journal vérifiée" : `Rupture de chaîne détectée à l'entrée n° ${chaine.brokenAt}`}</div>
          <div className="text-xs">{state.audit.length} entrées chaînées par empreinte (chaque entrée contient l'empreinte de la précédente) — toute modification a posteriori est détectable.</div>
        </div>
      </div>
      <Card title="Journal d'audit — Conservation foncière" subtitle="Réception des dossiers du Cadastre, création des titres, inscriptions, radiations, visas, certificats et refus d'habilitation."
        actions={<Btn kind="outline" onClick={exporter}><Download size={14} /> Exporter (CSV)</Btn>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <select className={INPUT} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Toutes les natures d'action</option>
            {Object.entries(TYPES).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input className={INPUT} placeholder="Rechercher (agent, référence, mot-clé)…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <THead cols={["Horodatage", "Agent", "Nature", "Action", "Réf.", "Empreinte"]} />
            <tbody>
              {liste.map((e) => (
                <tr key={e.id + e.hash} className="border-b border-stone-100 align-top">
                  <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">{e.ts}</td>
                  <td className="pr-3 text-xs whitespace-nowrap">{e.user}<div className="text-[10px] text-stone-400">{ROLES[e.role]?.short || e.role}</div></td>
                  <td className="pr-3"><Badge tone={TYPES[e.type]?.[1] || "stone"}>{TYPES[e.type]?.[0] || e.type}</Badge></td>
                  <td className={`pr-3 text-xs ${e.type === "refus" ? "text-red-700" : ""}`}>{e.action}</td>
                  <td className="pr-3 font-mono text-[11px]">{e.ref}</td>
                  <td className="font-mono text-[10px] text-stone-400">{e.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {liste.length === 0 && <Empty>Aucune entrée.</Empty>}
        </div>
      </Card>
    </div>
  );
}
