// Schémas et diagrammes du Guichet de Sûreté (SVG pur, sans dépendance). Palette stone / amber de l'ERP.
import { fmtMontant, fmtNombre } from "./ui";

const COUL = { emerald: "#047857", amber: "#d97706", red: "#b91c1c", purple: "#7e22ce", indigo: "#4338ca", stone: "#78716c" };
const court = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1).replace(".", ",")} Md` : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1).replace(".", ",")} M` : fmtNombre(n));

// Anneau de répartition des dossiers par étape
export function Anneau({ parts, total, titre }) {
  const R = 52, C = 2 * Math.PI * R;
  let cumul = 0;
  const utiles = parts.filter((p) => p.v > 0);
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 140 140" className="w-36 h-36 shrink-0" role="img" aria-label={titre}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#e7e5e4" strokeWidth="18" />
        {utiles.map((p) => {
          const len = (p.v / (total || 1)) * C, el = <circle key={p.l} cx="70" cy="70" r={R} fill="none" stroke={COUL[p.tone]} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-cumul} transform="rotate(-90 70 70)" />;
          cumul += len; return el;
        })}
        <text x="70" y="68" textAnchor="middle" fontSize="26" fontWeight="600" fill="#1c1917">{total}</text>
        <text x="70" y="86" textAnchor="middle" fontSize="10" fill="#78716c">dossiers</text>
      </svg>
      <div className="space-y-1 text-xs">{parts.map((p) => <div key={p.l} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: COUL[p.tone] }} /><span className="text-stone-600">{p.l}</span><span className="font-semibold ml-auto pl-3">{p.v}</span></div>)}</div>
    </div>
  );
}

// Barres horizontales (montants)
export function Barres({ lignes }) {
  const max = Math.max(1, ...lignes.map((l) => l.v));
  return (
    <div className="space-y-2.5">{lignes.map((l) => (
      <div key={l.l}>
        <div className="flex justify-between text-xs mb-1"><span className="text-stone-600">{l.l}</span><span className="font-semibold">{fmtMontant(l.v)}</span></div>
        <div className="h-3 bg-stone-100 rounded-sm overflow-hidden"><div className="h-full" style={{ width: `${(l.v / max) * 100}%`, background: COUL[l.tone] }} /></div>
      </div>))}
    </div>
  );
}

// Échelle des trois valeurs du bien, avec position du montant demandé (information seulement)
export function EchelleValeur({ est, montant }) {
  if (!est) return null;
  const m = Number(montant) || 0, fin = Math.max(est.max, m) * 1.08, X = (v) => 20 + (v / fin) * 360;
  const reperes = [["Vente rapide", est.rapide, COUL.red], ["Moyen", est.moyen, COUL.amber], ["Maximal", est.max, COUL.emerald]];
  return (
    <svg viewBox="0 0 400 112" className="w-full" role="img" aria-label="Valeur du bien et montant demandé">
      <rect x="20" y="46" width="360" height="12" rx="2" fill="#e7e5e4" />
      <rect x="20" y="46" width={X(est.rapide) - 20} height="12" fill="#fecaca" />
      <rect x={X(est.rapide)} y="46" width={X(est.moyen) - X(est.rapide)} height="12" fill="#fde68a" />
      <rect x={X(est.moyen)} y="46" width={X(est.max) - X(est.moyen)} height="12" fill="#a7f3d0" />
      {reperes.map(([l, v, c], i) => (
        <g key={l}>
          <line x1={X(v)} x2={X(v)} y1="40" y2="64" stroke={c} strokeWidth="2" />
          <text x={X(v)} y={i % 2 ? 84 : 98} textAnchor="middle" fontSize="9" fill="#57534e">{l}</text>
          <text x={X(v)} y={i % 2 ? 94 : 108} textAnchor="middle" fontSize="9" fontWeight="600" fill="#1c1917">{court(v)}</text>
        </g>))}
      {m > 0 && (
        <g>
          <path d={`M${X(m)} 44 l-6 -10 h12 z`} fill="#1c1917" />
          <text x={Math.min(Math.max(X(m), 60), 340)} y="24" textAnchor="middle" fontSize="10" fontWeight="600" fill="#1c1917">Engagé : {court(m)}</text>
        </g>)}
    </svg>
  );
}

// Schéma de la parcelle : emprise, niveaux, répartition terrain / bâti
export function SchemaParcelle({ titre, est }) {
  const sup = Number(titre.superficie) || 0, emp = titre.bati ? Number(titre.emprise) || 0 : 0, niv = titre.bati ? Math.max(1, Number(titre.niveaux) || 1) : 0;
  const ratio = sup ? Math.min(1, emp / sup) : 0, w = 120 * Math.sqrt(Math.max(ratio, 0.05)), h = 70 * Math.sqrt(Math.max(ratio, 0.05));
  const total = est ? est.terrain + est.bati : 0, pctBati = total ? Math.round((est.bati / total) * 100) : 0;
  const nb = Math.min(niv, 6), hh = 12;
  return (
    <svg viewBox="0 0 400 190" className="w-full" role="img" aria-label="Schéma de la parcelle">
      <text x="10" y="14" fontSize="10" fill="#78716c" fontFamily="monospace">PARCELLE — VUE DE DESSUS</text>
      <rect x="10" y="22" width="170" height="120" fill="#f5f5f4" stroke="#a8a29e" strokeDasharray="4 3" />
      <text x="95" y="156" textAnchor="middle" fontSize="10" fill="#57534e">{fmtNombre(sup)} m²</text>
      {niv > 0 && <rect x={95 - w / 2} y={82 - h / 2} width={w} height={h} fill="#fcd34d" stroke="#b45309" />}
      {niv > 0 && <text x="95" y={86} textAnchor="middle" fontSize="9" fill="#78350f">{fmtNombre(emp)} m² bâtis</text>}
      {niv === 0 && <text x="95" y="86" textAnchor="middle" fontSize="10" fill="#78716c">Terrain nu</text>}
      <text x="230" y="14" fontSize="10" fill="#78716c" fontFamily="monospace">BÂTIMENT — NIVEAUX</text>
      {niv > 0 ? (
        <g>
          {Array.from({ length: nb }).map((_, i) => <rect key={i} x="240" y={130 - (i + 1) * hh} width="70" height={hh - 1} fill={i === 0 ? "#d97706" : "#fbbf24"} stroke="#92400e" strokeWidth="0.5" />)}
          <rect x="232" y="130" width="86" height="4" fill="#78716c" />
          <text x="330" y="120" fontSize="10" fill="#57534e">{niv >= 6 ? "6 niveaux et +" : niv === 1 ? "1 niveau" : `${niv} niveaux (R+${niv - 1})`}</text>
          <text x="330" y="134" fontSize="9" fill="#78716c">{fmtNombre(est?.plancher || 0)} m² de plancher</text>
        </g>) : <text x="240" y="90" fontSize="10" fill="#78716c">Aucune construction</text>}
      {est && (
        <g>
          <text x="230" y="158" fontSize="10" fill="#78716c" fontFamily="monospace">VALEUR MOYENNE</text>
          <rect x="230" y="164" width="160" height="10" fill="#e7e5e4" />
          <rect x="230" y="164" width={160 * (1 - pctBati / 100)} height="10" fill="#a8a29e" />
          <rect x={230 + 160 * (1 - pctBati / 100)} y="164" width={160 * (pctBati / 100)} height="10" fill="#d97706" />
          <text x="230" y="186" fontSize="9" fill="#57534e">Terrain {court(est.terrain)} · Bâti {court(est.bati)} ({pctBati} %)</text>
        </g>)}
    </svg>
  );
}

// Circuit de mise en gage : étape courante surlignée
const ETAPES = [["Dépôt", ["depose"]], ["Scannage et transmission", ["depose"]], ["Contrôle Cadastre + Conservation", ["en_controle", "complement_demande", "rejete_faux"]], ["Autorisation et sceau", ["gage_autorise"]], ["Gage actif", ["gage_actif"]], ["Mainlevée / contentieux", ["mainlevee", "transmis_huissier", "realise"]]];
export function Circuit({ statut }) {
  const cur = statut === "depose" ? 0 : ETAPES.findIndex((e, i) => i > 1 && e[1].includes(statut));
  const rouge = statut === "rejete_faux" || statut === "transmis_huissier" || statut === "realise", ambre = statut === "complement_demande";
  return (
    <svg viewBox="0 0 600 80" className="w-full" role="img" aria-label="Circuit du dossier">
      {ETAPES.map(([l], i) => {
        const x = 8 + i * 98, fait = i < cur, actif = i === cur;
        const fill = actif ? (rouge ? "#fee2e2" : ambre ? "#fef3c7" : "#fde68a") : fait ? "#d1fae5" : "#f5f5f4", stroke = actif ? (rouge ? COUL.red : COUL.amber) : fait ? COUL.emerald : "#d6d3d1";
        const mots = l.split(" "), mid = Math.ceil(mots.length / 2), l1 = mots.slice(0, mid).join(" "), l2 = mots.slice(mid).join(" ");
        return (
          <g key={l}>
            {i > 0 && <path d={`M${x - 10} 40 h8 l-4 -4 m4 4 l-4 4`} stroke="#a8a29e" fill="none" />}
            <rect x={x} y="14" width="86" height="52" rx="3" fill={fill} stroke={stroke} strokeWidth={actif ? 2 : 1} />
            <text x={x + 43} y="35" textAnchor="middle" fontSize="8.5" fill="#1c1917">{l1}</text>
            <text x={x + 43} y="47" textAnchor="middle" fontSize="8.5" fill="#1c1917">{l2}</text>
            <text x={x + 43} y="60" textAnchor="middle" fontSize="8" fill="#78716c">{fait ? "✓" : actif ? "● en cours" : ""}</text>
          </g>);
      })}
    </svg>
  );
}

// Cascade du décompte d'adjudication
export function Cascade({ r }) {
  const max = Math.max(r.prix, 1), W = 320, X = (v) => (v / max) * W;
  const lignes = [["Prix d'adjudication", 0, r.prix, COUL.stone], ["Frais de vente", r.prix - r.frais, r.frais, COUL.amber], ["Somme due payée au créancier", r.prix - r.frais - r.payeCreancier, r.payeCreancier, COUL.indigo], ["Reliquat au propriétaire", 0, r.reliquat, COUL.emerald]];
  return (
    <svg viewBox="0 0 440 130" className="w-full" role="img" aria-label="Décompte de l'adjudication">
      {lignes.map(([l, debut, v, c], i) => (
        <g key={l}>
          <text x="0" y={20 + i * 28} fontSize="9" fill="#57534e">{l}</text>
          <rect x="120" y={8 + i * 28} width={W} height="16" fill="#f5f5f4" />
          <rect x={120 + (i === 0 || i === 3 ? 0 : X(debut))} y={8 + i * 28} width={Math.max(X(v), v > 0 ? 2 : 0)} height="16" fill={c} />
          <text x={124 + Math.min(W - 4, X(v) + (i === 0 || i === 3 ? 0 : X(debut)))} y={20 + i * 28} fontSize="9" fontWeight="600" fill="#1c1917" textAnchor={X(v) > 200 ? "end" : "start"} dx={X(v) > 200 ? -8 : 4} style={{ fill: X(v) > 200 ? "#fff" : "#1c1917" }}>{court(v)}</text>
        </g>))}
    </svg>
  );
}
