// Délivrance d'états des droits réels et de certificats de situation juridique + vérification d'authenticité.
import { useEffect, useMemo, useState } from "react";
import { Download, Search, ShieldCheck, AlertTriangle as ShieldX } from "lucide-react";
import { Badge, Btn, Card, Empty, Field, INPUT, Notice, THead, fmtDate } from "./ui";
import { CERT_KINDS, buildCertificat, can, verifierCode } from "./logic";
import { CertificatApercu } from "./Apercus";
import { pdfCertificat } from "./pdf";

export default function Certificats({ ctx, focusId }) {
  const { state, role, act } = ctx;
  const eligibles = state.titres.filter((t) => ["valide", "annule"].includes(t.statut));
  const [titreId, setTitreId] = useState(focusId || eligibles[0]?.id || "");
  const [kind, setKind] = useState("etat_droits_reels");
  const [demandeur, setDemandeur] = useState("");
  const [motif, setMotif] = useState("");
  const [vue, setVue] = useState(null); // certificat délivré affiché
  const [err, setErr] = useState(null);
  const [code, setCode] = useState("");
  const [verif, setVerif] = useState(null);
  useEffect(() => { if (focusId) { setTitreId(focusId); setVue(null); } }, [focusId]);

  const titre = state.titres.find((t) => t.id === titreId);
  const apercu = useMemo(() => (vue || (titre ? buildCertificat(state, titre, kind, { demandeur, motif }) : null)), [vue, titre, kind, demandeur, motif, state]);
  const peut = can(role, "delivrer");

  function delivrer() {
    const r = act("delivrer", { titreId, kind, demandeur, motif });
    if (!r.ok) { setErr(r.error); return; }
    setErr(null); setVue(r.data.cert);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className="lg:col-span-2 space-y-5">
        <Card title="Préparer un état ou un certificat" subtitle="Le contenu est calculé sur le registre à l'instant de la délivrance.">
          <div className="space-y-3">
            <Field label="Titre foncier">
              <select className={INPUT} value={titreId} onChange={(e) => { setTitreId(e.target.value); setVue(null); }}>
                {eligibles.map((t) => <option key={t.id} value={t.id}>{t.numero} — {t.titulaires.map((x) => x.nom).join(", ")}{t.statut === "annule" ? " (annulé)" : ""}</option>)}
              </select>
            </Field>
            <Field label="Document">
              <select className={INPUT} value={kind} onChange={(e) => { setKind(e.target.value); setVue(null); }}>
                {Object.entries(CERT_KINDS).map(([k, d]) => <option key={k} value={k}>{d.label}</option>)}
              </select>
            </Field>
            <Field label="Demandeur"><input className={INPUT} placeholder="Notaire, banque, titulaire, juridiction…" value={demandeur} onChange={(e) => { setDemandeur(e.target.value); setVue(null); }} /></Field>
            <Field label="Motif de la demande"><input className={INPUT} value={motif} onChange={(e) => { setMotif(e.target.value); setVue(null); }} /></Field>
            {!peut && <Notice tone="amber">L'aperçu est accessible à votre rôle ; la signature et la délivrance sont réservées au Conservateur.</Notice>}
            {err && <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-sm p-2.5">{err}</div>}
            <div className="flex flex-wrap gap-2">
              <Btn kind="success" disabled={!peut || !!vue} title={!peut ? "Réservé au Conservateur" : undefined} onClick={delivrer}>Signer et délivrer</Btn>
              {apercu && <Btn kind="outline" onClick={() => pdfCertificat(apercu).catch((e) => alert("Export PDF impossible : " + e.message))}><Download size={14} /> PDF</Btn>}
            </div>
            {vue && <Notice tone="emerald">Document {vue.id} délivré et inscrit au journal d'audit.</Notice>}
          </div>
        </Card>

        <Card title="Vérifier l'authenticité" subtitle="Saisir le code imprimé sous le QR code d'un titre ou d'un certificat.">
          <div className="flex gap-2">
            <input className={`${INPUT} font-mono`} placeholder="ED-XXXXXXXXXX / SJ-… / TF-…" value={code} onChange={(e) => setCode(e.target.value)} />
            <Btn kind="dark" onClick={() => setVerif(verifierCode(state, code))}><Search size={14} /> Vérifier</Btn>
          </div>
          {verif && (
            <div className={`mt-3 flex gap-2 items-start text-xs border rounded-sm p-3 ${verif.found && verif.intact ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-800"}`}>
              {verif.found && verif.intact ? <ShieldCheck size={18} className="shrink-0" /> : <ShieldX size={18} className="shrink-0" />}
              <div>
                <div className="font-semibold">{verif.found ? (verif.type === "certificat" ? `${verif.cert.id} — ${CERT_KINDS[verif.cert.kind].label}` : `Titre ${verif.titre.numero}`) : "Code inconnu"}</div>
                <div>{verif.message}</div>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="lg:col-span-3 space-y-5">
        {apercu ? <CertificatApercu cert={apercu} /> : <Card><Empty>Sélectionnez un titre.</Empty></Card>}
        <Card title="Registre des documents délivrés">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <THead cols={["N°", "Document", "Titre", "Demandeur", "Délivré le", "Situation", ""]} />
              <tbody>
                {state.certificats.map((c) => (
                  <tr key={c.id} className="border-b border-stone-100">
                    <td className="py-2 pr-3 font-mono text-xs">{c.id}</td>
                    <td className="pr-3 text-xs">{CERT_KINDS[c.kind].label}</td>
                    <td className="pr-3 font-mono text-xs">{c.titreNumero}</td>
                    <td className="pr-3 text-xs">{c.demandeur}</td>
                    <td className="pr-3 text-xs">{fmtDate(c.date)}</td>
                    <td className="pr-3"><Badge tone={{ libre: "emerald", servitudes: "amber", greve: "purple", opposition: "red", greve_opposition: "red" }[c.snapshot.situation.code]}>{c.snapshot.situation.label.split(" (")[0]}</Badge></td>
                    <td><button onClick={() => { setTitreId(c.titreId); setKind(c.kind); setVue(c); }} className="text-xs text-amber-700 hover:underline">Afficher</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {state.certificats.length === 0 && <Empty>Aucun document délivré.</Empty>}
          </div>
        </Card>
      </div>
    </div>
  );
}
