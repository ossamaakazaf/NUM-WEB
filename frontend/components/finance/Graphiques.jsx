"use client";

// Graphiques SVG légers (sans dépendance) du tableau de bord Finance :
// barres de CA mensuel, balance âgée empilée, courbe de trésorerie projetée.
// Chaque graphique a une infobulle au survol / au toucher.

import { useEffect, useRef, useState } from "react";
import { euros } from "../../lib/factures";

const BLEU = "#2563eb";
const BLEU_PALE = "#bfdbfe";
const TEXTE_DOUX = "#64748b";
const GRILLE = "#eef2f7";

const compact = (n) =>
  Math.abs(n) >= 1000
    ? `${(n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k€`
    : `${Math.round(n).toLocaleString("fr-FR")} €`;

// Graduation « ronde » de l'axe vertical
function graduations(min, max, n = 4) {
  const etendue = max - min || 1;
  const brut = etendue / n;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= brut);
  const debut = Math.floor(min / pas) * pas;
  const fin = Math.ceil(max / pas) * pas;
  const ticks = [];
  for (let v = debut; v <= fin + pas / 2; v += pas) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

// Largeur réelle du conteneur : le SVG est dessiné à l'échelle 1 (textes lisibles
// sur mobile comme sur grand écran).
function useLargeur(defaut = 640) {
  const ref = useRef(null);
  const [largeur, setLargeur] = useState(defaut);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === "undefined") return undefined;
    const obs = new ResizeObserver(([e]) => setLargeur(Math.max(280, Math.round(e.contentRect.width))));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return [ref, largeur];
}

// pct : position horizontale en % de la largeur du graphique
function Infobulle({ pct, children }) {
  const gauche = Math.min(Math.max(pct, 18), 82);
  return (
    <div className="nw-infobulle" style={{ left: `${gauche}%` }}>
      {children}
    </div>
  );
}

// --- Chiffre d'affaires mensuel ---------------------------------------------

export function BarresCA({ mois }) {
  const [actif, setActif] = useState(null);
  const [ref, L] = useLargeur();
  const H = 220;
  const m = { g: 52, d: 8, h: 12, b: 26 };
  const max = Math.max(...mois.map((x) => x.factureHt), 1);
  const ticks = graduations(0, max);
  const haut = ticks[ticks.length - 1];
  const y = (v) => m.h + (H - m.h - m.b) * (1 - v / haut);
  const pas = (L - m.g - m.d) / mois.length;
  const lb = Math.min(28, pas * 0.6);
  const unSurDeux = pas < 40; // écran étroit : une étiquette de mois sur deux

  return (
    <div className="nw-graph" ref={ref}>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label="Chiffre d'affaires HT facturé par mois" onMouseLeave={() => setActif(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.g} x2={L - m.d} y1={y(t)} y2={y(t)} stroke={GRILLE} />
            <text x={m.g - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={TEXTE_DOUX}>{compact(t)}</text>
          </g>
        ))}
        {mois.map((x, i) => {
          const cx = m.g + pas * i + pas / 2;
          const hBar = Math.max(0, y(0) - y(x.factureHt));
          const r = Math.min(4, hBar / 2);
          const x0 = cx - lb / 2;
          const yh = y(x.factureHt);
          return (
            <g key={x.mois}>
              {hBar > 0 && (
                <path
                  d={`M${x0},${y(0)} V${yh + r} Q${x0},${yh} ${x0 + r},${yh} H${x0 + lb - r} Q${x0 + lb},${yh} ${x0 + lb},${yh + r} V${y(0)} Z`}
                  fill={actif === i || actif === null ? BLEU : BLEU_PALE}
                />
              )}
              {(!unSurDeux || (mois.length - 1 - i) % 2 === 0) && (
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill={TEXTE_DOUX}>
                  {x.libelle.split(" ")[0]}
                </text>
              )}
              <rect
                x={m.g + pas * i}
                y={m.h}
                width={pas}
                height={H - m.h - m.b}
                fill="transparent"
                onMouseEnter={() => setActif(i)}
                onClick={() => setActif(i)}
              />
            </g>
          );
        })}
        <line x1={m.g} x2={L - m.d} y1={y(0)} y2={y(0)} stroke="#cbd5e1" />
      </svg>
      {actif !== null && (
        <Infobulle pct={((m.g + pas * actif + pas / 2) / L) * 100}>
          <strong>{mois[actif].libelle}</strong>
          <div>Facturé : {euros(mois[actif].factureHt)} HT</div>
          <div>Encaissé : {euros(mois[actif].encaisseTtc)} TTC</div>
          <div className="nw-muted">{mois[actif].nombre} facture(s)</div>
        </Infobulle>
      )}
    </div>
  );
}

// --- Balance âgée ------------------------------------------------------------

// Non échu en bleu, puis du jaune-orangé au rouge selon l'ancienneté du retard
export const COULEURS_TRANCHES = {
  non_echu: "#3b82f6",
  "1_30": "#fbbf24",
  "31_60": "#f97316",
  "61_90": "#dc2626",
  plus_90: "#7f1d1d",
};

export function BarreBalance({ tranches, total }) {
  const [actif, setActif] = useState(null);
  const visibles = tranches.filter((t) => t.montantTtc > 0);
  if (!total) return <div className="nw-muted">Aucune créance en cours.</div>;
  return (
    <div>
      <div className="nw-balance" onMouseLeave={() => setActif(null)}>
        {visibles.map((t) => (
          <button
            type="button"
            key={t.cle}
            className="nw-balance-seg"
            style={{ flexGrow: t.montantTtc, background: COULEURS_TRANCHES[t.cle], opacity: actif && actif !== t.cle ? 0.45 : 1 }}
            onMouseEnter={() => setActif(t.cle)}
            onClick={() => setActif(t.cle)}
            aria-label={`${t.libelle} : ${euros(t.montantTtc)}`}
          />
        ))}
      </div>
      <div className="nw-legende">
        {tranches.map((t) => (
          <div key={t.cle} className={`nw-legende-item ${actif === t.cle ? "actif" : ""}`}>
            <span className="nw-pastille" style={{ background: COULEURS_TRANCHES[t.cle] }} />
            <span>{t.libelle}</span>
            <strong className="nw-num">{euros(t.montantTtc)}</strong>
            <span className="nw-muted">{t.nombre ? `${t.nombre} fact.` : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Trésorerie projetée -----------------------------------------------------

const dateCourte = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

export function CourbeTresorerie({ semaines, soldeInitial }) {
  const [actif, setActif] = useState(null);
  const [ref, L] = useLargeur();
  const H = 230;
  const m = { g: 56, d: 12, h: 14, b: 26 };
  const points = [{ du: semaines[0]?.du, soldeFin: soldeInitial, depart: true }, ...semaines];
  const valeurs = points.map((p) => p.soldeFin);
  const ticks = graduations(Math.min(0, ...valeurs), Math.max(0, ...valeurs));
  const bas = ticks[0];
  const haut = ticks[ticks.length - 1];
  const y = (v) => m.h + (H - m.h - m.b) * (1 - (v - bas) / (haut - bas || 1));
  const x = (i) => m.g + ((L - m.g - m.d) * i) / (points.length - 1);
  const chemin = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.soldeFin)}`).join(" ");
  const aire = `${chemin} L${x(points.length - 1)},${y(Math.max(bas, 0))} L${x(0)},${y(Math.max(bas, 0))} Z`;
  const p = actif !== null ? points[actif] : null;
  const pasEtiquette = L < 500 ? 4 : 2;

  return (
    <div className="nw-graph" ref={ref}>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label="Solde de trésorerie projeté sur 13 semaines" onMouseLeave={() => setActif(null)}>
        <defs>
          <linearGradient id="nw-aire" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={BLEU} stopOpacity="0.18" />
            <stop offset="1" stopColor={BLEU} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.g} x2={L - m.d} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#94a3b8" : GRILLE} strokeDasharray={t === 0 ? "4 4" : undefined} />
            <text x={m.g - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={TEXTE_DOUX}>{compact(t)}</text>
          </g>
        ))}
        {bas < 0 && <rect x={m.g} y={y(0)} width={L - m.g - m.d} height={y(bas) - y(0)} fill="#fef2f2" />}
        <path d={aire} fill="url(#nw-aire)" />
        <path d={chemin} fill="none" stroke={BLEU} strokeWidth="2" strokeLinejoin="round" />
        {points.map((pt, i) =>
          i % pasEtiquette === 0 ? (
            <text key={`l${i}`} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10.5" fill={TEXTE_DOUX}>
              {i === 0 ? "Auj." : dateCourte(pt.du)}
            </text>
          ) : null
        )}
        {p && (
          <g>
            <line x1={x(actif)} x2={x(actif)} y1={m.h} y2={H - m.b} stroke="#cbd5e1" />
            <circle cx={x(actif)} cy={y(p.soldeFin)} r="5" fill={p.soldeFin < 0 ? "#dc2626" : BLEU} stroke="#fff" strokeWidth="2" />
          </g>
        )}
        {points.map((_, i) => (
          <rect
            key={`z${i}`}
            x={x(i) - (L - m.g - m.d) / (points.length - 1) / 2}
            y={m.h}
            width={(L - m.g - m.d) / (points.length - 1)}
            height={H - m.h - m.b}
            fill="transparent"
            onMouseEnter={() => setActif(i)}
            onClick={() => setActif(i)}
          />
        ))}
      </svg>
      {p && (
        <Infobulle pct={(x(actif) / L) * 100}>
          <strong>{p.depart ? "Aujourd’hui" : `Semaine ${p.semaine} · ${dateCourte(p.du)} – ${dateCourte(p.au)}`}</strong>
          {!p.depart && (
            <>
              <div>Entrées : {euros(p.encaissements + p.ventesEstimees)}</div>
              <div>Sorties : {euros(p.decaissements)}</div>
            </>
          )}
          <div style={{ color: p.soldeFin < 0 ? "#b91c1c" : undefined }}>Solde : {euros(p.soldeFin)}</div>
        </Infobulle>
      )}
    </div>
  );
}
