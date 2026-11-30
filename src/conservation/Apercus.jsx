// Aperçus officiels : Titre Foncier numérique, État des droits réels, Certificat de situation juridique.
import { useEffect, useState } from "react";
import { fmtDate, fmtMontant, fmtSup, TONES } from "./ui";
import { CERT_KINDS, ROLES } from "./logic";

function useQr(payload) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let off = false;
    if (!payload) { setUrl(null); return undefined; }
    import("qrcode")
      .then((m) => (m.default || m).toDataURL(payload, { width: 180, margin: 1 }))
      .then((u) => { if (!off) setUrl(u); })
      .catch(() => { if (!off) setUrl(null); });
    return () => { off = true; };
  }, [payload]);
  return url;
}

export const qrPayloadTitre = (t) => (t.codeVerif ? `SIGEF-CF|TF|${t.numero}|${t.codeVerif}|${(t.empreinte || "").slice(0, 16)}` : null);
export const qrPayloadCert = (c) => (c.id !== "PROJET" ? `SIGEF-CF|${c.kind === "etat_droits_reels" ? "ED" : "SJ"}|${c.titreNumero}|${c.code}|${c.empreinte.slice(0, 16)}` : null);

function EnTete({ titre, sous }) {
  return (
    <div className="text-center">
      <img src="/blason-congo.png" alt="" className="h-14 mx-auto mb-2" onError={(e) => { e.currentTarget.style.display = "none"; }} />
      <div className="text-[11px] tracking-widest uppercase font-mono text-stone-600">République du Congo</div>
      <div className="text-[10px] italic text-stone-500">Unité · Travail · Progrès</div>
      <div className="text-[11px] text-stone-600 mt-1">Ministère des Affaires foncières</div>
      <div className="text-[11px] text-stone-600">Direction Générale des Impôts et des Domaines — Conservation de la propriété foncière</div>
      <div className="mt-4 text-lg sm:text-xl font-semibold tracking-wide uppercase" style={{ fontFamily: "Georgia, serif" }}>{titre}</div>
      {sous && <div className="text-xs text-stone-600 mt-1">{sous}</div>}
    </div>
  );
}

function Ligne({ k, children }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-1.5 border-b border-stone-200 text-sm">
      <div className="text-xs font-mono uppercase text-stone-500 pt-0.5">{k}</div>
      <div className="col-span-2">{children}</div>
    </div>
  );
}

function Filigrane({ children }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
      <span className="text-4xl sm:text-5xl font-bold text-stone-300/60 -rotate-12 tracking-widest uppercase text-center leading-tight">{children}</span>
    </div>
  );
}

function BlocVerif({ qr, code, empreinte, visa, libelleVisa, emis }) {
  return (
    <div className="mt-6 grid grid-cols-3 gap-4 items-end">
      <div className="col-span-2 text-xs space-y-1">
        <div className="font-mono text-stone-500 uppercase">{libelleVisa}</div>
        {visa ? (
          <>
            <div className="text-sm font-semibold">{visa.par}</div>
            <div className="text-stone-600">Conservateur de la propriété foncière — visé électroniquement le {visa.ts || fmtDate(visa.date)}</div>
          </>
        ) : (
          <div className="text-amber-800">En attente du visa du Conservateur</div>
        )}
        {emis && <div className="text-stone-500">Horodatage d'émission : {emis}</div>}
        {code && <div className="font-mono text-stone-700 pt-1">Code de vérification : <b>{code}</b></div>}
        {empreinte && <div className="font-mono text-[10px] text-stone-500 break-all">Empreinte SHA-256 : {empreinte}</div>}
      </div>
      <div className="flex justify-end">
        {qr ? <img src={qr} alt="QR code de vérification" className="w-24 h-24 border border-stone-300 p-1 bg-white" /> : (
          <div className="w-24 h-24 border border-dashed border-stone-300 text-[10px] text-stone-400 flex items-center justify-center text-center p-2">QR généré au visa</div>
        )}
      </div>
    </div>
  );
}

export function TitreApercu({ titre, situation }) {
  const qr = useQr(qrPayloadTitre(titre));
  const valide = titre.statut === "valide";
  return (
    <div className="relative bg-white border-4 border-double border-amber-700 p-5 sm:p-7 text-stone-900" style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}>
      {!valide && <Filigrane>{titre.statut === "annule" ? "Titre annulé" : "Projet — non visé"}</Filigrane>}
      <EnTete titre="Titre Foncier numérique" sous={`N° ${titre.numero || "—"}`} />
      <div className="mt-5 relative">
        <Ligne k="Registre">Registre foncier de Brazzaville — {titre.registre || "attribué au visa"}</Ligne>
        <Ligne k="Parcelle cadastrale">{titre.parcelleId || "—"}</Ligne>
        <Ligne k="Localisation">{[titre.lieuDit, titre.quartier, titre.arrondissement && `Arrondissement de ${titre.arrondissement}`, "Brazzaville"].filter(Boolean).join(", ")}</Ligne>
        <Ligne k="Contenance">{titre.superficie ? fmtSup(titre.superficie) : "—"}</Ligne>
        <Ligne k="Nature du droit">{titre.droit || "—"}</Ligne>
        <Ligne k="Origine de propriété">{titre.origine || "—"}{titre.origineDetail ? ` — ${titre.origineDetail}` : ""}</Ligne>
        <Ligne k="Titulaire(s)">
          {(titre.titulaires || []).filter((t) => t.nom).map((t, i) => (
            <div key={i}>{t.nom} <span className="text-xs text-stone-500">({t.type === "morale" ? "personne morale" : "personne physique"}, {t.ident || "identifiant à renseigner"}) — {t.part} %</span></div>
          ))}
          {!(titre.titulaires || []).some((t) => t.nom) && "—"}
        </Ligne>
        <Ligne k="Date d'immatriculation">{fmtDate(titre.dateCreation)}{titre.version > 1 ? ` — version ${titre.version} du titre` : ""}</Ligne>
        {situation && (
          <Ligne k="Situation juridique">
            <span className={`inline-block text-xs px-2 py-1 rounded-sm ${TONES[situation.tone]}`}>{situation.label}</span>
            <span className="block text-[11px] text-stone-500 mt-1">à la date d'émission — consulter l'état des droits réels pour le détail</span>
          </Ligne>
        )}
      </div>
      <BlocVerif qr={qr} code={titre.codeVerif} empreinte={titre.empreinte} visa={titre.visa} libelleVisa="Visa de validation" emis={titre.visa?.ts} />
    </div>
  );
}

export function CertificatApercu({ cert }) {
  const qr = useQr(qrPayloadCert(cert));
  const s = cert.snapshot;
  const projet = cert.id === "PROJET";
  const visa = projet ? null : { par: cert.par, ts: cert.ts, date: cert.date };
  const lib = (c) => `${c.label}${c.sousType ? ` — ${c.sousType}` : ""}`;
  return (
    <div className="relative bg-white border-4 border-double border-amber-700 p-5 sm:p-7 text-stone-900" style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}>
      {projet && <Filigrane>Projet — non signé</Filigrane>}
      <EnTete titre={CERT_KINDS[cert.kind].label} sous={projet ? "Aperçu non délivré" : `N° ${cert.id} — délivré le ${fmtDate(cert.date)}`} />
      <div className="mt-5 relative">
        <Ligne k="Titre foncier">{s.titre.numero} {s.titre.statut === "annule" && <span className="text-red-700 text-xs">— titre annulé ({s.titre.annulation?.motif})</span>}</Ligne>
        <Ligne k="Parcelle">{s.titre.parcelleId} — {fmtSup(s.titre.superficie)}</Ligne>
        <Ligne k="Localisation">{[s.titre.lieuDit, s.titre.quartier, `Arrondissement de ${s.titre.arrondissement}`, "Brazzaville"].filter(Boolean).join(", ")}</Ligne>
        <Ligne k="Droit">{s.titre.droit}</Ligne>
        <Ligne k="Titulaire(s)">{s.titre.titulaires.map((t, i) => <div key={i}>{t.nom} <span className="text-xs text-stone-500">({t.ident}) — {t.part} %</span></div>)}</Ligne>
        <Ligne k="Demandeur">{cert.demandeur || "—"}{cert.motif ? <span className="text-xs text-stone-500"> — {cert.motif}</span> : null}</Ligne>
      </div>

      <div className={`mt-4 p-3 rounded-sm text-sm font-semibold text-center relative ${TONES[{ libre: "emerald", servitudes: "amber", greve: "purple", opposition: "red", greve_opposition: "red" }[s.situation.code]]}`}>
        Situation juridique : {s.situation.label}
      </div>

      <div className="mt-4 relative">
        <div className="text-xs font-mono uppercase text-stone-500 mb-1">Inscriptions en vigueur</div>
        {s.charges.length === 0 ? <div className="text-sm text-stone-600 py-1">Aucune hypothèque, privilège, saisie, opposition, prénotation ni contentieux inscrit.</div> : (
          <table className="w-full text-xs">
            <thead><tr className="text-left text-stone-500 border-b border-stone-300"><th className="py-1 pr-2">Nature</th><th className="pr-2">Bénéficiaire</th><th className="pr-2">Montant</th><th className="pr-2">Inscrit le</th><th>Référence</th></tr></thead>
            <tbody>
              {s.charges.map((c) => (
                <tr key={c.id} className="border-b border-stone-100 align-top">
                  <td className="py-1.5 pr-2">{lib(c)}{c.rang ? ` (rang ${c.rang})` : ""}</td><td className="pr-2">{c.beneficiaire}</td>
                  <td className="pr-2">{c.montant ? fmtMontant(c.montant) : "—"}</td><td className="pr-2">{fmtDate(c.dateInscription)}</td><td>{c.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="text-xs font-mono uppercase text-stone-500 mt-3 mb-1">Servitudes</div>
        {s.servitudes.length === 0 ? <div className="text-sm text-stone-600 py-1">Aucune servitude inscrite.</div> : (
          <ul className="text-xs space-y-1">{s.servitudes.map((c) => <li key={c.id}>• {lib(c)} — {c.beneficiaire} ({c.reference}){c.details ? ` : ${c.details}` : ""}</li>)}</ul>
        )}
        {cert.kind === "etat_droits_reels" && s.radiees.length > 0 && (
          <>
            <div className="text-xs font-mono uppercase text-stone-500 mt-3 mb-1">Inscriptions radiées (mémoire)</div>
            <ul className="text-xs space-y-1 text-stone-600">
              {s.radiees.map((c) => <li key={c.id}>• {lib(c)} — {c.beneficiaire}{c.montant ? `, ${fmtMontant(c.montant)}` : ""} — radiée le {fmtDate(c.radiation?.date)} ({c.radiation?.motif}, {c.radiation?.reference})</li>)}
            </ul>
          </>
        )}
        {s.enAttente > 0 && <div className="text-xs text-amber-800 mt-3">Mention : {s.enAttente} inscription(s) en cours d'instruction, non encore opposable(s).</div>}
      </div>
      <div className="text-[11px] text-stone-500 mt-4 relative">Certifié conforme aux inscriptions du registre foncier à la date d'émission. Toute modification postérieure du titre rend cet état caduc.</div>
      <BlocVerif qr={qr} code={projet ? null : cert.code} empreinte={projet ? null : cert.empreinte} visa={visa} libelleVisa={`Signé — ${ROLES.conservateur.short}`} emis={projet ? null : cert.ts} />
    </div>
  );
}
