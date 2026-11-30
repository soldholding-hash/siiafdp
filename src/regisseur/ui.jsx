// Composants d'interface partagés — reprennent la charte existante de l'ERP
// (palette stone / amber, coins carrés, libellés en police mono).
import { X } from "lucide-react";

export const TONES = {
  emerald: "bg-emerald-100 text-emerald-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-800",
  purple: "bg-purple-100 text-purple-800",
  indigo: "bg-indigo-100 text-indigo-800",
  stone: "bg-stone-200 text-stone-700",
};
export const DOTS = { emerald: "bg-emerald-600", amber: "bg-amber-600", red: "bg-red-600", purple: "bg-purple-600", indigo: "bg-indigo-600", stone: "bg-stone-500" };

export const INPUT = "w-full border border-stone-300 rounded-sm px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:bg-stone-100 disabled:text-stone-500";

const pad = (n) => String(n).padStart(2, "0");
const sp = (s) => s.replace(/[  ]/g, " ");
export const fmtDate = (iso) => {
  if (!iso) return "—";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
export const fmtNombre = (n) => sp(Number(n).toLocaleString("fr-FR"));
export const fmtMontant = (n) => (n == null || n === "" ? "—" : `${fmtNombre(n)} FCFA`);
export const fmtSup = (m2) => {
  const v = Number(m2) || 0;
  return `${fmtNombre(v)} m² (${Math.floor(v / 10000)} ha ${pad(Math.floor((v % 10000) / 100))} a ${pad(Math.round(v % 100))} ca)`;
};

export function Badge({ tone = "stone", children, className = "" }) {
  return <span className={`inline-block text-xs px-2 py-1 rounded-sm ${TONES[tone] || TONES.stone} ${className}`}>{children}</span>;
}

const BTN = {
  primary: "bg-amber-600 hover:bg-amber-700 text-white",
  dark: "bg-stone-900 hover:bg-stone-800 text-white",
  success: "bg-emerald-700 hover:bg-emerald-800 text-white",
  danger: "bg-red-700 hover:bg-red-800 text-white",
  outline: "border border-stone-300 text-stone-700 hover:bg-stone-50 bg-white",
  ghost: "text-stone-600 hover:bg-stone-100",
};
export function Btn({ kind = "primary", disabled, title, onClick, children, className = "", type = "button" }) {
  return (
    <button
      type={type} onClick={onClick} disabled={disabled} title={title}
      className={`flex items-center justify-center gap-1.5 text-xs px-3 py-2 rounded-sm whitespace-nowrap ${BTN[kind]} disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({ title, subtitle, actions, children, className = "" }) {
  return (
    <div className={`bg-white border border-stone-200 rounded-sm p-5 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            {title && <div className="text-sm font-semibold">{title}</div>}
            {subtitle && <div className="text-xs text-stone-500 mt-0.5">{subtitle}</div>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function Stat({ label, value, sub, tone, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`bg-white border border-stone-200 rounded-sm p-4 text-left ${onClick ? "hover:border-amber-500 transition-colors" : ""}`}>
      <div className="text-xs font-mono text-stone-500 uppercase">{label}</div>
      <div className="flex items-center gap-2 mt-1.5">
        {tone && <span className={`w-2 h-2 rounded-full ${DOTS[tone]}`} />}
        <div className="text-2xl font-semibold">{value}</div>
      </div>
      {sub && <div className="text-xs text-stone-500 mt-1">{sub}</div>}
    </Tag>
  );
}

export function Field({ label, children, hint }) {
  return (
    <div>
      <label className="text-xs font-mono text-stone-500 block mb-1">{label}</label>
      {children}
      {hint && <div className="text-[11px] text-stone-400 mt-1">{hint}</div>}
    </div>
  );
}

export function Notice({ tone = "amber", children, className = "" }) {
  const c = {
    amber: "text-amber-800 bg-amber-50 border-amber-200", red: "text-red-800 bg-red-50 border-red-200",
    emerald: "text-emerald-800 bg-emerald-50 border-emerald-200", stone: "text-stone-700 bg-stone-50 border-stone-200",
  }[tone];
  return <div className={`text-xs border rounded-sm p-2.5 ${c} ${className}`}>{children}</div>;
}

export function Modal({ title, children, onClose, wide, footer }) {
  return (
    <div className="fixed inset-0 bg-stone-900/50 flex items-start sm:items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
      <div className={`bg-white rounded-sm w-full ${wide ? "max-w-6xl" : "max-w-lg"} p-5 sm:p-6 my-auto`}>
        <div className="flex items-center justify-between mb-5">
          <div className="text-base font-semibold">{title}</div>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-700"><X size={18} /></button>
        </div>
        {children}
        {footer && <div className="flex flex-wrap justify-end gap-2 mt-5 pt-4 border-t border-stone-200">{footer}</div>}
      </div>
    </div>
  );
}

export function Empty({ children }) {
  return <div className="text-xs text-stone-400 py-6 text-center">{children}</div>;
}

export function THead({ cols }) {
  return (
    <thead>
      <tr className="text-left text-stone-500 border-b border-stone-200 font-mono text-xs uppercase">
        {cols.map((c, i) => <th key={i} className="pb-2 pr-3 font-normal">{c}</th>)}
      </tr>
    </thead>
  );
}

export function Kv({ k, children }) {
  return (
    <div className="flex gap-3 py-1.5 border-b border-stone-100 text-sm">
      <div className="w-40 shrink-0 text-xs font-mono text-stone-500 pt-0.5">{k}</div>
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}

// Éditeur de titulaires (personnes physiques ou morales) avec quote-parts
export function TitulairesEditor({ value, onChange }) {
  const set = (i, patch) => onChange(value.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const somme = value.reduce((a, t) => a + (Number(t.part) || 0), 0);
  return (
    <div className="space-y-2">
      {value.map((t, i) => (
        <div key={i} className="border border-stone-200 rounded-sm p-2.5 space-y-2 bg-stone-50">
          <div className="grid grid-cols-3 gap-2">
            <select className={INPUT} value={t.type} onChange={(e) => set(i, { type: e.target.value })}>
              <option value="physique">Personne physique</option>
              <option value="morale">Personne morale</option>
            </select>
            <input className={`${INPUT} col-span-2`} placeholder={t.type === "morale" ? "Raison sociale" : "Nom et prénom"} value={t.nom} onChange={(e) => set(i, { nom: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input className={`${INPUT} col-span-2 font-mono`} placeholder={t.type === "morale" ? "N° RCCM" : "N° NIN / pièce d'identité"} value={t.ident} onChange={(e) => set(i, { ident: e.target.value })} />
            <div className="flex items-center gap-1">
              <input type="number" min="0" max="100" className={INPUT} value={t.part} onChange={(e) => set(i, { part: e.target.value })} />
              <span className="text-xs text-stone-500">%</span>
            </div>
          </div>
          {value.length > 1 && (
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-xs text-red-700 hover:underline">Retirer ce titulaire</button>
          )}
        </div>
      ))}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onChange([...value, { nom: "", type: "physique", ident: "", part: 0 }])} className="text-xs text-amber-700 hover:underline">+ Ajouter un titulaire (indivision)</button>
        <span className={`text-xs font-mono ${Math.abs(somme - 100) < 0.01 ? "text-emerald-700" : "text-red-700"}`}>Total : {somme} %</span>
      </div>
    </div>
  );
}
